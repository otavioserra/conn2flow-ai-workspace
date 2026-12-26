"""ARCH-021 / REQ-170: mdd learn, from a learning to a supervised local skill, its reversal and promotion."""

import json
import os
import re
import subprocess
import threading
from pathlib import Path

import pytest
from mdd_client import feedback, local_skills
from mdd_client.cli import app
from mdd_client.core import indexer
from typer.testing import CliRunner

SKILL = "acme-loja-exportar-csv"
LESSON = dict(kind="learning", title="Exportar CSV perde acentos", problem="O CSV saiu sem BOM e o Excel trocou os acentos.",
              reproduction="Exporte um pedido com 'Ação' e abra no Excel.", cost="40 minutos e duas entregas refeitas",
              solution="Grave o arquivo com utf-8-sig.", evidence="tests/export_test.py: 1 falha antes, 0 depois",
              request="REQ-010", batch="BATCH-012", theme="exportar-csv")
SCOPE = dict(limits="Só para CSV aberto no Excel.", counterexample="JSON de API não leva BOM.")
# Assembled at run time: neither a real account nor a real credential appears in this file.
SEP = "\\"
PERSONAL_PATHS = ["C:" + SEP + "Users" + SEP + "fulano" + SEP + "app", "/c/" + "Users/" + "fulano/app", "Users/" + "fulano/app",
                  "/home/" + "fulano/app", "file:///C:/" + "Users/" + "fulano", "C:" + SEP * 2 + "Users" + SEP * 2 + "fulano",
                  "C%3A%5C" + "x C:%5C" + "Users%5C" + "fulano", "c--" + "Users-" + "fulano-app",
                  "//wsl$/Ubuntu/home/" + "fulano", "servidor/" + "Users/" + Path.home().name + "/app",
                  "C:" + SEP + "Users" + SEP + "usuario-real", "/home/" + "user.real/app", "C:/" + "Users/" + "Usuario Real/app",
                  "/home/" + "xxxavier/app"]
SECRETS = ["ghp_" + "a1b2" * 9, "AKIA" + "ABCD1234" * 2, "-----BEGIN RSA " + "PRIVATE KEY-----", "senha: " + "hunter2",
           "DB_PASSWORD=" + "s3cr3t!", '"api_key": "' + "abcd1234efgh" + '"', "Authorization: Bearer " + "abc123" * 4,
           "mysql://root:" + "s3cr3t@db/loja", "--password " + "hunter2", "--token " + "abcd12345678",
           "eyJ" + "hbGciOiJI" + ".eyJ" + "zdWIiOiIx", "client_secret: " + "abcdefgh", "PHPSESSID=" + "abcdefghij",
           "Cookie: loja=" + "abcdefgh", "access_token=" + "abcdefgh", "loja_session=" + "abcdefgh"]


@pytest.fixture
def project(tmp_path):
    root = tmp_path / "acme-loja"
    (root / "memory").mkdir(parents=True)
    return root


def record(root, **extra):
    return local_skills.record(root, {**LESSON, **extra}, today="2026-12-26")


def propose(root, learning="LRN-001", **extra):
    return local_skills.propose(root, learning, today="2026-12-26", **{**SCOPE, **extra})


def link(target, folder):
    """A junction on Windows, where a symbolic link needs a privilege."""
    if os.name == "nt":
        subprocess.run(["cmd", "/c", "mklink", "/J", str(folder), str(target)], check=True, capture_output=True)
    else:
        folder.symlink_to(target, target_is_directory=True)


def approve(root, target="SKP-001"):
    return local_skills.approve(root, target, approved_by="revisor", today="2026-12-26")


def activate(root):
    record(root)
    propose(root)
    return approve(root)


def source(root, name=SKILL):
    return root / ".gemini/skills" / name / "SKILL.md"


def tree(root):
    return {path.relative_to(root).as_posix(): path.read_bytes() for path in root.rglob("*") if path.is_file()}


@pytest.mark.parametrize("kind", local_skills.KINDS)
def test_record_writes_the_standard_learning(project, kind):
    result = record(project, kind=kind)
    assert result["path"] == "memory/learnings/LRN-001-exportar-csv-perde-acentos.md"
    meta = indexer.get(project, "LRN-001")
    assert {key: meta[key] for key in LESSON} == {**LESSON, "kind": kind}
    assert (meta["status"], meta["date"], meta["target_repo"]) == ("active", "2026-12-26", "acme-loja")
    assert "| LRN-001 |" in (project / "memory/learnings/index.md").read_text(encoding="utf-8")
    assert not (project / ".gemini").exists()


def test_ids_are_reserved_even_when_archived_or_concurrent(project):
    archived = project / "memory/learnings/archive/original"
    archived.mkdir(parents=True)
    (archived / "LRN-007-antigo.md").write_text("# LRN-007\n", encoding="utf-8")
    assert record(project)["id"] == "LRN-008"
    results = []
    threads = [threading.Thread(target=lambda n=n: results.append(record(project, title=f"Paralelo {n}")["id"])) for n in range(4)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sorted(results) == ["LRN-009", "LRN-010", "LRN-011", "LRN-012"]


@pytest.mark.parametrize("value", SECRETS + PERSONAL_PATHS)
def test_record_refuses_secrets_and_personal_paths(project, value):
    with pytest.raises(ValueError, match="evidence: ") as error:
        record(project, evidence=f"Saída: {value}")
    assert value not in str(error.value)
    assert tree(project) == {}


@pytest.mark.parametrize("value", [
    "%USERPROFILE%/app e C:/Users/<usuario>/app", "senha: <senha> e token=$TOKEN", "GET /api/Users/123", "https://example.com/home/about",
    "o token expirado foi recusado", "src/Users/Model.php", "DB_PASSWORD=***", "C:/Users/usuario, /home/user. Fim", "client_secret=<segredo>", "PHPSESSID=<sessao>", "task-1234567890123456789 passou", "/home/$USER/app"])
def test_record_accepts_placeholders_and_lookalikes(project, value):
    assert record(project, evidence=value)["id"] == "LRN-001"


@pytest.mark.parametrize(("extra", "message"), [
    ({"kind": "rumor"}, "Invalid kind"), ({"evidence": " "}, "--evidence"), ({"request": ""}, "REQ-XXX"),
    ({"batch": "lote 3"}, "BATCH-XXX"), ({"title": "???", "theme": ""}, "No letters")])
def test_record_requires_every_field(project, extra, message):
    with pytest.raises(ValueError, match=message):
        record(project, **extra)
    assert tree(project) == {}


def test_a_project_without_memory_is_refused(tmp_path):
    with pytest.raises(ValueError, match="no memory/"):
        record(tmp_path)


def test_a_link_in_the_learnings_stops_before_any_write(project, tmp_path):
    record(project)
    propose(project)
    (tmp_path / "fora").mkdir()
    link(tmp_path / "fora", project / "memory/learnings/atalho")
    before = tree(project)
    for action in (lambda: record(project), lambda: propose(project), lambda: approve(project),
                   lambda: local_skills.rollback(project, SKILL, reason="x"), lambda: local_skills.promote_check(project, "LRN-001")):
        with pytest.raises(ValueError, match="Linked path"):
            action()
    assert tree(project) == before


def test_the_matrix_learns_but_owns_no_local_skill(project):
    marker = project / "scripts/skills/sync-skills.cjs"
    record(project)
    propose(project)
    marker.parent.mkdir(parents=True)
    marker.write_text("", encoding="utf-8")
    for action in (propose, approve):
        with pytest.raises(ValueError, match="mdd feedback"):
            action(project)
    assert record(project, title="Outro")["id"] == "LRN-002"
    assert len(local_skills.list_learnings(project)) == 2
    assert local_skills.promote_check(project, "LRN-001")["status"] == "CLEAN"


def test_the_mirror_backups_are_not_learnings_nor_skills(project):
    record(project, title="Primeiro")
    folder = project / "memory/learnings/skill-mirror-backups" / SKILL
    for copy in (folder / "claude/0123456789abcdef", folder / "codex/.parcial-42"):
        copy.mkdir(parents=True)
        (copy / "SKILL.md").write_text(f"---\nname: {SKILL}\nscope: local\ntheme: exportar-csv\nlearnings: LRN-001\n---\n", encoding="utf-8")
        (copy / "LRN-900-nota.md").write_text('---\nid: "LRN-001"\nkind: "learning"\n---\n', encoding="utf-8")
        (copy / "SKP-900.md").write_text(f"---\nname: {SKILL}\nproposal_id: SKP-900\nproposal_status: proposed\n---\n", encoding="utf-8")
    copies = tree(folder)
    assert record(project)["id"] == "LRN-002"
    assert [row["id"] for row in local_skills.list_learnings(project)] == ["LRN-001", "LRN-002"]
    assert local_skills.list_learnings(project, proposals=True) == []
    result = propose(project, "LRN-002")
    assert (result["id"], result["action"], result["superseded"]) == ("SKP-001", "create", None)
    approve(project)
    assert "mirror-backups" not in (project / "memory/learnings/index.md").read_text(encoding="utf-8")
    indexer.index(project)
    assert local_skills.rollback(project, SKILL, reason="teste")["next_step"] is None  # No client has a copy.
    assert tree(folder) == copies


def test_the_reserved_names_follow_the_matrix():
    matrix = Path(__file__).resolve().parents[3]
    names = {folder.name for folder in (matrix / ".gemini/skills").iterdir() if folder.is_dir()}
    aliases = set(re.findall(r"'([a-z0-9-]+)': '[a-z0-9-]+-[a-z0-9-]+'", (matrix / local_skills.MATRIX_MARKER).read_text(encoding="utf-8")))
    assert "sdd-workflow" in aliases
    assert {name for name in names | aliases if not name.startswith("c2f-")} == local_skills.RESERVED_NAMES


def test_a_new_skill_is_only_proposed(project):
    record(project)
    result = propose(project)
    assert (result["skill"], result["action"], result["status"], result["active"]) == (SKILL, "create", "proposed", False)
    assert result["path"] == f"memory/learnings/skill-proposals/{SKILL}/SKP-001.md"
    assert not list(project.rglob("SKILL.md"))
    text = (project / result["path"]).read_text(encoding="utf-8")
    assert "\nscope: local\n" in text and f"\nname: {SKILL}\n" in text
    meta = indexer.parse(text)[0]
    assert (meta["learnings"], meta["requests"], meta["batches"]) == ("LRN-001", "REQ-010", "BATCH-012")
    for title in local_skills.SECTIONS.values():
        assert f"\n## {title}\n\n- " in text


def test_a_new_skill_needs_limits_and_counterexample_and_not_a_fact(project):
    record(project)
    with pytest.raises(ValueError, match="--limits and --counterexample"):
        local_skills.propose(project, "LRN-001")
    record(project, kind="fact")
    with pytest.raises(ValueError, match="isolated fact"):
        propose(project, "LRN-002")
    for learning, message in (("LRN-9", "Invalid"), ("LRN-099", "not found")):
        with pytest.raises(ValueError, match=message):
            propose(project, learning)
    with pytest.raises(TypeError, match="Unknown"):
        propose(project, gatilho="x")
    (project / "memory/learnings/LRN-050-manual.md").write_text("# LRN-050 — À mão\n", encoding="utf-8")
    with pytest.raises(ValueError, match="no valid kind"):
        propose(project, "LRN-050")
    assert not (project / "memory/learnings/skill-proposals").exists()


@pytest.mark.parametrize("extra", [{"slug": "c2f-exportar"}, {"prefix": "c2f"}, {"prefix": "c2f-loja"}, {"skill": "c2f-exportar"},
                                   {"slug": "workflow", "prefix": "mdd"}, {"skill": "sdd-workflow"}])
def test_the_canonical_prefix_is_reserved(project, extra):
    record(project)
    with pytest.raises(ValueError, match="reserved for the canonical"):
        propose(project, **extra)
    with pytest.raises(ValueError, match="author: "):
        propose(project, author=SECRETS[0])
    assert not (project / "memory/learnings/skill-proposals").exists()


@pytest.mark.parametrize("kit", [".gemini", ".claude"])
def test_a_canonical_skill_is_never_replaced(project, kit):
    record(project)
    canonical = project / kit / "skills" / SKILL / "SKILL.md"
    canonical.parent.mkdir(parents=True)
    canonical.write_text(f"---\nname: {SKILL}\ndescription: canônica\n---\n", encoding="utf-8")
    with pytest.raises(ValueError, match="without scope: local"):
        propose(project)
    canonical.unlink()
    propose(project)
    canonical.write_text(f"---\nname: {SKILL}\n---\n", encoding="utf-8")  # Arrived while the proposal waited.
    with pytest.raises(ValueError, match="without scope: local"):
        approve(project)


def test_a_proposal_names_the_canonical_skills_on_the_same_theme(project):
    for name in ("c2f-csv-exportar-dados", "c2f-csv", "outra-exportar-csv"):
        (project / ".gemini/skills" / name).mkdir(parents=True)
    record(project)
    assert propose(project)["related_canonical"] == ["c2f-csv-exportar-dados"]


def test_approval_activates_only_the_versioned_source(project):
    (project / ".claude/skills").mkdir(parents=True)
    result = activate(project)
    assert (result["path"], result["previous"], result["revision"]) == (f".gemini/skills/{SKILL}/SKILL.md", None, 1)
    assert result["pending_mirrors"] == [f".claude/skills/{SKILL}"]
    assert [path.relative_to(project).as_posix() for path in project.rglob("SKILL.md")] == [result["path"]]
    meta, _, _, errors = indexer.parse(source(project).read_text(encoding="utf-8"))
    assert not errors and not set(meta) & set(local_skills.PROPOSAL_FIELDS)
    assert (meta["name"], meta["scope"], meta["theme"]) == (SKILL, "local", "exportar-csv")
    assert local_skills.list_learnings(project, proposals=True, status="approved")[0]["id"] == "SKP-001"
    with pytest.raises(ValueError, match="not found"):
        approve(project)


def test_approval_checks_a_proposal_edited_by_hand(project):
    record(project)
    path = project / propose(project)["path"]
    good = path.read_text(encoding="utf-8")
    for old, new, message in (("## Contraexemplo", "## Outro", "missing ## Contraexemplo"), ("scope: local", "scope: global", "scope: local"),
                              (f"name: {SKILL}", "name: acme-loja-outra", "needs name"), ("scope: local", "scope: [local]", "unsupported"),
                              ("utf-8-sig.", "senha: " + "hunter2", "skill: password")):
        path.write_text(good.replace(old, new), encoding="utf-8")
        with pytest.raises(ValueError, match=message):
            approve(project)
    path.write_text(good.replace("utf-8-sig.", "utf-8-sig, sempre."), encoding="utf-8")
    for name in ("", "senha: " + "hunter2"):
        with pytest.raises(ValueError, match="approved-by"):
            local_skills.approve(project, "SKP-001", approved_by=name)
    assert not source(project).exists()
    approve(project, SKILL)
    assert "utf-8-sig, sempre." in source(project).read_text(encoding="utf-8")


def test_second_occurrence_updates_and_rollback_restores_each_version(project):
    activate(project)
    first = source(project).read_bytes()
    record(project, title="Relatório com acentos quebrados", solution="Use utf-8-sig também no relatório.\n## não é seção",
           request="REQ-020", batch="BATCH-022")
    result = local_skills.propose(project, "LRN-002")  # Same theme: limits and counterexample already exist.
    assert (result["action"], result["skill"], result["learnings"]) == ("update", SKILL, ["LRN-001", "LRN-002"])
    assert source(project).read_bytes() == first
    approve(project, "SKP-002")
    second = source(project).read_bytes()
    text = second.decode("utf-8")
    assert "Grave o arquivo com utf-8-sig." in text and "- Use utf-8-sig também no relatório.\n  ## não é seção" in text
    assert text.count("## Gatilho") == 1 and text.count("- O CSV saiu sem BOM") == 1
    assert [folder.name for folder in (project / ".gemini/skills").iterdir()] == [SKILL]
    with pytest.raises(ValueError, match="nothing new"):
        local_skills.propose(project, "LRN-002")

    undone = local_skills.rollback(project, SKILL, reason="regressão")
    assert (undone["status"], undone["proposal"], source(project).read_bytes()) == ("restored", "SKP-002", first)
    assert (project / undone["snapshot"]).read_bytes() == second
    undone = local_skills.rollback(project, SKILL, reason="ainda não")
    assert (undone["status"], undone["active"], undone["restored"]) == ("deactivated", False, None)
    assert not source(project).parent.exists() and (project / undone["snapshot"]).read_bytes() == first
    with pytest.raises(ValueError, match="No approval"):
        local_skills.rollback(project, SKILL, reason="de novo")
    assert {row["status"] for row in local_skills.list_learnings(project, proposals=True)} == {"rolled-back"}


def test_rollback_keeps_manual_edits_and_other_files_of_the_skill(project):
    activate(project)
    edited = source(project).read_bytes() + b"\n- ajuste manual\n"
    source(project).write_bytes(edited)
    (source(project).parent / "exemplo.csv").write_text("a", encoding="utf-8")
    mirror = project / ".claude/skills" / SKILL / "SKILL.md"
    mirror.parent.mkdir(parents=True)
    mirror.write_bytes(edited)
    with pytest.raises(ValueError, match="--reason"):
        local_skills.rollback(project, SKILL, reason=" ")
    undone = local_skills.rollback(project, SKILL, reason="teste")
    assert (project / undone["snapshot"]).read_bytes() == edited
    assert [path.name for path in source(project).parent.iterdir()] == ["exemplo.csv"]
    assert undone["pending_mirrors"] == [f".claude/skills/{SKILL}"] and mirror.exists()


@pytest.mark.parametrize("name", ["../x", "..", "C:/x", "c2f-x"])
def test_rollback_checks_the_name(project, name):
    with pytest.raises(ValueError, match="Invalid skill name|reserved"):
        local_skills.rollback(project, name, reason="teste")


def test_rollback_only_depends_on_the_source(project):
    activate(project)
    mirror = project / ".claude/skills" / SKILL / "SKILL.md"
    mirror.parent.mkdir(parents=True)
    mirror.write_text("sem frontmatter", encoding="utf-8")
    good = source(project).read_bytes()
    source(project).write_bytes(good.replace(b"scope: local", b"scope: global"))
    with pytest.raises(ValueError, match="without scope: local"):
        local_skills.rollback(project, SKILL, reason="teste")
    source(project).write_bytes(good)
    assert local_skills.rollback(project, SKILL, reason="teste")["pending_mirrors"] == [f".claude/skills/{SKILL}"]
    assert mirror.exists()


def fail_on(monkeypatch, call, when, nth=1):
    """The nth matching call is denied, as Windows does while an editor holds the file."""
    real, seen = getattr(local_skills, call), []

    def denied(*args, **kwargs):
        if when(*args):
            seen.append(True)
            if len(seen) == nth:
                raise PermissionError("held")
        return real(*args, **kwargs)

    monkeypatch.setattr(local_skills, call, denied)


def last_rollback(root, proposal):
    history = json.loads((root / "memory/learnings/skill-snapshots" / SKILL / "history.json").read_text(encoding="utf-8"))
    return next(entry["rollback"] for entry in history if entry["proposal"] == proposal)


@pytest.mark.parametrize("step", ["skill", "history.json"])
def test_an_interrupted_rollback_is_finished_by_the_next_try(project, monkeypatch, step):
    nth = 1 if step == "skill" else 2  # The history is written before the source changes and again at the end.
    activate(project)
    first = source(project).read_bytes()
    record(project, solution="Outra solução.")
    local_skills.propose(project, "LRN-002")
    approve(project, SKILL)
    second = source(project).read_bytes()
    target = source(project) if step == "skill" else project / "memory/learnings/skill-snapshots" / SKILL / step
    fail_on(monkeypatch, "write", lambda root, path, *_: path == target, nth)
    with pytest.raises(PermissionError):
        local_skills.rollback(project, SKILL, reason="teste")
    assert source(project).read_bytes() == (second if step == "skill" else first)
    assert last_rollback(project, "SKP-002")["in_progress"] is True
    undone = local_skills.rollback(project, SKILL, reason="teste")
    assert (undone["status"], undone["proposal"], source(project).read_bytes()) == ("restored", "SKP-002", first)
    # The version that left is the second one, even when the source had already been replaced.
    assert (project / undone["snapshot"]).read_bytes() == second
    assert last_rollback(project, "SKP-002") == {"date": last_rollback(project, "SKP-002")["date"], "reason": "teste",
                                                 "retired": local_skills._sha(second)}

    if step == "skill":
        fail_on(monkeypatch, "insist", lambda *_: True)
    else:
        fail_on(monkeypatch, "write", lambda root, path, *_: path == target, nth)
    with pytest.raises(PermissionError):
        local_skills.rollback(project, SKILL, reason="teste")
    assert source(project).exists() is (step == "skill")
    undone = local_skills.rollback(project, SKILL, reason="teste")
    assert (undone["status"], undone["proposal"], source(project).exists()) == ("deactivated", "SKP-001", False)
    assert (project / undone["snapshot"]).read_bytes() == first and last_rollback(project, "SKP-001")["retired"]
    with pytest.raises(ValueError, match="No approval"):
        local_skills.rollback(project, SKILL, reason="teste")


def test_a_resumed_rollback_keeps_an_edit_made_meanwhile(project, monkeypatch):
    activate(project)
    fail_on(monkeypatch, "insist", lambda *_: True)
    with pytest.raises(PermissionError):
        local_skills.rollback(project, SKILL, reason="teste")
    edited = source(project).read_bytes() + b"- manual\n"
    source(project).write_bytes(edited)
    undone = local_skills.rollback(project, SKILL, reason="teste")
    assert (project / undone["snapshot"]).read_bytes() == edited


def test_an_approval_retried_after_an_interrupted_rollback_does_not_stand_twice(project, monkeypatch):
    record(project)
    proposal = project / propose(project)["path"]
    fail_on(monkeypatch, "write", lambda root, path, *_: path == proposal, 1)
    with pytest.raises(PermissionError):
        approve(project)
    monkeypatch.undo()
    fail_on(monkeypatch, "write", lambda root, path, *_: path == proposal, 1)
    with pytest.raises(PermissionError):
        local_skills.rollback(project, SKILL, reason="teste")
    assert approve(project)["revision"] == 1
    assert local_skills.rollback(project, SKILL, reason="teste")["status"] == "deactivated"
    with pytest.raises(ValueError, match="No approval"):
        local_skills.rollback(project, SKILL, reason="teste")


def test_rollback_insists_while_the_file_is_held(project, monkeypatch):
    activate(project)
    real, denials = Path.unlink, [1, 2]

    def unlink(path, *args, **kwargs):
        if path.name == "SKILL.md" and denials:
            denials.pop()
            raise PermissionError("held")
        return real(path, *args, **kwargs)

    monkeypatch.setattr(Path, "unlink", unlink)
    assert local_skills.rollback(project, SKILL, reason="teste")["active"] is False
    assert not denials and not source(project).exists()


@pytest.mark.parametrize("step", ["skill", "proposal"])
def test_an_interrupted_approval_is_finished_by_the_next_try(project, monkeypatch, step):
    record(project)
    proposal = project / propose(project)["path"]
    target = source(project) if step == "skill" else proposal
    fail_on(monkeypatch, "write", lambda root, path, *_: path == target)
    with pytest.raises(PermissionError):
        approve(project)
    result = approve(project)
    assert (result["active"], result["previous"], result["revision"]) == (True, None, 1)
    assert local_skills.rollback(project, SKILL, reason="teste")["status"] == "deactivated"
    with pytest.raises(ValueError, match="No approval"):
        local_skills.rollback(project, SKILL, reason="teste")


def test_the_next_step_reaches_the_other_clients(project):
    command = f"node <matriz>/scripts/skills/sync-skills.cjs --local-skills --target {local_skills._next_step(project).split('--target ')[1]}"
    assert project.resolve().as_posix() in command and command.endswith(" --apply")
    assert activate(project)["next_step"] == command
    record(project, solution="Outra solução.")
    local_skills.propose(project, "LRN-002")
    approve(project, SKILL)
    undone = local_skills.rollback(project, SKILL, reason="teste")
    assert (undone["next_step"], undone["notice"]) == (command, None)
    mirror = project / ".codex/skills" / SKILL / "SKILL.md"
    mirror.parent.mkdir(parents=True)
    mirror.write_bytes(source(project).read_bytes())
    undone = local_skills.rollback(project, SKILL, reason="teste")
    assert undone["next_step"] == f"{command} --confirmar-retirada {SKILL}" and "still visible" in undone["notice"]
    spaced = project.parent / "com espaço"
    assert f'--target "{spaced.as_posix()}" --apply' in local_skills._next_step(spaced)


def test_rollback_refuses_a_damaged_snapshot(project):
    activate(project)
    record(project, solution="Outra solução.")
    local_skills.propose(project, "LRN-002")
    approve(project, SKILL)
    current = source(project).read_bytes()
    for snapshot in (project / "memory/learnings/skill-snapshots").rglob("*.snapshot"):
        snapshot.write_text("outro", encoding="utf-8")
    with pytest.raises(ValueError, match="missing or was changed"):
        local_skills.rollback(project, SKILL, reason="teste")
    assert source(project).read_bytes() == current


def test_a_pending_proposal_is_continued_and_a_stale_one_is_refused(project):
    record(project)
    propose(project)
    record(project, solution="Outra solução.")
    result = local_skills.propose(project, "LRN-002")
    assert (result["action"], result["superseded"], result["superseded_stale"], result["learnings"]) == (
        "create", "SKP-001", False, ["LRN-001", "LRN-002"])
    assert [row["id"] for row in local_skills.list_learnings(project, proposals=True, status="proposed")] == ["SKP-002"]
    approve(project, SKILL)
    record(project, solution="Terceira.")
    local_skills.propose(project, "LRN-003")
    # A CRLF checkout is not a change; a new line is.
    source(project).write_bytes(source(project).read_bytes().replace(b"\n", b"\r\n"))
    assert approve(project, SKILL)["revision"] == 2
    assert b"Terceira.\r\n" in source(project).read_bytes()
    record(project, solution="Quarta.")
    local_skills.propose(project, "LRN-004")
    source(project).write_bytes(source(project).read_bytes() + b"- manual\r\n")
    with pytest.raises(ValueError, match="changed after SKP-004"):
        approve(project, SKILL)
    assert local_skills.propose(project, "LRN-004")["superseded_stale"] is True
    approve(project, SKILL)
    assert "- manual" in source(project).read_text(encoding="utf-8")


def test_similar_themes_ask_instead_of_duplicating(project):
    activate(project)
    record(project, theme="exportar-csv-clientes", solution="Outra.")
    with pytest.raises(ValueError, match=f"Similar local skill: {SKILL}"):
        propose(project, "LRN-002")
    with pytest.raises(ValueError, match="to update"):
        propose(project, "LRN-002", skill="acme-loja-nada")
    assert propose(project, "LRN-002", skill=SKILL)["action"] == "update"
    assert propose(project, "LRN-002", new=True, description="Clientes")["skill"] == SKILL + "-clientes"
    record(project, theme="frete-gratis", title="Frete")
    assert propose(project, "LRN-003", prefix="loja")["skill"] == "loja-frete-gratis"


def test_update_of_a_handwritten_skill_adds_only_what_is_missing(project):
    path = source(project)
    path.parent.mkdir(parents=True)
    body = "# CSV\n\n## Gatilho\n\nAo exportar.\n\n```sh\n## comentário\n```\n\n## Limites\n\n## Notas\n\nManter.\n"
    path.write_text(f"---\nname: {SKILL}\ndescription: manual\nscope: local\nlearnings: |\n  LRN-000\nextra: 1\n---\n\n{body}", encoding="utf-8")
    record(project)
    text = (project / propose(project)["path"]).read_text(encoding="utf-8")
    assert "```\n- O CSV saiu" in text and "## Limites\n\n- Só para CSV" in text and "## Notas\n\nManter.\n\n## Procedimento" in text
    assert "extra: 1" in text and 'learnings: "LRN-000, LRN-001"' in text
    path.write_text(path.read_text(encoding="utf-8").replace("extra: 1", "extra: [1]"), encoding="utf-8")
    with pytest.raises(ValueError, match="unsupported frontmatter"):
        propose(project, description="x")


def test_a_handwritten_skill_keeps_its_own_fields_and_near_items(project):
    path = source(project)
    path.parent.mkdir(parents=True)
    own = 'id: "CSV-1"\ntitle: "CSV"\nstatus: "stable"\ndate: "2020-01-01"\nauthor: "ana"\nsummary_short: "x"\naction: "y"\n'
    path.write_text(f"---\nname: {SKILL}\ndescription: manual\nscope: local\n{own}---\n\n# CSV\n\n## Procedimento\n\n"
                    "- Grave utf-8-sig sempre no relatorio.\n", encoding="utf-8")
    record(project, solution="Grave utf-8-sig")
    propose(project)
    approve(project)
    text = source(project).read_text(encoding="utf-8")
    assert own in text and "proposal_" not in text
    assert "- Grave utf-8-sig sempre no relatorio.\n- Grave utf-8-sig\n" in text


def test_promote_check_writes_a_draft_and_nothing_else(project, monkeypatch):
    def forbidden(*args, **kwargs):
        raise AssertionError("promote-check must stay local")

    monkeypatch.setattr(feedback, "submit", forbidden)
    monkeypatch.setattr(feedback, "run_gh", forbidden)
    monkeypatch.setattr(subprocess, "Popen", forbidden)
    activate(project)
    before = tree(project)
    result = local_skills.promote_check(project, "LRN-001", today="2026-12-26")
    assert (result["status"], result["submitted"], result["findings"]) == ("CLEAN", False, [])
    assert result["draft"] == "memory/learnings/feedback-drafts/FB-XXX-lrn-001.md"
    changed = {path for path, content in tree(project).items() if before.get(path) != content}
    assert changed == {result["draft"], "memory/learnings/feedback-drafts/index.md", "memory/learnings/index.md"}
    text = (project / result["draft"]).read_text(encoding="utf-8")
    meta = indexer.parse(text)[0]
    assert tuple(meta) == feedback.FIELDS
    assert (meta["id"], meta["status"], meta["repo"], meta["kind"]) == ("FB-XXX", "DRAFT", "undisclosed", "learning")
    assert "acme" not in text.casefold() and "REQ-010" not in text
    assert local_skills.promote_check(project, "LRN-001", today="2026-12-26")["draft"] == result["draft"]
    assert "a person must read the draft" in result["notice"]
    (project / result["draft"]).write_text("editado", encoding="utf-8")
    assert local_skills.promote_check(project, "LRN-001")["draft"].endswith("lrn-001-2.md")
    skill = local_skills.promote_check(project, SKILL, target_skill="c2f-dev-scripts")
    assert "### Contraexemplo" in (project / skill["draft"]).read_text(encoding="utf-8")
    with pytest.raises(ValueError, match="nor an active local skill"):
        local_skills.promote_check(project, "acme-loja-nada")


@pytest.mark.parametrize(("value", "kind"), [
    ("https://painel.cliente-real.com.br/x", "private domain"), ("host cliente-real.com.br fora", "private domain"),
    ("http://intranet/x", "private domain"), ("ana@example.com", "email"), ("servidor 10.1.2.3", "IP address"),
    ("em loja.cliente.xyz hoje", "private domain"), ("painel.cliente.digital", "private domain"), ("lojá.com", "private domain"),
    ("cliente.xyz", "private domain"), ("cliente.app fora", "private domain"), ("cliente.com.br", "private domain"),
    ("Cliente.IO", "private domain"), ("cliente.xn--p1ai", "private domain"), ("https://cliente.name/x", "private domain"),
    ("srv.cliente.interno", "private domain"),
    ("https://github.com/cliente-real/repo-privado", "private repository"), ("em github.com/cliente-real/repo", "private repository"),
    ("https://www.github.com/cliente-real", "private repository"), ("ssh://github.com:22/cliente-real/repo", "private repository"),
    ("https://api.github.com/repos/cliente-real/repo", "private repository"),
    ("https://github.com/actions-cliente/repo", "private repository"),
    (SEP * 2 + "srv" + SEP + "share", "network share"), ("ssh deploy@servidor", "user@host"), ("fd12:3456::1", "IP address"),
    ("http://[2001:db8::7]:80/", "IP address"), ("CPF 123.456.789-09", "CPF"), ("cpf 12345678909", "CPF"),
    ("(11) 98765-4321", "phone"), ("+55 11 3456-7890", "phone"), ("11987654321", "phone"), ("11 3456-7890", "phone"),
    ("Falha na Acme-Loja", "project or client name"), ("a acme loja", "project or client name"),
    ("banco_acme_loja_1", "project or client name"), ("Pedido da Zeta", "project or client name")])
def test_promote_check_blocks_private_data(project, value, kind):
    record(project, evidence=value)
    result = local_skills.promote_check(project, "LRN-001", private_terms=["Zeta"])
    assert (result["status"], result["draft"]) == ("BLOCKED", None)
    assert kind in {item["type"] for item in result["findings"]}
    assert not (project / "memory/learnings/feedback-drafts").exists()


@pytest.mark.parametrize("value", [SECRETS[0], PERSONAL_PATHS[0]])
def test_promote_check_never_repeats_a_secret_added_by_hand(project, value):
    path = project / record(project)["path"]
    path.write_text(path.read_text(encoding="utf-8") + f"\n{value}\n", encoding="utf-8")
    result = local_skills.promote_check(project, "LRN-001")
    assert result["status"] == "BLOCKED" and value not in json.dumps(result)


def test_public_text_is_not_a_private_finding(project):
    record(project, evidence="cli.py, README.md, settings.local.json, https://docs.python.org/3/ e http://127.0.0.1:8000 v1.2.3, "
                             "às 12:30:45 de 2026-12-26, json.dumps(x), os.path, actions/checkout@v7, typer@0.12, id 12345678901, ::1, "
                             "2025-2026 e C:/<usuario>/x")
    assert local_skills.promote_check(project, "LRN-001")["status"] == "CLEAN"


@pytest.mark.parametrize("value", [
    "requests.get", "response.status", "pytest.raises", "pathlib.Path", "Object.keys", "fs.readFileSync", "array.length",
    "core.autocrlf", "user.name", "user.id", "user.email", "https://github.com/actions/checkout", "api.github.com",
    "github.com", "https://github.com/", "https://github.com/<dono>/<repo>", "https://api.github.com/repos/Actions/checkout",
    "minhaloja.pizza", "cliente.delivery", "cliente.name"])  # The last three are the accepted limits of the check.
def test_code_references_are_not_private_domains(project, value):
    record(project, evidence=f"Falhou em {value} e em `{value}`.")
    assert local_skills.promote_check(project, "LRN-001")["findings"] == []


def test_cli_runs_the_whole_cycle(project):
    runner = CliRunner()

    def run(*args, code=0, as_json=True):
        result = runner.invoke(app, ["learn", *args, "--path", str(project), *(["--json"] if as_json else [])])
        assert result.exit_code == code, result.output
        return json.loads(result.stdout) if as_json and code == 0 else result.stdout

    fields = [item for key in local_skills.TEXTS for item in (f"--{key}", LESSON[key])]
    links = ["--req", "REQ-010", "--batch", "BATCH-012", "--theme", "exportar-csv"]
    assert run("record", "--kind", "learning", *fields, *links)["id"] == "LRN-001"
    refused = run("record", "--kind", "learning", *fields, *links, "--author", SECRETS[0], code=1)
    assert "ValueError" in refused and SECRETS[0] not in refused
    assert [row["id"] for row in run("list", "--kind", "learning")] == ["LRN-001"]
    assert "Nothing recorded" in run("list", "--kind", "fact", as_json=False)
    assert "LRN-001 [active]" in run("list", as_json=False)
    run("propose-skill", "LRN-001", "--slug", "c2f-x", code=1)
    scope = ["--limits", SCOPE["limits"], "--counterexample", SCOPE["counterexample"]]
    assert run("propose-skill", "LRN-001", *scope)["active"] is False
    assert run("list", "--proposals")[0]["name"] == SKILL
    approved = run("approve", "SKP-001", "--approved-by", "revisor", as_json=False)
    assert "active at .gemini/skills" in approved and "Next step: node <matriz>/" in approved
    assert run("promote-check", SKILL)["status"] == "CLEAN"
    blocked = runner.invoke(app, ["learn", "promote-check", "LRN-001", "--private-term", "Excel", "--path", str(project), "--json"])
    assert blocked.exit_code == 1 and json.loads(blocked.stdout)["status"] == "BLOCKED"
    assert "a person must read" in run("promote-check", "LRN-001", as_json=False)
    mirror = project / ".claude/skills" / SKILL / "SKILL.md"
    mirror.parent.mkdir(parents=True)
    mirror.write_bytes(source(project).read_bytes())
    undone = run("rollback", SKILL, "--reason", "teste", as_json=False)
    assert "deactivated" in undone and "still visible" in undone and f"--confirmar-retirada {SKILL}" in undone
