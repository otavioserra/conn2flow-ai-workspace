"""CR-003: what `mdd compact` may take out of the active memory.

Only documents with a recorded homologation and nothing open are eligible; age
never qualifies one, and every doubt protects. The code reads the mark, it
cannot tell who wrote it: homologation stays a human act.

The text is not searched for known contradictions. It works the other way: a
sentence about homologation must have one of the few affirmative forms in
``AFFIRMED``, a history title one of the forms in ``PAST``; anything else
protects. ``UNFINISHED`` is a complement and can never be complete.
"""

import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import unquote

from .core.indexer import HEADER, metadata, parse
from .core.receipts import HEADING, UNDERLINE, _opaque

HOMOLOGATED = {"homologated", "homologado", "homologada"}
# DECISION-LOG: an approved decision still rules, so its row stays; these states say it no longer applies.
IN_FORCE = {"approved", "aprovado", "aprovada", "accepted", "aceito", "aceita"}
DECIDED = HOMOLOGATED | {"superseded", "substituida", "rejected", "rejeitada", "revoked", "revogada"}
HISTORIES = {"VALIDATION-CHECKLIST.md", "DECISION-LOG.md", "BATCH-INDEX.md"}
_BLANK = r"[^\S\n]|[\u200b-\u200d\u2060\ufeff]"
_ITEM = r"^(?:[^\S\n]|[-*+>|_~`\u2022\u00b7]|<!--|[A-Za-z0-9]{1,3}[.)])*"
OPEN = re.compile(
    rf"\\?\[(?:{_BLANK})+\\?\]|{_ITEM}\[[~/!?>-]?\](?!\()|\|[^\S\n]*[*_~`]*\[\][^\S\n]*(?=\||$)"
    r"|[\u2610\u2b1c\u25a1\u25a2\u25fb\u25fd\U0001f532]|<input\b(?=[^>]*checkbox)(?![^>]*\bchecked\b)[^>]*>", re.M | re.I
)
CONTROL = re.compile(r"[\x00-\x08\x0e-\x1b\x7f]")
_STATE = r"(?:status|estado|situa[cç][aã]o|state)"
STATUS = re.compile(rf"^[\s*+_`-]*{_STATE}[*_`]*\s*:[*_\s]*(\S.*)$", re.I)
SAID_STATE = re.compile(rf"\b{_STATE}\b([^:=|.]{{0,30}})[:=]\s*(.*)$", re.I)
_DATE = (r"(?:\d{4}-\d\d-\d\d|\d{1,2}/\d{1,2}(?:/\d{2,4})?|\d{1,2}(?:o)? (?i:de) (?i:[a-z]{3,9})(?: (?i:de) \d{4})?"
         r"|[A-Z][a-z]{2,8} \d{1,2},? \d{4})")
# A capitalized word that is no name, as in "Nunca homologou" or in a sentence all in capitals.
_WORD = (r"(?!(?i:ninguem|nobody|none|engano|enquanto|mistake|erro|error|nao|not|nunca|never|jamais|quase|almost|ainda|still|yet|se|if|quem|who"
         r"|quando|when|so|somente|apenas|only|talvez|maybe|nem|nor|ja|sera|parte|part|parcial\w*|partial\w*|em|on|in|com|with|sem|without|mas|but"
         r"|homolog\w*|foi|was|is|esta)\b)[A-Z][A-Za-z']+")
_NAME = rf"(?:(?i:o|the) )?{_WORD}(?: (?:(?:d[aeo]s?|e) )?{_WORD}){{0,4}}(?:, Engenheiro Chefe,?| \(Engenheiro Chefe\))?"
_ID = r"[A-Za-z]{2,8}-\d+"
_WHO = (rf"(?:(?i:o|a|os|as|este|esta|the|this) )?(?:(?i:lotes?|batch(?:es)?|requisicao|requisicoes|request|relatorio|report|documento|document"
        rf"|frente|entrega|onda|{_ID})(?: | ?/ ?|, ?))*")
_CLEAN = r"(?:(?i:sem (?:ressalvas?|pendencias?)|without (?:remarks|reservations)))"
_TAIL = rf"(?: {_CLEAN})?(?:(?P<by> (?i:por|pelo|by) {_NAME})?(?: {_CLEAN})?(?P<on>,? (?i:em|on|in) {_DATE})?)"
_WHEN = r"(?i:aprovada|concedida|registrada|formalizada|confirmada|granted|approved|recorded|confirmed)"
AFFIRMED = [re.compile(form) for form in (
    rf"{_WHO}(?:(?i:foi|foram|esta|is|was|has been) )?(?i:homologad[oa]s?|homologated){_TAIL}",
    rf"(?P<by>{_NAME}) (?i:homologou|homologated)(?: (?i:o|a|os|as|este|esta|the|this))?(?: {_WHO.rstrip('*')}*)?(?: ?{_CLEAN})?(?P<on>,? ?(?i:em|on|in) {_DATE})?",
    rf"(?:(?i:revisao (?:do|pelo) macro-arquiteto e) )?(?i:homologacao(?: humana)?|(?:human )?homologation)(?: (?i:de|do|by) {_NAME})?(?: (?i:foi|was))? {_WHEN}{_TAIL}",
    rf"(?i:homologacao(?: humana)?|(?:human )?homologation)(?P<by> (?i:de|do|by) {_NAME})?(?P<on>,? (?:(?i:em|on|in)|-) {_DATE})",
    rf"(?P<by>(?i:homologated_by|homologad[oa]_por): {_NAME})",
    rf"(?P<on>(?i:homologated_(?:at|on)|homologad[oa]_em): {_DATE})",
    r"(?i:homologated|homologad[oa]): (?i:true|sim|yes)",
)]
MENTION = re.compile(r"homolog|human approval|aprovacao humana|\bsign-?off", re.I)
TITLE = re.compile(rf"(?i:homologacao(?: humana)?|(?:human )?homologation)(?: (?i:de|do|by) {_NAME})?(?: ?[-:\u00b7(]? ?{_DATE}\)?)?")
NOTHING = re.compile(r"\b(?:sem|nenhuma?|no|without)(?: (?:open|human[ao]?|pending))? (?:pendencias?|pending (?:items?|work)|open items?)\b", re.I)
EMPTY = re.compile(r"(?:nenhuma?|none|nada|nao ha|-|n/a)", re.I)
UNFINISHED = re.compile(
    r"\b(?:aguard\w*|await\w*|pend(?:ente|encia|ing)\w*|falta(?:m|ndo)?|reab(?:ert|r)\w*|re-?open\w*|devolvid\w*|revog\w*|revok\w*|desfeit\w*"
    r"|anulad\w*|em aberto|(?:validacao|aprovacao|revisao) humana:? nao)\b", re.I
)
# Word that names the counterpart; ids linked in the body count as well (see Guard).
RELATED = re.compile(
    r"^[>*+\-_` \t]*(?:batch(?:es)?|lotes?|requests?|reqs?|requisi[çc](?:[ãa]o|[õo]es))(?:[ _]id)?[*_` \t]*:(.*)$", re.M | re.I)
KINDS = {"reqs": "req", "requisicao": "req", "requisicoes": "req", "request": "req", "requests": "req",
         "batches": "batch", "lote": "batch", "lotes": "batch"}
CITED = re.compile(r"(?<![a-z])(?:(reqs?|requests?|requisic(?:ao|oes)|batch(?:es)?|lotes?)[\s_-]*|([a-z]{2,8})-)(\d+)|(?<!\w)(\d+)(?!\w|/\d)")
RANGE = {"-": 200, "a": 10000, "ate": 10000, "to": 10000, "through": 10000, "..": 10000, "...": 10000, "->": 10000, "\u2192": 10000}
LIST = {",", "/", "e", "and", ", e", ", and", "+", "&"}
_PIECE = (rf"(?:(?i:anterior(?:es)?|previous)(?: (?i:a|as|to|da) (?i:ondas?|the wave))?|(?i:em |de |on |in )?{_DATE}|(?:(?i:de) )?\d{{4}}|{_ID}"
          rf"|(?i:de )?(?i:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)"
          rf"|(?i:homologad[oa]s?|encerrad[oa]s?|arquivad[oa]s?)|(?i:por|by) {_NAME})")
_PIECES = rf"{_PIECE}(?:(?: ?[-/\u00b7,:|] ?| ){_PIECE})*"
PAST = re.compile(rf"(?i:historico|history|homologad[oa]s|encerrad[oa]s|arquivad[oa]s|archived)(?:(?: ?[-/\u00b7,:|] ?| ){_PIECES})?")
NEUTRAL = re.compile(_PIECES)
ACTIVE = re.compile(
    r"active|ponteiro ativo|requisicao ativa|onda ativa|lote ativo|lote relacionado|lote atual|lote anterior|\bcurrent\b"
    r"|em execucao|em andamento|em curso|in progress|aguard|pendent|await|pending|\bfila\b|queue|proxim|\bnext\b|reab(?:ert|r)|reopen|\bfalta"
)
TARGET = re.compile(r"\]\(\s*(?:<([^>\n]+)>|([^)\s]+))|^[^\S\n]*\[[^\]\n]+\]:[^\S\n]*(?:<([^>\n]+)>|(\S+))", re.M)
DEFINITION = re.compile(r"\s*\[[^\]\n]+\]:")


def _clean(text: str) -> str:
    """One kind of line break and hyphen, no accents: the forms below are written once."""
    text = re.sub(r"\r\n?|[\x0b\x0c\x1c-\x1e\x85\u2028\u2029]", "\n", text)
    text = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c))
    return re.sub(r"[\u2010-\u2015\u2212]", "-", text)


def _bare(text: str) -> str:
    """Words only: no emphasis, link targets or repeated blanks."""
    text = re.sub(r"!?\[([^\[\]\n]*)\]\([^)\n]*\)", r"\1 ", text)
    return " ".join(re.sub(r"[*`]|(?<!\w)_|_(?!\w)", "", text).split())


def plain(text: str) -> str:
    """Lower case without accents, emphasis or line wrapping."""
    return " ".join(re.sub(r"[*`]|(?<!\w)_|_(?!\w)", "", _clean(text)).split()).casefold()


@dataclass
class Sentence:
    text: str
    level: int = 0  # Heading level.
    row: bool = False
    hidden: bool = False  # Code, comment or quotation: it can protect, never affirm.


def sentences(text: str) -> list[Sentence]:
    """Sentences, titles, table cells and metadata fields, with wrapped lines joined."""
    text, result, wrapped = _clean(text), [], None
    front = HEADER.match(text)
    if front:
        result = [Sentence(re.sub(r"^([\w-]+): *[\"']?(.*?)[\"']?$", r"\1: \2", _bare(line))) for line in front[1].split("\n")]
        text = text[front.end():]
    lines = _lines(text)
    headings, opaque = _headings(lines), _opaque(lines)
    blocks: list[Sentence] = []
    for n, line in enumerate(lines):
        bare = line.strip()
        row, quote = bare.startswith("|"), bare.startswith(">")
        content = _bare(re.sub(r"^(?:[\s>]|[-*+](?=\s)|\d+[.)](?=\s)|\[[xX]\]\s|#{1,6}(?=\s)|<!--)+|-->\s*$", "", line))
        if n in headings or row or not content:
            wrapped = None
        if not content or (n - 1 in headings and UNDERLINE.fullmatch(line.rstrip("\n"))):
            continue
        if wrapped and not re.match(r"(?:>|(?:[-*+]|\d+[.)])(?:\s|$))", bare):
            wrapped.text += " " + content
            continue
        blocks.append(Sentence(content, headings.get(n, 0), row, opaque[n] or quote))
        wrapped = None if n in headings or row else blocks[-1]
    for block in blocks:
        for part in re.split(r"(?<=[.;!?])\s+" + (r"|\s*\|\s*" if block.row else ""), block.text):
            if part := part.strip(" .;!"):
                result.append(Sentence(part, block.level, block.row, block.hidden))
    return result


def affirmed(text: str) -> bool | None:
    """True: homologated by someone or on a date. False: affirmative, but says neither. None: anything else."""
    text = re.sub(r"^(?i:status|estado|situacao|homologacao(?: humana)?|homologation): (?=\S)", "", text)
    for form in AFFIRMED:
        if match := form.fullmatch(text):
            return any(match.groupdict().get(part) for part in ("by", "on"))
    return None


def cited(text: str) -> set[tuple[str, int]]:
    """Document numbers mentioned in a text, with lists and ranges such as "REQ-126 a 129" or "REQ-1 a REQ-3"."""
    result = set()
    # A second reading without link targets keeps "[REQ-1](req-001.md) a [REQ-3](req-003.md)" together.
    for reading in {plain(text), plain(_bare(_clean(text)))}:
        kind, last, end = "", 0, -1
        for match in CITED.finditer(reading):
            glue = " ".join(reading[end:match.start()].split()) if end >= 0 else ""
            named, value = match[1] or match[2], int(match[3] or match[4])
            if named:
                named = KINDS.get(named, named)
            elif glue not in RANGE and glue not in LIST:
                end = -1
                continue
            if glue in RANGE and named in {None, kind} and last < value <= last + RANGE[glue]:
                result |= {(kind, n) for n in range(last, value)}
            kind, last, end = named or kind, value, match.end()
            result.add((kind, value))
    return result


def _lines(text: str) -> list[str]:
    return re.findall(r"[^\n]*\n|[^\n]+", text)


def _headings(lines: list[str]) -> dict[int, int]:
    """Line number and level of each heading outside code and comments."""
    front = HEADER.match("".join(lines))
    skip = len(_lines(front[0])) if front else 0
    hidden, result = _opaque(lines[skip:]), {}
    for n, line in enumerate(lines):
        if n < skip or hidden[n - skip]:
            continue
        if HEADING.match(line):
            result[n] = len(line.lstrip()) - len(line.lstrip().lstrip("#"))
        elif n + 1 < len(lines) and re.match(r" {0,3}[^\s>|*+-]", line) and UNDERLINE.fullmatch(lines[n + 1].rstrip()):
            result[n] = 1 if "=" in lines[n + 1] else 2
    return result


def active_text(text: str) -> str:
    """CURRENT without the parts plainly marked as history.

    Only a title made of a history marker, dates, numbers and names closes a
    section. The title of the file never does, and a subsection stays closed
    only when its own title says nothing else.
    """
    lines = _lines(text)
    headings, stack, result = _headings(lines), [(0, False)], []
    blocks: list[list[int]] = []
    for n, line in enumerate(lines):
        if n and line.strip() and blocks and n not in headings and n - 1 not in headings and lines[n - 1].strip() \
                and not re.match(r"\s*(?:[-*+]|\d+[.)])\s", line):
            blocks[-1].append(n)
        else:
            blocks.append([n])
    awake: int | None = None  # Indentation of the active item whose children are being read.
    for block in blocks:
        content = "".join(lines[n] for n in block)
        if not content.strip():
            continue
        if (n := block[0]) in headings:
            while stack[-1][0] >= headings[n]:
                stack.pop()
            title = _bare(_clean(content)).strip("# :.")
            past = headings[n] > 1 and bool(PAST.fullmatch(title) or stack[-1][1] and NEUTRAL.fullmatch(title))
            stack.append((headings[n], past))
            awake = None
        indent = len(content.expandtabs(4)) - len(content.expandtabs(4).lstrip())
        if awake is None or indent <= awake:
            awake = indent if ACTIVE.search(plain(content)) else None
        # A link definition serves the whole file, wherever it was written.
        if awake is not None or not stack[-1][1] or DEFINITION.match(content):
            result.append(content)
    return "".join(result)


def related(text: str) -> set[tuple[str, int]]:
    """REQ/BATCH named by the document as its counterpart: metadata, labelled lines and links in the body."""
    front = HEADER.match(text)
    values = [line.partition(":")[2] for line in front[1].splitlines() if not re.match(r"(?i)id:|title|summary", line)] if front else []
    values += RELATED.findall(text) + [Path(unquote(target)).name for target in _targets(text)]
    return {key for value in values for key in cited(value) if key[0] in {"req", "batch"}}


def _targets(text: str) -> list[str]:
    return [next(filter(None, groups)) for groups in TARGET.findall(text)]


@dataclass
class Document:
    path: Path
    text: str | None  # None: not UTF-8.
    meta: dict[str, str] = field(default_factory=dict)
    ids: set[tuple[str, int]] = field(default_factory=set)
    related: set[tuple[str, int]] = field(default_factory=set)


def load(root: Path, path: Path) -> Document:
    try:
        text = path.read_bytes().decode("utf-8")
    except UnicodeDecodeError:
        return Document(path, None)
    if path.suffix.lower() != ".md":
        return Document(path, text)
    meta = metadata(path, root, text)
    prefix = re.match(r"[A-Za-z]+[-_ ]\d+", path.stem)
    return Document(path, text, meta, cited(prefix[0] if prefix else "") | cited(meta["id"]), related(text))


def _states(text: str, parts: list[Sentence]) -> str | None:
    """A state other than HOMOLOGATED said anywhere: metadata, text, table, code or comment."""
    lines = _clean(text).split("\n")
    column: list[int] = []
    wrapped = [found[2] for part in parts if (found := SAID_STATE.search(part.text))]
    for n, line in enumerate(lines):
        if line.strip().startswith("|"):
            cells = [_bare(cell) for cell in re.split(r"(?<!\\)\|", line.strip().strip("|"))]
            labels = [i for i, cell in enumerate(cells) if re.fullmatch(rf"{_STATE}(?: \w+)?:?", cell, re.I)]
            if n + 1 < len(lines) and re.fullmatch(r"[\s|:-]*-[\s|:-]*", lines[n + 1]) and "|" in lines[n + 1]:
                column = labels
                values = [cells[1]] if labels == [0] and len(cells) == 2 else []
            elif re.fullmatch(r"[\s|:-]*", line):
                continue
            else:
                values = [cells[i] for i in column if i < len(cells)] + [cells[i + 1] for i in labels if i + 1 < len(cells)]
        else:
            column = []
            found = SAID_STATE.search(_bare(line))
            values = [found[2]] if found and found[2] else []
        wrapped += values
    for value in wrapped:
        value = value.strip(" .;\"'")
        if value.casefold() not in HOMOLOGATED and not affirmed(value):
            return value or "empty state"
    return None


def pending(text: str) -> str | None:
    """Why this text cannot be called homologated, or None."""
    if CONTROL.search(text):
        return "has control characters"
    if OPEN.search(_clean(text)):
        return "has an open checkbox"
    parts = sentences(text)
    if (state := _states(text, parts)) is not None:
        return f"another state is recorded: {state[:60]!r}"
    for n, part in enumerate(parts):
        following = parts[n + 1] if n + 1 < len(parts) else None
        if part.level and TITLE.fullmatch(part.text):
            if not (following and not following.hidden and not following.level and affirmed(following.text)):
                return f"section {part.text[:60]!r} does not confirm the homologation"
        elif part.level and re.fullmatch(rf"{_STATE}(?: [^:]{{1,30}})?", part.text, re.I):
            if not (following and (following.text.casefold() in HOMOLOGATED or affirmed(following.text))):
                return f"section {part.text[:60]!r} records another state"
        elif MENTION.search(part.text):
            if affirmed(part.text) is None:
                return f"text about homologation is not a plain confirmation: {part.text[:80]!r}"
        elif found := UNFINISHED.search(NOTHING.sub("", part.text)):
            if not (part.level and part.text.casefold() in {"pendencias", "pending items"} and following and EMPTY.fullmatch(following.text)):
                return f"text says something is unfinished: {found[0]!r}"
    return None


def verdict(document: Document) -> str | None:
    """Reason to keep the document, from its own content; None when homologated."""
    if document.path.suffix.lower() != ".md":
        return "not Markdown: a homologation cannot be recorded in it"
    if document.text is None:
        return "not UTF-8"
    parsed, body, _, errors = parse(document.text)
    if errors:
        return "ambiguous frontmatter: " + "; ".join(errors)
    states = [value for key, value in parsed.items() if key.casefold() == "status"] or _own_status(body)
    if not states:
        return "no status"
    for state in states:
        if plain(state).strip(" .\"'") not in HOMOLOGATED:
            return f"status {state.strip()!r} is not HOMOLOGATED"
    return pending(document.text)


def _own_status(body: str) -> list[str]:
    """Status lines of the document itself: before its first section, outside code, comments and quotations."""
    lines = _lines(body)
    headings, hidden, result = _headings(lines), _opaque(lines), []
    for n, line in enumerate(lines):
        if headings.get(n, 0) > 1 or n in headings and any(m < n for m in headings):
            break
        if not hidden[n] and (match := STATUS.match(line.rstrip("\r\n"))):
            result.append(match[1])
    return result


class Guard:
    """Reasons that depend on the rest of the memory: CURRENT, counterparts and open checklists."""

    def __init__(self, root: Path, paths: list[Path]):
        self.root, self.memory = root, root / "memory"
        self.documents = {path: load(root, path) for path in paths}
        self.reasons: dict[Path, str] = {}
        current = self.memory / "human-requests/CURRENT.md"
        self.blocked = None if current.is_file() else "CURRENT.md is missing: active work is unknown"
        if not self.blocked:
            if self.documents[current].text is None:
                raise ValueError(f"CURRENT.md is not UTF-8: {current}")
            if not re.sub(r"<!--.*?-->|\ufeff|\s", "", parse(self.documents[current].text)[1], flags=re.S):
                self.blocked = "CURRENT.md is empty: active work is unknown"
        text = "" if self.blocked else active_text(self.documents[current].text)
        self.current = cited(text)
        links = {self._resolve(current, target) for target in _targets(text)}
        direct = {p for p, d in self.documents.items() if p in links or d.ids & self.current}
        # Indexes list everything; only what they are asked about counts, not what they link to.
        guides = {p for p in direct if p.name not in HISTORIES | {"index.md", "CURRENT.md"}}
        named = {key for p in guides for key in self.documents[p].related}
        pointed = {key for p in direct for key in self.documents[p].ids if key[0] in {"req", "batch"}}
        pointed |= {key for key in self.current if key[0] in {"req", "batch"}}
        # A wave guide or an active document also points to its counterparts by link.
        linked = {self._resolve(p, target) for p in guides for target in _targets(self.documents[p].text or "")}
        self.open_ids = set()
        for path, document in self.documents.items():
            if path.name == "VALIDATION-CHECKLIST.md" and document.text and "archive" not in path.relative_to(self.memory).parts:
                self.open_ids |= open_ids(document.text)
        self.linked_ids = named
        for path, document in self.documents.items():
            if path in direct:
                self.reasons[path] = "active in CURRENT.md"
            elif path in linked or document.ids & named or document.related & pointed:
                self.reasons[path] = "counterpart of a document active in CURRENT.md"
            elif document.ids & self.open_ids:
                self.reasons[path] = "has an open checkbox in VALIDATION-CHECKLIST.md"

    @staticmethod
    def _resolve(source: Path, target: str) -> Path | None:
        target = unquote(re.split(r"[#?]", target)[0])
        if not target or re.match(r"[A-Za-z][\w+.-]+:", target):
            return None
        try:
            return (source.parent / target).resolve()
        except (OSError, ValueError):
            return None

    def reason(self, path: Path) -> str | None:
        """Why the document stays, or None when it may leave."""
        if "CHIEF" in path.name.upper() or "CHEFIA" in path.name.upper():
            return "chief memory"
        document = self.documents.get(path) or load(self.root, path)
        return self.blocked or self.reasons.get(path) or verdict(document)

    def unit_reason(self, name: str, unit: "Unit") -> str | None:
        """Same question for one checklist section or index row."""
        if self.blocked or unit.key in self.current or unit.key in self.linked_ids:
            return self.blocked or "active in CURRENT.md"
        if unit.key in self.open_ids:
            return "has an open checkbox in VALIDATION-CHECKLIST.md"
        if problem := pending(unit.text):
            return problem
        if name == "DECISION-LOG.md" and unit.state in IN_FORCE:
            return f"decision in force: {unit.state!r}"
        if name == "DECISION-LOG.md":
            return None if unit.state in DECIDED else "no clear final state"
        if name == "BATCH-INDEX.md" and unit.state not in HOMOLOGATED:
            return "no clear final state"
        records = [d for p, d in self.documents.items() if unit.key in d.ids and "compacted" not in p.relative_to(self.root).parts
                   and p.name not in HISTORIES]
        for record in records:
            if problem := verdict(record):
                return f"{record.path.relative_to(self.root).as_posix()}: {problem}"
        return None if records or name == "BATCH-INDEX.md" or stated(unit) else "no homologation recorded"


def stated(unit: "Unit") -> bool:
    """The section itself says who homologated it or when, or carries the status; a sentence about another number does not count."""
    own = {unit.key} | cited(unit.text.partition("\n")[0])
    return any(not part.hidden and cited(part.text) <= own
               and (affirmed(part.text) or re.fullmatch(r"(?i)(?:status|estado|situacao): (?:homologad[oa]|homologated)", part.text) is not None)
               for part in sentences(unit.text))


@dataclass
class Unit:
    key: tuple[str, int]
    label: str
    start: int
    end: int
    text: str
    state: str = ""


def history_count(text: str, name: str) -> int:
    """Entries that count towards the window of ten, as the health alert has always counted them."""
    if name == "VALIDATION-CHECKLIST.md":
        return len(re.findall(r"^##\s+BATCH-\d+\b", text, re.M | re.I))
    return sum(_row(line) is not None for line in text.splitlines())


def _row(line: str) -> re.Match | None:
    match = re.search(r"\|\s*\**((?:DEC|BATCH)-(\d+))\**\s*\|", line, re.I)
    return match if match and "archive/" not in line else None


def units(text: str, name: str) -> list[Unit]:
    """Sections of the checklist or rows of the logs, with their line spans."""
    lines = _lines(text)
    if name == "VALIDATION-CHECKLIST.md":
        headings, result = _headings(lines), []
        for n in headings:
            if match := re.match(r"##\s+(BATCH-(\d+))\b", lines[n], re.I):
                end = next((m for m in headings if m > n and headings[m] <= 2), len(lines))
                result.append(Unit(("batch", int(match[2])), match[1].upper(), n, end, "".join(lines[n:end])))
        return result
    hidden, result, column = _opaque(lines), [], None
    for n, line in enumerate(lines):
        cells = [plain(cell) for cell in re.split(r"(?<!\\)\|", line.strip().strip("|"))]
        if not line.lstrip().startswith("|"):
            column = None
        elif n + 1 < len(lines) and re.fullmatch(r"[\s|:-]*-[\s|:-]*", lines[n + 1].rstrip("\r\n")) and "|" in lines[n + 1]:
            column = next((i for i, cell in enumerate(cells) if cell in {"status", "estado", "situacao"}), None)
        elif (match := _row(line)) and not hidden[n]:
            state = cells[column] if column is not None and column < len(cells) else ""  # No status column: nothing is clear.
            key = next(iter(cited(match[1])))
            rest = " | ".join(cell for i, cell in enumerate(re.split(r"(?<!\\)\|", line.strip().strip("|"))) if i != column)
            result.append(Unit(key, match[1].upper(), n, n + 1, f"| {rest} |", state))  # The state has its own field.
    return result


def without(text: str, removed: list[Unit]) -> str:
    gone = {n for unit in removed for n in range(unit.start, unit.end)}
    return "".join(line for n, line in enumerate(_lines(text)) if n not in gone)


def open_ids(text: str) -> set[tuple[str, int]]:
    """Batches and requests with something unchecked anywhere in a checklist."""
    result = {key for line in text.splitlines() if OPEN.search(line) for key in cited(line)}
    for unit in units(text, "VALIDATION-CHECKLIST.md"):
        if OPEN.search(unit.text):
            result |= {unit.key} | cited(unit.text.partition("\n")[0])
    return result
