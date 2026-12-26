"""Supervised learning cycle for project-local skills (ARCH-021).

A learning is ``memory/learnings/LRN-XXX-<slug>.md``. It may back a proposal in
``memory/learnings/skill-proposals/<skill>/SKP-XXX.md``, which no client discovers. Only
``approve`` writes ``.gemini/skills/<skill>/SKILL.md``, the versioned source that sync-skills.cjs
mirrors, and it keeps what was there in ``memory/learnings/skill-snapshots/<skill>/`` for
``rollback``. Nothing here reaches the network, the matrix or another project.
"""

from __future__ import annotations

import hashlib
import ipaddress
import json
import os
import re
import unicodedata
from collections.abc import Iterable, Mapping, Sequence
from contextlib import suppress
from datetime import UTC, datetime
from pathlib import Path

from . import feedback
from .bootstrap import KITS
from .core.indexer import FENCE, HEADER, KEY, _quote, parse, render, write_index
from .storage import TRIES, contained, insist, is_link, lock, write

LEARNINGS = Path("memory/learnings")
PROPOSALS = LEARNINGS / "skill-proposals"
SNAPSHOTS = LEARNINGS / "skill-snapshots"
DRAFTS = LEARNINGS / "feedback-drafts"
MIRROR_BACKUPS = "skill-mirror-backups"  # Whole skill folders kept by sync-skills.cjs: neither learnings nor proposals.
SKILLS = Path(".gemini/skills")
KINDS = ("fact", "learning", "reusable_procedure")
TEXTS = ("title", "problem", "reproduction", "cost", "solution", "evidence")
LEARNING_FIELDS = ("id", "title", "status", "date", "author", "target_repo", "summary_short", "kind", "theme",
                   "problem", "reproduction", "cost", "solution", "evidence", "request", "batch")
# Prefixed, because a skill written by hand may have its own id, status, date or author.
PROPOSAL_FIELDS = tuple(f"proposal_{key}" for key in (
    "id", "status", "date", "author", "action", "base_sha256", "superseded_by", "approved_by", "approved_date"))
SECTIONS = {"trigger": "Gatilho", "limits": "Limites", "procedure": "Procedimento",
            "positive_test": "Teste positivo", "counterexample": "Contraexemplo"}
PROPOSED, APPROVED, SUPERSEDED, ROLLED_BACK = "proposed", "approved", "superseded", "rolled-back"
RESERVED = "c2f-"
# Canonical skills outside that prefix, and the old names sync-skills.cjs still migrates.
RESERVED_NAMES = frozenset((
    "continue-mdd-batch", "mdd-memory-gardening", "mdd-workflow", "project-validation", "raise-spec-change",
    "review-current-batch", "start-mdd-slice",
    "continue-sdd-batch", "sdd-memory-gardening", "sdd-workflow", "start-sdd-slice"))
MATRIX_MARKER = Path("scripts/skills/sync-skills.cjs")
MIRROR_NOTICE = "Until next_step runs, the deactivated skill is still visible to the clients in pending_mirrors"
REVIEW_NOTICE = "This check only knows patterns: a person must read the draft before submitting it"
NAME = re.compile(r"[a-z0-9][a-z0-9-]{0,63}")

# ── Sanitization ────────────────────────────────────────────────────────────

_SEP = r"(?:[\\/]|%5c|%2f)+"
# The words only count whole: usuario-real, usuario.real and "Usuario Real" are accounts.
_PLACEHOLDER = (r"(?![<${*\[]|%[\w.-]+%|%[sd]\b|\.{3}|(?:x{3,}|redacted|public|usu[aá]rio|user|username)"
                r"(?![\w-]|\.\w|\x20[^\\/\s]+[\\/]))")
_VALUE = r"""["']?\s*(?:=>|[:=])\s*["']?""" + _PLACEHOLDER
SECRETS = tuple((label, re.compile(pattern, re.I)) for label, pattern in (
    ("private key", r"-----BEGIN [A-Z ]*PRIVATE KEY"),
    ("access token", r"\b(?:gh[pousr]_|github_pat_|glpat-|npm_|hf_|xox[abeoprs]-|sk[-_]|[rp]k_(?:live|test)_|whsec_|APP_USR-)"
                     r"(?=[\w-]*\d)[\w-]{16,}"),
    ("cloud key", r"\b(?:(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[\w-]{30,})"),
    ("JWT", r"\beyJ[\w-]{8,}\.[\w-]{8,}"),
    ("authorization header", r"\b(?:Bearer|Basic)\s+(?=[\w.~+/=-]*\d)[\w.~+/=-]{16,}"),
    ("credentials in URL", r"\b[a-z][a-z0-9+.-]*://[^\s/:@]*:" + _PLACEHOLDER + r"[^\s/@]+@"),
    ("password", r"(?:password|passwd|passphrase|pwd|senha)" + _VALUE + r"[^\s\"',;]{4,}"),
    ("password", r"--(?:password|passwd|senha)[ =]+[\"']?" + _PLACEHOLDER + r"[^\s\"'-][^\s\"']{3,}"),
    ("secret", r"(?:secret|(?:access|refresh|auth|api|session|csrf)[ _-]?token|(?:api|access|private|secret)[ _-]?key|"
               r"chave(?:[ _-]de)?[ _-]api)" + _VALUE + r"[^\s\"',;]{4,}"),
    ("secret", r"(?:token|credential|credencial)" + _VALUE + r"(?:(?=[^\s\"',;]*\d)[^\s\"',;]{8,}|[^\s\"',;]{16,})"),
    ("session cookie", r"(?:sess(?:ion)?[_-]?id|_session|\bsess|\bsid|remember_\w+|logged_in\w*)" + _VALUE + r"[^\s\"',;]{6,}"),
    ("session cookie", r"\bcookie[\"']?\s*:\s*[\"']?[^\s=;]+=" + _PLACEHOLDER + r"[^\s;]{4,}"),
    ("secret", r"--(?:token|secret|api-key)[ =]+[\"']?" + _PLACEHOLDER + r"(?=\S*\d)[^\s\"']{8,}"),
))
PERSONAL = tuple(re.compile(pattern, re.I) for pattern in (
    rf"(?<![\w.\\/])(?:[a-z]:|/mnt/[a-z]|/[a-z])?(?:{_SEP})?(?:Users|Documents and Settings){_SEP}{_PLACEHOLDER}[^\s\\/\"'`]",
    rf"(?<![\w.])/home/+{_PLACEHOLDER}[^\s\\/\"'`]",
    rf"wsl(?:\$|\.localhost){_SEP}[^\s\\/]+{_SEP}home{_SEP}{_PLACEHOLDER}[^\s\\/\"'`]",
    rf"\b[a-z]--Users-{_PLACEHOLDER}\w",
))
_VERSION = r"(?!v?\d+(?:\.\d+)*(?![\w.]))"  # typer@0.12 is a package.
EMAIL = re.compile(r"[\w.+-]+@" + _VERSION + r"[\w-]+(?:\.[\w-]+)+")
ADDRESS = re.compile(r"(?<![\w.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w]|\.\d)")
URL_HOST = re.compile(r"\b[a-z][a-z0-9+.-]*://(?:[^\s/@]*@)?([^\s/:?#\"'`<>()\[\]]+)", re.I)
# Any ending counts, except file extensions (.py, .md and .sh are also real TLDs) and calls such as json.dumps().
BARE_HOST = re.compile(r"(?<![\w.@-])((?:[^\W_]+(?:-+[^\W_]+)*\.)+(?:xn--[a-z0-9-]+|[a-z]{2,24}))(?![\w(-]|\.\w)", re.I)
FILE_ENDINGS = frozenset(
    "py pyc md mdx js cjs mjs jsx ts cts mts tsx json jsonl php phtml css scss less html htm xml svg yml yaml toml ini cfg conf "
    "env txt csv tsv log sql sqlite db sh bash bat cmd ps vbs exe dll so png jpg jpeg gif webp ico bmp pdf doc docx xls xlsx "
    "ppt pptx zip tar gz tgz rar lock vue java kt go rs rb cpp cs swift vsix snapshot bak tmp map min tpl dist example sample "
    "invalid woff ttf eot mov avi wav ogg webm blend ipynb gradle properties".split())
# With only two labels, requests.get and pathlib.Path look like hosts: these endings tell them apart. The endings that are
# also everyday attributes (id, name, email, host, is, as, top, data) stay out; in a URL or a longer name any ending counts.
HOST_ENDINGS = frozenset(
    "com org net edu gov mil biz info pro mobi asia eu lat rio br pt us uk ca mx ar cl co pe uy bo ec ve de fr es it nl be ch at "
    "pl se dk fi ie cz hu ro gr ru ua tr il ae in jp cn kr hk tw sg th vn ph au nz za ao mz cv me tv fm cc ws gg to sh ly xyz "
    "digital app dev io ai cloud tech online site website web store shop loja page link live blog news media agency studio design "
    "art marketing consulting solutions services systems software company business group global world space club vip life work "
    "network center academy school education university health clinic care dental fitness bank finance money capital insurance "
    "legal law adv travel tours restaurant cafe bar beer food house homes land realty rent auto cars energy eco green zone one "
    "team community social events photo photos video games fun ltd inc llc".split()) - FILE_ENDINGS
CODE_ROOTS = frozenset("os sys self this cls json re path np pd window document console process module exports math".split())
USER_HOST = re.compile(r"[\w.+-]+@" + _VERSION + r"[^\W_][\w-]*(?![\w.-]*\.\w)")
UNC = re.compile(r"(?<![\w:\\])\\{2,}[\w.$-]+\\+[\w.$-]+")
IPV6 = re.compile(r"(?<![\w:.])[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,8}(?![\w:])", re.I)
CPF = re.compile(r"(?<![\w.-])\d{3}\.\d{3}\.\d{3}-\d{2}(?![\w-])|(?<![\w.-])\d{11}(?![\w-])")
PHONE = re.compile(
    r"(?<![\w.-])(?:\+55[\s.-]?\(?\d{2}\)?[\s.-]?\d{4,5}|(?:55[\s.-]?)?(?:\(\d{2}\)[\s.-]?9?\d{4}|\d{2}[\s.-]?9\d{4}|"
    r"\d{2}[\s.-]\d{4}(?=-)))[\s.-]?\d{4}(?![\w-])")
PUBLIC_HOSTS = ("localhost", "example.com", "example.org", "example.net", "python.org", "pypi.org", "nodejs.org",
                "npmjs.com", "github.com", "php.net", "mozilla.org", "w3.org", "yaml.org", "json-schema.org", "tailwindcss.com")
# The host is public, but a path in it names whose repository it is: only these owners are not a finding.
REPOSITORY = re.compile(r"(?<![\w-])github\.com(?::\d+)?[/:]+(?:(?:repos|orgs|users)/+)?([\w-][\w.-]*)(?:/+[\w.-]+)?", re.I)
PUBLIC_OWNERS = frozenset(("actions", "github", "cli", "python", "nodejs", "microsoft", "astral-sh", "pytest-dev"))
# Folder names too common to identify a project, and the ones already public.
GENERIC_NAMES = {"project", "projeto", "app", "site", "web", "api", "test", "demo", "repo", "workspace",
                 "conn2flow", "conn2flow-ai-workspace"}


def sensitive(text: str) -> list[str]:
    """Labels of the secrets and personal paths in ``text``; never the values, which would end up in logs."""
    text = unicodedata.normalize("NFC", text)
    found = [label for label, pattern in SECRETS if pattern.search(text)]
    # The account of this machine is known: it counts after any prefix, such as a network share.
    own = re.compile(rf"(?:Users|home){_SEP}{re.escape(unicodedata.normalize('NFC', Path.home().name))}(?![\w])", re.I)
    if any(pattern.search(text) for pattern in (*PERSONAL, own)):
        found.append("personal path")
    return list(dict.fromkeys(found))


def _sanitized(fields: Mapping[str, str]) -> None:
    problems = [f"{field}: {label}" for field, value in fields.items() for label in sensitive(value)]
    if problems:
        raise ValueError(f"Unsanitized content, nothing was written ({'; '.join(problems)}). "
                         "Replace it with a placeholder such as <token> or %USERPROFILE%")


def _public(host: str) -> bool:
    return any(host == known or host.endswith("." + known) for known in PUBLIC_HOSTS)


def _ipv6(text: str) -> bool:
    try:
        return not ipaddress.IPv6Address(text).is_loopback and text != "::"
    except ValueError:
        return False


def _cpf(text: str) -> bool:
    """The punctuated form always counts; eleven loose digits only with valid check digits."""
    if not text.isdigit():
        return True
    digits = [int(char) for char in text]
    return len(set(digits)) > 1 and all(
        digits[size] == sum(digits[n] * (size + 1 - n) for n in range(size)) * 10 % 11 % 10 for size in (9, 10))


def _bare_hosts(text: str) -> list[str]:
    labels = [(host, host.casefold().split(".")) for host in BARE_HOST.findall(text)]
    return [host for host, parts in labels if parts[-1] not in FILE_ENDINGS and parts[0] not in CODE_ROOTS
            and (len(parts) > 2 or parts[-1] in HOST_ENDINGS or parts[-1].startswith("xn--"))]


def _private(fields: Mapping[str, str]) -> list[dict[str, str]]:
    findings = []
    for field, value in fields.items():
        value = unicodedata.normalize("NFC", value)
        findings += [{"field": field, "type": label} for label in sensitive(value)]
        hosts = [host.casefold().rstrip(".") for host in URL_HOST.findall(value) + _bare_hosts(value)]
        for kind, values in (
                ("email", EMAIL.findall(value)),
                ("user@host", USER_HOST.findall(value)),
                ("private domain", [host for host in hosts if not _public(host) and not ADDRESS.fullmatch(host)]),
                ("private repository", [match[0] for match in REPOSITORY.finditer(value)
                                        if match[1].casefold() not in PUBLIC_OWNERS]),
                ("IP address", [ip for ip in ADDRESS.findall(value) if ip not in ("127.0.0.1", "0.0.0.0")]),
                ("IP address", [ip for ip in IPV6.findall(value) if _ipv6(ip)]),
                ("network share", UNC.findall(value)),
                ("CPF", [cpf for cpf in CPF.findall(value) if _cpf(cpf)]),
                ("phone", PHONE.findall(value))):
            findings += [{"field": field, "type": kind, "value": item} for item in dict.fromkeys(values)]
    return findings


def _named(term: str) -> re.Pattern[str]:
    """``acme-loja`` also as ``acme loja``, ``acme_loja`` or ``acmeloja``."""
    words = [re.escape(word) for word in re.split(r"[\s._-]+", term) if word]
    return re.compile(r"(?<![^\W_])" + r"[\s._-]*".join(words) + r"(?![^\W_])", re.I)


# ── Files ───────────────────────────────────────────────────────────────────

def _today(today: str | None) -> str:
    return today or datetime.now(UTC).date().isoformat()


def _slug(text: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")[:48].strip("-")
    if not slug:
        raise ValueError(f"No letters or digits to build a name from: {text!r}")
    return slug


def _root(path: Path) -> Path:
    root = path.resolve()
    if not (root / "memory").is_dir():
        raise ValueError(f"Project has no memory/ folder: {root}")
    return root


def _project(path: Path) -> Path:
    """A root that may own local skills. In the matrix a rule is universal and belongs to its curation."""
    root = _root(path)
    if (root / MATRIX_MARKER).is_file():
        raise ValueError("This is the matrix of the canonical skills, which has no local ones. "
                         "Send a universal rule through mdd feedback submit")
    return root


def _files(folder: Path, pattern: str) -> list[Path]:
    """Matching files at any depth, archive included, without following links nor entering the mirror backups."""
    found = []
    for directory, children, names in os.walk(folder, followlinks=False):
        children[:] = [child for child in children if child != MIRROR_BACKUPS]
        found += [Path(directory) / name for name in names if re.fullmatch(pattern, name, re.I)]
    return sorted(found)


def _next_id(root: Path, prefix: str) -> str:
    """Caller owns the MDD lock, so the number stays reserved until the file exists. Archived ones count."""
    numbers = [int(re.search(r"\d+", path.name)[0]) for path in _files(root / LEARNINGS, prefix + r"-\d{3,}\b.*\.md")]
    return f"{prefix}-{max(numbers, default=0) + 1:03d}"


def _guard_links(root: Path) -> None:
    """Fail before the first write: the indexes refuse links, and the record would already be stored."""
    folder = contained(root, root / LEARNINGS)
    if folder.is_dir():
        render(root, folder)


def _reindex(root: Path, folder: Path) -> None:
    """The index of ``folder`` and of each parent up to memory/learnings/."""
    learnings = root / LEARNINGS
    while folder.is_relative_to(learnings):
        write_index(root, folder)
        folder = folder.parent


def _text(raw: bytes) -> str:
    return raw.decode("utf-8-sig").replace("\r\n", "\n")


def _sha(raw: bytes | None) -> str:
    """Line endings do not count: Git changes them at checkout."""
    return "" if raw is None else hashlib.sha256(_text(raw).encode("utf-8")).hexdigest()


def _load(path: Path) -> bytes | None:
    return path.read_bytes() if path.is_file() else None


def _fields(text: str, updates: Mapping[str, str], drop: Iterable[str] = ()) -> str:
    """``text`` with those frontmatter fields replaced, added or dropped; every other line stays as it is."""
    match = HEADER.match(text)
    rest, lines, inside = dict(updates), [], False

    def entry(key: str) -> str:
        value = rest.pop(key)
        return f"{key}: {value if key in ('name', 'scope') else _quote(value)}"

    for line in match[1].split("\n"):
        if inside and line.startswith((" ", "\t")):
            continue  # The rest of a block value that is being replaced.
        found = KEY.match(line)
        key = found[1] if found else ""
        inside = key in rest or key in drop
        if key in rest:
            lines.append(entry(key))
        elif key not in drop:
            lines.append(line)
    lines += [entry(key) for key in list(rest)]
    return "---\n" + "\n".join(lines) + "\n---\n" + text[match.end():]


def _links(meta: Mapping[str, str], field: str) -> list[str]:
    return [item.strip() for item in meta.get(field, "").split(",") if item.strip()]


# ── Learnings ───────────────────────────────────────────────────────────────

def record(path: Path, data: Mapping[str, str | None], *, today: str | None = None) -> dict:
    """Store one sanitized learning. It never proposes nor activates a skill."""
    root = _root(path)
    values = {key: str(data.get(key) or "").strip() for key in (*TEXTS, "kind", "theme", "request", "batch", "author")}
    values["title"] = " ".join(values["title"].split())
    if values["kind"] not in KINDS:
        raise ValueError(f"Invalid kind: {values['kind'] or '(empty)'} (expected {'|'.join(KINDS)})")
    missing = [key for key in TEXTS if not values[key]]
    if missing:
        raise ValueError(f"Required: {', '.join('--' + key for key in missing)}")
    _sanitized(values)
    for key, prefix in (("request", "REQ"), ("batch", "BATCH")):
        values[key] = values[key].upper()
        if not re.fullmatch(prefix + r"-\d{2,}[A-Z]?", values[key]):
            raise ValueError(f"The learning needs its {prefix}-XXX link, got: {values[key] or '(empty)'}")
    values["theme"] = _slug(values["theme"] or values["title"])
    values["author"] = values["author"] or "executor"
    with lock(root):
        _guard_links(root)
        identity = _next_id(root, "LRN")
        meta = {**values, "id": identity, "status": "active", "date": _today(today), "target_repo": root.name,
                "summary_short": " ".join(values["problem"].split())[:140]}
        body = [f"# {identity} — {values['title']}"]
        for heading, key in (("Problema e causa raiz", "problem"), ("Reprodução mínima", "reproduction"),
                             ("Custo observado", "cost"), ("Solução testada / Como evitar", "solution"),
                             ("Evidência", "evidence")):
            body += [f"## {heading}", values[key]]
        body += ["## Origem", f"{values['request']} / {values['batch']} · `{values['kind']}`"]
        header = "\n".join(f"{key}: {_quote(meta[key])}" for key in LEARNING_FIELDS)
        target = root / LEARNINGS / f"{identity}-{_slug(values['title'])}.md"
        write(root, target, f"---\n{header}\n---\n\n" + "\n\n".join(body) + "\n")
        _reindex(root, target.parent)
    return {"id": identity, "path": target.relative_to(root).as_posix(), "kind": meta["kind"], "theme": meta["theme"],
            "status": meta["status"]}


def _documents(root: Path, folder: Path, pattern: str) -> list[tuple[Path, dict[str, str], str]]:
    found = []
    for path in _files(root / folder, pattern):
        text = _text(contained(root, path).read_bytes())
        found.append((path, parse(text)[0], text))
    return found


def _learning(root: Path, identity: str) -> dict[str, str]:
    if not re.fullmatch(r"LRN-\d{3,}", identity, re.I):
        raise ValueError(f"Invalid learning ID: {identity}")
    matches = [meta for path, meta, _ in _documents(root, LEARNINGS, re.escape(identity) + r"-.*\.md")
               if "compacted" not in path.relative_to(root).parts]  # The original is beside it.
    if len(matches) != 1:
        raise ValueError(f"Learning not found or not unique: {identity}")
    meta = {key: matches[0].get(key, "") for key in LEARNING_FIELDS}
    if meta["kind"] not in KINDS:
        raise ValueError(f"{identity} was not written by mdd learn record: it has no valid kind")
    return meta


def list_learnings(path: Path, *, kind: str | None = None, proposals: bool = False, status: str | None = None) -> list[dict]:
    """Current learnings, or the skill proposals with ``proposals``."""
    root = _root(path)
    folder, pattern = (PROPOSALS, r"SKP-\d{3,}\.md") if proposals else (LEARNINGS, r"LRN-\d{3,}-.*\.md")
    fields = {**{key: f"proposal_{key}" for key in ("id", "action", "status", "date")}, "name": "name", "learnings": "learnings"} \
        if proposals else {key: key for key in ("id", "title", "kind", "theme", "status", "date", "request", "batch", "summary_short")}
    rows = [{**{key: meta.get(field, "") for key, field in fields.items()}, "path": file.relative_to(root).as_posix()}
            for file, meta, _ in _documents(root, folder, pattern) if "archive" not in file.relative_to(root).parts]
    return [row for row in rows if (not kind or row.get("kind") == kind) and (not status or row["status"] == status)]


# ── Skills ──────────────────────────────────────────────────────────────────

def _source(root: Path, name: str) -> Path:
    return root / SKILLS / name / "SKILL.md"


def _check_label(name: str) -> None:
    if name.startswith(RESERVED) or name in RESERVED_NAMES:
        raise ValueError(f"{name}: the {RESERVED}* prefix and the names of the matrix are reserved for the canonical skills")
    if not NAME.fullmatch(name):
        raise ValueError(f"Invalid skill name: {name}")


def _check_name(root: Path, name: str) -> None:
    _check_label(name)
    for kit in KITS.values():
        raw = _load(root / kit / "skills" / name / "SKILL.md")
        if raw is not None and parse(_text(raw))[0].get("scope") != "local":
            raise ValueError(f"{kit}/skills/{name} already exists without scope: local and was left untouched")


def _local_skills(root: Path, skills: Path = SKILLS) -> dict[str, bytes]:
    base = root / skills
    folders = sorted(base.iterdir()) if base.is_dir() else []
    found = {folder.name: raw for folder in folders if not is_link(folder) and (raw := _load(folder / "SKILL.md")) is not None}
    return {name: raw for name, raw in found.items() if parse(_text(raw))[0].get("scope") == "local"}


def _related_canonical(root: Path, theme: str) -> list[str]:
    """Canonical skills sharing two words with the theme: the reviewer checks whether one already covers it."""
    installed = {folder.name for kit in KITS.values() if (root / kit / "skills").is_dir()
                 for folder in (root / kit / "skills").iterdir() if folder.name.startswith(RESERVED)}
    return sorted(name for name in installed if len(_tokens(theme) & _tokens(name.removeprefix(RESERVED))) >= 2)


def _sections(text: str) -> dict[str, tuple[int, int]]:
    """Line range of the content below each level-two heading, ignoring what is inside code fences."""
    found, title, start, fence = {}, None, 0, ""
    lines = text.split("\n")
    for number, line in enumerate([*lines, "## "]):
        mark = FENCE.match(line)
        if mark and not fence:
            fence = mark[2]
        elif mark and mark[2].startswith(fence) and not mark[3].strip():
            fence = ""
        elif re.match(r"#{1,2} ", line) and (not fence or number == len(lines)):
            if title and title not in found:
                found[title] = (start, number)
            title, start = line[3:].strip() if line.startswith("## ") else None, number + 1
    return found


def _content(text: str, title: str) -> str:
    start, end = _sections(text).get(title, (0, 0))
    return "\n".join(text.split("\n")[start:end]).strip()


def _item(value: str) -> str:
    """One list item; the indentation keeps a heading or fence of the learning inside it."""
    return "- " + "\n".join(value.strip().splitlines()).replace("\n", "\n  ")


def _add(text: str, title: str, value: str) -> str:
    """Append an item to a section, creating the section; what is already there is not repeated."""
    item, ranges = _item(value), _sections(text)
    if title not in ranges:
        return f"{text.rstrip()}\n\n## {title}\n\n{item}\n"
    if item in [present.strip() for present in re.split(r"(?m)^(?=- )", _content(text, title))]:
        return text
    lines = text.split("\n")
    start, end = ranges[title]
    before = "\n".join(lines[:end]).rstrip()
    gap = "\n" if end > start and _content(text, title) else "\n\n"
    return before + gap + item + "\n" + ("\n" + "\n".join(lines[end:]) if end < len(lines) else "")


def _check_skill(root: Path, name: str, text: str) -> None:
    """The whole contract of a local skill, asked when proposing and again when approving an edited proposal."""
    _check_name(root, name)
    meta, _, has, errors = parse(text)
    if not has or errors:
        raise ValueError(f"{name}: unsupported frontmatter ({'; '.join(errors) or 'absent'})")
    if meta.get("name") != name or meta.get("scope") != "local":
        raise ValueError(f"{name}: the frontmatter needs name: {name} and scope: local")
    missing = [key for key in ("description", "learnings", "requests", "batches") if not meta.get(key, "").strip()]
    missing += [f"## {title}" for title in SECTIONS.values() if not _content(text, title)]
    if missing:
        raise ValueError(f"{name}: missing {', '.join(missing)}")
    _sanitized({"skill": text})


def _proposals(root: Path) -> list[tuple[Path, dict[str, str], str]]:
    return _documents(root, PROPOSALS, r"SKP-\d{3,}\.md")


def _tokens(theme: str) -> set[str]:
    return {word for word in theme.split("-") if len(word) > 2} or {theme}


def _target(known: Mapping[str, Mapping[str, str]], candidate: str, theme: str, learning: str, prefix: str, new: bool) -> str:
    """The skill that already covers the theme, or ``candidate``. In doubt it asks: no duplicate, no wrong merge."""
    if candidate in known:
        return candidate
    themes = {name: meta.get("theme") or name.removeprefix(prefix + "-") for name, meta in known.items()}
    same = [name for name, meta in known.items() if themes[name] == theme or learning in _links(meta, "learnings")]
    if len(same) == 1:
        return same[0]
    words = _tokens(theme)
    close = same or [name for name, other in themes.items()
                     if words <= _tokens(other) or words >= _tokens(other)
                     or 2 * len(words & _tokens(other)) >= len(words | _tokens(other))]
    if close and not new:
        raise ValueError(f"Similar local skill: {', '.join(close)}. Use --skill <name> to update it or --new for another theme")
    return candidate


def propose(path: Path, learning: str, *, slug: str | None = None, prefix: str | None = None, skill: str | None = None,
            new: bool = False, description: str | None = None, author: str = "curator", today: str | None = None,
            **parts: str | None) -> dict:
    """Write a pending proposal that creates a local skill or updates the one that covers the theme.

    A pending proposal for the same skill is superseded by the new one, which carries its content.
    """
    root = _project(path)
    unknown = set(parts) - set(SECTIONS)
    if unknown:
        raise TypeError(f"Unknown sections: {', '.join(sorted(unknown))}")
    with lock(root):
        _guard_links(root)
        lesson = _learning(root, learning)
        if lesson["kind"] == "fact":
            raise ValueError(f"{lesson['id']} is an isolated fact: only learning and reusable_procedure can become a skill")
        prefix = _slug(prefix or root.name)
        theme = _slug(slug or lesson["theme"] or lesson["title"]).removeprefix(prefix + "-")
        installed = _local_skills(root)
        waiting = {meta.get("name", ""): (file, meta, text) for file, meta, text in _proposals(root)
                   if meta.get("proposal_status") == PROPOSED}
        known = {name: meta for name, (_, meta, _) in waiting.items()} | {
            name: parse(_text(raw))[0] for name, raw in installed.items()}
        if skill:
            _check_name(root, skill)
            if skill not in known:
                raise ValueError(f"No local skill or pending proposal to update: {skill}")
            name = skill
        else:
            if theme.startswith(RESERVED):
                _check_name(root, theme)
            candidate = f"{prefix}-{theme}"[:64].rstrip("-")
            _check_name(root, candidate)
            name = _target(known, candidate, theme, lesson["id"], prefix, new)
        current = installed.get(name)
        old = waiting.get(name)
        stale = bool(old) and old[1].get("proposal_base_sha256", "") != _sha(current)
        base = _fields(old[2], {}, PROPOSAL_FIELDS) if old and not stale else _text(current) if current is not None else None
        given = {key: (parts.get(key) or "").strip() for key in SECTIONS}
        content = given | {key: given[key] or lesson[source] for key, source in
                           (("trigger", "problem"), ("procedure", "solution"), ("positive_test", "reproduction"))}
        if base is None:
            missing = [key for key in ("limits", "counterexample") if not content[key]]
            if missing:
                raise ValueError(f"A new skill needs {' and '.join('--' + key for key in missing)}")
            summary = description or "Leia antes de agir quando: " + " ".join(content["trigger"].split())[:240]
            text = _fields("---\n\n---\n", {"name": name, "description": summary, "scope": "local", "theme": theme})
            text = text.replace("---\n\n", "---\n", 1) + f"\n# {lesson['title']}\n"
        else:
            errors = parse(base)[3]
            if errors:
                raise ValueError(f"{name}: unsupported frontmatter ({'; '.join(errors)})")
            text = _fields(base, {"description": description} if description else {})
        meta = parse(text)[0]
        text = _fields(text, {field: ", ".join(dict.fromkeys([*_links(meta, field), lesson[key]])) for field, key in
                              (("learnings", "id"), ("requests", "request"), ("batches", "batch"))})
        for key, title in SECTIONS.items():
            if content[key]:
                text = _add(text, title, content[key])
        if text == base:
            raise ValueError(f"{name} already covers {lesson['id']}: nothing new to propose")
        _check_skill(root, name, text)
        _sanitized({"author": author})
        action = "create" if current is None else "update"
        identity = _next_id(root, "SKP")
        target = root / PROPOSALS / name / f"{identity}.md"
        write(root, target, _fields(text, {
            "proposal_id": identity, "proposal_status": PROPOSED, "proposal_date": _today(today), "proposal_author": author,
            "proposal_action": action, "proposal_base_sha256": _sha(current)}))
        if old:
            write(root, old[0], _fields(old[2], {"proposal_status": SUPERSEDED, "proposal_superseded_by": identity}))
        _reindex(root, target.parent)
    return {"id": identity, "path": target.relative_to(root).as_posix(), "skill": name, "action": action, "status": PROPOSED,
            "active": False, "learnings": _links(parse(text)[0], "learnings"),
            "superseded": old[1]["proposal_id"] if old else None, "superseded_stale": stale,
            "related_canonical": _related_canonical(root, theme)}


# ── Activation and reversal ─────────────────────────────────────────────────

def _history(root: Path, name: str) -> list[dict]:
    raw = _load(contained(root, root / SNAPSHOTS / name / "history.json"))
    return json.loads(raw) if raw else []


def _stands(entry: Mapping) -> bool:
    """An approval stands until its rollback finishes."""
    return not entry["rollback"] or bool(entry["rollback"].get("in_progress"))


def _save_history(root: Path, name: str, history: list[dict]) -> None:
    folder = root / SNAPSHOTS / name
    write(root, folder / "history.json", json.dumps(history, ensure_ascii=False, indent=2) + "\n")
    _reindex(root, folder)


def _snapshot(root: Path, name: str, sha: str) -> Path:
    """Not a .md name: memory maintenance repairs links in those, and a snapshot keeps its content."""
    return contained(root, root / SNAPSHOTS / name / f"{sha[:16]}.snapshot")


def _keep(root: Path, name: str, raw: bytes | None) -> str:
    sha = _sha(raw)
    if raw is not None and _sha(_load(_snapshot(root, name, sha))) != sha:
        write(root, _snapshot(root, name, sha), raw)
    return sha


def _mirrors(root: Path, name: str) -> list[str]:
    """Installed clients whose copy differs from the source, for sync-skills.cjs or the operator to settle."""
    source = _sha(_load(_source(root, name)))
    return [f"{kit}/skills/{name}" for kit in KITS.values() if kit != ".gemini" and (root / kit / "skills").is_dir()
            and _sha(_load(root / kit / "skills" / name / "SKILL.md")) != source]


def _next_step(root: Path, retired: str = "") -> str:
    """The command that settles the other clients. ``<matriz>`` stays literal: its folder is not known here."""
    target = root.as_posix()
    target = f'"{target}"' if re.search(r"[^\w:/.~-]", target) else target
    return (f"node <matriz>/scripts/skills/sync-skills.cjs --local-skills --target {target} --apply"
            + (f" --confirmar-retirada {retired}" if retired else ""))


def approve(path: Path, proposal: str, *, approved_by: str, today: str | None = None) -> dict:
    """Activate a pending proposal (``SKP-XXX`` or the skill name) in the versioned source, keeping what it replaces."""
    root = _project(path)
    approved_by = approved_by.strip()
    if not approved_by:
        raise ValueError("--approved-by is required: activation is supervised")
    _sanitized({"approved-by": approved_by})
    with lock(root):
        _guard_links(root)
        matches = [item for item in _proposals(root) if item[1].get("proposal_status") == PROPOSED
                   and proposal.casefold() in (item[1].get("proposal_id", "").casefold(), item[0].parent.name)]
        if len(matches) != 1:
            raise ValueError(f"Pending proposal not found or not unique: {proposal}")
        file, meta, text = matches[0]
        name = file.parent.name
        skill = _fields(text, {}, PROPOSAL_FIELDS)
        _check_skill(root, name, skill)
        source = contained(root, _source(root, name))
        current = _load(source)
        # An activation interrupted halfway left its entry in the history: this one takes its place.
        identity, history = meta["proposal_id"], _history(root, name)
        begun = [entry for entry in history if entry["proposal"] == identity and _stands(entry)]
        done = bool(begun) and _sha(current) == begun[-1]["after"]
        if not done and _sha(current) != meta.get("proposal_base_sha256", ""):
            raise ValueError(f"{name} changed after {identity} was written; run propose-skill again")
        if current is not None and b"\r\n" in current:
            skill = skill.replace("\n", "\r\n")
        # The history goes first: from then on an interrupted activation can be rolled back.
        history = [*(entry for entry in history if entry not in begun), {
            "proposal": identity, "approved_by": approved_by, "date": _today(today),
            "before": begun[-1]["before"] if done else _keep(root, name, current),
            "after": _sha(skill.encode("utf-8")), "rollback": None}]
        _save_history(root, name, history)
        write(root, source, skill)
        write(root, file, _fields(text, {"proposal_status": APPROVED, "proposal_approved_by": approved_by,
                                         "proposal_approved_date": _today(today)}))
        _reindex(root, file.parent)
        return {"id": identity, "skill": name, "action": meta.get("proposal_action", ""), "status": APPROVED, "active": True,
                "path": source.relative_to(root).as_posix(), "revision": len(history), "previous": history[-1]["before"] or None,
                "pending_mirrors": _mirrors(root, name), "next_step": _next_step(root)}


def rollback(path: Path, skill: str, *, reason: str, today: str | None = None) -> dict:
    """Undo the last standing approval. What leaves is kept as a snapshot, including edits made by hand.

    Without a previous version the skill is deactivated: only SKILL.md leaves the source folder.
    """
    root = _root(path)
    if not reason.strip():
        raise ValueError("--reason is required for rollback")
    _sanitized({"reason": reason})
    with lock(root):
        _guard_links(root)
        _check_label(skill)
        source = contained(root, _source(root, skill))
        current = _load(source)
        if current is not None and parse(_text(current))[0].get("scope") != "local":
            raise ValueError(f"{SKILLS.as_posix()}/{skill} is without scope: local and was left untouched")
        history = _history(root, skill)
        standing = [entry for entry in history if _stands(entry)]
        if not standing:
            raise ValueError(f"No approval to roll back: {skill}")
        entry = standing[-1]
        previous = _load(_snapshot(root, skill, entry["before"])) if entry["before"] else None
        if _sha(previous) != entry["before"]:
            raise ValueError(f"The snapshot of {skill} is missing or was changed; nothing was rolled back")
        # What leaves is recorded before the source changes: after a failure the same approval still stands, and the
        # next try finishes it without taking the restored version for the one that left.
        begun = entry["rollback"]
        retired = begun["retired"] if begun and _sha(current) == entry["before"] else _keep(root, skill, current)
        entry["rollback"] = {"date": _today(today), "reason": " ".join(reason.split()), "retired": retired, "in_progress": True}
        _save_history(root, skill, history)
        if previous is not None:
            write(root, source, previous)
        elif current is not None:
            insist(source.unlink, TRIES)
        if previous is None and source.parent.is_dir() and not any(source.parent.iterdir()):
            with suppress(OSError):  # An empty folder is not a skill.
                source.parent.rmdir()
        for file, meta, text in _proposals(root):
            if meta.get("proposal_id") == entry["proposal"]:
                write(root, file, _fields(text, {"proposal_status": ROLLED_BACK}))
                _reindex(root, file.parent)
        del entry["rollback"]["in_progress"]
        _save_history(root, skill, history)
        mirrors = _mirrors(root, skill)
        orphans = previous is None and bool(mirrors)
        # Without copies there is nothing to withdraw, and sync-skills.cjs refuses a name that is not an orphan.
        step = _next_step(root, skill if orphans else "") if orphans or previous is not None else None
        return {"skill": skill, "proposal": entry["proposal"], "status": "restored" if previous is not None else "deactivated",
                "active": previous is not None, "restored": entry["before"] or None,
                "snapshot": _snapshot(root, skill, retired).relative_to(root).as_posix() if retired else None,
                "pending_mirrors": mirrors, "next_step": step, "notice": MIRROR_NOTICE if orphans else None}


# ── Promotion ───────────────────────────────────────────────────────────────

def promote_check(path: Path, target: str, *, target_skill: str = "c2f-persona-curator", persona: str = "curator",
                  severity: str = "low", private_terms: Sequence[str] = (), today: str | None = None) -> dict:
    """Look for private data in a learning or active local skill; clean content becomes a local FB draft.

    The draft is a file for a person to read and submit. This function never submits it, and CLEAN is not a guarantee:
    the check only knows patterns. Accepted limits: a loose two-label domain whose ending is not in ``HOST_ENDINGS``
    (minhaloja.pizza, cliente.delivery) or is an everyday attribute (cliente.name) passes, because it looks like code.
    """
    root = _root(path)
    with lock(root):
        _guard_links(root)
        if re.fullmatch(r"LRN-\d{3,}", target, re.I):
            lesson = _learning(root, target)
            source = lesson["id"]
            document = next(text for _, meta, text in _documents(root, LEARNINGS, re.escape(source) + r"-.*\.md")
                            if meta.get("id") == source)
            data = {"summary": lesson["title"], "evidence": lesson["evidence"],
                    "proposal": f"{lesson['problem']}\n\n{lesson['solution']}\n\n{lesson['reproduction']}"}
        else:
            raw = _local_skills(root).get(target)
            if raw is None:
                raise ValueError(f"Not a learning ID nor an active local skill: {target}")
            source, document = target, _text(raw)
            data = {"summary": parse(document)[0].get("description", ""), "evidence": _content(document, "Teste positivo"),
                    "proposal": "\n\n".join(f"### {title}\n\n{_content(document, title)}" for title in SECTIONS.values())}
        findings = _private({**data, "document": _fields(document, {}, ("target_repo",))})
        names = [] if re.sub(r"[\s._-]+", "-", root.name.casefold()) in GENERIC_NAMES else [root.name]
        for term in dict.fromkeys([*names, *(term.strip() for term in private_terms if re.search(r"[^\W_]", term))]):
            pattern = _named(term)
            findings += [{"field": field, "type": "project or client name", "value": term}
                         for field, value in {**data, "target-skill": target_skill}.items() if pattern.search(value)]
        result = {"source": source, "status": "BLOCKED" if findings else "CLEAN", "findings": findings, "draft": None,
                  "submitted": False, "notice": REVIEW_NOTICE}
        if findings:
            return result
        text = feedback.draft({**data, "persona": persona, "skill": target_skill, "kind": "learning", "severity": severity,
                               "repo": "undisclosed"}, today=_today(today))
        folder, number = root / DRAFTS, 1
        file = folder / f"FB-XXX-{source.lower()}.md"
        while (existing := _load(contained(root, file))) is not None and _sha(existing) != _sha(text.encode("utf-8")):
            number += 1  # A draft may have been edited by hand: it stays.
            file = folder / f"FB-XXX-{source.lower()}-{number}.md"
        write(root, file, text)
        _reindex(root, folder)
        return result | {"draft": file.relative_to(root).as_posix()}
