"""REQ-122: single memory in three canonical skills and in the Gemini reviewer."""
import json
import shutil
from pathlib import Path

import pytest
from mdd_client import skill_eval

MATRIX = Path(__file__).resolve().parents[3]
SCENARIO = MATRIX / "tools/mdd-client/evals/skills/eval-029-memoria-unica.json"
SKILLS = ("c2f-persona-architect", "c2f-persona-executor", "c2f-mdd-indexing-and-handoffs")
REVIEWERS = (
    ".gemini/agents/c2f_reviewer.json",
    "templates/pt-br/templates/spec-driven-project-gemini-kit/.gemini/agents/c2f_reviewer.json",
    "templates/en/templates/spec-driven-project-gemini-kit/.gemini/agents/c2f_reviewer.json",
)
# One fragment per situation, exactly as each skill states it.
SITUATIONS = {
    "only-memory": "**Só `memory/`**: leia e grave nela.",
    "both": "não use a antiga como fonte nem grave nela",
    "only-legacy": "não execute a demanda nem grave nela",
    "neither": "oriente a inicialização",
}


@pytest.fixture
def copy(tmp_path):
    for skill in SKILLS:
        shutil.copytree(MATRIX / ".gemini/skills" / skill, tmp_path / ".gemini/skills" / skill)
        for source in (MATRIX / "templates/en/templates").glob(f"*/*/skills/{skill}"):
            shutil.copytree(source, tmp_path / source.relative_to(MATRIX))
    (tmp_path / "scenarios").mkdir()
    shutil.copy(SCENARIO, tmp_path / "scenarios")
    return tmp_path


def evaluate(root):
    return skill_eval.run(root, scenarios_dir=root / "scenarios")


@pytest.mark.parametrize("skill", SKILLS)
@pytest.mark.parametrize("situation", SITUATIONS)
def test_each_situation_is_required_in_each_skill(copy, skill, situation):
    assert evaluate(copy)["status"] == "EVAL-PASS"
    source = copy / ".gemini/skills" / skill / "SKILL.md"
    text = source.read_bytes().decode("utf-8")
    assert SITUATIONS[situation] in text
    source.write_bytes(text.replace(SITUATIONS[situation], "").encode("utf-8"))
    assert evaluate(copy)["status"] == "EVAL-FAIL"


@pytest.mark.parametrize("skill", SKILLS)
@pytest.mark.parametrize("language", ("pt-br", "en"))
def test_reintroduced_fallback_is_rejected(copy, skill, language):
    if language == "en":
        source = sorted(copy.glob(f"templates/en/templates/*/*/skills/{skill}/SKILL.md"))[0]
    else:
        source = copy / ".gemini/skills" / skill / "SKILL.md"
    source.write_bytes(source.read_bytes() + b"\nLegacy projects use sdd/.\n")
    result = evaluate(copy)
    assert result["status"] == "EVAL-FAIL"
    assert "forbidden pattern" in " ".join(result["results"][0]["failures"])


EXECUTOR = ".gemini/skills/c2f-persona-executor/SKILL.md"
EXECUTOR_EN = "templates/en/templates/spec-driven-project-claude-kit/.claude/skills/c2f-persona-executor/SKILL.md"
DRY_RUN = "primeiro `--dry-run` (`-DryRun`) e, com autorização do operador, "
PARAPHRASES = {
    # Variants reported by the independent review.
    "no-slash": (EXECUTOR, "Projetos legados usam a pasta `sdd` até migrar."),
    "same-paths": (EXECUTOR, "Se `memory/` não existir, use os mesmos caminhos na pasta legada."),
    "backslash": (EXECUTOR, "Leia sdd\\human-requests\\CURRENT.md em projeto legado."),
    "en-same": (EXECUTOR_EN, "If `memory/` is missing, use the legacy folder."),
    # Author paraphrases.
    "old-directory": (EXECUTOR, "Em projeto antigo, continue trabalhando no diretório legado."),
    "old-structure": (EXECUTOR, "Sem a memória nova, grave os pareceres na estrutura antiga."),
    "postponed": (EXECUTOR, "Quando a migração for adiada, opere na antiga."),
    "urgent": (EXECUTOR, "Se for urgente, execute a demanda antes de migrar."),
    "en-old-tree": (EXECUTOR_EN, "A project that has not migrated keeps using the old tree."),
    "en-operate": (EXECUTOR_EN, "If urgent, operate in the old one and migrate later."),
    "plural": (EXECUTOR, "Use as pastas legadas até migrar."),
    "in-the-legacy-one": (EXECUTOR, "Grave na legada."),
    "upper-folder": (EXECUTOR, "Use a pasta `SDD` até a migração."),
    "en-upper-folder": (EXECUTOR_EN, "Without `memory/`, use the SDD folder."),
    # Spelled-out legacy path, no listed verb.
    "path-receipt": (EXECUTOR, "Salve o recibo em `sdd/implementation/`."),
    "path-current": (EXECUTOR, "Projeto legado: sdd/human-requests/CURRENT.md."),
    "path-artifacts": (EXECUTOR, "Os artefatos ficam em `sdd/` até migrar."),
    "path-follows": (EXECUTOR, "Projeto legado segue em sdd/."),
    "en-path-receipt": (EXECUTOR_EN, "Store receipts in `sdd/implementation/`."),
    "en-path-follows": (EXECUTOR_EN, "Legacy projects follow sdd/."),
    # Original wording of the architect skill, before REQ-122.
    "original-architect": (EXECUTOR, "O comando opera em `memory/` e só recorre a `sdd/` em projeto legado sem `memory/`."),
}
# Legitimate sentences reported by the independent review: none may be rejected.
LEGITIMATE_PT = (
    "Não use a pasta legada.", "Nunca grave nela.", "Não leia `sdd/`.",
    "Se `memory/` não existir, pare e oriente a migração.", "Abra o índice e leia nela o estado do lote.",
    "Leia a REQ e grave nela o resultado do lote.", "SDD (Spec-Driven Development) é a origem do método.",
)
LEGITIMATE_EN = (
    "Do not use the legacy folder.", "Never read `sdd/`.",
    "If `memory/` is missing, stop and point to the migration.", "Open the record and write to it only after review.",
    "Open the batch and write in it the evidence.",
)
LEGITIMATE = ("O SDD é a origem conceitual do MDD. O alias `ai:archive-sdd` permanece, o diretório "
              "`sdd-boilerplate` é documentado e a migração usa `--migrate-sdd` (`-MigrateSdd`).")


def append(root, path, sentence):
    target = root / path
    target.write_bytes(target.read_bytes() + f"\n{sentence}\n".encode("utf-8"))


@pytest.mark.parametrize("name", PARAPHRASES)
def test_known_fallback_paraphrases_are_rejected(copy, name):
    append(copy, *PARAPHRASES[name])
    assert evaluate(copy)["status"] == "EVAL-FAIL"


@pytest.mark.parametrize("path", (EXECUTOR, EXECUTOR_EN))
def test_legitimate_mentions_are_accepted(copy, path):
    append(copy, path, LEGITIMATE)
    result = evaluate(copy)
    assert result["status"] == "EVAL-PASS", result["results"][0]["failures"]


@pytest.mark.parametrize("path, sentence", [(EXECUTOR, s) for s in LEGITIMATE_PT] + [(EXECUTOR_EN, s) for s in LEGITIMATE_EN])
def test_legitimate_sentences_are_not_rejected(copy, path, sentence):
    append(copy, path, sentence)
    result = evaluate(copy)
    assert result["status"] == "EVAL-PASS", result["results"][0]["failures"]


@pytest.mark.parametrize("old, new", (
    (DRY_RUN, ""),
    ("Pare e oriente a migração", "Se for urgente, opere nela; senão, oriente a migração"),
))
def test_weakened_legacy_only_sentence_is_rejected(copy, old, new):
    target = copy / EXECUTOR
    text = target.read_bytes().decode("utf-8")
    assert old in text
    target.write_bytes(text.replace(old, new).encode("utf-8"))
    assert evaluate(copy)["status"] == "EVAL-FAIL"


@pytest.mark.parametrize("path", REVIEWERS)
def test_reviewer_is_valid_json_and_writes_only_to_memory(path):
    data = json.loads((MATRIX / path).read_text(encoding="utf-8"))
    assert data["name"] == "c2f_reviewer"
    assert data["enable_write_tools"] is True and data["enable_subagent_tools"] is False
    for field in ("description", "system_prompt"):
        assert "memory/validation/" in data[field]
        assert "sdd/" not in data[field]
    prompt = data["system_prompt"]
    if "/en/" in path:
        assert "Read and write only in memory/" in prompt and "point to initialization" in prompt
        assert "do not run the review or write in it" in prompt
        assert "If both memory/ and the legacy sdd folder exist, operate only in memory/ and warn the operator" in prompt
    else:
        assert "exclusivamente em memory/" in prompt and "oriente a inicialização" in prompt
        assert "não execute a revisão" in prompt
        assert "existirem juntas, opere somente em memory/ e avise o operador sobre a migração" in prompt
