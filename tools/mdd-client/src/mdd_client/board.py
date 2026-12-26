"""Read-only Kanban projection of MDD memory (REQ-109 / ARCH-020), contract ``mdd-board/v1``.

The projection never writes. Documents are read through the official reader
(``core.indexer``); no lock is taken and no index, database, frontmatter or Hub
queue is touched. The original status is preserved next to the derived column.
"""

from __future__ import annotations

import hashlib
import os
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import unquote, urlparse

from .core import indexer

SCHEMA = "mdd-board/v1"
COLUMNS = ("DISCOVERY", "READY", "APPROVED", "IN_PROGRESS", "REVIEW_HOMOLOGATION", "DONE")
TERMINAL = "TERMINAL"
KINDS = {"backlog": "backlog", "human-requests": "request", "implementation": "batch", "human-reviews": "review"}

# Normalized status keys (accents removed, lower case, separators as "-").
_BASE = {
    "DISCOVERY": "icebox backlog draft rascunho in-discussion discussion em-discussao open idea ideia proposed "
                 "proposal proposta discovery quarantine",
    "READY": "ready ready-for-intake ready-for-promotion pronto pronta",
    "APPROVED": "approved aprovado aprovada approved-for-execution approved-for-implementation ready-for-execution "
                "planned planejado planejada accepted promoted promovido promovida",
    "IN_PROGRESS": "in-progress active doing executing em-andamento em-execucao changes-requested correction-requested "
                   "returned returned-for-correction devolvido devolvida rework reopened reaberto reaberta blocked "
                   "bloqueado bloqueada failed falhou",
    "REVIEW_HOMOLOGATION": "ready-for-review ready-for-human-review ready-for-architect-review ready-for-architect "
                           "ready-for-review-with-preservation in-review review em-revisao "
                           "implemented-pending-homologation implemented-pending-review implemented-pending-validation "
                           "awaiting-human-homologation awaiting-homologation pending-homologation "
                           "aguardando-homologacao recommend-approval implemented implementado implementada complete "
                           "completed concluido concluida done",
    "DONE": "homologated homologado homologada",
    TERMINAL: "cancelled canceled cancelado cancelada superseded substituido substituida rejected rejeitado rejeitada "
              "archived arquivado arquivada",
}
ALIASES = {key: column for column, words in _BASE.items() for key in words.split()}
# A backlog item is never executed: approval means "ready to promote", completion closes it upstream.
BACKLOG_OVERRIDES = {
    **dict.fromkeys("approved aprovado aprovada accepted ready-for-execution approved-for-execution "
                    "approved-for-implementation planned planejado planejada".split(), "READY"),
    **dict.fromkeys("complete completed implemented implementado implementada concluido concluida done resolved "
                    "homologated homologado homologada".split(), TERMINAL),
}
COMPLETION_KEYS = set("implemented implementado implementada complete completed concluido concluida done".split())
IN_PROGRESS_ALERTS = {"blocked": "blocked", "bloqueado": "blocked", "bloqueada": "blocked", "failed": "failed",
                      "falhou": "failed"}

_SPLIT = re.compile(r"[`(\[;,:|—–]|\s-\s|\s\*")
_FENCE = re.compile(r"^(```|~~~).*?^\1", re.M | re.S)
_UNCHECKED = re.compile(r"^\s*[-*+]\s*\[\s\]")
_CHECKED = re.compile(r"^\s*[-*+]\s*\[[xX]\]\s*")
_DECISION = re.compile(r"^#{1,6}\s*(?:decis[aã]o\s+humana|human\s+decision|homologa[cç][aã]o(?:\s+humana)?|"
                       r"human\s+homologation)\b", re.I)
_PENDING = re.compile(r"pendente|aguard|pending|awaiting|ainda\s+n[aã]o|not\s+yet", re.I)

# Homologation evidence (REQ-109 round 2): an affirmative statement, by a human, bound to one item.
# Agents are never a homologation subject; the list is matched against the first word of the subject.
_AGENT_WORDS = ("arquitet", "architect", "master", "executor", "revisor", "reviewer", "agente", "agent", "claude",
                "codex", "opus", "gemini", "sonnet", "curador", "curator", "optimizer", "otimizador", "implementador",
                "implementer", "coordenador", "coordinator", "sistema", "system", "hub", "copilot", "cursor", "gpt")
_AGENT_EXACT = {"ia", "ai", "bot", "llm", "modelo", "model"}
_HUMAN_WORDS = {"operador", "operadora", "operator", "humano", "humana", "human", "engenheiro", "engenheira",
                "engineer", "dono", "owner", "cliente", "usuário", "usuario", "user"}
_NOT_A_NAME = {"o", "a", "os", "as", "the", "um", "uma", "este", "esta", "esse", "essa", "lote", "batch", "status",
               "item", "não", "nao", "not", "nunca", "never", "ainda", "quem", "que", "who", "ninguém", "ninguem",
               "nobody", "já", "ja", "também", "tambem", "e", "and"}
_NEGATION_WORDS = {"não", "nao", "not", "nunca", "never", "ainda"}
_ARTICLE = r"(?:(?i:o|a|os|as|the)\s+)?"
_WHO = r"(?P<who>[^\W\d_]+)"
_BY = re.compile(r"(?P<marker>(?i:\bhomologa[cç][aã]o(?:\s+humana)?(?P<reg>\s+registrada)?|"
                 r"\bhomologad[oa]s?|\bhomologated))"
                 r"(?:\s+(?i:em|on|in)\s+[\w/.-]+)?\s+(?i:por|by|pel[oa]s?)\s+" + _ARTICLE + _WHO)
# The English verb is lower case only: "HOMOLOGATED" is a status token, not a statement.
_SUBJECT = re.compile(_WHO + r"(?:,[^,\n]{1,60},)?\s+(?:(?i:homologou|homologaram)|homologated)\b")
_MD_LINK = re.compile(r"\[([^\]\n]*)\]\([^)\n]*\)")
_REGISTRY_LABEL = re.compile(r"^\W*(?i:[úu]ltima\s+homologa[cç][aã]o|last\s+homologation)\W*:", re.I)
# "(`BATCH-X`, ...)" or "([BATCH-X](...), ...)": the group belongs to the batch that opens it.
_REGISTRY_GROUP = re.compile(r"\(\s*\[?`?(BATCH(?:-[A-Za-z]+)*-\d+[A-Za-z]?)\b", re.I)
# "- **Status:** `homologated` (date; [BATCH-X](...); ...)": the status record of the first batch named.
_REGISTRY_STATUS = re.compile(r"^\s*(?:[-*+]\s*)?\**\s*status\s*:?\s*\**\s*:?\s*`?(?:homologated|homologad[oa])\b`?", re.I)
_BLOCK = re.compile(r"(?i)(?<!\w)(?:n[aã]o|not|never|nunca|sem|without|ainda|aguard\w*|await\w*|pend\w*|falt\w*|"
                    r"solicit\w*|ped(?:e|ir|ido|imos)|request\w*|submet\w*|submit\w*|enviar|enviad[oa]|"
                    r"recomend\w*|recommend\w*|propo\w*|a\s+ser|to\s+be|ser[aá]|will|deve\w*|must|precisa\w*|"
                    r"needs?|quando|when|if|caso|until|se)(?!\w)")
_AGENT_BY = re.compile(r"(?i)\b(?:por|by|pel[oa]s?)\s+(?:(?:o|a|the)\s+)?(?P<who>[^\W\d_]+)")
_CLAUSE_STOP = re.compile(r"[.;:!?()\[\]{}|,]|\s[—–]\s|\s-\s")
_SENTENCE = re.compile(r"(?<=[.;!?])\s+")

_RECEIPT = re.compile(r"\brec_\d{6,}_[0-9a-f]{6,}\b")
_TASK = re.compile(r"\btask-\d{6,}-[0-9a-f]{6,}\b")
_HUB_ATTEMPT = re.compile(r"__a(\d+)\b")
_ROUND = re.compile(r"^#{2,6}\s*(?:rodada|round)\s+(\d+)", re.I | re.M)
_ACK = re.compile(r"\b(?:ack_signal|channel_ack|acked|ACK)\b")
_SUCCESS = re.compile(r"\bsuccess\b|\bsucesso\b", re.I)
_LINK = re.compile(r"\]\(\s*<?([^)\s>]+)>?")
# Identifiers may be composite (Home: ARCH-HOME-022, FEAT-HOME-023): letter segments, then the number.
_SEGMENTS = r"(?:-[A-Za-z]+)*"
_REQ_ID = re.compile(rf"\bREQ{_SEGMENTS}-\d+[A-Za-z]?\b", re.I)
_BATCH_ID = re.compile(rf"\bBATCH{_SEGMENTS}-\d+[A-Za-z]?\b", re.I)
_BACKLOG_ID = re.compile(rf"\b(?:BL|ARCH|FEAT|IDEA){_SEGMENTS}-\d+[A-Za-z]?\b", re.I)
_DOC_ID = re.compile(rf"^([A-Za-z]+{_SEGMENTS}-\d+[A-Za-z]?)(?![A-Za-z0-9])")
_ARTIFACT_ID = re.compile(r"^[A-Z]+(?:-[A-Z]+)*-\d+[A-Z]?$")
# A composite identifier is accepted only under the prefix of its kind (ITERATION-CONTEXT-001 is not a batch).
COMPOSITE_PREFIXES = {"backlog": ("BL", "ARCH", "FEAT", "IDEA"), "request": ("REQ",), "batch": ("BATCH",),
                      "review": ("REV",)}


def artifact_id(identifier: str, kind: str) -> bool:
    """Simple IDs (BATCH-111) as in v1; composite IDs (ARCH-HOME-022) under the prefix of their kind."""
    if not _ARTIFACT_ID.match(identifier):
        return False
    return identifier.count("-") == 1 or identifier.split("-", 1)[0] in COMPOSITE_PREFIXES.get(kind, ())

_SECRET = re.compile(r"(?i)\b(token|secret|password|senha|api[_-]?key)\b(\s*[:=]\s*)\S+|\bbearer\s+\S+")
_LONG = re.compile(r"\b[A-Za-z0-9_+/=-]{40,}\b")
_PRIVATE_PATH = re.compile(r"(?:[A-Za-z]:[\\/]|\\\\|/(?:home|Users|root|opt|var|mnt|srv)/)[^\s`)\"'<>]*")


@dataclass
class Doc:
    project: str
    kind: str
    id: str
    rel: str
    archived: bool
    meta: dict
    fields: dict
    body: str
    sha: str
    abspath: str
    raw_status: str
    key: str = ""
    column: str | None = None
    reason: str = ""
    alerts: list = field(default_factory=list)
    evidence: list = field(default_factory=list)
    evidence_alerts: list = field(default_factory=list)


def normalize_status(raw: str) -> tuple[str, str]:
    """Return the full normalized key and its first word (fallback for free text)."""
    head = _SPLIT.split(raw.strip().strip("`*\"' "), maxsplit=1)[0]
    plain = unicodedata.normalize("NFKD", head).encode("ascii", "ignore").decode().lower()
    key = re.sub(r"[\s_]+", "-", plain.strip()).strip("-.")
    return key, key.split("-", 1)[0] if key else ""


def classify(kind: str, raw: str, has_status: bool = True) -> tuple[str | None, str, str, list]:
    """Map one raw status to (column|TERMINAL|None, key, reason, alerts) without promotion."""
    if not has_status:
        return None, "", "missing_status", [_alert("unknown_status", "missing")]
    key, first = normalize_status(raw)
    table = ALIASES | (BACKLOG_OVERRIDES if kind == "backlog" else {})
    alerts = []
    if key in table:
        column = table[key]
    elif first in table and first != key:
        column, key = table[first], first
        alerts.append(_alert("status_free_text", key))
    else:
        return None, key, "unknown_status", [_alert("unknown_status", key or "empty")]
    if key in IN_PROGRESS_ALERTS:
        alerts.append(_alert(IN_PROGRESS_ALERTS[key], key))
    if column == TERMINAL:
        return column, key, "terminal_status", alerts
    if kind in ("batch", "request") and key in COMPLETION_KEYS:
        return "REVIEW_HOMOLOGATION", key, "completed_awaiting_homologation", alerts
    return column, key, "status_alias", alerts


def _warning(project_id: str, severity: str, code: str, path: str, detail: str) -> dict:
    """One envelope entry: ``failure`` = content missing from the board, ``warning`` = read with loss."""
    return {"project_id": project_id, "severity": severity, "code": code, "path": path, "detail": detail}


def _alert(code: str, detail: str | None = None) -> dict:
    return {"code": code, "detail": detail} if detail else {"code": code}


def _who(word: str) -> str:
    """Classify the subject of a homologation statement: 'human', 'agent' or 'none'."""
    folded = word.casefold()
    if folded in _AGENT_EXACT or folded.startswith(_AGENT_WORDS):
        return "agent"
    if folded in _HUMAN_WORDS:
        return "human"
    if folded in _NOT_A_NAME or not word[:1].isupper():
        return "none"
    return "human"


def _scope(text: str, start: int, end: int) -> str:
    """The clause around a match: from the previous to the next clause delimiter."""
    before = [m.end() for m in _CLAUSE_STOP.finditer(text, 0, start)]
    after = _CLAUSE_STOP.search(text, end)
    return text[(before[-1] if before else 0):(after.start() if after else len(text))]


def _statements(text: str, context: bool) -> tuple[list, int, int]:
    """Affirmative human homologation matches in one sentence, plus agent and negated counts.

    ``context`` marks a checked item or a human decision section: only there the noun form
    "homologação por X" counts without the word "registrada".
    """
    hits, agents, negated = [], 0, 0
    for pattern in (_BY, _SUBJECT):
        for match in pattern.finditer(text):
            noun = pattern is _BY and re.match(r"homologa[cç]", match["marker"], re.I)
            if noun and not (context or match["reg"]):
                continue
            who = _who(match["who"])
            if who == "agent":
                agents += 1
                continue
            if who != "human":
                negated += match["who"].casefold() in _NEGATION_WORDS
                continue
            if _BLOCK.search(_scope(text, match.start(), match.end())):
                negated += 1
                continue
            hits.append(match)
    return hits, agents, negated


def _bound(sentence: str, target: str | None, related: frozenset) -> str:
    """Is the sentence about ``target``? 'yes', 'no' or 'ambiguous' (several batches)."""
    batches = {m.upper() for m in _BATCH_ID.findall(sentence)}
    requests = {m.upper() for m in _REQ_ID.findall(sentence)}
    if target is None:
        return "ambiguous" if len(batches) > 1 else "yes"
    allowed = related | {target}
    if not (requests | batches) <= allowed and not (target in batches or target in requests):
        return "no"
    if len(batches) > 1:
        return "ambiguous"
    if batches and not batches <= allowed:
        return "no"
    return "yes"


def evidence_scan(body: str, target: str | None = None, related=()) -> tuple[list[str], list[dict]]:
    """Documented human homologation of ``target`` in a body, with the alerts found on the way.

    A statement counts only when it is affirmative (no negation, pending or request in its
    clause), has a human subject (agents are rejected) and is bound to the item: a sentence
    that names other batches does not count, and one that names several is ambiguous.
    Unchecked items, fenced code, ACKs and receipts never count.
    """
    related = frozenset(r.upper() for r in related)
    target = target.upper() if target else None
    found: set[str] = set()
    agents = negated = ambiguous = 0
    section = False
    for line in _FENCE.sub("", body).splitlines():
        if line.startswith("#"):
            section = bool(_DECISION.match(line))
        if _UNCHECKED.match(line):
            continue
        checked = bool(_CHECKED.match(line))
        text = _plain(_CHECKED.sub("", line, count=1))
        for sentence in _SENTENCE.split(text):
            hits, agent_hits, negated_hits = _statements(sentence, checked or section)
            agents += agent_hits
            negated += negated_hits
            bindings = set()
            for hit in hits:
                clause = {m.upper() for m in _BATCH_ID.findall(_scope(sentence, hit.start(), hit.end()))}
                if len(clause) > 1:
                    bindings.add("ambiguous")
                elif clause:
                    # The clause names its batch: "Otávio homologou o BATCH-902" is about 902 only.
                    bindings.add("yes" if target is None or clause <= related | {target} else "no")
                else:
                    bindings.add(_bound(sentence, target, related))
            if not bindings:
                continue
            binding = "yes" if "yes" in bindings else "ambiguous" if "ambiguous" in bindings else "no"
            if binding == "ambiguous":
                ambiguous += 1
            if binding != "yes":
                continue
            found.add("homologated_by_human")
            if checked:
                found.add("checked_homologation_item")
            if section:
                found.add("human_decision_section")
    alerts = []
    if agents:
        alerts.append(_alert("agent_homologation_rejected", str(agents)))
    if negated:
        alerts.append(_alert("homologation_negated_in_text", str(negated)))
    if ambiguous:
        alerts.append(_alert("ambiguous_homologation_attribution", target or str(ambiguous)))
    return sorted(found), alerts


def homologation_evidence(body: str, target: str | None = None, related=()) -> list[str]:
    """Evidence codes only; see :func:`evidence_scan`."""
    return evidence_scan(body, target, related)[0]


def _plain(text: str) -> str:
    """Markdown links as plain text, so ``[BATCH-X](...)`` stays in its own clause.

    Code spans are kept: an upper-case `HOMOLOGATED` status token must never read as a verb.
    """
    return _MD_LINK.sub(r"\1", text)


def _hit_batches(unit: str, start: int, end: int, owner: str | None) -> tuple[set[str], bool]:
    """Batches a statement is about, and whether that is ambiguous.

    The clause of the statement decides first; a clause without a batch falls back to the
    owner of a registry group, then to the unit, which must name exactly one batch. The
    position of a reference never sets authorship.
    """
    clause = {m.upper() for m in _BATCH_ID.findall(_scope(unit, start, end))}
    if clause:
        return clause, len(clause) > 1
    if owner:
        return {owner.upper()}, False
    batches = {m.upper() for m in _BATCH_ID.findall(unit)}
    return batches, len(batches) > 1


def registry_scan(content: str) -> tuple[set[str], set[str]]:
    """Batches recorded as homologated in human-requests/CURRENT.md, and the ambiguous ones.

    Line by line, with unchecked items and fenced code excluded. Only an affirmative human
    statement counts: "Otávio homologou o BATCH-X", "homologado por Otávio" or a
    ``Última homologação: BATCH-X por Otávio`` label. A status token alone (``HOMOLOGATED``,
    ``Status: homologated``), a negated, pending or requested homologation and an agent as
    author never count (REQ-109 round 3).

    Each statement is bound to the batch named in its own clause; without one, to the batch
    that opens its group ``(`BATCH-X`, ...)``, or to the only batch of the sentence or status
    line. A statement that could be about several batches is ambiguous and promotes none.
    """
    found: set[str] = set()
    ambiguous: set[str] = set()
    for line in _FENCE.sub("", content).splitlines():
        if _UNCHECKED.match(line):
            continue
        text = _plain(_CHECKED.sub("", line, count=1))
        groups = list(_REGISTRY_GROUP.finditer(text))
        label = _REGISTRY_LABEL.match(text.lstrip("*-+ #"))
        if _REGISTRY_STATUS.match(text) or label:
            units = [(text, None)]
        elif groups:
            ends = [g.start() for g in groups[1:]] + [len(text)]
            units = [(text[g.start():end], g[1]) for g, end in zip(groups, ends, strict=True)]
        else:
            units = [(unit, None) for unit in _SENTENCE.split(text)]
        for unit, owner in units:
            hits, _, _ = _statements(unit, True)
            spans = [(m.start(), m.end()) for m in hits]
            if label and not _PENDING.search(unit):
                # "Última homologação: BATCH-X por Otávio" — the label needs a human author too.
                for m in _AGENT_BY.finditer(unit):
                    if _who(m["who"]) == "human" and not _BLOCK.search(_scope(unit, m.start(), m.end())):
                        spans.append((m.start(), m.end()))
            for start, end in spans:
                batches, unclear = _hit_batches(unit, start, end, owner)
                if unclear:
                    ambiguous |= batches
                else:
                    found |= batches
    return found, ambiguous - found


def registry_homologations(content: str) -> set[str]:
    """Batches recorded as homologated in human-requests/CURRENT.md; see :func:`registry_scan`."""
    return registry_scan(content)[0]


def summary_claim(text: str) -> str | None:
    """Classify what the frontmatter summary says about homologation: 'positive', 'pending' or None."""
    positive = pending = False
    for sentence in re.split(r"[.\n;]", text):
        if not re.search(r"homolog", sentence, re.I):
            continue
        if _PENDING.search(sentence) or re.search(r"\bsem\s+homolog|\bwithout\s+homolog", sentence, re.I):
            pending = True
        elif re.search(r"\bhomologad[oa]s?\b|\bhomologated\b", sentence, re.I):
            positive = True
    return "positive" if positive else "pending" if pending else None


def _timeline(body: str) -> dict:
    receipts = sorted(set(_RECEIPT.findall(body)))
    success = any(_RECEIPT.search(line) and _SUCCESS.search(line) for line in body.splitlines())
    return {
        "rounds": sorted({int(n) for n in _ROUND.findall(body)}),
        "hub_attempts": sorted({int(n) for n in _HUB_ATTEMPT.findall(body)}),
        "tasks": sorted(set(_TASK.findall(body))),
        "receipts": receipts,
        "receipt_success": bool(receipts) and success,
        "ack_mentions": len(_ACK.findall(body)),
    }


def _clean(text: str, limit: int = 160) -> str:
    text = " ".join(re.sub(r"[\x00-\x1f\x7f]", " ", str(text)).split())
    text = _SECRET.sub(lambda m: (m[1] + m[2] + "[redacted]") if m[1] else "[redacted]", text)
    text = _PRIVATE_PATH.sub("[path]", text)
    text = _LONG.sub("[redacted]", text)
    return text if len(text) <= limit else text[:limit - 3] + "..."


def _natural(identifier: str) -> tuple:
    match = re.match(r"([A-Za-z]+(?:-[A-Za-z]+)*)-(\d+)(.*)", identifier)
    return (match[1].upper(), int(match[2]), match[3]) if match else (identifier.upper(), 0, "")


def _revision(repo: Path) -> dict | None:
    """Read HEAD without running git and without writing anything."""
    dotgit = repo / ".git"
    try:
        if dotgit.is_file():
            pointer = re.match(r"gitdir:\s*(.+)", dotgit.read_text(encoding="utf-8").strip())
            if not pointer:
                return None
            gitdir = (repo / pointer[1].strip()).resolve()
        elif dotgit.is_dir():
            gitdir = dotgit
        else:
            return None
        head = (gitdir / "HEAD").read_text(encoding="utf-8").strip()
        if not head.startswith("ref:"):
            return {"branch": None, "commit": head[:12]}
        ref = head[4:].strip()
        branch = ref.removeprefix("refs/heads/")
        common = gitdir
        if (gitdir / "commondir").is_file():
            common = (gitdir / (gitdir / "commondir").read_text(encoding="utf-8").strip()).resolve()
        for base in (gitdir, common):
            if (base / ref).is_file():
                return {"branch": branch, "commit": (base / ref).read_text(encoding="utf-8").strip()[:12]}
        packed = common / "packed-refs"
        if packed.is_file():
            for line in packed.read_text(encoding="utf-8").splitlines():
                if line.endswith(" " + ref):
                    return {"branch": branch, "commit": line.split(" ", 1)[0][:12]}
        return {"branch": branch, "commit": None}
    except (OSError, ValueError, UnicodeDecodeError):
        return None


def _ref(doc: Doc) -> dict:
    return {"id": doc.id, "kind": doc.kind, "raw_status": _clean(doc.raw_status, 120), "column": doc.column,
            "source": {"path": doc.rel, "sha256": doc.sha, "archived": doc.archived}}


class _Project:
    def __init__(self, repo: Path, project_id: str):
        self.repo = repo
        self.memory = repo / "memory"
        self.id = project_id
        self.alerts: list = []
        self.warnings: list = []
        self.docs: list[Doc] = []
        self.by_path: dict[str, Doc] = {}
        self.external: dict[str, list] = {}
        self.internal: dict[str, list[Doc]] = {}
        self.registry: set[str] = set()
        self.registry_ambiguous: set[str] = set()
        self.ignored = 0

    def _unreadable(self, rel: str, cause: str) -> None:
        self.alerts.append(_alert("unreadable_document", rel))
        self.warnings.append(_warning(self.id, "failure", "unreadable_document", rel, cause))

    def load(self) -> None:
        memory = self.memory.resolve()

        def skipped(error: OSError) -> None:
            # A folder that cannot be listed hides every document in it: the board says so.
            folder = Path(os.path.relpath(error.filename, self.memory)).as_posix()
            if folder == "." or folder.split("/", 1)[0] in KINDS:
                self.warnings.append(_warning(self.id, "failure", "unreadable_directory", folder, "io"))

        for path in indexer._walk(self.repo, onerror=skipped):
            rel = path.relative_to(memory) if path.is_relative_to(memory) else path.resolve().relative_to(memory)
            if len(rel.parts) < 2 or rel.parts[0] not in KINDS:
                continue
            if rel.as_posix().lower() == "human-requests/current.md":
                try:
                    found, ambiguous = registry_scan(path.read_bytes().decode("utf-8"))
                    self.registry |= found
                    self.registry_ambiguous |= ambiguous
                    if ambiguous:
                        self.alerts.append(_alert("ambiguous_homologation_attribution",
                                                  " ".join(sorted(ambiguous, key=_natural))))
                except UnicodeDecodeError:
                    self._unreadable(rel.as_posix(), "encoding")
                except OSError:
                    self._unreadable(rel.as_posix(), "io")
                continue
            if rel.name.lower() in indexer.INFRA:
                continue
            try:
                data = path.read_bytes()
                content = data.decode("utf-8")
            except UnicodeDecodeError:
                self._unreadable(rel.as_posix(), "encoding")
                continue
            except OSError:  # Locked, denied or removed since the listing: the other cards still count.
                self._unreadable(rel.as_posix(), "io")
                continue
            fields, body, _, errors = indexer.parse(content)
            if errors:
                self.alerts.append(_alert("frontmatter_errors", rel.as_posix()))
                self.warnings.append(_warning(self.id, "warning", "frontmatter_errors", rel.as_posix(),
                                              _clean("; ".join(dict.fromkeys(errors)))))
            meta = indexer.metadata(path, self.repo, content)
            kind = KINDS[rel.parts[0]]
            if not artifact_id(meta["id"].upper(), kind):
                self.ignored += 1
                continue
            has_status = "status" in fields or meta["status"] not in ("indexed", "archived")
            archived = any(part == "archive" or part.startswith("archive-") for part in rel.parts)
            doc = Doc(self.id, kind, meta["id"].upper(), rel.as_posix(), archived, meta, fields, body,
                      hashlib.sha256(data).hexdigest()[:16], os.path.normcase(os.path.normpath(str(path))),
                      meta["status"] if has_status else "")
            doc.column, doc.key, doc.reason, doc.alerts = classify(kind, doc.raw_status, has_status)
            related = {"batch": ("req", "request"), "request": ("batch",)}.get(kind, ())
            related_ids = _ids(" ".join(fields.get(k, "") for k in related), _BATCH_ID if kind == "request" else _REQ_ID)
            doc.evidence, doc.evidence_alerts = evidence_scan(body, doc.id, related_ids)
            self.docs.append(doc)
            self.by_path[doc.abspath] = doc

    def links(self) -> None:
        root = os.path.normcase(os.path.normpath(str(self.repo)))
        parent = os.path.dirname(root)
        for doc in self.docs:
            internal, external = [], []
            for target in _LINK.findall(doc.body + "\n" + "\n".join(doc.fields.values())):
                target = unquote(target.split("#", 1)[0])
                if not target:
                    continue
                url = urlparse(target)
                if url.scheme in ("http", "https"):
                    external.append({"type": "url", "host": url.hostname or ""})
                    continue
                if url.scheme or target.startswith("/"):
                    continue
                resolved = os.path.normcase(os.path.normpath(os.path.join(os.path.dirname(doc.abspath), target)))
                if resolved in self.by_path:
                    internal.append(self.by_path[resolved])
                elif not (resolved == root or resolved.startswith(root + os.sep)):
                    outside = os.path.relpath(resolved, parent) if resolved.startswith(parent + os.sep) else ""
                    repo_name = outside.split(os.sep, 1)[0] if outside and not outside.startswith("..") else None
                    match = _DOC_ID.match(os.path.basename(resolved))
                    external.append({"type": "repo", "repo": repo_name, "ref": match[1].upper() if match else None})
            unique = {repr(sorted(item.items())): item for item in external}
            self.external[doc.abspath] = [unique[key] for key in sorted(unique)]
            self.internal[doc.abspath] = internal


def _ids(value: str, pattern: re.Pattern) -> list[str]:
    return sorted({match.upper() for match in pattern.findall(value or "")}, key=_natural)


def build_board(paths: list[Path], include_archive: bool = False, now: datetime | None = None) -> dict:
    """Project the memory of one or more projects into the mdd-board/v1 contract. Read only."""
    repos = [Path(p).resolve() for p in (paths or [Path(".")])]
    names: dict[str, int] = {}
    for repo in repos:
        names[repo.name.casefold()] = names.get(repo.name.casefold(), 0) + 1
    projects, cards, excluded, orphans, warnings = [], [], [], [], []
    archived_skipped = 0
    seen: set[str] = set()
    for path_index, repo in enumerate(repos):
        if str(repo).casefold() in seen:
            continue
        seen.add(str(repo).casefold())
        collision = names[repo.name.casefold()] > 1
        project_id = repo.name + ("#" + hashlib.sha256(str(repo).casefold().encode()).hexdigest()[:8] if collision else "")
        project = _Project(repo, project_id)
        if collision:
            project.alerts.append(_alert("project_name_collision", repo.name))
        project.load()
        project.links()
        result = _project_cards(project, include_archive)
        cards += result["cards"]
        excluded += result["excluded"]
        orphans += result["orphans"]
        archived_skipped += result["archived_skipped"]
        warnings += project.warnings
        projects.append({"id": project_id, "name": repo.name, "revision": _revision(repo),
                         "documents": len(project.docs), "ignored": project.ignored,
                         "alerts": project.alerts,
                         # The caller knows the absolute root; the payload only says which one it was.
                         "root": {"path_index": path_index, "memory_dir": "memory"}})
    order = {column: n for n, column in enumerate(COLUMNS)}
    cards.sort(key=lambda c: (c["project_id"], order.get(c["column"], len(COLUMNS)), _natural(c["id"]), c["kind"]))
    excluded.sort(key=lambda e: (e["project_id"], e["kind"], _natural(e["id"])))
    orphans.sort(key=lambda e: (e["project_id"], e["kind"], _natural(e["id"])))
    totals = {column: sum(1 for c in cards if c["column"] == column) for column in COLUMNS}
    totals |= {"PENDING": sum(1 for c in cards if c["column"] is None), "excluded": len(excluded),
               "orphans": len(orphans), "archived_skipped": archived_skipped}
    moment = (now or datetime.now(UTC)).astimezone(UTC).replace(microsecond=0)
    return {"schema": SCHEMA, "generated_at": moment.isoformat().replace("+00:00", "Z"), "read_only": True,
            "columns": list(COLUMNS), "projects": projects, "cards": cards, "excluded": excluded,
            "orphans": orphans, "totals": totals,
            "read_status": "partial" if any(w["severity"] == "failure" for w in warnings) else "complete",
            "warnings": warnings}


def _primary(docs: list[Doc]) -> Doc:
    def rank(doc: Doc):
        attempt = doc.fields.get("attempt", "")
        return (not doc.archived, int(attempt) if attempt.isdigit() else 0, doc.meta.get("date", ""), doc.rel)
    return max(docs, key=rank)


def _project_cards(project: _Project, include_archive: bool) -> dict:
    groups: dict[tuple[str, str], list[Doc]] = {}
    for doc in project.docs:
        groups.setdefault((doc.kind, doc.id), []).append(doc)
    primary = {key: _primary(docs) for key, docs in groups.items()}

    def find(kind: str, identifier: str) -> Doc | None:
        return primary.get((kind, identifier))

    def visible(doc: Doc) -> bool:
        return include_archive or not doc.archived

    cards, excluded, orphans = [], [], []
    archived_skipped = 0
    request_cards: dict[str, dict] = {}
    batch_cards: dict[str, dict] = {}

    # Reviews: linked by field, title or internal link; never move a card by themselves.
    reviews_by_batch: dict[str, list[Doc]] = {}
    for (kind, _), review in sorted(primary.items()):
        if kind != "review":
            continue
        heading = re.search(r"^# +(.+)$", review.body, re.M)
        targets = _ids(review.fields.get("batch", ""), _BATCH_ID) or _ids(review.meta["title"], _BATCH_ID)
        targets = targets or (_ids(heading[1], _BATCH_ID) if heading else [])
        targets = targets or [d.id for d in project.internal[review.abspath] if d.kind == "batch"][:1]
        linked = [t for t in targets if find("batch", t)]
        for target in linked:
            reviews_by_batch.setdefault(target, []).append(review)
        if not linked:
            orphans.append({"project_id": project.id, "kind": "review", "id": review.id,
                            "reason": "review_without_batch", "refs": targets, "source": review.rel})

    # Batches: one card per project and batch, attempts preserved.
    for (kind, identifier), batch in sorted(primary.items(), key=lambda item: _natural(item[0][1])):
        if kind != "batch":
            continue
        if not visible(batch):
            archived_skipped += 1
            continue
        card = _card(project, batch)
        alerts = card["alerts"]
        attempts = [d for d in groups[(kind, identifier)] if d is not batch]
        if attempts:
            card["attempts"] = [_ref(d) | {"homologation_evidence": d.evidence} for d in sorted(attempts, key=lambda d: d.rel)]
            if sum(1 for d in groups[(kind, identifier)] if not d.archived) > 1:
                alerts.append(_alert("duplicate_active_documents", identifier))
        reviews = sorted(reviews_by_batch.get(identifier, []), key=lambda d: _natural(d.id))
        card["links"]["reviews"] = [_ref(r) for r in reviews]
        # A review counts only with an affirmative human decision bound to this batch, never by its status.
        own_requests = _ids(batch.fields.get("req", "") + " " + batch.fields.get("request", ""), _REQ_ID)
        review_homologated = []
        for review in reviews:
            if homologation_evidence(review.body, identifier, [review.id, *own_requests]):
                review_homologated.append(review)
            elif review.column == "DONE":
                alerts.append(_alert("review_status_without_decision", review.id))

        # Precedence 1: the batch's own status; DONE only with documented human homologation.
        if batch.column == "DONE":
            evidence = batch.evidence + [f"review:{r.id}" for r in review_homologated]
            evidence += ["registry:human-requests/CURRENT.md"] if identifier in project.registry else []
            if evidence:
                card["reason"] = "homologated_with_human_evidence"
                card["homologation_evidence"] = evidence
            else:
                card["column"] = "REVIEW_HOMOLOGATION"
                card["reason"] = "homologation_evidence_missing"
                alerts.append(_alert("homologation_evidence_missing", identifier))
                if identifier in project.registry_ambiguous and \
                        "ambiguous_homologation_attribution" not in _codes(alerts):
                    alerts.append(_alert("ambiguous_homologation_attribution", "registry"))
        elif review_homologated:
            alerts.append(_alert("status_conflict", f"review:{review_homologated[0].id}"))
        prior = batch.evidence or any(d.evidence or d.column == "DONE" for d in attempts)
        if card["column"] in ("IN_PROGRESS", "APPROVED") and prior:
            alerts.append(_alert("reopened_after_homologation", identifier))

        # Demand: batch field first, then the first internal link to a request (inferred).
        requests = _ids(batch.fields.get("req", "") + " " + batch.fields.get("request", ""), _REQ_ID)
        inferred = False
        if not requests:
            requests = [d.id for d in project.internal[batch.abspath] if d.kind == "request"][:1]
            requests = requests or _ids(batch.meta["title"], _REQ_ID)[:1]
            inferred = bool(requests)
        if inferred:
            alerts.append(_alert("request_link_inferred", requests[0]))
        if not requests:
            alerts.append(_alert("missing_request_link"))
        demand = find("request", requests[0]) if requests else None
        if requests and not demand:
            alerts.append(_alert("orphan_request_link", requests[0]))
        if demand:
            card["links"]["request"] = _ref(demand)
            if demand.column == "DONE" and card["column"] != "DONE":
                alerts.append(_alert("status_conflict", f"request:{demand.id}"))
        batch_cards[identifier] = card
        cards.append(card)

    # Requests: attach to their batch cards, otherwise one card per request.
    for (kind, identifier), request in sorted(primary.items(), key=lambda item: _natural(item[0][1])):
        if kind != "request":
            continue
        batch_ids = _ids(request.fields.get("batch", ""), _BATCH_ID)
        batch_ids = batch_ids or sorted({d.id for d in project.internal[request.abspath] if d.kind == "batch"}, key=_natural)
        attached = [batch_cards[b] for b in batch_ids if b in batch_cards]
        for card in attached:
            if card["links"]["request"] is None:
                card["links"]["request"] = _ref(request)
                card["alerts"] = [a for a in card["alerts"] if a["code"] != "missing_request_link"]
                card["alerts"].append(_alert("request_link_inferred", identifier))
        if attached:
            request_cards[identifier] = attached[0]
            continue
        if any(find("batch", b) for b in batch_ids):
            archived_skipped += 1
            continue
        if not visible(request):
            archived_skipped += 1
            continue
        if request.column == TERMINAL:
            excluded.append(_excluded(project, request))
            continue
        card = _card(project, request)
        if request.column == "DONE" and not request.evidence:
            card["column"] = "REVIEW_HOMOLOGATION"
            card["reason"] = "homologation_evidence_missing"
            card["alerts"].append(_alert("homologation_evidence_missing", identifier))
        elif request.column == "DONE":
            card["reason"] = "homologated_with_human_evidence"
            card["homologation_evidence"] = request.evidence
        for missing in batch_ids:
            card["alerts"].append(_alert("missing_batch", missing))
        card["links"]["batches"] = batch_ids
        request_cards[identifier] = card
        cards.append(card)

    # Backlog: attach to the promoted request card, otherwise one card per item.
    origins: dict[str, list[str]] = {}
    for (kind, identifier), request in primary.items():
        if kind != "request":
            continue
        refs = _ids(" ".join(request.fields.get(k, "") for k in ("backlog", "backlog_origin", "origin")), _BACKLOG_ID)
        refs += [d.id for d in project.internal[request.abspath] if d.kind == "backlog"]
        for ref in refs:
            origins.setdefault(ref, []).append(identifier)
    for (kind, identifier), item in sorted(primary.items(), key=lambda entry: _natural(entry[0][1])):
        if kind != "backlog":
            continue
        promoted_to = _ids(item.raw_status + " " + item.fields.get("promoted_to", "") + " " +
                           item.fields.get("request", ""), _REQ_ID)
        if item.key in ("promoted", "promovido", "promovida") and not promoted_to:
            promoted_to = [d.id for d in project.internal[item.abspath] if d.kind == "request"]
        targets = [r for r in promoted_to + origins.get(identifier, []) if r in request_cards]
        if targets:
            for target in dict.fromkeys(targets):
                links = request_cards[target]["links"]["backlog"]
                if all(link["id"] != identifier for link in links):
                    links.append(_ref(item))
            continue
        if not visible(item):
            archived_skipped += 1
            continue
        if item.column == TERMINAL:
            excluded.append(_excluded(project, item))
            continue
        card = _card(project, item)
        if item.key in ("promoted", "promovido", "promovida"):
            card["alerts"].append(_alert("promoted_request_not_found", promoted_to[0] if promoted_to else None))
        cards.append(card)

    # External references of linked documents are reported on the card, never followed.
    for card in cards:
        linked = [card["links"]["request"], *card["links"]["backlog"], *card["links"]["reviews"]]
        docs = [primary.get((ref["kind"], ref["id"])) for ref in linked if ref]
        merged = {repr(sorted(item.items())): item for item in card["external_refs"]}
        for doc in docs:
            for item in project.external.get(doc.abspath, []) if doc else []:
                merged[repr(sorted(item.items()))] = item
        card["external_refs"] = [merged[key] for key in sorted(merged)]
        card["alerts"] = [a for a in card["alerts"] if a["code"] != "external_link_not_followed"]
        if merged:
            card["alerts"].append(_alert("external_link_not_followed", str(len(merged))))

    # Batch cards excluded by a terminal batch status leave the board as well.
    kept = []
    for card in cards:
        if card["column"] == TERMINAL:
            excluded.append({"project_id": project.id, "kind": card["kind"], "id": card["id"],
                             "raw_status": card["raw_status"], "reason": "terminal_status",
                             "source": card["source"]["path"]})
        else:
            kept.append(card)
    return {"cards": kept, "excluded": excluded, "orphans": orphans, "archived_skipped": archived_skipped}


def _excluded(project: _Project, doc: Doc) -> dict:
    return {"project_id": project.id, "kind": doc.kind, "id": doc.id, "raw_status": _clean(doc.raw_status, 120),
            "reason": "terminal_status", "source": doc.rel}


def _codes(alerts: list) -> list[str]:
    return [alert["code"] for alert in alerts]


def _card(project: _Project, doc: Doc) -> dict:
    alerts = list(doc.alerts)
    # A negated statement only matters when the status claims a homologation.
    alerts += [a for a in doc.evidence_alerts if a["code"] != "homologation_negated_in_text" or doc.column == "DONE"]
    summary = (doc.fields.get("summary_short", "") + " " + doc.fields.get("summary_medium", "")).strip()
    claim = summary_claim(summary)
    if claim == "positive" and doc.column != "DONE":
        alerts.append(_alert("summary_divergence", "summary_claims_homologation"))
    if claim == "pending" and doc.column == "DONE":
        alerts.append(_alert("summary_divergence", "summary_claims_pending"))
    timeline = _timeline(doc.body)
    if timeline["receipt_success"] and doc.column != "DONE":
        alerts.append(_alert("receipt_success_not_homologation"))
    external = list(project.external.get(doc.abspath, []))
    if doc.archived:
        alerts.append(_alert("archived_source"))
    return {
        "card_id": f"{project.id}:{doc.id}",
        "project_id": project.id,
        "kind": doc.kind,
        "id": doc.id,
        "title": _clean(doc.meta["title"]),
        "summary": _clean(doc.fields.get("summary_short", "") or doc.meta.get("summary_short", "")),
        "column": doc.column,
        "raw_status": _clean(doc.raw_status, 120),
        "status_key": doc.key,
        "reason": doc.reason,
        "alerts": alerts,
        "source": {"path": doc.rel, "sha256": doc.sha, "archived": doc.archived},
        "links": {"request": None, "batches": [], "backlog": [], "reviews": []},
        "attempts": [],
        "homologation_evidence": [],
        "timeline": timeline,
        "external_refs": external,
    }
