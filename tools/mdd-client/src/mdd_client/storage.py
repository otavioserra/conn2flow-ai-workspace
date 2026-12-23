"""Contained, atomic filesystem operations; no traversal through links."""

import os
import tempfile
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path


class Changed(ValueError):
    """The destination changed after it was read; nothing was written."""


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
    if not absolute.resolve().is_relative_to(root):
        raise ValueError(f"Path escapes project: {path}")
    for node in (absolute, *absolute.parents):
        if is_link(node):
            raise ValueError(f"Linked path is not writable: {node}")
        if node.resolve() == root:
            break
    return absolute


def write(root: Path, path: Path, content: str | bytes, unchanged: Callable[[], bool] | None = None) -> None:
    """Replace the file atomically; ``unchanged`` is asked at the last moment and may refuse."""
    path = contained(root, path)
    path.parent.mkdir(parents=True, exist_ok=True)
    data = content.encode("utf-8") if isinstance(content, str) else content
    fd, name = tempfile.mkstemp(prefix=".mdd-", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        if unchanged and not unchanged():
            raise Changed(f"{path} was changed by another process")
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


@contextmanager
def lock(root: Path) -> Iterator[None]:
    """Exclusive cooperative lock. Stale locks require explicit operator removal."""
    root = root.resolve()
    path = contained(root, root / "memory/.mdd.lock")
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError as exc:
        raise ValueError("Another MDD mutation owns memory/.mdd.lock") from exc
    try:
        os.write(fd, str(os.getpid()).encode())
        os.close(fd)
        yield
    finally:
        path.unlink()
