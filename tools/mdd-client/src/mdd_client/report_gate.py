"""Read-only gate against unfinished markers in closing reports (FEAT-041, REQ-146).

A report whose frontmatter status is a closing one must not carry ``[[PENDENTE`` or an
equivalent marker. Only an explicitly open status accepts the marker: a missing, invalid
or unknown status is reported and treated as closing, so a typo never opens the gate.

A marker quoted as code is a mention, not a pending item: inline code and closed fences are
ignored. Whatever is ambiguous stays visible to the gate: a stray backtick, an unclosed fence,
HTML comments and code made only by indentation.

Exit codes: 0 = no finding, 1 = marker in a closing report, 2 = read failure or nothing to check.
"""

from __future__ import annotations

import os
import re
import unicodedata
from pathlib import Path

from .core import indexer
from .storage import contained, is_link

SCHEMA = "mdd-report-gate/v1"
DEFAULT_TARGET = "memory/reports"

# Closed list. Compared without case and accents, with optional spaces, emphasis or Markdown escapes
# after the brackets: "[[Pendência", "[[ **TODO**" and "\[\[PENDENTE" are markers; "[[todos" is not.
# The words of ANYWHERE also count in any position between "[[" and "]]" on one line: "[[CI PENDENTE]]".
MARKERS = ("PENDENTE", "PENDENTES", "PENDENCIA", "PENDENCIAS", "PENDING", "TODO", "TBD", "FIXME",
           "PREENCHER", "A PREENCHER", "A DEFINIR")
ANYWHERE = ("PENDENTES", "PENDENTE", "PENDING")
CLOSED = {
    "ready-for-review", "ready-for-review-with-preservation", "ready-for-human-review", "ready-for-architect",
    "ready-for-architect-review", "recommend-approval", "reviewed", "approved", "waiting-human-check",
    "complete", "completed", "concluido", "concluida", "homologated", "homologado", "homologada", "archived",
}
OPEN = {"draft", "rascunho", "in-progress", "em-andamento", "em-execucao", "in-discussion", "wip", "blocked",
        "ready-for-intake"}

CLOSE = r"\\?\]\\?\]"
MARKER = re.compile(
    r"\\?\[\\?\[(?:[\s*_~]*(" + "|".join(m.replace(" ", r"\s+") for m in sorted(MARKERS, key=len, reverse=True))
    + r")(?![^\W_])"
    + rf"|(?:(?!{CLOSE}).)*?(?<![^\W_])(" + "|".join(ANYWHERE) + rf")(?![^\W_])(?=.*?{CLOSE}))", re.I)
QUOTE = re.compile(r"^(?:[ \t]{0,3}>[ \t]?)+")
ITEM = re.compile(r"^[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)+")
RULE = r"[-=*_][-=*_ \t]*$"  # Thematic break or the underline of a heading.
FENCE = re.compile(r"^([ \t]*)(`{3,}(?!.*`)|~{3,})")
BLOCK_START = re.compile(r"^[ \t]*(?:#{1,6}[ \t]|[-*+][ \t]|\d{1,9}[.)][ \t]|>|\||<|" + RULE + ")")
SINGLE_LINE = re.compile(r"^[ \t]*(?:#{1,6}[ \t]|" + RULE + ")")
CELL = re.compile(r"(?<!\\)\|")
CODE_TOKEN = re.compile(r"\\[\\`]|`+")


def normal_status(value: str) -> str:
    plain = unicodedata.normalize("NFD", value.strip().casefold())
    return re.sub(r"[\s_-]+", "-", "".join(ch for ch in plain if not unicodedata.combining(ch)))


def _closing_line(lines: list[str], start: int, fence: str, indent: int, quoted: bool) -> int | None:
    """Index of the line that closes the fence; None when it, or its list item or quote, ends first."""
    for number in range(start, len(lines)):
        quote = QUOTE.match(lines[number])
        if quoted and not quote:
            return None
        body = lines[number][quote.end():] if quoted else lines[number]
        if body.strip() and len(body) - len(body.lstrip()) < indent:
            return None
        run = body.strip()
        if len(run) >= len(fence) and set(run) == {fence[0]}:
            return number
    return None


def _without_spans(text: str) -> str:
    """Blank the inline code of one block, keeping its line breaks."""
    out, position = [], 0
    while token := CODE_TOKEN.search(text, position):
        out.append(text[position:token.end()])
        position = token.end()
        if token[0].startswith("\\"):
            continue
        close = next((m for m in re.finditer(r"`+", text[position:]) if len(m[0]) == len(token[0])), None)
        if close:
            out.append(re.sub(r"[^\n]", " ", text[position:position + close.start()]) + close[0])
            position += close.end()
    return "".join(out) + text[position:]


def _prose(text: str) -> str:
    """The same lines with fenced and inline code blanked."""
    lines = text.split("\n")
    out: list[str] = []
    block: list[str] = []

    def flush() -> None:
        if block:
            out.extend(_without_spans("\n".join(block)).split("\n"))
            block.clear()

    number = 0
    while number < len(lines):
        line = lines[number]
        quote = QUOTE.match(line)
        body = line[quote.end():] if quote else line
        item = ITEM.match(body)
        opening = FENCE.match(" " * item.end() + body[item.end():] if item else body)
        if opening:
            end = _closing_line(lines, number + 1, opening[2], len(opening[1]), bool(quote))
            if end is not None:
                flush()
                out.extend([""] * (end - number + 1))
                number = end + 1
                continue
        number += 1
        if not line.strip() or BLOCK_START.match(line):
            flush()
        if not line.strip():
            out.append(line)
        elif line.lstrip().startswith("|"):  # A table cell ends inline code.
            out.append("|".join(_without_spans(cell) for cell in CELL.split(line)))
        else:
            block.append(line)
            if SINGLE_LINE.match(line) or opening:
                flush()
    flush()
    return "\n".join(out)


def markers(content: str) -> list[dict]:
    """Unfinished markers outside code, with the 1-based line of the file. The frontmatter counts too."""
    # Accents are dropped one character at a time so that no line moves.
    content = unicodedata.normalize("NFC", content.removeprefix("\ufeff").replace("\r\n", "\n").replace("\r", "\n"))
    header = indexer.HEADER.match(content)
    split = header.end() if header else 0
    # Each frontmatter line is a value of its own: a backtick never pairs with another field.
    head = "\n".join(_without_spans(line) for line in content[:split].split("\n"))
    prose = head + _prose(content[split:])
    plain = "".join(unicodedata.normalize("NFD", ch)[0] for ch in prose)
    return [{"line": plain.count("\n", 0, match.start()) + 1,
             "marker": "[[" + " ".join(match[1].upper().split()) if match[1] else f"[[... {match[2].upper()}"}
            for match in MARKER.finditer(plain)]


def _status(content: str) -> tuple[str, str]:
    """Return (status, detail). Only the frontmatter counts: the body cannot declare a report open."""
    meta, _, has, errors = indexer.parse(content)
    if any(error in ("Duplicate field: status", "Unsupported value: status") for error in errors):
        return "", "invalid status in the frontmatter"
    if not has:
        return "", errors[0].lower() if errors else "no frontmatter"
    return (meta["status"], "") if meta.get("status", "").strip() else ("", "no status in the frontmatter")


def check(path: Path, repo: Path) -> dict:
    content = path.read_bytes().decode("utf-8")
    status, detail = _status(content)
    normal = normal_status(status)
    kind = "closed" if normal in CLOSED else "open" if normal in OPEN else "unknown"
    if status and kind == "unknown":
        detail = "status outside the known list"
    found = markers(content)
    state = ("open" if kind == "open" else "unfinished" if found else "ok" if kind == "closed" else "unknown-status")
    return {"path": path.relative_to(repo).as_posix(), "status": status, "status_kind": kind,
            "state": state, "markers": found, "detail": detail}


def _reports(repo: Path, folder: Path, read_errors: list[str]) -> list[Path]:
    """Every REP-*.md under the folder, archives included. A linked entry is an error, never a silent skip."""
    found = []

    def failed(error: OSError) -> None:
        read_errors.append(str(error))

    for directory, children, names in os.walk(folder, onerror=failed, followlinks=False):
        base = Path(directory)
        for name in sorted([*children, *names]):
            if is_link(base / name):
                read_errors.append(f"{(base / name).relative_to(repo).as_posix()}: link not followed")
        children[:] = sorted(child for child in children if not is_link(base / child))
        found += [contained(repo, base / name) for name in sorted(names)
                  if name.casefold().startswith("rep-") and name.casefold().endswith(".md") and not is_link(base / name)]
    return found


def gate(path: Path, targets: list[str] | None = None) -> dict:
    """Check the reports named by path or ID, or every REP-*.md of the folders given."""
    repo = path.resolve()
    read_errors: list[str] = []
    selected: list[Path] = []
    for target in targets or [DEFAULT_TARGET]:
        supplied = Path(target)
        try:
            if any(base.is_dir() for base in (repo / supplied, repo / "memory" / supplied)):
                reports = _reports(repo, indexer.resolve(repo, target, True), read_errors)
                if not reports:
                    read_errors.append(f"{target}: no REP-*.md to check")
                selected += reports
            else:
                selected.append(indexer.resolve(repo, target))
        except (OSError, ValueError) as exc:
            read_errors.append(f"{target}: {exc}")
    results = []
    for report in dict.fromkeys(selected):
        try:
            results.append(check(report, repo))
        except (OSError, UnicodeDecodeError) as exc:
            read_errors.append(f"{report.relative_to(repo).as_posix()}: {exc}")
    states = [item["state"] for item in results]
    return {"schema": SCHEMA, "reports": results, "checked": len(results),
            "errors": states.count("unfinished"), "warnings": states.count("unknown-status"),
            "open": states.count("open"), "read_errors": read_errors}


def exit_code(report: dict) -> int:
    return 2 if report["read_errors"] else 1 if report["errors"] else 0


def render(report: dict) -> list[str]:
    """Only what needs attention, plus the summary."""
    lines = []
    for item in report["reports"]:
        shown = item["status"] or "none"
        note = f" ({item['detail']})" if item["detail"] else ""
        if item["state"] == "unfinished":
            lines += [f"UNFINISHED {item['path']}:{found['line']} {found['marker']} status={shown}{note}"
                      for found in item["markers"]]
        elif item["state"] == "unknown-status":
            lines.append(f"WARNING    {item['path']} status={shown}{note}; no marker found")
        elif item["state"] == "open" and item["markers"]:
            lines.append(f"OPEN       {item['path']} status={shown}; markers to finish before closing: "
                         f"{len(item['markers'])}")
    lines += [f"READ ERROR {error}" for error in report["read_errors"]]
    lines.append(f"Report gate: {report['checked']} checked; unfinished: {report['errors']}; "
                 f"unknown status: {report['warnings']}; open: {report['open']}; "
                 f"read errors: {len(report['read_errors'])}")
    return lines
