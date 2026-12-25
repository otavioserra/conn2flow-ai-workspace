"""Local atomic persistence with containment checks."""

import json
import os
import tempfile
import time
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path


class Changed(ValueError):
    """The destination changed after it was read; nothing was written."""


class Busy(ValueError):
    """Another process owns the lock; nothing was done."""


TRIES, PAUSE = 100, 0.01  # Up to one second for a held file.
# Twin of the MDD Client's rule: the packages share no dependency, a test compares both.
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


def safe(root: Path, path: Path) -> Path:
    root = root.resolve()
    absolute = Path(os.path.abspath(path))
    # Canonicalize Windows 8.3 aliases before comparing containment.
    # Windows resolves a file that is being replaced to its deleted copy, so the name itself
    # is not resolved: its folder is, and a link in its place is refused below.
    if absolute.resolve() != root and not absolute.parent.resolve().is_relative_to(root):
        raise ValueError("Storage path escapes configured root")
    for node in (absolute, *absolute.parents):
        if node.resolve() == root:
            break
        if is_link(node):
            raise ValueError("Storage cannot traverse a linked path")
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


def store(root: Path, path: Path, value: dict | str, unchanged: Callable[[], bool] | None = None,
          tries: int = TRIES) -> None:
    """Replace the file atomically; ``unchanged`` is asked at the last moment of each try and may refuse."""
    path = safe(root, path)
    path.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(value, indent=2, ensure_ascii=False) + "\n" if isinstance(value, dict) else value
    descriptor, name = tempfile.mkstemp(prefix=".mdd-", dir=path.parent)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as stream:
            stream.write(content)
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
def exclusive(root: Path, name: str) -> Iterator[None]:
    path = safe(root, root / "memory" / f".{name}.lock")
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError as exc:
        raise Busy(f"Another {name} operation is active; it owns {path}") from exc
    os.close(descriptor)
    try:
        yield
    finally:
        insist(path.unlink, TRIES)
