"""ARCH-021 / REQ-172: proof of value of the local skills, from a real error to a session that does not repeat it.

Everything runs as a user would run it: the ``mdd`` command and the real ``scripts/skills/sync-skills.cjs`` of this
matrix, each in its own process, over two temporary projects. No state is shared but the files on disk.

What stands for an agent is mechanical: ``SESSION`` reads the skills of one client folder, keeps those whose trigger
matches the task and returns their procedure. It proves discovery, activation and isolation, not the obedience of a model.
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

MATRIX = Path(__file__).resolve().parents[3]
SYNC = MATRIX / "scripts/skills/sync-skills.cjs"
SKILL = "acme-loja-exportar-csv"
CLIENTS = [".claude", ".codex"]
TIMEOUT = 180

TASK = "Exportar os pedidos da loja em CSV para abrir no Excel"  # The known error, met again in other words.
OTHER_TASK = "Responder os pedidos em JSON na API"  # The counterexample: UTF-8 without BOM is right there.
FIRST = {"title": "Exportar CSV perde acentos no Excel", "theme": "exportar-csv", "req": "REQ-010", "batch": "BATCH-012",
         "problem": "O arquivo CSV aberto no Excel mostra acentos trocados, porque foi gravado sem BOM.",
         "reproduction": "Exportar um pedido com a palavra Ação em CSV e abrir no Excel.",
         "cost": "40 minutos e duas entregas refeitas", "solution": "Grave o arquivo com `utf-8-sig`.",
         "evidence": "Sem BOM a leitura devolve AÃ§Ã£o; com BOM devolve Ação"}
SECOND = FIRST | {"title": "Relatório de clientes com acentos trocados", "req": "REQ-020", "batch": "BATCH-022",
                  "reproduction": "Exportar os clientes em CSV pelo relatório e abrir no Excel.",
                  "solution": "No relatório, passe `utf-8-sig` também ao anexar linhas."}
SCOPE = ["--limits", "Só para CSV aberto no Excel.", "--counterexample", "Resposta JSON de uma API não leva BOM."]

SESSION = """
import json, sys
from pathlib import Path
from mdd_client import local_skills, skill_eval
root, kit, task = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
print(json.dumps({name: local_skills._content((root / kit / "skills" / name / "SKILL.md").read_text(encoding="utf-8"), "Procedimento")
                  for name in skill_eval.activated(root, task, kit)}))
"""


def run(command, code=0):
    result = subprocess.run([str(part) for part in command], check=False, capture_output=True, text=True, encoding="utf-8",
                            timeout=TIMEOUT, env=os.environ | {"PYTHONUTF8": "1"})
    assert result.returncode == code, f"{command}\n{result.stdout}\n{result.stderr}"
    return result.stdout


def learn(root, *args, code=0):
    out = run([sys.executable, "-m", "mdd_client.cli", "learn", *args, "--path", root, "--json"], code)
    return json.loads(out) if code == 0 else out


def evaluate(root, *args, code=0):
    return run([sys.executable, "-m", "mdd_client.cli", "eval", "--local", "--path", root, *args, "--json"], code)


def sync(root, *args, code=0):
    node = shutil.which("node")
    assert node, "node is required: this proof runs the real scripts/skills/sync-skills.cjs and is never skipped"
    return json.loads(run([node, SYNC, *args, "--target", root], code).splitlines()[0])


def mirror(root, *args, code=0):
    return sync(root, "--local-skills", "--apply", *args, code=code)


def session(root, task, kit=".claude"):
    """A new session: another process, which only knows what this client has on disk."""
    return json.loads(run([sys.executable, "-c", SESSION, root, kit, task]))


def export_and_open(procedures):
    """Export with the encoding the procedures order (plain UTF-8 without them) and read as Excel does."""
    ordered = re.findall(r"`(utf-[\w-]+)`", " ".join(procedures))
    raw = "Ação".encode(ordered[0] if ordered else "utf-8")
    return raw.decode("utf-8-sig" if raw.startswith(b"\xef\xbb\xbf") else "cp1252")


def record(root, lesson):
    fields = [part for key, value in lesson.items() for part in (f"--{key}", value)]
    return learn(root, "record", "--kind", "learning", *fields)


def source(root):
    return root / ".gemini/skills" / SKILL / "SKILL.md"


def tree(root):
    return {path.relative_to(root).as_posix(): path.read_bytes() for path in sorted(root.rglob("*")) if path.is_file()}


def local_copies(root):
    """Every file that a client could discover under the name of the skill or of the project."""
    return {path: hashlib.sha256(raw).hexdigest() for path, raw in tree(root).items()
            if re.match(r"\.[a-z]+/skills/acme-", path)}


@pytest.fixture
def projects(tmp_path):
    a, b = tmp_path / "acme-loja", tmp_path / "beta-site"
    for root in (a, b):
        (root / "memory").mkdir(parents=True)
        for client in CLIENTS:
            (root / client / "skills").mkdir(parents=True)
    return a, b


def activate(root):
    record(root, FIRST)
    learn(root, "propose-skill", "LRN-001", *SCOPE)
    return learn(root, "approve", "SKP-001", "--approved-by", "revisor")


def update(root):
    record(root, SECOND)
    proposal = learn(root, "propose-skill", "LRN-002")
    learn(root, "approve", proposal["id"], "--approved-by", "revisor")
    return proposal


def test_step_1_the_error_is_reproduced_and_recorded(projects):
    a, b = projects
    assert session(a, TASK) == {}
    assert export_and_open([]) == "AÃ§Ã£o"
    assert export_and_open([FIRST["solution"]]) == "Ação"
    before = tree(b)
    result = record(a, FIRST)
    assert (result["id"], result["status"], result["theme"]) == ("LRN-001", "active", "exportar-csv")
    assert "Grave o arquivo com `utf-8-sig`." in (a / result["path"]).read_text(encoding="utf-8")
    assert local_copies(a) == {} and tree(b) == before


def test_step_2_a_proposal_is_not_active_until_someone_approves(projects):
    a, _ = projects
    record(a, FIRST)
    proposal = learn(a, "propose-skill", "LRN-001", *SCOPE)
    assert (proposal["status"], proposal["active"], proposal["action"], proposal["skill"]) == ("proposed", False, "create", SKILL)
    assert 'proposal_status: "proposed"' in (a / proposal["path"]).read_text(encoding="utf-8")
    assert mirror(a)["skills"] == [] and local_copies(a) == {} and not list(a.rglob("SKILL.md"))
    assert all(session(a, TASK, kit) == {} for kit in (".gemini", *CLIENTS))
    assert json.loads(evaluate(a))["status"] == "EVAL-EMPTY"

    run([sys.executable, "-m", "mdd_client.cli", "learn", "approve", "SKP-001", "--path", a], code=2)  # Nobody signed it.
    assert not source(a).exists()
    approved = learn(a, "approve", "SKP-001", "--approved-by", "revisor")
    assert (approved["status"], approved["active"], approved["path"]) == ("approved", True, f".gemini/skills/{SKILL}/SKILL.md")
    assert "--local-skills" in approved["next_step"] and "\nscope: local\n" in source(a).read_text(encoding="utf-8")
    assert list(local_copies(a)) == [approved["path"]]


def test_step_3_a_new_session_does_not_repeat_the_error_and_the_other_project_never_sees_the_skill(projects):
    a, b = projects
    untouched = tree(b)
    activate(a)
    assert list(session(a, TASK, ".gemini")) == [SKILL] and session(a, TASK, ".claude") == {}
    assert json.loads(evaluate(a, code=1))["metrics"]["reincidencia_evitada"] == 0  # The other clients are not served yet.
    assert mirror(a)["escritos"] == [f"{kit}/skills/{SKILL}/SKILL.md" for kit in CLIENTS]

    for kit in (".gemini", *CLIENTS):
        found = session(a, TASK, kit)
        assert list(found) == [SKILL] and export_and_open(found.values()) == "Ação"
        assert session(a, OTHER_TASK, kit) == {}
        assert session(b, TASK, kit) == {}
    assert export_and_open(session(b, TASK).values()) == "AÃ§Ã£o"  # Without the skill the error is still there.

    report = evaluate(a, "--isolated-from", b)
    assert evaluate(a, "--isolated-from", b) == report and str(a.parent.name) not in report
    result = json.loads(report)
    assert result["status"] == "EVAL-PASS" and result["isolated_from"] == [{"project": "beta-site", "clients": [".claude", ".codex"]}]
    assert {key: result["results"][0]["metrics"][key] for key in (
        "reincidencia_evitada", "casos_positivos", "ativacoes_indevidas", "contraexemplos", "casos_em_outros_projetos")} == {
        "reincidencia_evitada": 1, "casos_positivos": 1, "ativacoes_indevidas": 0, "contraexemplos": 1,
        "casos_em_outros_projetos": 1}
    assert result["metrics"]["linhas"] == len(source(a).read_text(encoding="utf-8").splitlines()) <= 200

    assert mirror(b)["skills"] == [] and json.loads(evaluate(b))["status"] == "EVAL-EMPTY"
    assert learn(b, "list") == [] and learn(b, "list", "--proposals") == []
    assert tree(b) == untouched

    # The clean result above depends on what is in B: with a copy there, the same command accuses it.
    shutil.copytree(source(a).parent, b / ".claude/skills" / SKILL)
    leaked = json.loads(evaluate(a, "--isolated-from", b, code=1))
    assert (leaked["status"], leaked["metrics"]["ativacoes_indevidas"]) == ("EVAL-FAIL", 1)
    assert leaked["results"][0]["failures"] == ["present in another project, beta-site: .claude"]


def test_step_4_a_second_occurrence_updates_the_same_skill_and_rollback_restores_it(projects):
    a, _ = projects
    activate(a)
    mirror(a)
    first = source(a).read_bytes()
    proposal = update(a)
    assert (proposal["action"], proposal["skill"], proposal["learnings"]) == ("update", SKILL, ["LRN-001", "LRN-002"])
    second = source(a).read_bytes()
    assert second != first and b"tamb\xc3\xa9m ao anexar linhas" in second and "Grave o arquivo com" in second.decode("utf-8")
    assert mirror(a)["sobrescritos"] == [f"{kit}/skills/{SKILL}/SKILL.md" for kit in CLIENTS]
    for kit in (".gemini", *CLIENTS):
        assert [folder.name for folder in (a / kit / "skills").iterdir()] == [SKILL]
    metrics = json.loads(evaluate(a))["metrics"]
    assert (metrics["reincidencia_evitada"], metrics["ativacoes_indevidas"]) == (2, 0)

    undone = learn(a, "rollback", SKILL, "--reason", "regressão")
    assert (undone["status"], undone["proposal"]) == ("restored", "SKP-002")
    assert source(a).read_bytes() == first and (a / undone["snapshot"]).read_bytes() == second
    mirror(a)
    assert set(local_copies(a).values()) == {hashlib.sha256(first).hexdigest()}
    assert json.loads(evaluate(a))["metrics"]["reincidencia_evitada"] == 1


def test_step_5_repeated_syncs_preserve_the_skill(projects):
    a, _ = projects
    activate(a)
    original = source(a).read_bytes()
    first, second = mirror(a), mirror(a)
    assert (first["status"], first["skills"], len(first["escritos"])) == ("PASS", [SKILL], len(CLIENTS))
    assert (second["status"], second["escritos"], second["orfaos"], second["retirados"]) == ("PASS", [], [], [])
    copies = local_copies(a)
    assert len(copies) == 1 + len(CLIENTS) and set(copies.values()) == {hashlib.sha256(original).hexdigest()}

    # The canonical catalog arrives, twice, in the same folders: it neither replaces nor removes the local skill.
    for written in (True, False):
        canonical = sync(a, "--apply", "--all")
        assert canonical["status"] in ("PASS", "DRIFT_WARNING") and canonical["locaisAlteradas"] == 0
        assert canonical["locais"] == len(copies) and bool(canonical["escritos"]) is written
        assert (a / ".claude/skills/mdd-workflow/SKILL.md").is_file() and local_copies(a) == copies
    mirror(a)  # The canonical sync created the folders of the remaining clients.
    assert mirror(a)["escritos"] == [] and source(a).read_bytes() == original
    assert len(local_copies(a)) == 5 and list(session(a, TASK)) == [SKILL]
    assert json.loads(evaluate(a))["status"] == "EVAL-PASS"


def test_extra_a_full_reversal_leaves_no_client_behind(projects):
    a, _ = projects
    activate(a)
    mirror(a)
    original = source(a).read_bytes()
    undone = learn(a, "rollback", SKILL, "--reason", "não ajudou")
    assert (undone["status"], undone["active"]) == ("deactivated", False)
    assert undone["next_step"].endswith(f"--apply --confirmar-retirada {SKILL}")
    assert json.loads(evaluate(a, code=1))["orphans"] == [f"{kit}/skills/{SKILL}" for kit in CLIENTS]

    kept = mirror(a, code=1)  # Without the name nothing is removed (DEC-136).
    assert [item["cliente"] for item in kept["orfaos"]] == CLIENTS and len(local_copies(a)) == len(CLIENTS)
    removed = mirror(a, "--confirmar-retirada", SKILL)
    assert [item["cliente"] for item in removed["retirados"]] == CLIENTS
    assert all((a / item["copia"] / "SKILL.md").read_bytes() == original for item in removed["retirados"])
    assert local_copies(a) == {} and all(session(a, TASK, kit) == {} for kit in (".gemini", *CLIENTS))
    assert json.loads(evaluate(a))["status"] == "EVAL-EMPTY"
