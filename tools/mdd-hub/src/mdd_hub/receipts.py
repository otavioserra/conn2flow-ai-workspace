"""Index of the documentation receipts in memory/raw/inbox.

The MDD Client regenerates this same index (mdd_client.core.receipts), so both
sides must emit the same bytes for the same folder and current index. The two
packages install separately and share no dependency: the rendering rules are kept
here as a twin, and tests/test_receipts.py fails when the behaviors diverge.
Change both together.
"""

import logging
import os
import re
import time
from pathlib import Path
from urllib.parse import quote, unquote_to_bytes

from .storage import Busy, Changed, exclusive, safe, store

logger = logging.getLogger(__name__)
ATTEMPTS, PAUSE = 100, 0.05  # About five seconds.
WAITS, TURN = 3000, 0.01  # Thirty seconds for memory/.mdd.lock: the Client may be regenerating a whole project.
GRACE = 40  # Readings, PAUSE apart, that an empty or incomplete index is given before it counts as it is: two seconds.
PARTIAL = ("may be incomplete: it looked cut and did not change for two seconds. "
           "Check the end of the notes; if nothing is missing, ignore this warning")
TITLE = "# Review inbox"
SAFE = re.compile(r"[\w.~-]+")  # Same characters stay literal in a label and in a bare link target.
HEADING = re.compile(r" {0,3}#{1,6}(?:[ \t]|\r?\n|$)")
FENCE = re.compile(r" {0,3}(`{3,}|~{3,})")
ITEM = re.compile(r" ?[-*+][ \t]")
PRODUCED = re.compile(r"- \[(?P<stem>[^/\\:]*)\]\((?P=stem)\.(?i:json)\)")
ESCAPED = re.compile(r"- \[[^\]]*\]\(<(?P<target>[^<>/\\]*)>\)")
LISTED = re.compile(
    r" ?[-*+][ \t]+(?:\[[ xX]\][ \t]+)?\[.*?\]\("
    r"(?:<(?P<angle>[^<>&]*)>|(?P<bare>(?!<)[^()\s&]*))(?:[ \t]+\"[^\"]*\")?\)"
)
ESCAPE = re.compile(r"\\[!-/:-@\[-`{-~]")  # Markdown reads the target without this backslash: another name.
UNDERLINE = re.compile(r" {0,3}(?:=+|-+)")
# Leftovers of the generic renderers (indexer.render and memory.update_index).
START, END = "<!-- mdd:index:start -->", "<!-- mdd:index:end -->"
TABLE = ["| ID | Title | Executive summary | Relative link | Status |", "| --- | --- | --- | --- | --- |"]
ROW = re.compile(
    r"\| (?P<label>.*) \| (?P=label) \| See source \| \[source\]\(<[^<>]*>\) \| indexed \|"
    r"|\| [^|]* \| [^|]* \| [^|]* \| \[source\]\(<[^<>/]*\.md>\) \| [^|]* \|", re.I
)
DIRECTORIES = re.compile(r"## Directories\r?\n\r?\n(?:- \[[^\n]*\]\(<[^<>/\n]*/index\.md>\)\s*)+")
GENERIC_TITLE = "# index — inbox"


def blank(current: bytes | None) -> bool:
    """Whether the index exists without any text: nobody wrote it, or another program has just emptied it to save it."""
    return current is not None and not current.decode("utf-8", "replace").replace("\ufeff", "").strip()


def incomplete(current: bytes, names: list[str]) -> bool:
    """Whether the text may be the first part of an index that another program is still saving.

    There is no closing mark in the format, so these are signs, not proof: a last line
    without its end; front matter, region, table, code or comment that opens and does not
    close; front matter or a title of the generic table with nothing below; or a generated
    list that ends the file while several receipts in the folder are missing from it.
    When in doubt the answer is yes: a useless wait costs less than a lost note.
    """
    text = current.decode("utf-8", "replace").removeprefix("\ufeff")
    if not text.endswith("\n"):
        return True
    front = re.match(r"---\r?\n.*?\r?\n---\r?\n", text, re.S)
    lines = [line.rstrip() for line in text[front.end() if front else 0:].split("\n")[:-1]]
    filled = [line for line in lines if line]
    if not filled or filled[-1].lower() == GENERIC_TITLE:
        return bool(names)
    if not front and lines[0] == "---" and "---" not in lines[1:] and re.match(r"[\w-]+:(?:\s|$)|$", "".join(filled[1:2])):
        return True  # Without a key below, it is a horizontal rule.
    hidden = _opaque([*lines, "probe"])
    marks = [line for line, inside in zip(lines, hidden, strict=False) if not inside and line in (START, END)]
    if hidden[-1] or (marks and marks[-1] == START) or lines[-1] == TABLE[0]:
        return True
    if filled[-1] != TITLE and _generated(filled[-1]) is None:
        return False
    missing = [name for name in names if _entry(name) not in text and f"({name})" not in text]
    if filled[-1] == TITLE:
        return len(missing) > 2  # The list of an empty folder looks the same.
    return len(missing) > 1 or not (missing or lines[-1])  # A blank line below a full list announces notes.


def mend(text: str, names: list[str]) -> str:
    """Drop a last line that is only the beginning of the title or of an entry: the folder gives both back.

    An entry needs its ``](``: less than that may be a note that somebody began.
    """
    above, _, last = text.rpartition("\n")
    whole = [_entry(name) for name in names] if above else [TITLE]
    cut = "](" in last if above else len(last) > 2
    return text.removesuffix(last) if cut and any(line.startswith(last) for line in whole) else text


def doubt(text: str, kept: str) -> str:
    """The warning about an index accepted as it is, with the only text that ``mend`` left out."""
    return PARTIAL + (f". The cut line {text[len(kept):]!r} was left out, because the list has it" if text != kept else "")


class Settling:
    """Tells a finished index from one that another program is still saving, across consecutive readings.

    Many programs empty the file and write it again, some of them in parts. Read in
    between, the handwritten text looks absent. So an empty index only counts after
    GRACE + 1 readings in a row, and the text that returns only counts when two readings
    agree. A text that looks ``incomplete``, or is only the beginning of what an earlier
    reading saw, counts after GRACE + 1 equal readings: ``partial`` then says so.
    """

    def __init__(self) -> None:
        self.blanks, self.halves, self.busy, self.partial = 0, 0, False, False
        self.last: bytes | None = None
        self.whole = b""  # The last text that was not a beginning.

    def settled(self, current: bytes | None, names: list[str]) -> bool:
        previous, self.last = self.last, current
        self.partial = False
        if blank(current):
            self.blanks, self.halves, self.busy = self.blanks + 1, 0, True
            return self.blanks > GRACE
        self.blanks = 0
        if current and (incomplete(current, names) or (current != self.whole and self.whole.startswith(current))):
            self.halves, self.busy = self.halves + 1 if current == previous else 1, True
            self.partial = self.halves > GRACE
            return self.partial
        self.halves, self.whole = 0, current or b""
        self.busy = self.busy and current != previous
        return not self.busy

    def replaced(self, data: bytes) -> None:
        """Our own writing may be shorter: a receipt that left is not a beginning."""
        self.whole = data


def receipts(directory: Path) -> list[Path]:
    """Every receipt in the folder, by name; the content is never read."""
    return sorted(directory.glob("*.json"))


def _entry(name: str) -> str:
    stem = Path(name).stem
    if SAFE.fullmatch(name):
        return f"- [{stem}]({name})"
    label = " ".join(stem.encode("utf-8", "replace").decode("utf-8").split())
    label = re.sub(r"[^\w\s.,~()-]", lambda match: f"&#{ord(match[0])};", label)
    return f"- [{label}](<{quote(os.fsencode(name), safe='-._~')}>)"


def _decode(target: str) -> str:
    return os.fsdecode(unquote_to_bytes(target.removeprefix("./")))


def _generated(line: str) -> str | None:
    """Receipt name when the line carries nothing beyond a generated entry."""
    line = line.rstrip()
    if match := PRODUCED.fullmatch(line):
        return line[len(match["stem"]) + 5:-1]
    if match := ESCAPED.fullmatch(line):
        try:
            name = _decode(match["target"])
        except UnicodeDecodeError:
            return None
        return name if _entry(name) == line else None
    return None


def _listed(line: str, names: list[str]) -> str | None:
    match = LISTED.match(line)
    if not match:
        return None
    target = match["angle"] if match["angle"] is not None else match["bare"]
    if ESCAPE.search(target):
        return None
    try:
        name = _decode(target)
    except UnicodeDecodeError:
        return None
    return name if name in names else None


def _opaque(lines: list[str]) -> list[bool]:
    """Mark fenced code and HTML comments: neither headings nor entries live there."""
    result, fence, comment = [], "", False
    for line in lines:
        mark = FENCE.match(line)
        if fence:
            result.append(True)
            if mark and mark[1][0] == fence[0] and len(mark[1]) >= len(fence) and not line[mark.end():].strip():
                fence = ""
        elif comment:
            result.append(True)
            comment = "-->" not in line
        elif line.rstrip() in (START, END):
            result.append(False)
        elif mark:
            result.append(True)
            fence = mark[1]
        elif line.lstrip().startswith("<!--"):
            result.append(True)
            comment = "-->" not in line
        else:
            result.append(False)
    return result


def _section_end(lines: list[str], opaque: list[bool], title: int) -> int:
    """First ATX or setext heading after the title."""
    for n in range(title + 1, len(lines)):
        if opaque[n]:
            continue
        if HEADING.match(lines[n]):
            return n
        if n + 1 < len(lines) and lines[n].strip() and not ITEM.match(lines[n]) and UNDERLINE.fullmatch(lines[n + 1].rstrip()):
            return n
    return len(lines)


def _without_table(lines: list[str], opaque: list[bool]) -> list[str]:
    """Drop generated rows, and the header once no other row depends on it."""
    result, i = [], 0
    while i < len(lines):
        if opaque[i] or [line.rstrip() for line in lines[i:i + 2]] != TABLE:
            result.append(lines[i])
            i += 1
            continue
        end = next((n for n in range(i + 2, len(lines)) if not lines[n].startswith("|")), len(lines))
        rows = [line for line in lines[i + 2:end] if not ROW.fullmatch(line.rstrip())]
        result += [*lines[i:i + 2], *rows] if rows else []
        i = end
    return result


def _repair(lines: list[str], opaque: list[bool], title: int) -> list[str]:
    """Undo the generic layouts: whole marked regions anywhere, loose tables only under the title."""
    end = _section_end(lines, opaque, title)
    result = lines[:title + 1]
    i = title + 1
    while i < len(lines):
        if lines[i].rstrip() != START:
            stop = next((n for n in range(i + 1, len(lines)) if not opaque[n] and lines[n].rstrip() == START), len(lines))
            limit = max(i, min(stop, end))
            loose = _without_table(lines[i:limit], opaque[i:limit])
            if limit == end and len(loose) < limit - i and DIRECTORIES.fullmatch("".join(lines[end:])):
                return result + loose
            result += loose + lines[limit:stop]
            i = stop
            continue
        close = next((n for n in range(i + 1, len(lines)) if not opaque[n] and lines[n].rstrip() in (START, END)), None)
        if close is None or lines[close].rstrip() == START:
            result.append(lines[i])
            i += 1
            continue
        inner = _without_table(lines[i + 1:close], opaque[i + 1:close])
        if "".join(inner).strip():
            result += [lines[i], *inner, lines[close]]
        i = close + 1
    return result


def _remark(lines: list[str], n: int) -> bool:
    """Whether something written by hand hangs from the entry that ends right before line ``n``."""
    after = next((line for line in lines[n:] if line.strip()), "")
    adjacent = lines[n] if n < len(lines) else ""
    return after.startswith(("  ", "\t")) or bool(
        adjacent.strip() and not ITEM.match(adjacent) and not HEADING.match(adjacent))


def _upgrade(lines: list[str], title: int, names: list[str]) -> list[str]:
    """Escape the raw entries that no line rule recognizes, such as names with a line break.

    Old producers wrote names as they are. Inside the generated list (same limits as
    ``_run``), the exact text of an entry for a receipt still in the folder is not
    handwriting and must not hide the entries below it.
    """
    raw = {name: f"- [{Path(name).stem}]({name})" for name in names}
    raw = {name: text for name, text in raw.items() if "\n" in name or _generated(text) is None}
    first = next((n for n in range(title + 1, len(lines)) if lines[n].strip()), len(lines))
    if not raw or first > title + 2:
        return lines
    result, n = lines[:first], first
    while n < len(lines):
        entry, size = lines[n], 1
        for name, text in raw.items():
            found = "".join(lines[n:n + text.count("\n") + 1])
            body = found.rstrip("\r\n")
            if body.replace("\r\n", "\n") == text:
                entry, size = _entry(name) + found[len(body):], text.count("\n") + 1
                break
        if _generated(entry) is None or _remark(lines, n + size):
            break
        result.append(entry)
        n += size
    return result + lines[n:]


def _run(section: list[str]) -> tuple[int, int]:
    """The generated list: entries right after the title, up to the first line of any other kind.

    Two blank lines under the title are the empty list, so nothing below them is generated.
    """
    first = next((n for n, line in enumerate(section) if line.strip()), len(section))
    n = first
    while first < 2 and n < len(section) and _generated(section[n]) is not None:
        if _remark(section, n + 1):
            break
        n += 1
    return first, n


def render(directory: Path, current: str | None) -> str:
    """Generated list for the folder, followed by the handwritten content of ``current``.

    Only the generated list right under the title is rewritten. Everything after
    the first handwritten line stays, even if it links to a receipt that left.
    """
    names = [path.name for path in receipts(directory)]
    text = current or ""
    bom = "\ufeff" if text.startswith("\ufeff") else ""
    text = text[len(bom):]
    newline = "\r\n" if text.partition("\n")[0].endswith("\r") else "\n"

    lines = re.findall(r"[^\n]*\n|[^\n]+", text)
    front = re.match(r"---\r?\n.*?\r?\n---(?:\r?\n|\Z)", text, re.S)
    first = len(re.findall(r"[^\n]+|\n\n", front[0])) if front else 0
    if front and not front[0].endswith("\n"):
        lines[first - 1] += newline

    def scan() -> list[bool]:
        return [True] * first + _opaque(lines[first:])

    opaque = scan()
    titles = [n for n, line in enumerate(lines) if not opaque[n] and line.rstrip() == TITLE]
    generic = [n for n, line in enumerate(lines) if not opaque[n] and line.rstrip().lower() == GENERIC_TITLE]
    if titles or generic:
        title = (titles or generic)[0]
        lines[title] = TITLE + newline
    else:  # Handwritten index without the generated title: it goes on top.
        title = first
        lines[title:title] = [TITLE + newline, newline]
    lines = _upgrade(lines, title, names)
    while (repaired := _repair(lines, opaque := scan(), title)) != lines:  # A leftover may hide another.
        lines = repaired

    end = _section_end(lines, opaque, title)
    before, section, rest = "".join(lines[:title]), lines[title + 1:end], "".join(lines[end:])
    start, stop = _run(section)
    notes = section[stop:]
    listed = {_listed(line, names) for line, hidden in zip(notes, opaque[title + 1 + stop:end], strict=True) if not hidden}
    listed -= {_generated(line) for line in section[start:stop]}  # The list never shrinks because of a remark below it.
    entries = [_entry(name) for name in names if name not in listed]
    head = bom + before + TITLE + newline * 2
    if not "".join(notes).strip():
        return head + newline.join(entries) + newline + (newline + rest if rest and entries else rest)
    if entries:
        below = [lines[title], *lines[title + 1 + stop:]]
        entry = _generated(notes[0]) is not None or _upgrade(below, 0, names) != below
        glued = start < stop or (ITEM.match(notes[0]) and not entry)  # Else it would join the list next time.
        return head + "".join(entry + newline for entry in entries) + ("" if glued else newline) + "".join(notes) + rest
    return head + newline + "".join(notes).lstrip("\r\n") + rest if start < stop else bom + before + "".join(lines[title:])


def update(root: Path, directory: Path) -> None:
    """Rewrite index.md only from the bytes just read, until it matches the folder.

    Each try takes memory/.mdd.lock, the lock of the Client, and pauses without it, so
    that its commands are not kept waiting. Editors take no lock: a concurrent write is
    detected and everything is read again. A few hundred microseconds remain between
    that check and the replacement: an edit saved right there is lost silently.
    An empty or incomplete index may be another program saving it: see Settling.
    """
    target = safe(root, directory / "index.md")
    state, cause, attempts, waits = Settling(), None, 0, 0
    while attempts < ATTEMPTS and waits < WAITS:
        if cause:
            time.sleep(TURN if isinstance(cause, Busy) else PAUSE)
        try:
            with exclusive(root, "mdd"):
                if _refresh(root, target, state):
                    return
            cause = None
        except Busy as exc:
            cause, waits = exc, waits + 1
            continue
        except (Changed, PermissionError) as exc:  # Windows denies access while another process holds the file.
            cause = exc
        attempts += 1
    raise ValueError(f"{target} is busy or kept changing: {cause or 'no stable result'}") from cause


def _refresh(root: Path, target: Path, state: Settling) -> bool:
    """One try: whether the index already matches the folder."""
    current, names = _read(target), [path.name for path in receipts(target.parent)]
    settled = state.settled(current, names)
    if not settled and not state.halves:
        raise Changed("empty or still being saved by another program")
    try:
        text = None if current is None else current.decode("utf-8")
    except UnicodeDecodeError as exc:
        if not settled:  # The cut may be in the middle of a character.
            raise Changed("still being saved by another program") from exc
        raise ValueError(f"{target} is not UTF-8 and was left untouched; save it as UTF-8") from exc
    kept = mend(text, names) if state.partial else text
    data = render(target.parent, kept).encode("utf-8")
    if data == current or (state.halves and data.rstrip() == current.rstrip()):
        return True  # Nothing to list, so nothing to lose if the rest is still coming.
    if not settled:
        raise Changed("incomplete or still being saved by another program")
    store(root, target, data.decode("utf-8"), lambda: _read(target) == current, tries=1)
    state.replaced(data)
    if blank(current):
        logger.warning("%s stayed empty and was rebuilt from the receipts; if it had notes, restore them", target)
    elif state.partial:
        logger.warning("%s %s", target, doubt(text, kept))
    return False


def _read(path: Path) -> bytes | None:
    try:
        return path.read_bytes()
    except FileNotFoundError:
        return None
