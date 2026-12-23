"""CR-003 / REQ-128: compact never takes pending work out of the active memory."""

import asyncio
import hashlib
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest
from mdd_client import memory, retention
from mdd_client.cli import app
from mdd_client.mcp_server import create_server
from mdd_client.memory import LIMIT, compact, init
from typer.testing import CliRunner

FRONT = '---\nid: "{0}"\ntitle: "{0}"\nstatus: "{1}"\ndate: "{2}"\n---\n\n# {0}\n\n'


@pytest.fixture(scope="module")
def template(tmp_path_factory):
    root = tmp_path_factory.mktemp("template") / "project"
    init(root)
    return root


@pytest.fixture
def repo(tmp_path, template):
    return Path(shutil.copytree(template, tmp_path / "project"))


def put(root, name, status="HOMOLOGATED", body="- [x] Done.\n", date="2026-01-01"):
    path = root / "memory" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((FRONT.format(path.stem.upper(), status, date) + body).encode())
    return path


def fill(root, area="reports", count=10, status="ready-for-review"):
    """Pending documents, newer than anything a test adds, that take up the whole window."""
    for n in range(count):
        put(root, f"{area}/new-{900 + n}.md", status, date="2026-12-01")


def snapshot(root):
    return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob("*") if p.is_file()}


def item(plan, path, entry=None):
    return next(i for i in plan["items"] if i["path"] == f"memory/{path}" and i.get("entry") == entry)


def by_cli(root, *options):
    result = CliRunner().invoke(app, ["compact", "--path", str(root), *options])
    return json.loads(result.output)


def by_mcp(root, **options):
    return asyncio.run(create_server(root).call_tool("mdd_compact", options))[1]


PROTECTED = {
    "open review by date only": ("ready-for-review", "", "ready-for-review"),
    "no recorded state": ("", "", "not HOMOLOGATED"),
    "reviewed": ("REVIEWED", "", "status 'REVIEWED' is not"),
    "approved": ("APPROVED", "", "APPROVED"),
    "completed": ("COMPLETED", "", "COMPLETED"),
    "composite": ("HOMOLOGATED with remarks", "", "not HOMOLOGATED"),
    "question": ("HOMOLOGATED?", "", "not HOMOLOGATED"),
    "negative": ("not HOMOLOGATED", "", "not HOMOLOGATED"),
    "open box": ("HOMOLOGATED", "- [x] Done.\n- [ ] Revisão do Macro-Arquiteto.\n", "open checkbox"),
    "open box numbered": ("HOMOLOGATED", "1. [ ] Later\n", "open checkbox"),
    "open box nested in a quote": ("HOMOLOGATED", "> * [ ] Later\n", "open checkbox"),
    "open box without bullet": ("HOMOLOGATED", "**[ ]** Later\n", "open checkbox"),
    "open box in a table": ("HOMOLOGATED", "| Test | [ ] |\n", "open checkbox"),
    "open box in a code block": ("HOMOLOGATED", "```md\n- [ ] sample\n```\n", "open checkbox"),
    "open box in a comment": ("HOMOLOGATED", "<!--\n- [ ] hidden\n-->\n", "open checkbox"),
    "open box in a one-line comment": ("HOMOLOGATED", "<!-- - [ ] hidden -->\n", "open checkbox"),
    "partial box": ("HOMOLOGATED", "- [~] Half\n", "open checkbox"),
    "open box in CRLF": ("HOMOLOGATED", "- [ ]\r\n", "open checkbox"),
    "waiting": ("HOMOLOGATED", "Lote pronto. Aguarda a homologação de Otávio.\n", "not a plain confirmation"),
    "waiting wrapped": ("HOMOLOGATED", "Lote pronto. **Aguarda**\na _homologação_ humana.\n", "not a plain confirmation"),
    "pending": ("HOMOLOGATED", "Homologação humana pendente.\n", "not a plain confirmation"),
    "not granted": ("HOMOLOGATED", "Ainda não homologado.\n", "not a plain confirmation"),
    "english": ("HOMOLOGATED", "Awaiting human homologation.\n", "not a plain confirmation"),
    "verb": ("HOMOLOGATED", "Falta Otávio homologar.\n", "not a plain confirmation"),
    "second state in the body": ("HOMOLOGATED", "* **Status**: `ready-for-review`\n", "ready-for-review"),
    "state in Portuguese in the body": ("HOMOLOGATED", "**Situação:** em revisão\n", "revis"),
}


@pytest.mark.parametrize("case", PROTECTED)
def test_old_document_in_doubt_stays(repo, case):
    status, body, reason = PROTECTED[case]
    fill(repo)
    path = put(repo, "reports/old-1.md", status, body)
    os.utime(path, (1, 1))
    before = path.read_bytes()
    for options in ({}, {"approved_only": True}):
        plan = compact(repo, True, **options)
        assert not plan["archive"] and path.read_bytes() == before
        assert not plan["health"]["healthy"] and plan["health"]["windows"]["reports"] == 11
        entry = item(plan, "reports/old-1.md")
        assert not entry["selected"] and reason in entry["reason"]


@pytest.mark.parametrize("content", [
    b"# Legacy\n\nNo status at all.\n", b"---\nstatus: HOMOLOGATED\n# never closed\n",
    b"---\nstatus: HOMOLOGATED\nstatus: draft\n---\n# Twice\n", b"---\nstatus: HOMOLOGATED\nStatus: draft\n---\n# Case\n",
    b"---\nstatus: HOMOLOGATED\n---\n# caf\xe9\n", b"---\nstatus: [HOMOLOGATED]\n---\n# List\n",
    b"---\nstatus: HOMOLOGATED\nother:\n  - x\n---\n# Nested\n",
], ids=["none", "unclosed", "duplicate", "case", "latin-1", "list", "nested"])
def test_unreadable_or_ambiguous_state_stays(repo, content):
    fill(repo)
    (repo / "memory/reports/old-1.md").write_bytes(content)
    before = snapshot(repo)
    plan = compact(repo)
    assert not plan["archive"] and not item(plan, "reports/old-1.md")["selected"]
    assert snapshot(repo) == before


@pytest.mark.parametrize("status,body", [
    ("HOMOLOGATED", "- [x] Done.\n"), ("homologated", ""), ("Homologado", ""), ("HOMOLOGADA", ""),
    ("HOMOLOGATED", "* **Status**: `HOMOLOGATED`\n"),
    ("HOMOLOGATED", "Otávio homologou o lote em 13/12/2026. Sem commit.\n"),
    ("HOMOLOGATED", "See `items[]` in prose.\n"), ("HOMOLOGATED", "## Pendências\n\nNenhuma.\n"), ("HOMOLOGATED", "## Status\n\nHOMOLOGATED\n"),
])
def test_homologated_document_leaves(repo, status, body):
    fill(repo)
    put(repo, "reports/old-1.md", status, body)
    plan = compact(repo)
    assert plan["archive"] == ["memory/reports/old-1.md"]
    assert item(plan, "reports/old-1.md") == {"path": "memory/reports/old-1.md", "action": "archive", "selected": True, "reason": "eligible"}


def test_only_the_excess_leaves_and_the_alert_stays_when_there_are_not_enough(repo):
    for n in range(4):
        put(repo, f"reports/old-{n}.md", date=f"2026-01-0{9 - n}")
    fill(repo, count=8)
    plan = compact(repo)
    assert plan["archive"] == ["memory/reports/old-3.md", "memory/reports/old-2.md"]  # By their own date.
    assert "within the window" in item(plan, "reports/old-0.md")["reason"]
    fill(repo, count=13)
    plan = compact(repo, True)
    assert len(plan["archive"]) == 4 and plan["health"]["windows"]["reports"] == 13 and not plan["health"]["healthy"]


CURRENT = {
    "id": ("Doing REQ-7 now.", True), "padded id": ("Doing REQ-007.", True), "link": ("[work](req-007.md#x)", True),
    "angle link": ("[work](<../human-requests/req-007.md>)", True), "reference link": ("[work]\n\n[work]: req-007.md", True),
    "range": ("REQ-005 a 009", True), "list": ("REQ-001, 003 e 7", True), "no hyphen": ("Requisição 7", True),
    "wrapped": ("REQ-\n007", True), "other number": ("REQ-0070 and REQ-17", False), "nothing": ("Nothing.", False),
    "history section": ("Now.\n\n## Histórico\n\n[REQ-007](req-007.md)", False),
    "history subsection": ("Now.\n\n## Histórico\n\n### Dezembro\n\nREQ-007", False),
    "active after history": ("## Histórico\n\nOld.\n\n## Onda\n\nREQ-007", True),
    "active line inside history": ("## Histórico\n\nPonteiro ativo: REQ-007", True),
    "history still waiting": ("## Histórico, aguarda homologação\n\nREQ-007", True),
    "history heading inside a fence": ("```\n## Histórico\n```\n\nREQ-007", True),
    "history heading inside a comment": ("<!--\n## Histórico\n-->\n\nREQ-007", True),
    "history label": ("History: REQ-007", True),
    "closed section with another subject": ("## Onda de dezembro · concluída e homologada\n\nREQ-007", True),
    "dated history": ("## Histórico anterior à onda · 14/12/2026\n\nREQ-007", False),
    "history of a batch": ("## Histórico — BATCH-110 homologado por Otávio\n\nREQ-007", False),
    "closed by name": ("## Homologadas por Otávio em 13/12/2026\n\nREQ-007", False),
    "new subsection of history": ("## Histórico\n\n### Onda nova\n\nREQ-007", True),
    "subsection after an active one": ("## Histórico\n\n### Onda nova\n\n### Dezembro\n\nREQ-007", False),
    "active item with children": ("## Histórico\n\n- Em execução:\n  - [x](req-007.md)", True),
    "active item and its neighbour": ("## Histórico\n\n- Em execução: REQ-1\n- REQ-007", False),
    "active paragraph, wrapped": ("## Histórico\n\nREQ-007\nem execução", True),
    "definition written under history": ("Now: [guide][a]\n\n## Histórico\n\n[a]: req-007.md", True),
    "range with repeated prefix": ("REQ-000 a REQ-009", True), "range with dots": ("REQ-000..009", True),
    "range with an arrow": ("REQ-000 → 009", True), "range of links": ("[REQ-000](a.md) a [REQ-009](b.md)", True),
    "two numbers are not a range": ("REQ-000 e REQ-009", False), "ranges do not cross kinds": ("REQ-000 a BATCH-009", False),
    "encoded link": ("[x](req-%30%307.md)", True),
    **{title: (f"## {title}\n\nREQ-007", True) for title in (
        "Não homologadas", "Prontas para serem homologadas", "Próximas, depois das homologadas", "Reaberta depois de homologada",
        "Histórico e fila", "Fila (sem histórico)", "Not archived", "Unarchived", "Homologadas por Otávio (parcial) e reabertas",
        "Frente encerrada e reaberta", "Histórico: próxima onda", "Homologadas?", "Homologadas em breve", "Arquivadas, exceto uma",
        "Histórico a revisar", "Homologadas por enquanto", "Encerradas não", "Archived soon")},
}


@pytest.mark.parametrize("case", CURRENT)
def test_active_pointers_protect_and_history_does_not(repo, case):
    text, stays = CURRENT[case]
    (repo / "memory/human-requests/CURRENT.md").write_text(f"# Requisição e histórico\n\n{text}\n", encoding="utf-8")
    fill(repo, "human-requests")
    put(repo, "human-requests/req-007.md")
    assert bool(compact(repo)["archive"]) is not stays


def test_active_link_to_a_document_without_number(repo):
    front = '---\ntitle: "x"\n## Histórico\n---\n'  # A comment of the metadata is not a heading.
    (repo / "memory/human-requests/CURRENT.md").write_text(front + "[plan](../reports/plan.md)\n", encoding="utf-8")
    fill(repo)
    put(repo, "reports/plan.md")
    assert item(compact(repo), "reports/plan.md")["reason"] == "active in CURRENT.md"


def test_counterparts_of_active_work_in_thematic_folders(repo):
    (repo / "memory/human-requests/CURRENT.md").write_text("[Work](wave/req-050.md)\n\nBATCH-061\n", encoding="utf-8")
    path = put(repo, "human-requests/wave/req-050.md", "APPROVED")
    path.write_text(path.read_text(encoding="utf-8").replace("---\n\n", 'batch: "BATCH-051"\n---\n\n', 1), encoding="utf-8")
    fill(repo, "implementation")
    fill(repo, "human-requests")
    put(repo, "implementation/batch-051.md")
    put(repo, "human-requests/req-060-slug.md", body="**Lote**: BATCH-061\n")
    put(repo, "human-requests/req-059.md")
    plan = compact(repo)
    assert plan["archive"] == ["memory/human-requests/req-059.md"]
    assert "counterpart" in item(plan, "implementation/batch-051.md")["reason"]
    assert "counterpart" in item(plan, "human-requests/req-060-slug.md")["reason"]


def test_missing_or_damaged_current(repo):
    fill(repo)
    put(repo, "reports/old-1.md")
    current = repo / "memory/human-requests/CURRENT.md"
    current.write_bytes(b"\xff\xfeR\x00")
    with pytest.raises(ValueError, match="CURRENT.md is not UTF-8"):
        compact(repo, True)
    current.unlink()
    plan = compact(repo, True)
    assert not plan["archive"] and "CURRENT.md is missing" in item(plan, "reports/old-1.md")["reason"]


@pytest.mark.parametrize("content", [b"", b"\xef\xbb\xbf\r\n", b"---\ntitle: x\n---\n", b"<!-- REQ -->\n"])
def test_empty_current_protects_everything(repo, content):
    fill(repo)
    put(repo, "reports/old-1.md")
    (repo / "memory/human-requests/CURRENT.md").write_bytes(content)
    assert "CURRENT.md is empty" in item(compact(repo), "reports/old-1.md")["reason"]


@pytest.mark.parametrize("own,other", [
    ("", "[Lote](../implementation/batch-001.md)"), ("[REQ-050](../human-requests/req-050.md) · [Guia](x.md)", ""),
    ("req_id", ""), ("related", ""), ("", "Lote: BATCH-001"), ("", "batch_id: BATCH-001"),
])
def test_counterpart_by_link_or_other_field(repo, own, other):
    (repo / "memory/human-requests/CURRENT.md").write_text("[REQ-050](req-050.md)\n", encoding="utf-8")
    fill(repo, "implementation")
    put(repo, "human-requests/req-050.md", "APPROVED", other + "\n")
    path = put(repo, "implementation/batch-001.md", body=own + "\n" if "[" in own else "")
    if own.isidentifier():
        path.write_text(path.read_text(encoding="utf-8").replace("---\n\n", f'{own}: "REQ-050"\n---\n\n', 1), encoding="utf-8")
    put(repo, "implementation/batch-002.md")
    plan = compact(repo, only=["memory/implementation/batch-002.md"])
    assert "counterpart" in item(plan, "implementation/batch-001.md")["reason"]


def test_counterpart_by_the_guide_of_the_wave(repo):
    (repo / "memory/human-requests/CURRENT.md").write_text("[Guia](wave/README.md)\n", encoding="utf-8")
    fill(repo, "implementation")
    guide = put(repo, "human-requests/wave/README.md", "", "[Lote](<../../implementation/batch-001.md>)\n")
    put(repo, "implementation/batch-001.md")
    assert "counterpart" in item(compact(repo), "implementation/batch-001.md")["reason"]
    # A linked document without a number counts as well.
    put(repo, "reports/plan.md")
    guide.write_text(guide.read_text(encoding="utf-8") + "[Plano](../../reports/plan.md)\n", encoding="utf-8")
    assert "counterpart" in item(compact(repo), "reports/plan.md")["reason"]
    # An index lists everything and is not a guide.
    guide.rename(guide.with_name("index.md"))
    (repo / "memory/human-requests/CURRENT.md").write_text("[Todos](wave/index.md)\n", encoding="utf-8")
    assert compact(repo)["archive"] == ["memory/implementation/batch-001.md"]


YES = ["## Homologação\n\nHomologado por Otávio.", "Sem pendências.", "Homologado por Otávio em 01/12/2026.", "Lote `HOMOLOGATED` em 2026-12-01.", "Homologado sem ressalvas por Otávio.",
       "Otávio homologou sem pendências.", "Homologação concedida por Otávio.", "**Homologated** by Otávio on 2026-12-01.",
       "- [x] Revisão do Macro-Arquiteto e homologação humana aprovada em 2026-12-01.", "BATCH-7 homologado por Otávio Serra.",
       "## Homologação humana — 13/12/2026\n\nHomologado por Otávio em 13/12/2026.", "Homologação de Otávio em 1 de dezembro de 2026."]
NO = ["A homologação foi revogada em 05/12.", "Homologação suspensa.", "Otávio ainda vai homologar.", "Homologado parcialmente por Otávio.",
      "Homologação humana: não", "Homologação: —", "**Homologação** ainda\nnão ocorreu.", "Homologação\n\nPendente.", "## Homologação\n\nNão.",
      "## Homologação\n\n## Fim", "## Homologação\n\n## Outra\n\nHomologado por Otávio.", "O HOMOLOGATED do cabeçalho está errado.", "Homologado por ninguém.", "Homologado por Ninguém.", "## Homologação\n\n> Homologado por Otávio.",
      "## Homologação humana — 13/12/2026\n\nNão ocorreu.",
      "Homologado por Otávio?", "Homologado por Otávio, mas reaberto.", "Se homologado por Otávio.", "Será homologado por Otávio em 01/12/2026.",
      "Not homologated by Otávio.", "Homologated by Otávio on hold.", "Human approval was withdrawn.", "Nunca homologou.", "Never homologated.", "OTÁVIO NÃO HOMOLOGOU.", "Pedir que Otávio homologue.",
      "| a | Estado: aberto |", "Situação\ndo lote:\nparcial", "HOMOLOGATED\n-> REVIEWED", "## Status\n\nREVIEWED", "Estado atual\n---\n\nem curso", "Somente Otávio homologa.",
      "Lote reaberto por Otávio em 05/12.", "REOPENED", "Devolvido para correção.", "Validação humana pendente.", "Awaiting sign-off.",
      "Aguarda o Otávio.", "## Pendências\n\n- Revisar o texto", "Status atual: READY-FOR-REVIEW", "Situação do lote: em revisão",
      "| Status | READY-FOR-REVIEW |\n| --- | --- |", "| Lote | Status |\n| --- | --- |\n| x | REVIEWED |", "```\nstatus: draft\n```", "Status:",
      "x\u2028- [ ] a", "x\r- [ ] a", "NUL \0", "> Homologação\n> em dúvida"]
BOXES = ["x\r- []", "Revisão [ ]", "- Revisão humana [ ]", "-[ ] colado", "a) [ ] letra", "\u2022 [ ] marcador", "- [\u3000] x", "- \\[ \\] x", "- [ ](x.md)",
         '<input type="checkbox"> x', '<input\n  type=checkbox disabled>', "\u2b1c x", "\U0001f532 x", "<summary>x</summary>- [ ] y", "- [\u200b] x"]


def note(text, front=""):
    return f'---\nid: "BATCH-007"\nstatus: "HOMOLOGATED"\n{front}---\n\n# T\n\n{text}\n'


@pytest.mark.parametrize("text", YES)
def test_plain_confirmations(text):
    assert retention.pending(note(text)) is None
    assert retention.pending(note(text).replace("\n", "\r\n")) is None


@pytest.mark.parametrize("text", [*NO, *BOXES])
def test_anything_else_about_homologation_protects(text):
    for good in ["", *YES[:2]]:
        for layout in (f"{good}\n\n{text}", f"{text}\n\n{good}", f"- {good}\n\n<!-- c -->\n\n{text}"):
            assert retention.pending(note(layout)), layout


def test_title_of_the_file_never_closes_it(repo):
    (repo / "memory/human-requests/CURRENT.md").write_text("# Histórico\n\nREQ-007\n", encoding="utf-8")
    fill(repo, "human-requests")
    put(repo, "human-requests/req-007.md")
    assert item(compact(repo), "human-requests/req-007.md")["reason"] == "active in CURRENT.md"


def test_status_key_in_any_case(repo):
    fill(repo)
    (repo / "memory/reports/old-1.md").write_text("---\nStatus: HOMOLOGATED\n---\n# T\n", encoding="utf-8")
    assert compact(repo)["archive"] == ["memory/reports/old-1.md"]


def test_checked_input_is_not_open():
    assert retention.pending(note('<input type="checkbox" checked> x')) is None


@pytest.mark.parametrize("field", [
    "homologated: false", "homologation: pending", "state: open", "approval: pending", "situacao: em revisao", "summary: Falta a parte B",
    "note: Homologação revogada",
])
def test_contradiction_only_in_the_metadata(repo, field):
    fill(repo)
    path = put(repo, "reports/old-1.md")
    path.write_text(path.read_text(encoding="utf-8").replace("---\n\n", field + "\n---\n\n", 1), encoding="utf-8")
    assert not compact(repo)["archive"]
    assert retention.pending(note("", "homologated: true\nhomologated_by: Otávio\nhomologated_at: 2026-12-01\n")) is None


@pytest.mark.parametrize("body,own", [
    ("**Status**: HOMOLOGATED\n", True), ("```\nstatus: HOMOLOGATED\n```\n", False), ("<!-- c\nstatus: HOMOLOGATED\n-->\n", False),
    ("> Status: HOMOLOGATED\n", False), ("## Outro lote\n\nStatus: HOMOLOGATED\n", False), ("# Outro\n\nStatus: HOMOLOGATED\n", False),
    ("Status: HOMOLOGATED\n\nStatus: draft\n", False),
])
def test_status_without_metadata_must_be_the_documents_own(repo, body, own):
    fill(repo)
    (repo / "memory/reports/old-1.md").write_text("# T\n\n" + body, encoding="utf-8")
    assert bool(compact(repo)["archive"]) is own


@pytest.mark.parametrize("body,leaves", [
    ("**Status**: HOMOLOGATED", True), ("**Status**: REVIEWED\n\nHomologado por Otávio.", False), ("BATCH-002 homologado por Otávio.", False),
    ("REQ-101 / BATCH-001 homologados por Otávio.", True), ("HOMOLOGATED.", False), ("> Homologado por Otávio.", False),
    ("```\nStatus: HOMOLOGATED\n```", False), ("Homologado por Otávio.\n\nReaberto.", False),
])
def test_checklist_section_speaks_for_itself(repo, body, leaves):
    path = repo / "memory/validation/VALIDATION-CHECKLIST.md"
    path.write_text(f"# V\n\n## BATCH-001 — REQ-101\n\n{body}\n\n" + "".join(f"## BATCH-{n:03}\n\n- [ ] x\n\n" for n in range(2, 13)), encoding="utf-8")
    assert bool(compact(repo)["trim"]) is leaves


def test_repeated_row_with_one_open_keeps_both(repo):
    path = repo / "memory/implementation/BATCH-INDEX.md"
    rows = [(n, "HOMOLOGATED") for n in range(1, 13)] + [(1, "ready-for-review")]
    path.write_text("| ID | Status |\n| --- | --- |\n" + "".join(f"| BATCH-{n:03} | {s} |\n" for n, s in rows), encoding="utf-8")
    plan = compact(repo, True)
    assert path.read_text(encoding="utf-8").count("BATCH-001") == 2 and "BATCH-002" not in path.read_text(encoding="utf-8")
    assert "another entry of the same number is open" in [i["reason"] for i in plan["items"] if i.get("entry") == "BATCH-001"]


@pytest.mark.parametrize("change", ["current", "checklist"])
def test_document_that_becomes_active_while_writing_is_not_removed(repo, monkeypatch, change):
    fill(repo, "implementation")
    path = put(repo, "implementation/batch-001.md")
    before, write, done = snapshot(repo), memory.write, []

    def raced(root, target, content):
        write(root, target, content)
        if not done:
            name = "human-requests/CURRENT.md" if change == "current" else "validation/VALIDATION-CHECKLIST.md"
            done.append(name)
            (repo / "memory" / name).write_text("# T\n\n## BATCH-001\n\n- [ ] x\n", encoding="utf-8")

    monkeypatch.setattr(memory, "write", raced)
    with pytest.raises(ValueError, match="may no longer leave.*every change was undone"):
        compact(repo, True)
    after = snapshot(repo)
    assert path.exists() and {k for k in after if after[k] != before.get(k)} == {"memory/" + done[0]} and set(after) <= {*before, "memory/" + done[0]}


def test_size_does_not_split_pending_documents(repo):
    names = {"sessions/pending.md": "ready-for-review", "sessions/box.md": "HOMOLOGATED", "sessions/closed.md": "HOMOLOGATED",
             "03-memory-engineering-chief.md": "HOMOLOGATED", "human-requests/CURRENT.md": "HOMOLOGATED"}
    for name, status in names.items():
        put(repo, name, status, ("- [ ] open\n" if "box" in name else "") + "x" * LIMIT)
    before = {name: (repo / "memory" / name).read_bytes() for name in names}
    assert compact(repo, approved_only=True)["split"] == []
    plan = compact(repo, True)
    assert plan["split"] == ["memory/sessions/closed.md"] and len(plan["protected"]) == 4
    assert all((repo / "memory" / n).read_bytes() == data for n, data in before.items() if n != "sessions/closed.md")
    assert not plan["health"]["healthy"] and len(plan["health"]["oversized"]) == 4
    router = (repo / "memory/sessions/closed.md").read_text(encoding="utf-8")
    assert router.startswith('---\nid: "CLOSED"') and 'status: "HOMOLOGATED"' in router


CHECKLIST = {
    1: "- [ ] Homologação de Otávio.\n", 2: "- [x] Homologado por Otávio em 13/12/2026.\n",
    3: "Evidence only.\n", 4: "Será HOMOLOGATED quando Otávio confirmar.\n", 5: "Homologado por Otávio.\n\n### Detail\n\n* [ ] later\n",
    6: "Homologado por Otávio em 2026-12-01.\n", 7: "Homologado por Otávio. Aguarda homologação da rodada 2.\n", 8: "Lote HOMOLOGATED por Otávio.\n", 9: "Homologado por Otávio.\n",
}


def checklist(repo, extra=""):
    path = repo / "memory/validation/VALIDATION-CHECKLIST.md"
    blocks = {**CHECKLIST, **{n: "- [ ] open\n" for n in range(10, 17)}}
    path.write_text("# Validation\n\n" + "".join(
        f"## BATCH-{n:03} — REQ-{n + 100}\n\n{body}\n" + ("## Onda sem número\n\n- [ ] keep this\n\n" if n == 6 else "")
        for n, body in blocks.items()) + extra, encoding="utf-8")
    return path


def test_mixed_checklist_loses_only_closed_blocks(repo):
    path = checklist(repo, "## Notes\n\n- [ ] BATCH-009 needs another look\n")
    put(repo, "implementation/wave/batch-008.md", "ready-for-review")  # The checklist says otherwise.
    (repo / "memory/human-requests/CURRENT.md").write_text("Nothing.\n", encoding="utf-8")
    text = path.read_text(encoding="utf-8")
    plan = compact(repo, True)
    after = path.read_text(encoding="utf-8")
    assert re.findall(r"## BATCH-0(\d\d)", after) == ["01", "03", "04", "05", "07", "08", "09", *map(str, range(10, 17))]
    assert after.count("[ ]") == text.count("[ ]") and "## Onda sem número\n\n- [ ] keep this" in after
    assert plan["health"]["history_violations"] == {"memory/validation/VALIDATION-CHECKLIST.md": "exceeds-10"}
    assert next((path.parent / "archive/original").glob("VALIDATION-*.md")).read_text(encoding="utf-8") == text
    reasons = {n: item(plan, "validation/VALIDATION-CHECKLIST.md", f"BATCH-{n:03}")["reason"] for n in range(1, 10)}
    assert reasons[2] == reasons[6] == "eligible" and "no homologation" in reasons[3] and "not a plain" in reasons[4]
    assert "batch-008.md" in reasons[8] and "open checkbox" in reasons[5] and "open checkbox" in reasons[9]


def test_checklist_protects_the_documents_it_still_checks(repo):
    checklist(repo)
    fill(repo, "human-requests")
    put(repo, "human-requests/req-105.md")
    assert "VALIDATION-CHECKLIST" in item(compact(repo), "human-requests/req-105.md")["reason"]


def test_checklist_second_open_block_of_the_same_batch(repo):
    path = checklist(repo)
    path.write_text(path.read_text(encoding="utf-8") + "## BATCH-006 — round 2\n\nIn review.\n", encoding="utf-8")
    plan = compact(repo)
    assert [i["reason"] for i in plan["items"] if i.get("entry") == "BATCH-006"].count("eligible") == 0


@pytest.mark.parametrize("name,final", [("decisions/DECISION-LOG.md", "SUPERSEDED"), ("implementation/BATCH-INDEX.md", "`HOMOLOGATED`")])
def test_logs_lose_only_rows_with_a_final_state(repo, name, final):
    prefix = "DEC" if "DEC" in name else "BATCH"
    states = {1: "", 2: "PROPOSED", 3: final, 4: "REVIEWED", 5: "complete", 6: f"{final} with remarks", 7: final}
    rows = "".join(f"| **{prefix}-{n:03}** | {states.get(n, 'open')} | {final if n == 4 else 'Topic'} |\n" for n in range(1, 14))
    path = repo / "memory" / name
    path.write_text(f"# Log\n\n| ID | Status | Topic |\n| --- | --- | --- |\n{rows}", encoding="utf-8")
    plan = compact(repo, True)
    assert re.findall(r"-0(\d\d)\*\*", path.read_text(encoding="utf-8")) == [f"{n:02}" for n in range(1, 14) if n not in {3, 7}]
    assert plan["health"]["history_violations"] and "no clear final state" in item(plan, name, f"{prefix}-005")["reason"]


@pytest.mark.parametrize("header", ["Status", "Result"])
def test_decisions_in_force_stay_and_only_ended_ones_leave(repo, header):
    force = ["APPROVED", "Accepted", "Aprovada", "Aceita", "aprovado", "aceito"]
    ended = ["HOMOLOGATED", "SUPERSEDED", "Rejected", "`REVOKED`", "Substituída", "Rejeitada", "Revogada"]
    states = [*force, *ended, *["APPROVED"] * 10]
    # The topic repeats a final word: it must not be read as the state.
    rows = "".join(f"| **DEC-{n:03}** | {state} | {'Rejected' if state in force else 'Topic'} |\n" for n, state in enumerate(states, 1))
    path = repo / "memory/decisions/DECISION-LOG.md"
    path.write_text(f"# Log\n\n| ID | {header} | Topic |\n| --- | --- | --- |\n{rows}", encoding="utf-8")
    plan = compact(repo, True)
    kept = [int(n) for n in re.findall(r"DEC-(\d+)", path.read_text(encoding="utf-8"))]
    # Without a status column nothing says which cell is the state, so every row stays.
    assert kept == [n for n in range(1, 24) if header != "Status" or not 7 <= n <= 13]
    assert item(plan, "decisions/DECISION-LOG.md", "DEC-020")["reason"] == (
        "decision in force: 'approved'" if header == "Status" else "no clear final state")
    assert plan["health"]["history_violations"]  # Sixteen in force: the alert stays.


def test_plan_is_the_same_everywhere_and_repeating_changes_nothing(repo):
    checklist(repo)
    fill(repo)
    old = [put(repo, f"reports/old-{n}.md", body=f"[other](old-{1 - n}.md) [new](new-900.md)\n") for n in range(2)]
    pointer = put(repo, "handoffs/note.md", "open", "[a](../reports/old-0.md#x) [b](<../reports/old-1.md>)\n")
    originals = [p.read_bytes() for p in old]
    before = snapshot(repo)
    plans = [compact(repo), by_cli(repo), by_cli(repo, "--approved-only"), by_mcp(repo)]
    assert all(plan == plans[0] for plan in plans) and snapshot(repo) == before
    result = by_mcp(repo, apply=True)
    assert {k: v for k, v in result.items() if k not in {"applied", "health"}} == {k: v for k, v in plans[0].items() if k != "applied"}
    archive = repo / "memory/reports/archive"
    for path, data in zip(old, originals, strict=True):
        assert not path.exists() and (archive / "original" / path.name).read_bytes() == data
        summary = next((archive / "compacted").glob(f"{path.stem}-*.md"))
        assert hashlib.sha256(data).hexdigest() in summary.read_text(encoding="utf-8")
        assert (summary.parent / re.search(r"\[Original\]\(<(.+?)>\)", summary.read_text(encoding="utf-8"))[1]).resolve().is_file()
        assert path.name in (archive / "original/index.md").read_text(encoding="utf-8")
        assert path.name not in (repo / "memory/reports/index.md").read_text(encoding="utf-8")
    for link in re.findall(r"\(<?([^)>#]+)", pointer.read_text(encoding="utf-8").partition("# NOTE")[2]):
        assert (pointer.parent / link).resolve().is_file()
    settled = snapshot(repo)
    assert not compact(repo, True)["archive"] and snapshot(repo) == settled


def test_explicit_list_takes_only_what_was_named(repo):
    checklist(repo)
    for n in range(12):
        put(repo, f"reports/old-{n:02}.md")
    put(repo, "sessions/closed.md", body="x" * LIMIT)
    history = (repo / "memory/validation/VALIDATION-CHECKLIST.md").read_bytes()
    before = snapshot(repo)
    names = ["memory/reports/old-07.md", str(repo / "memory/reports/old-03.md")]
    plan = compact(repo, only=names)
    assert plan["archive"] == ["memory/reports/old-03.md", "memory/reports/old-07.md"] and not plan["split"] and not plan["trim"]
    assert not plan["applied"] and snapshot(repo) == before
    assert item(plan, "reports/old-00.md")["reason"] == "not in the explicit list"
    assert by_cli(repo, "--only", names[0], "--only", names[1]) == plan
    applied = by_cli(repo, "--only", names[0], "--only", names[1], "--apply")
    assert applied["archive"] == plan["archive"] and (repo / "memory/reports/old-00.md").exists()
    assert (repo / "memory/validation/VALIDATION-CHECKLIST.md").read_bytes() == history
    # Nothing is added to fill the window: ten remain because two were named.
    assert applied["health"]["windows"]["reports"] == 10


BAD = {
    "missing": ("memory/reports/none.md", "exact path"), "pending": ("memory/reports/new-900.md", "ready-for-review"),
    "glob": ("memory/reports/*.md", "patterns"), "folder": ("memory/reports", "outside"), "area": ("memory/sessions/s.md", "outside"),
    "thematic": ("memory/reports/wave/r.md", "outside"), "root": ("README.md", "outside"), "escape": ("../outside.md", "escapes"),
    "through memory": ("memory/reports/../../../outside.md", "escapes"), "bare name": ("old-1.md", "outside"),
    "infrastructure": ("memory/reports/index.md", "exact path"), "archive": ("memory/reports/archive/original/gone.md", "already archived"),
    "gone": ("memory/reports/gone.md", "already archived"), "empty": ("  ", "empty name"),
    "duplicate": ("memory/reports/./old-1.md", "more than once"), "stream": ("memory/reports/old-1.md:x", ""),
}


@pytest.mark.parametrize("case", BAD)
def test_one_bad_name_refuses_the_whole_list(repo, tmp_path, case):
    name, reason = BAD[case]
    fill(repo)
    put(repo, "reports/old-1.md")
    put(repo, "sessions/s.md")
    put(repo, "reports/wave/r.md")
    put(repo, "reports/archive/original/gone.md")
    (tmp_path / "outside.md").write_text(FRONT.format("O", "HOMOLOGATED", ""), encoding="utf-8")
    before = snapshot(repo)
    for apply in (False, True):
        with pytest.raises(ValueError, match="refused, nothing was written") as error:
            compact(repo, apply, only=["memory/reports/old-1.md", name, "memory/reports/also-none.md"])
        assert repr(name) in str(error.value) and reason in str(error.value) and "also-none.md" in str(error.value)
    result = CliRunner().invoke(app, ["compact", "--path", str(repo), "--apply", "--only", "memory/reports/old-1.md", "--only", name])
    assert result.exit_code == 1 and snapshot(repo) == before


def test_two_spellings_of_one_document_are_a_duplicate(repo):
    put(repo, "reports/old-1.md")
    name = "memory/reports/old-1.md"
    spellings = [f"./{name}", str(repo / name), "memory/reports/../reports/old-1.md"]
    if os.name == "nt":
        spellings += [name.replace("/", "\\"), "memory/REPORTS/Old-1.MD"]
    before = snapshot(repo)
    for spelling in spellings:
        with pytest.raises(ValueError, match="more than once"):
            compact(repo, True, only=[name, spelling])
        assert compact(repo, only=[spelling])["archive"] == [name]
    assert snapshot(repo) == before


def test_explicit_choice_in_a_folder_without_excess(repo):
    fill(repo, count=3)
    put(repo, "reports/old-1.md")
    name = "memory/reports/old-1.md"
    assert not compact(repo)["archive"]
    plan = compact(repo, only=[name])
    assert plan["archive"] == [name] and (repo / name).exists() and "no excess" in item(plan, "reports/old-1.md")["reason"]
    assert compact(repo, True, only=[name])["health"]["windows"]["reports"] == 3 and not (repo / name).exists()


@pytest.mark.parametrize("only", [[], "memory/reports/old-1.md"])
def test_malformed_list_never_falls_back_to_the_automatic_choice(repo, only):
    fill(repo)
    put(repo, "reports/old-1.md")
    with pytest.raises(ValueError, match="at least one"):
        compact(repo, True, only=only)
    assert (repo / "memory/reports/old-1.md").exists()


def test_linked_folder_is_refused(repo, tmp_path):
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "old-1.md").write_text(FRONT.format("OLD-1", "HOMOLOGATED", ""), encoding="utf-8")
    link = repo / "memory/linked"
    if os.name == "nt":
        subprocess.run(["cmd", "/d", "/c", "mklink", "/J", str(link), str(outside)], check=True, capture_output=True)
    else:
        link.symlink_to(outside, target_is_directory=True)
    try:
        with pytest.raises(ValueError, match="refused"):
            compact(repo, True, only=["memory/linked/old-1.md"])
        assert (outside / "old-1.md").exists()
    finally:
        os.rmdir(link) if os.name == "nt" else link.unlink()


def test_absent_memory_is_not_created(tmp_path):
    with pytest.raises(ValueError, match="init"):
        compact(tmp_path)
    assert not list(tmp_path.iterdir())


@pytest.mark.parametrize("change", ["content", "status", "current", "new pending"])
def test_change_between_selection_and_writing_aborts(repo, monkeypatch, change):
    fill(repo)
    path = put(repo, "reports/old-1.md")
    prepare, expected = memory._prepare, []

    def raced(root, *args):
        plan = prepare(root, *args)
        if not expected:
            if change == "content":
                path.write_bytes(path.read_bytes() + b"New line.\n")
            elif change == "status":
                put(repo, "reports/old-1.md", "ready-for-review")
            elif change == "current":
                (repo / "memory/human-requests/CURRENT.md").write_text("[r](../reports/old-1.md)\n", encoding="utf-8")
            else:
                put(repo, "reports/old-0.md", "draft")
            expected.append({k: v for k, v in snapshot(repo).items() if not k.endswith(".lock")})
        return plan

    monkeypatch.setattr(memory, "_prepare", raced)
    with pytest.raises(ValueError, match="nothing was written"):
        compact(repo, True)
    assert snapshot(repo) == expected[0]


def test_failure_at_every_step_is_undone(repo, monkeypatch):
    checklist(repo)
    fill(repo)
    put(repo, "reports/old-1.md", body="[n](new-900.md)\n")
    put(repo, "handoffs/note.md", "open", "[a](../reports/old-1.md)\n")
    shutil.rmtree(repo / "memory/reports/archive")  # Folders created on the way must go as well.
    before, write, unlink = snapshot(repo), memory.write, type(repo).unlink
    folders = {p for p in repo.rglob("*") if p.is_dir()}
    step = 0
    while True:
        calls = []

        def fail(real, *args, limit=step, counter=calls, **kwargs):
            if isinstance(args[0], type(repo)) and args[-1:] and str(args[0]).endswith(".lock"):
                return real(*args, **kwargs)
            counter.append(1)
            if len(counter) == limit + 1:
                raise PermissionError("busy")
            return real(*args, **kwargs)

        monkeypatch.setattr(memory, "write", lambda *args: fail(write, *args))
        monkeypatch.setattr(type(repo), "unlink", lambda self, **kwargs: fail(unlink, self, **kwargs))
        try:
            compact(repo, True)
        except ValueError as exc:
            assert "every change was undone" in str(exc), (step, str(exc))
        else:
            break
        finally:
            monkeypatch.undo()
        assert snapshot(repo) == before, step
        assert {p for p in repo.rglob("*") if p.is_dir()} == folders
        step += 1
    assert step > 10 and not (repo / "memory/reports/old-1.md").exists()


def test_edit_during_the_operation_is_kept_and_reported(repo, monkeypatch):
    fill(repo)
    old = put(repo, "reports/old-1.md")
    note = put(repo, "handoffs/note.md", "open", "[a](../reports/old-1.md)\n")
    write = memory.write

    def raced(root, path, content):
        write(root, path, content)
        if path == note:
            note.write_bytes(note.read_bytes() + b"Mine.\n")
            old.write_bytes(old.read_bytes() + b"Mine too.\n")

    monkeypatch.setattr(memory, "write", raced)
    with pytest.raises(ValueError, match="changed during the operation; not undone, check by hand: memory/handoffs/note.md"):
        compact(repo, True)
    assert old.read_bytes().endswith(b"Mine too.\n") and note.read_bytes().endswith(b"Mine.\n")
    assert not (repo / "memory/reports/archive/original/old-1.md").exists()


def test_interruption_is_undone_and_not_disguised(repo, monkeypatch):
    fill(repo)
    put(repo, "reports/old-1.md")
    before = snapshot(repo)

    def stop(*args):
        raise KeyboardInterrupt

    monkeypatch.setattr(memory, "update_index", stop)
    with pytest.raises(KeyboardInterrupt):
        compact(repo, True)
    assert snapshot(repo) == before


def test_undecodable_neighbour_aborts_before_writing(repo):
    fill(repo)
    put(repo, "reports/old-1.md")
    (repo / "memory/sessions/latin.md").write_bytes(b"# caf\xe9\n")
    before = snapshot(repo)
    with pytest.raises(ValueError, match="latin.md"):
        compact(repo, True)
    assert snapshot(repo) == before


def test_citations():
    assert retention.cited("REQ-126 a 128, BATCH‑7") == {("req", 126), ("req", 127), ("req", 128), ("batch", 7)}
    assert retention.cited("REQs 1, 3 e 5; lote 9 em 13/12") == {("req", 1), ("req", 3), ("req", 5), ("batch", 9)}
    assert retention.cited("REQ-107 e 13/12/2026") == {("req", 107)}
