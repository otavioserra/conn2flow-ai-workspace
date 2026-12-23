"""Local atomic persistence with containment checks."""

import json
import os
import tempfile
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path


class Changed(ValueError):
    """The destination changed after it was read; nothing was written."""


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
    if not absolute.resolve().is_relative_to(root):
        raise ValueError("Storage path escapes configured root")
    for node in (absolute, *absolute.parents):
        if node.resolve() == root:
            break
        if is_link(node):
            raise ValueError("Storage cannot traverse a linked path")
    return absolute


def store(root: Path, path: Path, value: dict | str, unchanged: Callable[[], bool] | None = None) -> None:
    """Replace the file atomically; ``unchanged`` is asked at the last moment and may refuse."""
    path = safe(root, path)
    path.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(value, indent=2, ensure_ascii=False) + "\n" if isinstance(value, dict) else value
    descriptor, name = tempfile.mkstemp(prefix=".mdd-", dir=path.parent)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as stream:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        if unchanged and not unchanged():
            raise Changed(f"{path} was changed by another process")
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


@contextmanager
def exclusive(root: Path, name: str) -> Iterator[None]:
    path = safe(root, root / "memory" / f".{name}.lock")
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError as exc:
        raise ValueError(f"Another {name} operation is active") from exc
    os.close(descriptor)
    try:
        yield
    finally:
        path.unlink()
