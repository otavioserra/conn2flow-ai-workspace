"""Contained, atomic filesystem operations; no traversal through links."""

import os
import tempfile
import time
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path


class Changed(ValueError):
    """The destination changed after it was read; nothing was written."""


TRIES, WAITS, PAUSE = 100, 200, 0.01  # Up to one second for a held file and two for the lock.
MOUNT_POINT = 0xA0000003  # stat.IO_REPARSE_TAG_MOUNT_POINT, which only exists on Windows.


def is_link(path: Path) -> bool:
    """A symbolic link or a Windows junction, the same on every supported Python.

    ``os.path.isjunction`` only exists since 3.12. OneDrive also marks files and
    folders as reparse points, with other tags: those are ordinary content.
    """
    if path.is_symlink():
        return True
    try:
        return getattr(os.lstat(path), "st_reparse_tag", 0) == MOUNT_POINT
    except (OSError, ValueError):
        return False


def linked(base: Path, path: Path) -> bool:
    """Whether ``path`` is, or was reached through, a link below ``base`` (``rglob`` enters junctions)."""
    parts = path.relative_to(base).parts
    return any(is_link(base.joinpath(*parts[:n])) for n in range(1, len(parts) + 1))


def contained(root: Path, path: Path) -> Path:
    root = root.resolve()
    absolute = Path(os.path.abspath(path))
    # Windows may expose the same directory through its 8.3 alias (RUNNER~1).
    # Compare canonical paths; retain the supplied chain for link inspection.
    # Windows resolves a file that is being replaced to its deleted copy, so the name itself
    # is not resolved: its folder is, and a link in its place is refused below.
    if absolute.resolve() != root and not absolute.parent.resolve().is_relative_to(root):
        raise ValueError(f"Path escapes project: {path}")
    for node in (absolute, *absolute.parents):
        if is_link(node):
            raise ValueError(f"Linked path is not writable: {node}")
        if node.resolve() == root:
            break
    return absolute


def insist(action: Callable[[], object], tries: int) -> None:
    """Repeat what Windows denies while another program holds the file; the last refusal is raised."""
    for left in reversed(range(tries)):
        try:
            action()
            return
        except PermissionError:
            if not left:
                raise
            time.sleep(PAUSE)


def write(root: Path, path: Path, content: str | bytes, unchanged: Callable[[], bool] | None = None,
          tries: int = TRIES) -> None:
    """Replace the file atomically; ``unchanged`` is asked at the last moment of each try and may refuse."""
    path = contained(root, path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = content.encode("utf-8") if isinstance(content, str) else content
    fd, name = tempfile.mkstemp(prefix=".mdd-", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())

        def replace() -> None:
            if unchanged and not unchanged():
                raise Changed(f"{path} was changed by another process")
            os.replace(name, path)

        try:
            insist(replace, tries)
        except PermissionError as exc:
            raise PermissionError(f"{path} is held by another program and was left as it was: {exc}") from exc
    finally:
        if os.path.exists(name):
            insist(lambda: os.unlink(name), TRIES)


@contextmanager
def lock(root: Path) -> Iterator[None]:
    """Exclusive cooperative lock. Stale locks require explicit operator removal.

    The Hub holds it for an instant per receipt, so it is waited for a little. It is
    not reentrant: whoever already holds it calls functions that do not take it.
    """
    root = root.resolve()
    path = contained(root, root / "memory/.mdd.lock")
    path.parent.mkdir(parents=True, exist_ok=True)
    for left in reversed(range(WAITS)):
        try:
            fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            break
        except (FileExistsError, PermissionError) as exc:  # Windows denies the name while it is being deleted.
            if not left:
                if isinstance(exc, PermissionError):
                    raise
                raise ValueError("Another MDD mutation owns memory/.mdd.lock") from exc
            time.sleep(PAUSE)
    try:
        os.write(fd, str(os.getpid()).encode())
        os.close(fd)
        yield
    finally:
        insist(path.unlink, TRIES)
