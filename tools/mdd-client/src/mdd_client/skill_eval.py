"""Skill regression evals (ARCH-018 Phase 4): ``mdd eval``.

A scenario is a JSON file in ``tools/mdd-client/evals/skills/`` that pins one critical
Conn2Flow trap to the canonical skill text (``.gemini/skills/<skill>/SKILL.md`` plus its
``subskills/``) and, optionally, to every registered translation copy in
``templates/<lang>/templates/*/*/skills/<skill>/``. Related skill checks can share
one scenario and contribute to the same verdict.

Providers are pluggable. ``deterministic`` (default) is offline, needs no API key and is
fully reproducible in pytest/CI: it checks required terms/regexes and forbidden
anti-patterns. A future LLM provider only has to implement :class:`Provider`.

``mdd eval --local`` (ARCH-021) evaluates the active local skills of a project instead: see :func:`run_local`.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol

from . import local_skills
from .bootstrap import KITS
from .storage import is_link, linked

SCENARIOS = Path("tools/mdd-client/evals/skills")
SKILLS = Path(".gemini/skills")
TEMPLATES = Path("templates")
# Keep in sync with scripts/skills/generate-skills-index.cjs (Skill Budget).
BUDGET = {"persona": 200, "core": 300, "governance": 200}
GOVERNANCE_C2F = {"c2f-mdd-indexing-and-handoffs", "c2f-multilingual-skills-governance", "c2f-infra-health-check"}
ASSERTIONS = ("must_include", "must_match", "must_not_include", "must_not_match")
FIELDS = {"id", "title", "skill", "trap", "subskills", "translations", "max_lines"}
RELATED_FIELDS = FIELDS - {"id", "title", "trap"}
ID = re.compile(r"^EVAL-\d{3}-[a-z0-9-]+$")


def category(skill: str) -> str:
    if skill.startswith("c2f-persona-"):
        return "persona"
    return "core" if skill.startswith("c2f-") and skill not in GOVERNANCE_C2F else "governance"


def _text(path: Path) -> str:
    return path.read_bytes().decode("utf-8-sig").replace("\r\n", "\n")


def _lines(content: str) -> int:
    return content.count("\n") + (0 if content.endswith("\n") or not content else 1)


@dataclass
class Scenario:
    id: str
    title: str
    skill: str
    trap: str
    path: str
    assertions: dict[str, list[str]]
    subskills: list[str] = field(default_factory=list)
    translations: dict[str, dict[str, list[str]]] = field(default_factory=dict)
    max_lines: int | None = None
    related_skills: list[Scenario] = field(default_factory=list)


@dataclass
class Corpus:
    """What a provider may read for one skill: canonical text, subskills and translation copies."""

    skill: str
    text: str
    lines: int
    subskills: dict[str, str]
    translations: dict[str, dict[str, str]]

    @property
    def combined(self) -> str:
        return "\n".join([self.text, *self.subskills.values()])


class Provider(Protocol):
    name: str

    def evaluate(self, scenario: Scenario, corpus: Corpus) -> list[str]:
        """Return the failure messages for one scenario (empty list means PASS)."""


def _check(content: str, assertions: dict[str, list[str]], where: str) -> list[str]:
    failures = []
    for term in assertions.get("must_include", []):
        if term not in content:
            failures.append(f"{where}: missing required term {term!r}")
    for pattern in assertions.get("must_match", []):
        if not re.search(pattern, content, re.M):
            failures.append(f"{where}: no match for required pattern {pattern!r}")
    for term in assertions.get("must_not_include", []):
        if term in content:
            failures.append(f"{where}: forbidden anti-pattern present {term!r}")
    for pattern in assertions.get("must_not_match", []):
        if match := re.search(pattern, content, re.M):
            failures.append(f"{where}: forbidden pattern {pattern!r} matched {match[0]!r}")
    return failures


class DeterministicProvider:
    """Offline provider: literal/regex assertions over the skill corpus. No network, no model."""

    name = "deterministic"

    def evaluate(self, scenario: Scenario, corpus: Corpus) -> list[str]:
        failures = _check(corpus.combined, scenario.assertions, f"{scenario.skill} (pt-br)")
        for rel in scenario.subskills:
            if rel not in corpus.subskills:
                failures.append(f"{scenario.skill}: required subskill missing {rel}")
        if scenario.max_lines is not None and corpus.lines > scenario.max_lines:
            failures.append(f"{scenario.skill}: {corpus.lines} lines exceeds scenario max_lines {scenario.max_lines}")
        for language, assertions in sorted(scenario.translations.items()):
            copies = corpus.translations.get(language, {})
            if not copies:
                failures.append(f"{scenario.skill} ({language}): no translation copy found in templates/")
            for where, content in sorted(copies.items()):
                failures += _check(content, assertions, f"{where} ({language})")
        return failures


PROVIDERS: dict[str, Callable[[], Provider]] = {"deterministic": DeterministicProvider}


def register_provider(name: str, factory: Callable[[], Provider]) -> None:
    """Plug a provider (e.g. an LLM judge) without touching the runner."""
    if not re.fullmatch(r"[a-z][a-z0-9_-]{1,39}", name):
        raise ValueError(f"Invalid provider name: {name}")
    PROVIDERS[name] = factory


def _strings(value, label: str) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(item, str) and item for item in value):
        raise ValueError(f"{label} must be a list of non-empty strings")
    return value


def _assertions(raw: dict, label: str) -> dict[str, list[str]]:
    unknown = set(raw) - set(ASSERTIONS)
    if unknown:
        raise ValueError(f"{label}: unknown assertion keys {sorted(unknown)}")
    result = {key: _strings(raw[key], f"{label}.{key}") for key in ASSERTIONS if key in raw}
    for pattern in result.get("must_match", []) + result.get("must_not_match", []):
        re.compile(pattern)
    return result


def _skill_check(raw: dict, label: str, *, scenario_id: str, title: str, trap: str, path: str) -> Scenario:
    if not isinstance(raw.get("skill"), str) or not raw["skill"].strip():
        raise ValueError(f"{label}: field 'skill' is required")
    max_lines = raw.get("max_lines")
    if max_lines is not None and (not isinstance(max_lines, int) or max_lines < 1):
        raise ValueError(f"{label}: max_lines must be a positive integer")
    assertions = _assertions({k: raw[k] for k in ASSERTIONS if k in raw}, label)
    if not any(assertions.values()):
        raise ValueError(f"{label}: at least one assertion is required")
    translations = {lang: _assertions(value, f"{label}.translations.{lang}")
                    for lang, value in (raw.get("translations") or {}).items()}
    subskills = _strings(raw["subskills"], f"{label}.subskills") if raw.get("subskills") else []
    return Scenario(scenario_id, title, raw["skill"], trap, path, assertions, subskills, translations, max_lines)


def load_scenarios(directory: Path) -> list[Scenario]:
    if not directory.is_dir():
        raise ValueError(f"Scenario directory not found: {directory}")
    scenarios, seen = [], set()
    for path in sorted(directory.glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        label = path.name
        for key in ("id", "title", "trap"):
            if not isinstance(raw.get(key), str) or not raw[key].strip():
                raise ValueError(f"{label}: field {key!r} is required")
        if not ID.match(raw["id"]) or raw["id"] in seen:
            raise ValueError(f"{label}: invalid or duplicated id {raw['id']!r}")
        seen.add(raw["id"])
        unknown = set(raw) - FIELDS - set(ASSERTIONS) - {"related_skills"}
        if unknown:  # A typo (e.g. must_have) must never silently weaken a scenario.
            raise ValueError(f"{label}: unknown assertion keys {sorted(unknown)}")
        metadata = dict(scenario_id=raw["id"], title=raw["title"], trap=raw["trap"], path=path.as_posix())
        scenario = _skill_check(raw, label, **metadata)
        related = raw.get("related_skills", [])
        if not isinstance(related, list) or not all(isinstance(check, dict) for check in related):
            raise ValueError(f"{label}: related_skills must be a list of skill checks")
        skills = {scenario.skill}
        for index, check in enumerate(related):
            location = f"{label}.related_skills[{index}]"
            unknown = set(check) - RELATED_FIELDS - set(ASSERTIONS)
            if unknown:
                raise ValueError(f"{location}: unknown assertion keys {sorted(unknown)}")
            parsed = _skill_check(check, location, **metadata)
            if parsed.skill in skills:
                raise ValueError(f"{location}: duplicate skill {parsed.skill!r}")
            skills.add(parsed.skill)
            scenario.related_skills.append(parsed)
        scenarios.append(scenario)
    return scenarios


def load_corpus(matrix: Path, skill: str, languages: set[str]) -> Corpus:
    base = matrix / SKILLS / skill
    source = base / "SKILL.md"
    if not source.is_file():
        raise ValueError(f"Canonical skill not found: {skill}")
    text = _text(source)
    subskills = {}
    if (base / "subskills").is_dir():
        for path in sorted((base / "subskills").rglob("*")):
            if is_link(path):
                raise ValueError(f"Refusing linked subskill: {path}")
            if path.is_file():
                subskills[path.relative_to(base).as_posix()] = _text(path)
    translations: dict[str, dict[str, str]] = {}
    for language in sorted(languages):
        root = matrix / TEMPLATES / language / "templates"
        copies = {}
        for path in sorted(root.glob(f"*/*/skills/{skill}/SKILL.md")):
            extra = path.parent / "subskills"
            parts = [_text(path)]
            if extra.is_dir():
                parts += [_text(p) for p in sorted(extra.rglob("*")) if p.is_file() and not linked(extra, p)]
            copies[path.relative_to(matrix).as_posix()] = "\n".join(parts)
        translations[language] = copies
    return Corpus(skill=skill, text=text, lines=_lines(text), subskills=subskills, translations=translations)


def run(matrix: Path, *, skill: str | None = None, provider: str = "deterministic",
        scenarios_dir: Path | None = None) -> dict:
    """Run every scenario (optionally only one skill) and return a stable JSON-able report."""
    matrix = matrix.resolve()
    if provider not in PROVIDERS:
        raise ValueError(f"Unknown provider: {provider} (available: {'|'.join(sorted(PROVIDERS))})")
    engine = PROVIDERS[provider]()
    directory = scenarios_dir.resolve() if scenarios_dir else matrix / SCENARIOS
    scenarios = load_scenarios(directory)
    if skill:
        scenarios = [s for s in scenarios if any(check.skill == skill for check in (s, *s.related_skills))]
        if not scenarios:
            raise ValueError(f"No eval scenario covers skill: {skill}")
    if not scenarios:
        raise ValueError(f"No eval scenarios in {directory}")
    corpora: dict[tuple[str, frozenset[str]], Corpus] = {}
    coverage = {}
    results = []
    for scenario in scenarios:
        failures, metrics = [], {}
        for check in (scenario, *scenario.related_skills):
            languages = set(check.translations)
            key = (check.skill, frozenset(languages))
            if key not in corpora:
                corpora[key] = load_corpus(matrix, check.skill, languages)
            corpus = corpora[key]
            failures.extend(engine.evaluate(check, corpus))
            budget = BUDGET[category(check.skill)]
            state = "OVER" if corpus.lines > budget else "NEAR" if corpus.lines >= -(-budget * 8 // 10) else "OK"
            coverage[check.skill] = state
            metrics[check.skill] = {"lines": corpus.lines, "budget": budget, "budget_state": state,
                                    "subskills": len(corpus.subskills),
                                    "translation_copies": {k: len(v) for k, v in sorted(corpus.translations.items())}}
        result = {"id": scenario.id, "title": scenario.title, "skill": scenario.skill, "trap": scenario.trap,
                  "status": "PASS" if not failures else "FAIL", "failures": failures,
                  "metrics": metrics.pop(scenario.skill)}
        if metrics:
            result["related_skills"] = metrics
        results.append(result)
    failed = [r for r in results if r["status"] == "FAIL"]
    return {"status": "EVAL-FAIL" if failed else "EVAL-PASS", "provider": provider,
            "scenarios": len(results), "passed": len(results) - len(failed), "failed": len(failed),
            "skills": sorted(coverage),
            "budget_attention": [{"skill": name, "state": state} for name, state in sorted(coverage.items())
                                 if state != "OK"],
            "results": results}


# ── Project-local skills (ARCH-021): mdd eval --local ───────────────────────

LOCAL_BUDGET = 200  # Lines of SKILL.md, the ceiling of the governance skills.
MIN_TERMS = 2
RULE = f"terms/v1: at least {MIN_TERMS} different terms of one Gatilho item appear in the case"
# Words that connect a sentence in Portuguese or English and say nothing about its subject.
COMMON_WORDS = frozenset(
    "que com sem para por pelo pela dos das nos nas aos uma uns umas este esta esse essa isso isto ele ela eles elas seu sua "
    "seus suas mas mais menos muito nao sim nem quando como onde qual quais ser sao foi era tem ter ha ate entre sobre apos antes "
    "depois durante cada todo toda todos todas outro outra outros outras mesmo mesma tambem ainda apenas somente leia agir "
    "the and for with without from into this that these those not are was were has have had when where which how all any each "
    "before after but only also use used using its their then than".split())


def _terms(text: str) -> set[str]:
    """Words of three or more letters or digits, without accents, case, a final ``s``, the connecting ones nor comments."""
    plain = unicodedata.normalize("NFKD", re.sub(r"<!--.*?(?:-->|$)", " ", text, flags=re.S)).encode("ascii", "ignore").decode().lower()
    words = {word for word in re.findall(r"[a-z0-9]{3,}", plain) if word not in COMMON_WORDS}
    return {word[:-1] if len(word) > 3 and word.endswith("s") else word for word in words}


def _items(text: str, title: str) -> list[str]:
    """The top-level list items of a section; text outside a list is one more item, unless it only introduces it."""
    items, fence, listed = [""], False, False
    for line in local_skills._content(text, title).split("\n"):
        bullet = None if fence else re.match(r"(?:[-*+]|\d+[.)])\s+", line)
        if bullet:
            items.append(line[bullet.end():])
            listed = True
        else:
            items[-1] += "\n" + line
        if line.lstrip().startswith(("```", "~~~")):
            fence = not fence
    if listed and items[0].rstrip().endswith(":"):
        items.pop(0)
    return [item.strip() for item in items if item.strip()]


def fires(skill: str, case: str) -> list[str]:
    """Terms by which the Gatilho of a SKILL.md text matches the case; empty when the skill stays quiet."""
    words = _terms(case)
    for item in _items(skill, "Gatilho"):
        terms = _terms(item)
        shared = terms & words
        if shared and len(shared) >= min(MIN_TERMS, len(terms)):
            return sorted(shared)
    return []


def activated(project: Path, case: str, kit: str = ".gemini") -> list[str]:
    """Local skills that a client of the project sees in its own folder and whose trigger matches the case."""
    skills = local_skills._local_skills(project, Path(kit) / "skills")
    return sorted(name for name, raw in skills.items() if fires(local_skills._text(raw), case))


def _clients(project: Path) -> list[str]:
    return [kit for kit in KITS.values() if (project / kit / "skills").is_dir()]


def _cases(text: str, title: str, failures: list[str]) -> list[tuple[int, str]]:
    """The numbered cases of a section. One without a subject (N/A, a comment) proves nothing: it fails and is not counted."""
    cases = []
    for number, case in enumerate(_items(text, title), 1):
        if len(_terms(case)) < MIN_TERMS:
            failures.append(f"{title} {number}: no subject to test, it needs at least {MIN_TERMS} terms")
        else:
            cases.append((number, case))
    return cases


def _local_result(root: Path, name: str, raw: bytes, others: list[Path]) -> dict:
    text, clients, failures = local_skills._text(raw), _clients(root), []
    try:
        local_skills._check_skill(root, name, text)
    except ValueError as exc:
        failures.append(str(exc))
    lines = _lines(text)
    if lines > LOCAL_BUDGET:
        failures.append(f"{lines} lines exceeds the budget of {LOCAL_BUDGET}")
    failures += [f"not up to date in {copy}: run sync-skills.cjs --local-skills" for copy in local_skills._mirrors(root, name)]
    warnings = [f"Gatilho {number}: fewer than {MIN_TERMS} terms ({', '.join(sorted(terms)) or 'none'}), too broad or never matched"
                for number, item in enumerate(_items(text, "Gatilho"), 1) if len(terms := _terms(item)) < MIN_TERMS]
    positives, counterexamples = _cases(text, "Teste positivo", failures), _cases(text, "Contraexemplo", failures)
    avoided = 0
    for number, case in positives:
        silent = [kit for kit in clients if name not in activated(root, case, kit)]
        avoided += not silent
        if silent:
            failures.append(f"Teste positivo {number}: the skill does not activate in {', '.join(silent)}")
    undue = 0
    for number, case in counterexamples:
        if shared := fires(text, case):
            undue += 1
            failures.append(f"Contraexemplo {number}: the skill activates by {', '.join(shared)}")
    for other in others:
        found = [kit for kit in _clients(other) if (other / kit / "skills" / name / "SKILL.md").is_file()]
        undue += sum(any(name in activated(other, case, kit) for kit in found) for _, case in positives)
        if found:
            failures.append(f"present in another project, {other.name}: {', '.join(found)}")
    state = "OVER" if lines > LOCAL_BUDGET else "NEAR" if lines >= -(-LOCAL_BUDGET * 8 // 10) else "OK"
    return {"skill": name, "status": "FAIL" if failures else "PASS", "failures": failures, "warnings": warnings,
            "metrics": {"reincidencia_evitada": avoided, "casos_positivos": len(positives),
                        "ativacoes_indevidas": undue, "contraexemplos": len(counterexamples),
                        "casos_em_outros_projetos": len(positives) * sum(bool(_clients(other)) for other in others),
                        "linhas": lines, "orcamento": LOCAL_BUDGET, "estado_orcamento": state,
                        "bytes": len(text.encode("utf-8"))}}


def run_local(project: Path, *, skill: str | None = None, isolated_from: Sequence[Path] = ()) -> dict:
    """Evaluate the active local skills of a project (``.gemini/skills/<name>/SKILL.md`` with ``scope: local``).

    Read-only, offline and mechanical. A skill *activates* for a case when ``RULE`` holds. Metrics per skill:

    ``reincidencia_evitada``: cases of its Teste positivo for which it activates in every client installed in the
    project, so a session that meets the known error would find the skill. The goal is ``casos_positivos``.
    ``ativacoes_indevidas``: cases of its Contraexemplo for which it activates, plus its positive cases replayed in each
    ``isolated_from`` project where a copy with its name is found and activates. The goal is zero.
    ``linhas``: lines of SKILL.md, the context it costs whenever it is read (``bytes`` is the same without line endings
    of the checkout). The ceiling is ``LOCAL_BUDGET``.

    A case with fewer than ``MIN_TERMS`` terms (N/A, a comment, an empty fence) fails and does not count. A trigger item with
    fewer than that is only a warning. ``casos_em_outros_projetos`` counts the replays really made: a project without client
    folders has nothing to examine and adds none; ``isolated_from`` lists the folders examined in each one.

    They do not measure whether an agent obeys the skill, how a client really chooses skills, the truth of the solution
    nor time saved. The cases are the ones the skill itself declares: words, not meaning.
    """
    root = local_skills._project(project)
    # By name, never by absolute path, which changes between machines; equal names keep the given order.
    others = sorted(dict.fromkeys(other.resolve() for other in isolated_from), key=lambda other: other.name)
    for other in others:
        if not other.is_dir() or other == root:
            raise ValueError(f"--isolated-from needs the folder of another project: {other}")
    skills = local_skills._local_skills(root)
    orphans = sorted(f"{kit}/skills/{name}" for kit in _clients(root) if kit != ".gemini"
                     for name in local_skills._local_skills(root, Path(kit) / "skills")
                     if not local_skills._source(root, name).is_file())
    base = root / SKILLS
    undeclared = sorted(folder.name for folder in (base.iterdir() if base.is_dir() else ())
                        if (folder / "SKILL.md").is_file() and folder.name not in skills
                        and not folder.name.startswith(local_skills.RESERVED) and folder.name not in local_skills.RESERVED_NAMES)
    if skill:
        if skill not in skills:
            raise ValueError(f"No active local skill: {skill}")
        skills, orphans, undeclared = {skill: skills[skill]}, [], []
    results = [_local_result(root, name, raw, others) for name, raw in sorted(skills.items())]
    failed = sum(result["status"] == "FAIL" for result in results)
    return {"status": "EVAL-FAIL" if failed or orphans else "EVAL-PASS" if results else "EVAL-EMPTY",
            "scope": "local", "project": root.name, "rule": RULE,
            "skills": len(results), "passed": len(results) - failed, "failed": failed,
            "metrics": {key: sum(result["metrics"][key] for result in results)
                        for key in ("reincidencia_evitada", "ativacoes_indevidas", "linhas")},
            "isolated_from": [{"project": other.name, "clients": _clients(other)} for other in others],
            "orphans": orphans, "without_scope": undeclared, "results": results}
