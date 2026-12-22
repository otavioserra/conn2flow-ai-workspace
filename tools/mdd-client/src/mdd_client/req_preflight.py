"""Read-only preflight of the paths, links and routes cited by a REQ (FEAT-022, REQ-112).

Only declared roots are read. Paths that escape a root, or that cross a
symlink or junction, are reported as ``outside-roots`` (outside the declared roots; not read).
Exit codes: 0 = no confirmed error (or ``--warn-only``), 1 = confirmed error,
2 = read failure (never masked by ``--warn-only``).
"""

from __future__ import annotations

import difflib
import json
import os
import re
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from urllib.parse import unquote

from .core import indexer
from .storage import contained

SCHEMA = "mdd-req-preflight/v1"
ERROR_STATES = ("missing", "other-repo", "route-unmatched")
WARNING_STATES = ("ambiguous", "dynamic", "inconclusive", "outside-roots")
INFO_STATES = ("found", "planned-creation")
STATES = (*INFO_STATES, *ERROR_STATES, *WARNING_STATES)

EXTENSIONS = (
    "php", "js", "mjs", "cjs", "ts", "tsx", "json", "md", "py", "css", "html", "htm", "yml", "yaml",
    "sql", "sh", "ps1", "toml", "xml", "txt", "ini", "twig", "vue", "jsx", "scss", "lock",
)
# Index walk only (basename/suffix search and route registry): dependencies, generated
# mirrors, temporaries and backups. An explicit repo-relative path is still checked directly.
SKIP_DIRS = {"node_modules", "vendor", "__pycache__", "venv", "site-packages", "dev-environment", "temp", "backups",
             "build", "dist"}
# Dot folders are skipped except the agent kits, whose skills and rules REQs cite without the dot prefix.
KIT_DIRS = {".gemini", ".claude", ".github", ".codex", ".cursor"}
# Unambiguous first segments of absolute Unix system paths (e.g. /var/log/x.log, /opt/photon).
# Names that are also common site routes (home, users, media, run...) are deliberately excluded.
SYSTEM_DIRS = {"var", "opt", "etc", "usr", "tmp", "proc", "sbin"}
SLASH_COMMAND = re.compile(r"^/[A-Za-z][\w:-]*$")
LIST_ITEM = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?")
JOIN = re.compile(r"^\s*[,/]?\s*(?:(?:e|and|ou|or|\+|&)\s+)?$", re.I)
BOM = "\N{ZERO WIDTH NO-BREAK SPACE}"
CODE_SPAN = re.compile(r"(?<!`)`([^`\n]+)`(?!`)")
LINK = re.compile(r"(?<!!)\[[^\]\n]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
FENCE = re.compile(r"^\s*(```|~~~)")
HEADING = re.compile(r"^\s{0,3}(#{1,6})\s+(.*)$")
LINE_SUFFIX = re.compile(r":\d+(?:-\d+)?(?:\s*,\s*:?\d+(?:-\d+)?)*$")
DYNAMIC = re.compile(r"[<>{}*$%\[\]]|\.\.\.|\b(?:X{2,}|Y{2,}|N{3,})\b")
FILE_NAME = re.compile(r"^[\w@~+][\w@~+.-]*\.(?:" + "|".join(EXTENSIONS) + r")$", re.I)
PATH_TOKEN = re.compile(r"^[\w@~+.:/\\<>{}*$%\[\]?=&#-]+$")
ROUTE_VALUE = re.compile(r"^[\w.~/-]*[A-Za-z][\w.~/-]*$")
ID_PREFIX = re.compile(r"^([A-Za-z]+-\d+)(?=[-.])")
CREATION = re.compile(
    r"\b(?:criar|crie|cria|criado|criada|criados|criadas|cria[cç][aã]o|novo arquivo|nova p[aá]gina|nova rota|"
    r"novo m[oó]dulo|ser[aá] criad[oa]|a criar|create|creates|created|creating|new file|new route|to be created)\b",
    re.I,
)
NEGATED_CREATION = re.compile(r"\b(?:n[aã]o|nunca|never|do not|don't)\s+(?:\w+\s+)?cri", re.I)
REMOVAL = re.compile(
    r"\b(?:remov\w*|apag\w*|exclu\w*|vazamento|vaza\w*|res[ií]duos?|limp\w*|delet\w*|leak\w*|cleanup|clean up)\b", re.I
)


@dataclass
class Finding:
    line: int
    kind: str
    target: str
    state: str
    repo: str = ""
    resolved: list[str] = field(default_factory=list)
    detail: str = ""

    @property
    def severity(self) -> str:
        return "error" if self.state in ERROR_STATES else "warning" if self.state in WARNING_STATES else "ok"


def _is_link(path: Path) -> bool:
    return path.is_symlink() or bool(getattr(os.path, "isjunction", lambda _: False)(path))


class Root:
    """A declared, read-only root with a lazily built file and route index."""

    def __init__(self, name: str, path: Path):
        self.name = name
        self.path = path.resolve()
        self._files: list[str] | None = None
        self._routes: set[str] | None = None
        self.read_errors: list[str] = []

    def files(self) -> list[str]:
        if self._files is None:
            found = []

            def failed(error: OSError) -> None:
                self.read_errors.append(f"{self.name}: {error}")

            for directory, children, names in os.walk(self.path, onerror=failed, followlinks=False):
                base = Path(directory)
                children[:] = sorted(
                    child for child in children
                    if (not child.startswith(".") or child in KIT_DIRS) and child not in SKIP_DIRS
                    and not _is_link(base / child)
                )
                for name in sorted(names):
                    if not (base / name).is_symlink():
                        found.append((base / name).relative_to(self.path).as_posix())
            self._files = found
        return self._files

    def routes(self) -> set[str]:
        if self._routes is None:
            routes: set[str] = set()
            for relative in self.files():
                parts = relative.split("/")
                if not relative.endswith(".json") or not ({"modulos", "resources", "pages"} & set(parts[:-1])):
                    continue
                try:
                    data = json.loads((self.path / relative).read_bytes().decode("utf-8-sig"))
                except OSError as exc:
                    self.read_errors.append(f"{self.name}: {relative}: {exc}")
                    continue
                except ValueError:
                    continue
                routes.update(_route_values(data))
            self._routes = routes
        return self._routes

    def check(self, relative: str) -> tuple[str, list[str]]:
        """Return (state, matches) for a repo-relative path: exact, then suffix or basename match."""
        directory = relative.endswith("/")
        relative = relative.strip("/")
        candidate = self.path / relative
        try:
            contained(self.path, candidate)
        except ValueError:
            return "outside-roots", []
        if candidate.is_dir() if directory else candidate.exists():
            return "found", [relative]
        if directory:
            suffix = "/" + relative + "/"
            dirs = sorted({("/" + path)[1: ("/" + path).index(suffix) + len(suffix) - 1]
                           for path in self.files() if suffix in "/" + path})
            return ("found" if len(dirs) == 1 else "ambiguous" if dirs else "missing"), dirs
        key = relative.casefold()
        matches = [path for path in self.files() if path.casefold() == key or path.casefold().endswith("/" + key)]
        if len(matches) > 1 and all(path.split("/", 1)[0] in KIT_DIRS for path in matches) \
                and len({path.split("/", 1)[1].casefold() for path in matches}) == 1:
            return "found", matches  # the same skill/rule mirrored in several agent kits
        return ("found" if len(matches) == 1 else "ambiguous" if matches else "missing"), matches

    def similar(self, relative: str) -> list[str]:
        """Files sharing the ID prefix (BL-058-...), or the only file with the same basename.

        Test fixtures are never suggested, and a generic basename (SKILL.md, index.md) found
        more than once gives no hint.
        """
        name = relative.strip("/").rsplit("/", 1)[-1].casefold()
        prefix = ID_PREFIX.match(name)
        same, related = [], []
        for path in self.files():
            if "fixtures" in path.split("/")[:-1]:
                continue
            base = path.rsplit("/", 1)[-1].casefold()
            if base == name:
                same.append(path)
            elif prefix and base.startswith(prefix[1].casefold() + "-"):
                related.append(path)
        return (related + (same if len(same) == 1 else []))[:3]


def _route_values(data) -> set[str]:
    values: set[str] = set()
    stack = [data]
    while stack:
        item = stack.pop()
        if isinstance(item, dict):
            for key, value in item.items():
                if key == "path" and isinstance(value, str) and ROUTE_VALUE.match(value):
                    values.add(_normal_route(value))
                elif isinstance(value, (dict, list)):
                    stack.append(value)
        elif isinstance(item, list):
            stack.extend(item)
    values.discard("")
    return values


def _normal_route(route: str) -> str:
    return re.split(r"[?#]", route, maxsplit=1)[0].strip("/").casefold()


def _references(text: str):
    """Yield (line, kind, token, context) for unambiguous references outside fenced code.

    context is "creation" only for the first reference after a (non-negated) creation verb,
    or the first reference of a list item under an H2+ creation heading, plus references
    joined to it by "e/and/ou/or/,". Other references get "removal" (line context) or "".

    Known limit (heuristic): the first target after the verb counts as created even when it
    sits in parentheses or is only context ("Criar teste (ver `x.php`)"), and so does the first
    target of every list item under an H2+ creation heading. Such a target is never reported
    as missing; cite existing context files before the verb or outside those list items.
    """
    in_fence = False
    heading = ""
    lines = text.splitlines()
    start = 0
    if lines and lines[0].lstrip(BOM).strip() == "---":
        for number in range(1, len(lines)):
            if lines[number].strip() == "---":
                start = number + 1
                break
    for number, line in enumerate(lines[start:], start + 1):
        if FENCE.match(line):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        title = HEADING.match(line)
        if title:
            heading = title[2] if len(title[1]) > 1 else ""  # the H1 title does not mark the whole REQ
        # Cited names (e.g. leak.php) are not context; masking keeps character positions.
        prose = LINK.sub(lambda m: " " * len(m[0]), CODE_SPAN.sub(lambda m: " " * len(m[0]), line))
        refs = [(match.start(), match.end(), "link", match[1]) for match in LINK.finditer(line)]
        for match in CODE_SPAN.finditer(line):
            token = match[1].strip()
            if not token or any(ch.isspace() for ch in token) or "://" in token or not PATH_TOKEN.match(token):
                continue
            if token.startswith("/") and not token.startswith("//") and re.search(r"[A-Za-z]", token):
                refs.append((match.start(), match.end(), "route", token))
            elif not token.startswith("/") and ("/" in token or "\\" in token
                                                or FILE_NAME.match(LINE_SUFFIX.sub("", token.split("#", 1)[0]))):
                refs.append((match.start(), match.end(), "path", token))
        refs.sort()
        anchors = [] if NEGATED_CREATION.search(prose) else [verb.end() for verb in CREATION.finditer(prose)]
        item = LIST_ITEM.match(line) if heading and CREATION.search(heading) else None
        if item:
            anchors.append(item.end())
        created: set[int] = set()
        for anchor in anchors:
            previous = None
            for index, (begin, end, _, _) in enumerate(refs):
                if begin < anchor:
                    continue
                if previous is not None and not JOIN.match(line[previous:begin]):
                    break
                created.add(index)
                previous = end
        other = "removal" if REMOVAL.search(prose) else ""
        for index, (_, _, kind, token) in enumerate(refs):
            yield number, kind, token, "creation" if index in created else other


def _parse_roots(path: Path, roots: list[str] | None, target: str | None, req_meta: dict) -> tuple[list[Root], Root]:
    declared = [Root(path.resolve().name, path)]
    for item in roots or []:
        name, separator, value = item.partition("=")
        if not separator or not name.strip() or not value.strip():
            raise ValueError(f"Invalid --root (expected NAME=PATH): {item}")
        declared.append(Root(name.strip(), Path(value.strip())))
    names = [root.name.casefold() for root in declared]
    if len(set(names)) != len(names):
        raise ValueError("Root names must be unique")
    for root in declared:
        if not root.path.is_dir():
            raise OSError(f"Root not found or not a directory: {root.name}={root.path}")
    wanted = (target or req_meta.get("target_repo") or "").casefold()
    primary = next((root for root in declared if root.name.casefold() == wanted), None)
    if primary is None:
        if target:
            raise ValueError(f"--target does not name a declared root: {target}")
        primary = declared[0]
    return declared, primary


def _owner(roots: list[Root], absolute: Path) -> Root | None:
    for root in roots:
        if Path(os.path.abspath(absolute)).is_relative_to(root.path):
            return root
    return None


def _unresolved(context: str, relative: str, batch: str, owner: Root, detail: str) -> tuple:
    stem = relative.strip("/").rsplit("/", 1)[-1].rsplit(".", 1)[0].casefold()
    if context == "creation":
        return "planned-creation", owner.name, [], "declared as created by the REQ"
    if batch and stem == batch.casefold():
        return "planned-creation", owner.name, [], "batch receipt of this REQ (frontmatter batch)"
    if context == "removal":
        return "inconclusive", owner.name, [], "removal/leak context; absence may be expected"
    similar = owner.similar(relative) if relative.strip("/") else []
    return "missing", owner.name, [], detail + (f"; similar: {', '.join(similar)}" if similar else "")


def _classify_path(token: str, kind: str, context: str, roots: list[Root], primary: Root,
                   req_dir: Path, batch: str) -> tuple:
    if kind == "path":  # x.json#L3 and x.php:10-20 are checked without the anchor or line suffix
        clean = LINE_SUFFIX.sub("", token.split("#", 1)[0]).replace("\\", "/")
    else:
        clean = re.split(r"[?#]", token, maxsplit=1)[0]
    if re.search(r"%[0-9A-Fa-f]{2}", clean):
        clean = unquote(clean)
    if not clean:
        return ()
    if kind == "link" and re.match(r"^[a-z][a-z0-9+.-]*:", clean, re.I) and not re.match(r"^[A-Za-z]:[/\\]", clean):
        return ()
    if DYNAMIC.search(clean):
        return "dynamic", "", [], "placeholder or wildcard; not checked"
    supplied = Path(clean)
    first = clean.replace("\\", "/").split("/", 1)[0].casefold()
    named = next((root for root in roots if root is not primary and root.name.casefold() == first), None)
    if kind == "path" and named and "/" in clean.strip("/"):
        # "conn2flow-site/memory/x.md": an explicit reference to another declared root.
        relative = clean.replace("\\", "/").split("/", 1)[1]
        state, matches = named.check(relative)
        if state == "found":
            return "found", named.name, matches, "explicit reference to another declared root"
        if state != "missing":
            return state, named.name, matches[:5], ""
        return _unresolved(context, relative, batch, named, f"not found in {named.name}")
    if supplied.is_absolute() or kind == "link" or ".." in supplied.parts:
        base = req_dir if kind == "link" else primary.path
        absolute = Path(os.path.abspath(supplied if supplied.is_absolute() else base / supplied))
        owner = _owner(roots, absolute)
        if owner is None:
            return "outside-roots", "", [], "outside the declared roots; not read"
        relative = absolute.relative_to(owner.path).as_posix()
        if relative in ("", "."):
            return "found", owner.name, ["."], ""
        try:
            contained(owner.path, owner.path / relative)
        except ValueError:
            return "outside-roots", owner.name, [], "outside the declared roots (link or escape); not read"
        candidate = owner.path / relative
        if candidate.is_dir() if clean.endswith("/") else candidate.exists():
            return "found", owner.name, [relative], ""
        return _unresolved(context, relative, batch, owner, f"not found in {owner.name}")
    state, matches = primary.check(clean)
    if not clean.endswith("/") and not FILE_NAME.match(clean.rsplit("/", 1)[-1]) and state != "found":
        return ()  # e.g. branch names or "S-CSRF-002/003": only an unambiguous file or folder/ is reported
    if state == "found":
        return state, primary.name, matches, ""
    if state == "ambiguous":
        return state, primary.name, matches[:5], f"{len(matches)} matches; cite a longer path"
    if state == "outside-roots":
        return state, primary.name, [], "outside the declared roots (link or escape); not read"
    for other in roots:
        if other is primary:
            continue
        other_state, other_matches = other.check(clean)
        if other_state in ("found", "ambiguous"):
            return "other-repo", other.name, other_matches[:5], f"not in {primary.name}; found in {other.name}"
    return _unresolved(context, clean, batch, primary, f"not found in {primary.name}")


def _classify_route(token: str, context: str, roots: list[Root], primary: Root) -> tuple:
    if DYNAMIC.search(token):
        return "dynamic", "", [], "placeholder or wildcard; not checked"
    route = _normal_route(token)
    if not route:
        return ()
    registry = primary.routes()
    if route in registry:
        return "found", primary.name, [route + "/"], ""
    for other in roots:
        if other is not primary and route in other.routes():
            return "other-repo", other.name, [route + "/"], f"route registered in {other.name}, not in {primary.name}"
    if route.split("/", 1)[0] in SYSTEM_DIRS:
        return "outside-roots", "", [], "absolute system path, outside the declared roots; not read"
    if not registry:
        return "inconclusive", primary.name, [], f"no route registry (resources/modules JSON) in {primary.name}"
    if context == "creation":
        return "planned-creation", primary.name, [], "declared as created by the REQ"
    near = difflib.get_close_matches(route, sorted(registry), n=3, cutoff=0.75)
    if near:
        return "route-unmatched", primary.name, [], "similar: " + ", ".join(r + "/" for r in near)
    if SLASH_COMMAND.match(token):
        # Only after other roots and similar routes: real one-segment routes are common.
        return "inconclusive", primary.name, [], "slash command or single segment without trailing /; no similar route"
    return "route-unmatched", primary.name, [], "no matching path in resources/modules"


def preflight(path: Path, req: str, roots: list[str] | None = None, target: str | None = None) -> dict:
    """Check every unambiguous reference of a REQ. Raises OSError/ValueError on read failure."""
    started = time.perf_counter()
    repo = path.resolve()
    req_path = indexer.resolve(repo, req)
    text = req_path.read_bytes().decode("utf-8")
    meta = indexer.metadata(req_path, repo, text)
    declared, primary = _parse_roots(repo, roots, target, meta)
    batch = meta.get("batch", "")
    findings: list[Finding] = []
    for line, kind, token, context in _references(text):
        result = (_classify_route(token, context, declared, primary) if kind == "route"
                  else _classify_path(token, kind, context, declared, primary, req_path.parent, batch))
        if result:
            state, repo_name, resolved, detail = result
            findings.append(Finding(line, kind, token, state, repo_name, list(resolved), detail))
    read_errors = [error for root in declared for error in root.read_errors]
    totals = {state: sum(1 for item in findings if item.state == state) for state in STATES}
    return {
        "schema": SCHEMA,
        "req": meta.get("id", req_path.stem),
        "req_path": req_path.relative_to(repo).as_posix(),
        "target_root": primary.name,
        "roots": {root.name: str(root.path) for root in declared},
        "findings": [asdict(item) | {"severity": item.severity} for item in findings],
        "totals": totals,
        "errors": sum(totals[state] for state in ERROR_STATES),
        "warnings": sum(totals[state] for state in WARNING_STATES),
        "read_errors": read_errors,
        "duration_ms": round((time.perf_counter() - started) * 1000, 1),
    }


def exit_code(report: dict, warn_only: bool = False) -> int:
    if report["read_errors"]:
        return 2
    return 0 if warn_only or not report["errors"] else 1


def render(report: dict) -> list[str]:
    lines = [f"Preflight {report['req']} ({report['req_path']}) target={report['target_root']} "
             f"roots={', '.join(report['roots'])}"]
    for item in report["findings"]:
        where = f" [{item['repo']}]" if item["repo"] else ""
        shown = LINE_SUFFIX.sub("", item["target"]).strip("/")
        extra = f" -> {', '.join(item['resolved'])}" if item["resolved"] and item["resolved"] != [shown] else ""
        note = f" ({item['detail']})" if item["detail"] else ""
        lines.append(f"  L{item['line']:<4} {item['state']:<16} {item['kind']:<5} {item['target']}{where}{extra}{note}")
    counts = ", ".join(f"{state}: {count}" for state, count in report["totals"].items() if count)
    lines.append(f"Summary: {counts or 'no references'}; errors: {report['errors']}; warnings: {report['warnings']}; "
                 f"read errors: {len(report['read_errors'])}; {report['duration_ms']} ms")
    lines.extend(f"  READ ERROR {error}" for error in report["read_errors"])
    return lines
