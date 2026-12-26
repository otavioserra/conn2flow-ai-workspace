"""Deterministic scalar YAML metadata and indexes, with Core PHP-compatible metadata.

Read tolerantly; mutate only the supported string mapping/block-scalar dialect.
Each replacement is atomic; cooperative writers share memory/.mdd.lock. On an
index write failure restore the document. A process crash between replacements
can be repaired with index(), without loss of document content.
"""

import json
import os
import re
import subprocess
import sys
import time
from collections.abc import Callable
from contextlib import suppress
from pathlib import Path
from urllib.parse import quote

from ..storage import Changed, contained, is_link, lock, write
from . import receipts

FIELDS = ("id", "title", "status", "date", "author", "target_repo", "summary_short", "summary_medium")
INFRA = {"index.md", "readme.md", "current.md", "batch-index.md", "decision-log.md", "validation-checklist.md"}
HEADER = re.compile(r"\A(?:\ufeff)?---\r?\n(.*?)\r?\n---(?:\r?\n|\Z)", re.S)
FENCE = re.compile(r"\s*(>[\s>]*)?(`{3,}|~{3,})(.*)$")
KEY = re.compile(r"^([A-Za-z_][A-Za-z0-9_-]*):[ \t]*(.*)$")


def _scalar(raw: str) -> str:
    raw = raw.strip()
    if raw.startswith("#"):
        return ""
    if raw.startswith('"'):
        value, end = json.JSONDecoder().raw_decode(raw)
        if not isinstance(value, str) or (raw[end:].strip() and not raw[end:].lstrip().startswith("#")):
            raise ValueError("Invalid quoted scalar")
        return value
    if raw.startswith("'"):
        match = re.fullmatch(r"'((?:[^']|'')*)'[ \t]*(?:#.*)?", raw)
        if not match:
            raise ValueError("Invalid quoted scalar")
        return match[1].replace("''", "'")
    if raw.startswith(("[", "{", "&", "*", "!", "|", ">", "@", "`", ",", "]", "}")) or re.match(r"^[-?:](?:\s|$)", raw):
        raise ValueError("Unsupported YAML scalar")
    value = re.split(r"[ \t]+#", raw, maxsplit=1)[0].rstrip()
    if re.search(r":(?:\s|$)|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", value):
        raise ValueError("Invalid plain YAML scalar")
    return value


def _block_value(raw: str, block: list[str]) -> str:
    nonempty = [s for s in block if s.strip()]
    indent = len(nonempty[0]) - len(nonempty[0].lstrip(" ")) if nonempty else 0
    if any(s.startswith("\t") or len(s) - len(s.lstrip(" ")) < indent for s in nonempty):
        raise ValueError("Invalid block indentation")
    parts = [s[indent:] if s.strip() else "" for s in block]
    if not parts:
        return ""
    value = ""
    for n, part in enumerate(parts):
        value += part
        sep = "\n"
        if raw[0] == ">" and n + 1 < len(parts) and part and not part.startswith((" ", "\t")):
            next_part = parts[n + 1]
            if next_part and not next_part.startswith((" ", "\t")):
                sep = " "
            elif not next_part:
                following = next((s for s in parts[n + 2:] if s), "")
                if following and not following.startswith((" ", "\t")):
                    sep = ""
        value += sep
    if raw[1:2] == "-":
        return value.rstrip("\n")
    if raw[1:2] == "+":
        return value
    return value.rstrip("\n") + "\n" if value.strip("\n") else ""


def parse(content: str) -> tuple[dict[str, str], str, bool, list[str]]:
    match = HEADER.match(content)
    if not match:
        errors = ["Unclosed frontmatter"] if content.lstrip("\ufeff").startswith("---\n") or content.lstrip("\ufeff").startswith("---\r\n") else []
        return {}, content.lstrip("\ufeff"), False, errors
    lines = match[1].replace("\r\n", "\n").split("\n")
    meta: dict[str, str] = {}
    errors = []
    i = 0
    while i < len(lines):
        line = lines[i]
        i += 1
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        entry = KEY.match(line)
        if not entry:
            errors.append("Unsupported YAML mapping")
            continue
        key, raw = entry.groups()
        if key in meta:
            errors.append(f"Duplicate field: {key}")
        try:
            if re.fullmatch(r"[|>][-+]?(?:[ \t]+#.*)?", raw):
                block = []
                while i < len(lines) and (not lines[i].strip() or lines[i].startswith((" ", "\t"))):
                    block.append(lines[i])
                    i += 1
                meta[key] = _block_value(raw, block)
            else:
                meta[key] = _scalar(raw)
        except (ValueError, json.JSONDecodeError):
            errors.append(f"Unsupported value: {key}")
    return meta, content[match.end():], True, errors


def _without_code(body: str) -> str:
    """The body without the contents of fenced blocks, whose ``status: str`` is code, not metadata."""
    kept = []
    fence = None
    for line in body.splitlines():
        mark = FENCE.match(line)
        if fence is None:
            kept.append(line)
            if mark and not (mark[2][0] == "`" and "`" in mark[3]):  # ```x``` on one line is inline code.
                fence = mark
        elif (mark and bool(mark[1]) == bool(fence[1]) and mark[2][0] == fence[2][0]
              and len(mark[2]) >= len(fence[2]) and not mark[3].strip()):
            kept.append(line)
            fence = None
    return "\n".join(kept)


def metadata(path: Path, repo: Path, content: str | None = None) -> dict[str, str]:
    content = content if content is not None else path.read_bytes().decode("utf-8")
    parsed, body, _, _ = parse(content)
    heading = re.search(r"^# +(.+)$", body, re.M)
    title = heading[1].strip() if heading else path.stem
    identity = re.match(r"([A-Za-z][A-Za-z0-9_-]*-\d+)\b", title)
    status = re.search(r"^\s*(?:>\s*)*(?:[*-]\s*)?(?:\*\*)?Status(?:\*\*)?\s*:\s*(.+)$", _without_code(body), re.M | re.I)
    paragraph = []
    in_code = False
    for line in body.splitlines():
        stripped = line.strip()
        if stripped.startswith("```") or stripped.startswith("~~~"):
            in_code = not in_code
            continue
        prose = not in_code and stripped and not re.match(r"^(?:[#|>*+-]|\d+[.)]\s|<!--|---)", stripped)
        if prose:
            paragraph.append(stripped)
        elif paragraph:
            break
    summary = " ".join(paragraph)
    if len(summary) > 120:
        summary = summary[:117] + "..."
    fallback = {
        "id": identity[1].upper() if identity else path.stem.upper(),
        "title": title,
        "status": status[1].strip(" `*.\r\n") if status else ("archived" if any(p == "archive" or p.startswith("archive-") for p in path.parts) else "indexed"),
        "date": "", "author": "", "target_repo": repo.name,
        "summary_short": summary, "summary_medium": summary,
    }
    return fallback | parsed


def _memory(repo: Path) -> Path:
    target = contained(repo, repo / "memory")
    if not target.is_dir():
        raise ValueError(f"Memory folder not found: {target}")
    return target


def _walk(repo: Path, onerror: Callable[[OSError], None] | None = None):
    """Markdown files of memory/; ``onerror`` hears the folders that os.walk skips in silence."""
    for directory, children, names in os.walk(_memory(repo), onerror=onerror, followlinks=False):
        children[:] = sorted(c for c in children if not c.startswith(".") and not is_link(Path(directory) / c))
        for name in sorted(names):
            if name.lower().endswith(".md"):
                yield contained(repo, Path(directory) / name)


def resolve(repo: Path, target: str, directory: bool = False) -> Path:
    repo = repo.resolve()
    memory = _memory(repo)
    supplied = Path(target)
    candidates = [supplied] if supplied.is_absolute() else [repo / supplied, memory / supplied]
    explicit = directory or supplied.is_absolute() or supplied.name != target
    for candidate in candidates if explicit else []:
        if candidate.exists():
            candidate = contained(repo, candidate)
            if not candidate.resolve().is_relative_to(memory.resolve()):
                raise ValueError("Target must be inside memory/")
            if candidate.is_dir() != directory or (not directory and candidate.suffix.lower() != ".md"):
                raise ValueError("Invalid target type")
            return candidate
    if directory or supplied.name != target:
        raise ValueError(f"Target not found: {target}")
    key = target.casefold()
    paths = list(_walk(repo))
    matches = [path for path in paths if key in (path.name.casefold(), path.stem.casefold())]
    if not matches:
        for path in paths:
            if path.name.casefold() in INFRA:
                continue
            if path.stem.casefold().startswith(key + "-"):
                matches.append(path)
                continue
            try:
                content = path.read_bytes().decode("utf-8")
            except UnicodeDecodeError:
                continue
            parsed, _, _, errors = parse(content)
            if parsed.get("id", "").casefold() == key and "Duplicate field: id" not in errors:
                matches.append(path)
    if len(matches) > 1:
        choices = ", ".join(sorted(path.relative_to(repo).as_posix() for path in matches))
        raise ValueError(f"Target must be unique: {target}. Use a path under memory/: {choices}")
    if not matches:
        raise ValueError(f"Target not found: {target}")
    return matches[0]


def published(repo: Path, directory: Path) -> Callable[[Path], bool]:
    """Whether an index of ``directory`` may link a document below memory/raw/.

    Local evidence and the inbox stay outside Git without being ignored, so the
    test is being tracked (``git add`` is enough). Without Git, outside a
    repository or before memory/ has any tracked file, everything is listed.
    """
    memory = repo.resolve() / "memory"
    raw = memory / "raw"
    folder = directory.resolve()
    if folder != memory and not folder.is_relative_to(raw):
        return lambda path: True
    # An inherited GIT_DIR (from a hook, for example) would answer for another repository.
    env = {key: value for key, value in os.environ.items() if key not in {"GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"}}
    try:
        result = subprocess.run(["git", "-C", str(memory), "ls-files", "-z"], capture_output=True, env=env,
                                stdin=subprocess.DEVNULL, timeout=30, check=False)
    except (OSError, subprocess.TimeoutExpired):
        return lambda path: True
    tracked = {memory / name for name in result.stdout.decode("utf-8", "surrogateescape").split("\0") if name}
    if result.returncode or not tracked:
        return lambda path: True
    return lambda path: not path.resolve().is_relative_to(raw) or path.resolve() in tracked


def _cell(value: str) -> str:
    return " ".join(value.split()).replace("&", "&amp;").replace("|", "&#124;").replace("<", "&lt;").replace(">", "&gt;").replace("[", "&#91;").replace("]", "&#93;")


def render(repo: Path, directory: Path, overrides: dict[Path, str] | None = None) -> str:
    if receipts.applies(repo, directory):
        return _render_receipts(repo, directory, _read(contained(repo, directory / "index.md")))
    rows = [f"# Index — {directory.name}", "", "| ID | Title | Executive summary | Relative link | Status |", "| --- | --- | --- | --- | --- |"]
    overrides = overrides or {}
    linkable = published(repo, directory)
    children = []
    for path in sorted(directory.iterdir(), key=lambda p: p.name.encode("utf-8")):
        if path.name.startswith("."):
            continue
        contained(repo, path)
        if path.is_dir():
            if (path / "index.md").is_file() and linkable(path / "index.md"):
                contained(repo, path / "index.md")
                children.append(f"- [{_cell(path.name)}](<{quote(path.name, safe='-._~')}/index.md>)")
        elif path.suffix.lower() == ".md" and path.name.lower() not in INFRA and linkable(path):
            meta = metadata(path, repo, overrides.get(path))
            link = quote(path.name, safe="-._~")
            rows.append(f"| {_cell(meta['id'])} | {_cell(meta['title'])} | {_cell(meta['summary_short'])} | [source](<{link}>) | {_cell(meta['status'])} |")
    if children:
        rows += ["", "## Directories", "", *children]
    if directory == repo / "memory":
        rows += ["", "## Catálogo de Pastas Temáticas / Thematic Folder Catalog", "",
                 "| Folder | Purpose |", "| --- | --- |"]
        for current, dirs, names in os.walk(directory, followlinks=False):
            dirs[:] = sorted(name for name in dirs if not name.startswith(".") and name != "archive"
                             and not name.startswith("archive-") and not is_link(Path(current) / name))
            folder = Path(current)
            if folder == directory:
                continue
            document = next((folder / name for name in ("README.md", "index.md") if name in names and linkable(folder / name)), None)
            if document:
                contained(repo, document)
                relative = document.relative_to(directory).as_posix()
                title = metadata(document, repo)["title"]
                rows.append(f"| [{_cell(folder.relative_to(directory).as_posix())}](<{quote(relative, safe='/-._~')}>) | {_cell(title)} |")
    return "\n".join(rows) + "\n"


def _read(path: Path) -> bytes | None:
    try:
        return path.read_bytes()
    except FileNotFoundError:
        return None


def _names(directory: Path) -> list[str]:
    return [path.name for path in receipts.receipts(directory)]


def read_settled(path: Path) -> bytes | None:
    """The inbox index once it is neither empty nor half written, for who changes it outside ``write_index``."""
    state, cause = receipts.Settling(), None
    for _ in range(receipts.ATTEMPTS):
        if cause:
            time.sleep(receipts.PAUSE)
        try:
            current = _read(path)
            if state.settled(current, _names(path.parent)):
                if state.partial:
                    print(f"[INDEX-WARNING] {path} {receipts.PARTIAL}.", file=sys.stderr)
                return current
            cause = Changed(f"{path} is still being saved by another program")
        except PermissionError as exc:
            cause = exc
    raise cause


def _render_receipts(repo: Path, directory: Path, current: bytes | None) -> str:
    """Keep the generic guards: a linked entry aborts instead of being followed."""
    visible = [path for path in directory.iterdir() if not path.name.startswith(".")]
    for path in {*visible, *receipts.receipts(directory)}:
        contained(repo, path)
    return receipts.render(directory, None if current is None else current.decode("utf-8"))


def write_index(repo: Path, directory: Path, text: str | None = None,
                journal: list[tuple[Path, bytes | None, bytes | None]] | None = None,
                revise: Callable[[str], str] | None = None) -> None:
    """Write an index, rendered now unless ``text`` is given.

    The receipts index is shared with the Hub, which takes the same lock, and with editors, which do not take
    memory/.mdd.lock; the caller holds it. It ignores ``text`` and follows ``mdd_hub.receipts.update``:
    written only from the bytes just read, until it matches the folder. ``journal``
    receives what each of those writes replaced; ``revise`` is applied to the text of
    every reading. An empty or incomplete index may be another program saving it: see
    receipts.Settling. A few hundred microseconds remain
    between the check and the replacement: an edit saved right there is lost silently.
    Unlike the Hub, an index that keeps changing is a warning: an error would make
    set_metadata undo the document, and the next run completes the list. Not when
    ``revise`` still has something to change, because no later run would do it.
    """
    target = directory / "index.md"
    if not receipts.applies(repo, directory):
        write(repo, target, render(repo, directory) if text is None else text)
        return
    state, cause, unrevised = receipts.Settling(), None, revise is not None
    for _ in range(receipts.ATTEMPTS):
        if cause:
            time.sleep(receipts.PAUSE)
        try:
            current = seen = _read(contained(repo, target))
            names = _names(directory)
            settled = state.settled(current, names)
            if not settled and (revise or not state.halves):
                raise Changed(f"{target} is empty or still being saved by another program")
            if revise and current is not None:
                seen = revise(current.decode("utf-8")).encode("utf-8")
            unrevised = seen != current
            text = kept = "" if seen is None else seen.decode("utf-8")
            if state.partial:
                kept = receipts.mend(text, names)
                seen = kept.encode("utf-8")
            data = _render_receipts(repo, directory, seen).encode("utf-8")
            if data == current or (state.halves and data.rstrip() == current.rstrip()):
                return  # Nothing to list, so nothing to lose if the rest is still coming.
            if not settled:
                raise Changed(f"{target} is incomplete or still being saved by another program")
            write(repo, target, data, lambda seen=current: _read(target) == seen, tries=1)
            state.replaced(data)
            if journal is not None:
                journal.append((target, current, data))
            if receipts.blank(current):
                print(f"[INDEX-WARNING] {target} stayed empty and was rebuilt from the receipts; "
                      "if it had notes, restore them.", file=sys.stderr)
            elif state.partial:
                print(f"[INDEX-WARNING] {target} {receipts.doubt(text, kept)}.", file=sys.stderr)
            cause, unrevised = None, False
        except UnicodeDecodeError as exc:
            if not settled:  # The cut may be in the middle of a character.
                cause = Changed(f"{target} is still being saved by another program")
                continue
            raise ValueError(f"{target} is not UTF-8 and was left untouched; save it as UTF-8") from exc
        except (Changed, PermissionError) as exc:  # Windows denies access while another process holds the file.
            cause = exc
    if isinstance(cause, PermissionError):
        raise cause
    if unrevised:
        raise ValueError(f"{target} kept changing and still has links to repair")
    print(f"[INDEX-WARNING] {target} kept changing; run mdd index memory/raw/inbox again.", file=sys.stderr)


def index(repo: Path, target: str | None = None) -> list[Path]:
    repo = repo.resolve()
    with lock(repo):
        directories = [resolve(repo, target, True)] if target else sorted({p.parent for p in _walk(repo) if p.name == "index.md"})
        for directory in directories:
            write_index(repo, directory)
    return [d / "index.md" for d in directories]


def get(repo: Path, target: str, field: str | None = None) -> dict[str, str] | str:
    repo = repo.resolve()
    meta = metadata(resolve(repo, target), repo)
    if field is not None:
        if field not in meta:
            raise ValueError(f"Unknown field: {field}")
        return meta[field]
    return meta


def set_metadata(repo: Path, target: str, updates: dict[str, str]) -> Path:
    repo = repo.resolve()
    if not updates or any(not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_-]*", key) for key in updates):
        raise ValueError("Supply valid metadata fields")
    with lock(repo):
        path = resolve(repo, target)
        shared = receipts.applies(repo, path.parent)  # Only there people write too, without the lock.
        before = (read_settled(path) if shared and path.name == "index.md" else None) or path.read_bytes()
        content = before.decode("utf-8")
        parsed, body, has, errors = parse(content)
        if errors:
            raise ValueError("Cannot safely mutate frontmatter: " + "; ".join(errors))
        newline = "\r\n" if "\r\n" in content else "\n"
        if has:
            header = HEADER.match(content)[1].replace("\r\n", "\n")
            for key, value in updates.items():
                entry = f"{key}: {_quote(value)}"
                lines = header.split("\n")
                for start, line in enumerate(lines):
                    match = KEY.match(line)
                    if match and match[1] == key:
                        end = start + 1
                        if re.fullmatch(r"[|>][-+]?(?:[ \t]+#.*)?", match[2]):
                            while end < len(lines) and (not lines[end].strip() or lines[end].startswith((" ", "\t"))):
                                end += 1
                        lines[start:end] = [entry]
                        break
                else:
                    lines.append(entry)
                header = "\n".join(lines)
        else:
            meta = metadata(path, repo, content) | updates
            header = "\n".join(f"{key}: {_quote(value)}" for key, value in meta.items())
        bom = "\ufeff" if content.startswith("\ufeff") else ""
        after = bom + "---" + newline + header.replace("\n", newline) + newline + "---" + newline + body
        rendered = None if shared else render(repo, path.parent, {path: after})  # There write_index reads and retries.
        write(repo, path, after, **({"unchanged": lambda: _read(path) == before} if shared else {}))
        try:
            write_index(repo, path.parent, rendered)
        except BaseException:
            with suppress(Changed):  # Somebody else's edit stays.
                write(repo, path, before, **({"unchanged": lambda: _read(path) == after.encode("utf-8")} if shared else {}))
            raise
    return path


def _quote(value: str) -> str:
    return json.dumps(value, ensure_ascii=False).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
