"""ARCH-021 / REQ-172: mdd eval --local, the deterministic evaluation of project-local skills."""

import json
import os
import subprocess
import sys

import pytest
from mdd_client import local_skills, skill_eval
from mdd_client.cli import app
from typer.testing import CliRunner

SKILL = "acme-loja-exportar-csv"
SECTIONS = {"Gatilho": "- O CSV exportado abre no Excel com acentos trocados.", "Limites": "- Só CSV aberto no Excel.",
            "Procedimento": "- Grave com utf-8-sig.", "Teste positivo": "- Exportar pedidos em CSV e abrir no Excel.",
            "Contraexemplo": "- Resposta JSON de uma API."}


def skill_text(name=SKILL, scope="scope: local\n", extra="", **sections):
    body = "".join(f"\n## {title}\n\n{sections.get(title.replace(' ', '_'), text)}\n" for title, text in SECTIONS.items())
    return (f"---\nname: {name}\ndescription: Leia antes de exportar\n{scope}learnings: LRN-001\nrequests: REQ-010\n"
            f"batches: BATCH-012\n---\n\n# CSV\n{body}{extra}")


def put(root, text=None, name=SKILL, kit=".gemini"):
    path = root / kit / "skills" / name / "SKILL.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((text or skill_text(name)).encode("utf-8"))
    return path


@pytest.fixture
def projects(tmp_path):
    roots = [tmp_path / "acme-loja", tmp_path / "beta-site"]
    for root in roots:
        (root / "memory").mkdir(parents=True)
    return roots


def only(root, **options):
    return skill_eval.run_local(root, **options)["results"][0]


def test_a_good_skill_passes_and_the_report_is_exact(projects):
    text = skill_text()
    put(projects[0], text)
    put(projects[0], text, kit=".claude")
    (projects[1] / ".codex/skills").mkdir(parents=True)
    assert skill_eval.run_local(projects[0], isolated_from=[projects[1]]) == {
        "status": "EVAL-PASS", "scope": "local", "project": "acme-loja", "rule": skill_eval.RULE, "skills": 1, "passed": 1,
        "failed": 0, "metrics": {"reincidencia_evitada": 1, "ativacoes_indevidas": 0, "linhas": text.count("\n")},
        "isolated_from": [{"project": "beta-site", "clients": [".codex"]}], "orphans": [], "without_scope": [], "results": [{
            "skill": SKILL, "status": "PASS", "failures": [], "warnings": [], "metrics": {
                "reincidencia_evitada": 1, "casos_positivos": 1, "ativacoes_indevidas": 0, "contraexemplos": 1,
                "casos_em_outros_projetos": 1, "linhas": text.count("\n"), "orcamento": 200, "estado_orcamento": "OK",
                "bytes": len(text.encode("utf-8"))}}]}


def test_the_report_has_the_same_bytes_for_any_order_folder_and_line_ending(tmp_path):
    outputs = []
    for folder, names, ending in (("um", ("a", "b"), "\n"), ("dois", ("b", "a"), "\r\n")):
        root = tmp_path / folder / "acme-loja"
        (root / "memory").mkdir(parents=True)
        for name in names:
            put(root, skill_text(f"acme-loja-{name}").replace("\n", ending), f"acme-loja-{name}")
        outputs += [CliRunner().invoke(app, ["eval", "--local", "--path", str(root), "--json"]).stdout_bytes for _ in range(2)]
    assert len(set(outputs)) == 1 and b"acme-loja-a" in outputs[0] and str(tmp_path.name).encode() not in outputs[0]


@pytest.mark.parametrize(("text", "message"), [
    *((skill_text(**{title.replace(" ", "_"): ""}), f"missing ## {title}") for title in SECTIONS),
    (skill_text("acme-loja-outra"), "needs name"), (skill_text(extra="\nlinha" * 200), "exceeds the budget of 200"),
    (skill_text(extra="\nsenha: " + "hunter2\n"), "skill: password")])
def test_structure_and_budget_are_required(projects, text, message):
    put(projects[0], text)
    result = only(projects[0])
    assert result["status"] == "FAIL" and any(message in failure for failure in result["failures"])


@pytest.mark.parametrize("name", ["c2f-exportar-csv", "mdd-workflow", "sdd-workflow"])
def test_a_canonical_name_is_a_collision(projects, name):
    put(projects[0], name=name)
    assert "reserved for the canonical" in only(projects[0])["failures"][0]


def test_near_budget_is_only_reported(projects):
    put(projects[0], skill_text(extra="linha\n" * (165 - skill_text().count("\n"))))
    result = only(projects[0])
    assert (result["status"], result["metrics"]["linhas"], result["metrics"]["estado_orcamento"]) == ("PASS", 165, "NEAR")


def test_a_trigger_that_misses_or_overreaches_fails(projects):
    put(projects[0], skill_text(Teste_positivo="- Emitir a nota fiscal.\n- Abrir o CSV no Excel.",
                                Contraexemplo="- Planilha do Excel com acentos na fonte.\n- Resposta JSON."))
    result = only(projects[0])
    assert (result["metrics"]["reincidencia_evitada"], result["metrics"]["casos_positivos"]) == (1, 2)
    assert (result["metrics"]["ativacoes_indevidas"], result["metrics"]["contraexemplos"]) == (1, 2)
    assert result["failures"] == ["Teste positivo 1: the skill does not activate in .gemini",
                                  "Contraexemplo 1: the skill activates by acento, excel"]


def test_an_installed_client_without_the_skill_does_not_avoid_the_error(projects):
    put(projects[0])
    (projects[0] / ".codex/skills").mkdir(parents=True)
    result = only(projects[0])
    assert result["metrics"]["reincidencia_evitada"] == 0
    assert result["failures"] == [f"not up to date in .codex/skills/{SKILL}: run sync-skills.cjs --local-skills",
                                  "Teste positivo 1: the skill does not activate in .codex"]
    put(projects[0], skill_text(extra="\nversão antiga\n"), kit=".codex")  # Outdated, although it still activates.
    result = only(projects[0])
    assert (result["status"], result["metrics"]["reincidencia_evitada"]) == ("FAIL", 1)


def test_a_copy_in_another_project_is_an_undue_activation(projects):
    put(projects[0])
    put(projects[1], kit=".cursor")
    result = only(projects[0], isolated_from=[projects[1]])
    assert result["metrics"]["ativacoes_indevidas"] == 1
    assert result["failures"] == ["present in another project, beta-site: .cursor"]


def test_the_other_projects_are_listed_by_name_and_only_the_examined_ones_count(projects, tmp_path):
    put(projects[0])
    others = [tmp_path / folder for folder in ("1/zeta", "2/alfa", "3/zeta")]
    for other in others:
        other.mkdir(parents=True)
    (others[2] / ".claude/skills").mkdir(parents=True)
    report = skill_eval.run_local(projects[0], isolated_from=[*others, others[0]])
    assert report["isolated_from"] == [{"project": "alfa", "clients": []}, {"project": "zeta", "clients": []},
                                       {"project": "zeta", "clients": [".claude"]}]
    assert report["results"][0]["metrics"]["casos_em_outros_projetos"] == 1


@pytest.mark.parametrize("title", ["Teste positivo", "Contraexemplo"])
@pytest.mark.parametrize("case", ["-", "N/A", "- (preencher)", "<!-- TODO -->", "- <!-- escrever depois um caso real", "- Não se aplica",
                                  "```\n```"])
def test_a_case_without_subject_fails_and_is_not_counted(projects, title, case):
    put(projects[0], skill_text(**{title.replace(" ", "_"): case}))
    result = only(projects[0])
    assert result["status"] == "FAIL" and f"{title} 1: no subject to test, it needs at least 2 terms" in result["failures"]
    assert result["metrics"]["casos_positivos" if title == "Teste positivo" else "contraexemplos"] == 0


def test_a_trigger_of_one_term_is_only_a_warning(projects):
    put(projects[0], skill_text(Gatilho="- O CSV exportado abre no Excel.\n- Excel\n- N/A"))
    result = only(projects[0])
    assert (result["status"], result["warnings"]) == ("PASS", [
        "Gatilho 2: fewer than 2 terms (excel), too broad or never matched",
        "Gatilho 3: fewer than 2 terms (none), too broad or never matched"])
    text = CliRunner().invoke(app, ["eval", "--local", "--path", str(projects[0])]).stdout
    assert "  - warning: Gatilho 2: fewer than 2 terms (excel)" in text


@pytest.mark.parametrize("name", ["padaria-são", "магазин"])
def test_the_output_survives_a_console_that_is_not_utf8(tmp_path, name):
    root, other = tmp_path / name, tmp_path / f"{name}-2"
    (root / "memory").mkdir(parents=True)
    put(root)
    put(other)
    env = {key: value for key, value in os.environ.items() if key != "PYTHONUTF8"} | {"PYTHONIOENCODING": "cp1252"}

    def run(*args):
        return subprocess.run([sys.executable, "-X", "utf8=0", "-m", "mdd_client.cli", "eval", "--local", "--path", str(root), *args],
                              check=False, capture_output=True, env=env, timeout=120)

    result = run("--json")
    assert result.returncode == 0 and json.loads(result.stdout.decode("ascii"))["project"] == name
    result = run("--isolated-from", str(other))
    assert result.returncode == 1 and b"present in another project" in result.stdout
    assert result.stdout.decode("cp1252").splitlines()[-1] == "EVAL-FAIL" and b"Traceback" not in result.stderr


def test_a_copy_without_source_fails_and_a_skill_without_scope_is_listed(projects):
    put(projects[0], kit=".claude")
    put(projects[0], skill_text("acme-manual", scope=""), "acme-manual")
    put(projects[0], skill_text("c2f-x", scope=""), "c2f-x")
    report = skill_eval.run_local(projects[0])
    assert (report["status"], report["orphans"], report["without_scope"]) == (
        "EVAL-FAIL", [f".claude/skills/{SKILL}"], ["acme-manual"])


@pytest.mark.parametrize(("trigger", "case", "terms"), [
    ("- O CSV abre no Excel", "csvs no EXCEL", ["csv", "excel"]), ("- O CSV abre no Excel", "só o Excel", []),
    ("- Exportação", "a exportacao falhou", ["exportacao"]), ("- de um", "de um", []),
    ("- CSV e nota\n- Excel e frete", "CSV com frete", []),  # Terms of different items do not add up.
    ("Acione quando exportar pedidos:\n\n- frete grátis", "exportar pedidos", []),
    ("Ao exportar pedidos.\n- frete grátis", "exportar pedidos", ["exportar", "pedido"]),
    ("1. frete grátis\n2. nota fiscal", "a nota fiscal", ["fiscal", "nota"]),
    ("- frete\n```\n- nota fiscal\n```", "a nota fiscal", ["fiscal", "nota"])])
def test_the_matching_rule(trigger, case, terms):
    assert skill_eval.fires(f"## Gatilho\n\n{trigger}\n", case) == terms


def test_cli_codes(projects):
    def run(*args):
        return CliRunner().invoke(app, ["eval", *args])

    here = ["--local", "--path", str(projects[0])]
    empty = run(*here, "--json")
    assert empty.exit_code == 0
    report = json.loads(empty.stdout)
    assert (report["status"], report["results"], report["metrics"]) == (
        "EVAL-EMPTY", [], {"reincidencia_evitada": 0, "ativacoes_indevidas": 0, "linhas": 0})
    put(projects[0])
    put(projects[0], name="acme-loja-outra")
    ok = run(*here, "--skill", SKILL, "--isolated-from", str(projects[1]))
    assert ok.exit_code == 0 and ok.stdout.endswith("EVAL-PASS\n") and "reincidencia_evitada=1" in ok.stdout
    put(projects[0], kit=".claude", name="acme-loja-velha")
    put(projects[0], skill_text("acme-manual", scope=""), "acme-manual")
    failed = run(*here)
    assert failed.exit_code == 1 and "Copy without source: .claude/skills/acme-loja-velha" in failed.stdout
    assert "Without scope: local, not evaluated: acme-manual" in failed.stdout
    for args, message in (([*here, "--skill", "acme-nada"], "No active local skill"), ([*here, "--provider", "llm"], "does not take"),
                          ([*here, "--matrix", "."], "does not take"), (["--path", "."], "need --local"),
                          ([*here, "--isolated-from", str(projects[0])], "another project")):
        refused = run(*args)
        assert refused.exit_code == 1 and message in " ".join(refused.output.split())


def test_the_matrix_has_no_local_skills_to_evaluate(projects):
    marker = projects[0] / local_skills.MATRIX_MARKER
    marker.parent.mkdir(parents=True)
    marker.write_text("", encoding="utf-8")
    with pytest.raises(ValueError, match="matrix"):
        skill_eval.run_local(projects[0])
