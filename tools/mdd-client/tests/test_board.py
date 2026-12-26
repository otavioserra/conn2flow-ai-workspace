"""REQ-109 / BATCH-111: read-only Kanban projection (mdd-board/v1).

Historical states are pinned in tests/fixtures/board; nothing depends on today's
date or on the live Hub queue.
"""

import hashlib
import json
import os
import shutil
from datetime import UTC, datetime
from pathlib import Path

import jsonschema
import pytest
from mdd_client.board import (
    artifact_id,
    build_board,
    classify,
    evidence_scan,
    homologation_evidence,
    normalize_status,
    registry_homologations,
    registry_scan,
    summary_claim,
)
from mdd_client.cli import app
from typer.testing import CliRunner

FIXTURES = Path(__file__).parent / "fixtures" / "board"
CONTRACT = Path(__file__).parents[1] / "contracts" / "board-v1"
NOW = datetime(2026, 1, 1, tzinfo=UTC)


def _cards(data, project=None):
    return {c["id"]: c for c in data["cards"] if project is None or c["project_id"] == project}


def _codes(card):
    return [alert["code"] for alert in card["alerts"]]


@pytest.fixture(scope="module")
def alpha():
    return build_board([FIXTURES / "alpha"], now=NOW)


def _snapshot(root: Path) -> dict:
    return {p.relative_to(root).as_posix(): (hashlib.sha256(p.read_bytes()).hexdigest(), p.stat().st_mtime_ns)
            for p in sorted(root.rglob("*")) if p.is_file()}


def test_historical_columns(alpha):
    cards = _cards(alpha)
    expected = {
        "BL-001": "READY", "BL-002": "DISCOVERY", "BATCH-103": "APPROVED", "BATCH-111": "APPROVED",
        "REQ-110": "APPROVED", "BATCH-104": "IN_PROGRESS", "BATCH-109": "IN_PROGRESS",
        "BATCH-105": "REVIEW_HOMOLOGATION", "BATCH-106": "REVIEW_HOMOLOGATION", "BATCH-107": "REVIEW_HOMOLOGATION",
        "BATCH-110": "REVIEW_HOMOLOGATION", "BATCH-101": "REVIEW_HOMOLOGATION", "BATCH-108": "DONE", "BATCH-102": None,
    }
    assert {key: cards[key]["column"] for key in expected} == expected
    assert set(cards) == set(expected)
    # Round 3: BATCH-101 has only a `HOMOLOGATED` token in CURRENT, without a human author.
    assert alpha["totals"]["PENDING"] == 1 and alpha["totals"]["DONE"] == 1


def test_batch_109_returned_for_correction_after_success_receipt(alpha):
    card = _cards(alpha)["BATCH-109"]
    assert card["column"] == "IN_PROGRESS" and card["raw_status"] == "changes-requested"
    assert "receipt_success_not_homologation" in _codes(card)
    timeline = card["timeline"]
    assert timeline["receipts"] == ["rec_1797162627544_83046821cfbf"] and timeline["receipt_success"]
    assert timeline["tasks"] == ["task-1797162065632-b4bc889561bc"] and timeline["hub_attempts"] == [1]
    assert timeline["rounds"] == [1] and timeline["ack_mentions"] >= 1
    assert card["links"]["request"]["id"] == "REQ-107" and card["homologation_evidence"] == []
    assert [b["id"] for b in card["links"]["backlog"]] == ["ARCH-016"]


def test_batch_110_waiting_for_human_decision(alpha):
    card = _cards(alpha)["BATCH-110"]
    assert card["column"] == "REVIEW_HOMOLOGATION" and card["reason"] == "status_alias"
    assert card["links"]["request"]["raw_status"] == "APPROVED` — execução supervisionada"
    assert "summary_divergence" not in _codes(card)


def test_done_requires_documented_human_homologation(alpha):
    cards = _cards(alpha)
    assert cards["BATCH-108"]["reason"] == "homologated_with_human_evidence"
    assert {"human_decision_section", "homologated_by_human"} <= set(cards["BATCH-108"]["homologation_evidence"])
    assert [r["id"] for r in cards["BATCH-108"]["links"]["reviews"]] == ["REV-108"]
    # Round 3: a status token alone in CURRENT is not a human homologation.
    assert cards["BATCH-101"]["reason"] == "homologation_evidence_missing"
    assert cards["BATCH-101"]["homologation_evidence"] == []
    # ACK, success receipt and an agent's homologation do not homologate.
    assert cards["BATCH-105"]["reason"] == "homologation_evidence_missing"
    assert "homologation_evidence_missing" in _codes(cards["BATCH-105"])
    assert cards["BATCH-106"]["reason"] == "completed_awaiting_homologation"
    assert cards["BATCH-110"]["column"] != "DONE"


@pytest.mark.parametrize("raw,kind,column", [
    ("Ready_For_Review", "batch", "REVIEW_HOMOLOGATION"),
    ("ready for review", "batch", "REVIEW_HOMOLOGATION"),
    ("`READY-FOR-REVIEW` (rodada 2)", "batch", "REVIEW_HOMOLOGATION"),
    ("implemented-pending-homologation` (2026-11-23)", "request", "REVIEW_HOMOLOGATION"),
    ("Homologado", "batch", "DONE"),
    ("homologated` — Homologada pelo Arquiteto", "request", "DONE"),
    ("IN PROGRESS", "batch", "IN_PROGRESS"),
    ("Em discussão (aguardando)", "backlog", "DISCOVERY"),
    ("IN-DISCUSSION` *(backlog estratégico)", "backlog", "DISCOVERY"),
    ("approved-for-execution", "request", "APPROVED"),
    ("approved-for-execution", "backlog", "READY"),
    ("COMPLETE", "backlog", "TERMINAL"),
    ("COMPLETE", "batch", "REVIEW_HOMOLOGATION"),
    ("Aprovada pelo operador humano (Opção 1)", "request", "APPROVED"),
    ("cancelled` (2026-11-23 — superada)", "request", "TERMINAL"),
])
def test_equivalent_spellings(raw, kind, column):
    assert classify(kind, raw)[0] == column


def test_free_text_and_unknown_status_are_never_promoted():
    column, key, reason, alerts = classify("batch", "concluído e homologado em produção")
    assert column == "REVIEW_HOMOLOGATION" and key == "concluido" and "status_free_text" in [a["code"] for a in alerts]
    assert classify("batch", "Etapas 1 a 5 validadas")[0] is None
    assert classify("batch", "SPLIT-TO-BACKLOG")[2] == "unknown_status"
    assert classify("request", "", has_status=False)[2] == "missing_status"
    assert normalize_status("`HOMOLOGATED` em 2026-12-01") == ("homologated", "homologated")


@pytest.mark.parametrize("body,expected", [
    ("Otávio homologou a REQ-106 / BATCH-108.", ["homologated_by_human"]),
    ("Otávio, Engenheiro Chefe, homologou o piloto.", ["homologated_by_human"]),
    ("Homologado por Otávio em 13/12.", ["homologated_by_human"]),
    ("- [x] Homologação por Otávio.", ["checked_homologation_item", "homologated_by_human"]),
    ("- [ ] Homologação por Otávio.", []),
    ("Não homologado por Otávio.", []),
    ("O Master homologou.", []),
    ("Homologada pelo Arquiteto Master.", []),
    ("Recibo success rec_1797162627544_83046821cfbf e ACK confirmado.", []),
    # Round 2: an agent recording a decision without a human subject is not evidence.
    ("## Decisão humana\n\nRegistrou “Vamos avançar” como homologação do BATCH-109.\n", []),
    ("## Homologação humana\n\nAguardando decisão de Otávio.\n", []),
    ("```\nHomologado por Otávio\n```\n", []),
    ("Otávio não homologou o lote.", []),
    ("Aguarda homologação por Otávio.", []),
    ("## Homologação humana\n\nAguarda homologação por Otávio.\n", []),
    ("## Decisão humana\n\nOtávio autorizou implementar o lote.\n", []),
    ("- [x] Solicitar homologação por Otávio.", []),
    ("- [x] Enviar para homologação por Otávio.", []),
    ("Homologação por Otávio.", []),
    ("Homologação registrada por Otávio em 13/12/2026.", ["homologated_by_human"]),
    ("O operador homologou a entrega.", ["homologated_by_human"]),
    ("Homologado em 13/12/2026 por Otávio, Opus 5.5 em início assistido.", ["homologated_by_human"]),
    ("## Homologação humana\n\nOtávio homologou o acionamento e seguirá avaliando pelo uso.\n",
     ["homologated_by_human", "human_decision_section"]),
])
def test_homologation_evidence(body, expected):
    assert homologation_evidence(body) == expected


@pytest.mark.parametrize("body,target,related,expected,alert", [
    ("Otávio homologou a REQ-106 / BATCH-108.", "BATCH-108", ["REQ-106"], ["homologated_by_human"], None),
    ("Otávio homologou o lote.", "BATCH-108", [], ["homologated_by_human"], None),
    ("Otávio homologou o BATCH-110.", "BATCH-111", [], [], None),
    ("Otávio homologou a REQ-999.", "BATCH-111", ["REQ-109"], [], None),
    ("Otávio homologou BATCH-110 e BATCH-111.", "BATCH-111", [], [], "ambiguous_homologation_attribution"),
    ("Homologada pelo Arquiteto Master.", "BATCH-105", [], [], "agent_homologation_rejected"),
    ("Claude homologou o lote.", "BATCH-105", [], [], "agent_homologation_rejected"),
    ("Não homologado por Otávio.", "BATCH-201", [], [], "homologation_negated_in_text"),
])
def test_evidence_is_bound_to_the_item_and_to_a_human(body, target, related, expected, alert):
    found, alerts = evidence_scan(body, target, related)
    assert found == expected
    assert [a["code"] for a in alerts] == ([alert] if alert else [])


def test_registry_and_summary_claims():
    registry = registry_homologations(
        "* BATCH-110 `ready-for-review`. Aguarda homologação de Otávio.\n"
        "* **Última homologação**: REQ-107 / BATCH-109 por Otávio.\n"
        "  - REQ-099 (`BATCH-101`, `HOMOLOGATED` em 2026-12-01)\n- [ ] BATCH-200 homologado\n")
    # Round 3: the label counts with a human author; a status token alone (BATCH-101) does not.
    assert registry == {"BATCH-109"}
    found, ambiguous = registry_scan(
        "* **Lote Relacionado**: BATCH-208 e BATCH-209 em revisão; BATCH-208 homologado por Otávio.\n"
        "* BATCH-210 e BATCH-211: um deles homologado por Otávio.\n"
        "* BATCH-207 `HOMOLOGATED` pelo Arquiteto.\n"
        "* BATCH-206 não homologado por Otávio.\n"
        "* BATCH-212 aguarda homologação; `HOMOLOGATED` pendente.\n"
        "  - [req-215.md](req-215.md) (`BATCH-215`, ajuste em `BATCH-003`, `HOMOLOGATED` em 2026-12-01)\n"
        "## Histórico — BATCH-110 homologado por Otávio\n")
    # Round 3: BATCH-215 had only `HOMOLOGATED` in its group, without a human author.
    assert found == {"BATCH-208", "BATCH-110"}
    assert ambiguous == {"BATCH-210", "BATCH-211"}
    # Real shapes: Site status records, Home groups per batch, lower-case status token.
    found, ambiguous = registry_scan(
        "- **Status:** `homologated` (2026-12-12; homologada pelo Engenheiro Chefe e pelo Arquiteto Master; "
        "[BATCH-196](../x.md), par Core `REQ-349`/`BATCH-359`).\n"
        "- **Status:** `ready-for-review` (2026-12-12; [BATCH-197](../x.md); aguarda homologação).\n"
        "- **Lotes**: [batch-016.md](x.md) (`BATCH-016`, Fase A 2D, homologado) e [batch-017.md](y.md) "
        "(`BATCH-017`, Fase B 3D, pausado)\n"
        "- [REQ-191](r.md) ([BATCH-178](../b.md), `homologated` em 2026-12-08 e integrada na `main`).\n")
    # Round 3: BATCH-016 and BATCH-178 carry only the status token. The BATCH-196 record has a human
    # author but also names the Core BATCH-359 outside the clause: the target is not unequivocal.
    assert found == set() and ambiguous == {"BATCH-196", "BATCH-359"}
    assert summary_claim("Homologado por Otávio em 13/12/2026.") == "positive"
    assert summary_claim("Aguarda homologação de Otávio.") == "pending"
    assert summary_claim("Separar recibo de execução e homologação humana.") is None


def test_summary_divergence_is_alerted_without_moving_the_card(alpha):
    card = _cards(alpha)["BATCH-107"]
    assert card["column"] == "REVIEW_HOMOLOGATION"
    assert {"code": "summary_divergence", "detail": "summary_claims_homologation"} in card["alerts"]


def test_reopened_attempt_keeps_one_card_with_linked_attempts(alpha):
    card = _cards(alpha)["BATCH-104"]
    assert card["column"] == "IN_PROGRESS" and "reopened_after_homologation" in _codes(card)
    assert [(a["source"]["path"], a["column"], a["source"]["archived"]) for a in card["attempts"]] == [
        ("implementation/archive/batch-104.md", "DONE", True)]
    assert card["timeline"]["rounds"] == [2]
    assert sum(1 for c in alpha["cards"] if c["id"] == "BATCH-104") == 1


def test_orphans_and_missing_links(alpha):
    cards = _cards(alpha)
    assert {"code": "orphan_request_link", "detail": "REQ-999"} in cards["BATCH-103"]["alerts"]
    assert {"code": "missing_batch", "detail": "BATCH-120"} in cards["REQ-110"]["alerts"]
    assert [b["id"] for b in cards["REQ-110"]["links"]["backlog"]] == ["ARCH-020"]
    assert alpha["orphans"] == [{"project_id": "alpha", "kind": "review", "id": "REV-777",
                                 "reason": "review_without_batch", "refs": ["BATCH-777"],
                                 "source": "human-reviews/rev-777.md"}]
    assert [(e["id"], e["reason"]) for e in alpha["excluded"]] == [("BL-003", "terminal_status")]
    assert "BACKLOG-INDEX" not in cards and alpha["projects"][0]["ignored"] == 1


def test_projects_with_same_ids_and_same_name_stay_isolated():
    data = build_board([FIXTURES / "alpha", FIXTURES / "beta", FIXTURES / "twin" / "alpha"], now=NOW)
    batches = [c for c in data["cards"] if c["id"] == "BATCH-109"]
    assert len(batches) == 3 and len({c["card_id"] for c in batches}) == 3
    ids = [p["id"] for p in data["projects"]]
    assert ids[1] == "beta" and ids[0] != ids[2] and all(i.startswith("alpha#") for i in (ids[0], ids[2]))
    assert all(p["alerts"] == [{"code": "project_name_collision", "detail": "alpha"}] for p in data["projects"] if p["name"] == "alpha")
    by_project = {c["project_id"]: c for c in batches}
    assert by_project["beta"]["column"] == "DONE" and by_project[ids[0]]["column"] == "IN_PROGRESS"
    assert by_project[ids[2]]["column"] == "REVIEW_HOMOLOGATION"
    assert {"code": "orphan_request_link", "detail": "REQ-107"} in by_project[ids[2]]["alerts"]
    assert by_project["beta"]["links"]["request"]["id"] == "REQ-107"


def test_external_links_are_reported_not_followed(alpha):
    card = _cards(alpha)["BATCH-110"]
    assert card["external_refs"] == [{"type": "url", "host": "example.com"},
                                     {"type": "repo", "repo": "other-repo", "ref": "BL-089"}]
    assert {"code": "external_link_not_followed", "detail": "2"} in card["alerts"]


def test_output_hides_private_paths_tokens_and_full_text(alpha):
    text = json.dumps(alpha, ensure_ascii=False)
    assert "abc123secretvalue" not in text and "C:/Users" not in text and "someone" not in text
    assert str(FIXTURES.resolve()) not in text and str(FIXTURES.resolve()).replace("\\", "/") not in text
    assert "Regressão encontrada" not in text
    assert _cards(alpha)["REQ-110"]["summary"] == "Token: [redacted] em [path]"
    assert all(len(c["title"]) <= 160 and len(c["summary"]) <= 160 and len(c["raw_status"]) <= 120 for c in alpha["cards"])


def test_archive_only_and_duplicates(tmp_path):
    repo = tmp_path / "proj"
    (repo / "memory/implementation/archive").mkdir(parents=True)
    batch = '---\nid: "BATCH-001"\nstatus: "{}"\nreq: "REQ-001"\n---\n# BATCH-001\n'
    (repo / "memory/implementation/archive/batch-001.md").write_text(batch.format("homologated"), encoding="utf-8")
    hidden = build_board([repo], now=NOW)
    assert hidden["cards"] == [] and hidden["totals"]["archived_skipped"] == 1
    shown = build_board([repo], include_archive=True, now=NOW)
    assert "archived_source" in _codes(shown["cards"][0])
    (repo / "memory/implementation/batch-001.md").write_text(batch.format("ready-for-review"), encoding="utf-8")
    (repo / "memory/implementation/batch-001-copy.md").write_text(batch.format("in-progress"), encoding="utf-8")
    data = build_board([repo], now=NOW)
    assert len(data["cards"]) == 1 and len(data["cards"][0]["attempts"]) == 2
    assert "duplicate_active_documents" in _codes(data["cards"][0])


def test_crlf_and_bom_documents_project_the_same(tmp_path):
    copy = tmp_path / "alpha"
    shutil.copytree(FIXTURES / "alpha", copy)
    for path in copy.rglob("*.md"):
        path.write_bytes(b"\xef\xbb\xbf" + path.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n"))
    original = build_board([FIXTURES / "alpha"], now=NOW)
    converted = build_board([copy], now=NOW)
    project = lambda data: [(c["id"], c["column"], c["reason"], sorted(_codes(c))) for c in data["cards"]]  # noqa: E731
    assert project(converted) == project(original)


def test_read_only_projection_preserves_the_source(tmp_path):
    copy = tmp_path / "alpha"
    shutil.copytree(FIXTURES / "alpha", copy)
    before = _snapshot(copy)
    build_board([copy], include_archive=True, now=NOW)
    result = CliRunner().invoke(app, ["board", "--path", str(copy), "--json"])
    assert result.exit_code == 0, result.output
    assert _snapshot(copy) == before
    assert not (copy / "memory/.mdd.lock").exists()


def test_revision_is_read_without_git(tmp_path):
    repo = tmp_path / "proj"
    (repo / "memory/backlog").mkdir(parents=True)
    (repo / ".git/refs/heads").mkdir(parents=True)
    (repo / ".git/HEAD").write_text("ref: refs/heads/main\n", encoding="utf-8")
    (repo / ".git/refs/heads/main").write_text("0123456789abcdef0123\n", encoding="utf-8")
    assert build_board([repo], now=NOW)["projects"][0]["revision"] == {"branch": "main", "commit": "0123456789ab"}
    (repo / ".git/refs/heads/main").unlink()
    (repo / ".git/packed-refs").write_text("# pack\nfedcba9876543210ffff refs/heads/main\n", encoding="utf-8")
    assert build_board([repo], now=NOW)["projects"][0]["revision"]["commit"] == "fedcba987654"
    (repo / ".git/HEAD").write_text("abcdef0123456789\n", encoding="utf-8")
    assert build_board([repo], now=NOW)["projects"][0]["revision"] == {"branch": None, "commit": "abcdef012345"}


def test_schema_example_and_determinism():
    schema = json.loads((CONTRACT / "schema.json").read_text(encoding="utf-8"))
    data = build_board([FIXTURES / "alpha", FIXTURES / "beta"], now=NOW)
    jsonschema.validate(data, schema)
    assert data == build_board([FIXTURES / "alpha", FIXTURES / "beta"], now=NOW)
    example = json.loads((CONTRACT / "example.json").read_text(encoding="utf-8"))
    jsonschema.validate(example, schema)

    def stable(value):
        if isinstance(value, dict):
            return {k: stable(v) for k, v in value.items() if k != "sha256"}
        return [stable(v) for v in value] if isinstance(value, list) else value
    # example.json is the v1 sample from before the read envelope: every old field keeps its value.
    assert stable(example) == stable(_without_envelope(data))


def test_cli_board(tmp_path):
    runner = CliRunner()
    result = runner.invoke(app, ["board", "--path", str(FIXTURES / "alpha"), "--path", str(FIXTURES / "beta"), "--json"])
    assert result.exit_code == 0, result.output
    data = json.loads(result.output)
    assert data["schema"] == "mdd-board/v1" and [p["id"] for p in data["projects"]] == ["alpha", "beta"]
    table = runner.invoke(app, ["board", "--path", str(FIXTURES / "alpha")])
    assert table.exit_code == 0 and "PENDING: 1" in table.output
    missing = runner.invoke(app, ["board", "--path", str(tmp_path)])
    assert missing.exit_code == 1 and "Memory folder not found" in missing.output


# Round 2 (REQ-109 addendum): affirmative, human, bound evidence; composite identifiers.

@pytest.fixture(scope="module")
def gamma():
    return build_board([FIXTURES / "gamma"], now=NOW)


def test_homologated_status_with_negative_or_request_text_is_not_done(gamma):
    cards = _cards(gamma)
    for batch in ("BATCH-201", "BATCH-202", "BATCH-203", "BATCH-205"):
        assert cards[batch]["column"] == "REVIEW_HOMOLOGATION", batch
        assert cards[batch]["reason"] == "homologation_evidence_missing"
        assert "homologation_negated_in_text" in _codes(cards[batch])
    # "autorizou implementar" is an authorization, not a homologation.
    assert cards["BATCH-204"]["column"] == "REVIEW_HOMOLOGATION"
    assert cards["BATCH-204"]["homologation_evidence"] == []


def test_review_status_alone_and_agents_do_not_homologate(gamma):
    cards = _cards(gamma)
    assert cards["BATCH-206"]["column"] == "REVIEW_HOMOLOGATION"
    assert {"code": "review_status_without_decision", "detail": "REV-206"} in cards["BATCH-206"]["alerts"]
    assert cards["BATCH-207"]["column"] == "REVIEW_HOMOLOGATION"
    assert {"code": "agent_homologation_rejected", "detail": "2"} in cards["BATCH-207"]["alerts"]
    assert cards["BATCH-212"]["column"] == "DONE"
    assert cards["BATCH-212"]["homologation_evidence"] == ["review:REV-212"]


def test_current_with_two_batches_recognizes_only_the_unambiguous_one(gamma):
    cards = _cards(gamma)
    assert cards["BATCH-208"]["column"] == "DONE"
    assert cards["BATCH-208"]["homologation_evidence"] == ["registry:human-requests/CURRENT.md"]
    assert cards["BATCH-209"]["column"] == "REVIEW_HOMOLOGATION"
    for batch in ("BATCH-210", "BATCH-211"):
        assert cards[batch]["column"] == "REVIEW_HOMOLOGATION"
        assert "ambiguous_homologation_attribution" in _codes(cards[batch])
    assert gamma["projects"][0]["alerts"] == [
        {"code": "ambiguous_homologation_attribution", "detail": "BATCH-210 BATCH-211 BATCH-903 BATCH-904"}]
    # Round 3: a group with only `HOMOLOGATED` (BATCH-215) no longer homologates; with a human
    # author, the group is attributed to its own batch even when it cites another one (BATCH-217).
    assert cards["BATCH-215"]["column"] == "REVIEW_HOMOLOGATION"
    assert cards["BATCH-217"]["column"] == "DONE"


def test_documented_human_homologation_stays_done(gamma):
    cards = _cards(gamma)
    assert cards["BATCH-213"]["column"] == "DONE"
    assert cards["BATCH-213"]["homologation_evidence"] == ["homologated_by_human", "human_decision_section"]
    assert cards["BATCH-216"]["homologation_evidence"] == ["checked_homologation_item", "homologated_by_human"]
    # A statement about another batch does not homologate this one.
    assert cards["BATCH-214"]["column"] == "REVIEW_HOMOLOGATION"
    # 208, 212, 213, 216 + round 3 positives 217, 218, 219, 902, 907 and 921 (215 left DONE).
    assert gamma["totals"]["DONE"] == 10


# Round 3 (REQ-109 addendum): human authorship in CURRENT bound to an unequivocal batch.

def test_registry_status_line_binds_the_clause_not_the_position():
    found, ambiguous = registry_scan(
        "Status: homologated (referência BATCH-901, Otávio homologou o BATCH-902)\n")
    assert found == {"BATCH-902"} and ambiguous == set()
    found, ambiguous = registry_scan(
        "- **Status:** `homologated` (referência [BATCH-901](a.md), Otávio homologou o [BATCH-902](b.md))\n")
    assert found == {"BATCH-902"} and ambiguous == set()
    found, ambiguous = registry_scan("- **Status:** `homologated` (BATCH-903 e BATCH-904; homologado por Otávio)\n")
    assert found == set() and ambiguous == {"BATCH-903", "BATCH-904"}


@pytest.mark.parametrize("line", [
    "- **Status:** `homologated` ([BATCH-905](x.md))",
    "  - (`BATCH-905`, `HOMOLOGATED` em 2026-12-01)",
    "* BATCH-905 `HOMOLOGATED`.",
    "* **Última homologação**: BATCH-905.",
    "* **Última homologação**: BATCH-905 pelo Executor.",
    "* **Última homologação**: BATCH-905 pelo Arquiteto Master.",
    "- **Status:** `homologated` (BATCH-905; Otávio não homologou)",
    "- **Status:** `homologated` (BATCH-905; solicitada homologação por Otávio)",
    "- **Status:** `homologated` (BATCH-905; aguarda homologação por Otávio)",
    "* BATCH-905 homologado pelo Executor.",
    # Real Workspace records: an upper-case status token after an apposition is not a verb.
    "  - [req-088.md](a.md) (`BATCH-905`, 5 personas, piloto Mercado Pago, `memory/learnings/` e Regra dos 10 "
    "Ativos, `HOMOLOGATED` em 2026-11-24)",
    "  - [req-072.md](a.md) (`BATCH-905`, Trava Tripla MDD, CLI de Mutação Atômica, 45ª Skill e Human Reviews, "
    "`HOMOLOGATED` em 2026-10-09 via [rev-074.md](r.md))",
    "* Mercado Pago, piloto, HOMOLOGATED o BATCH-905.",
])
def test_registry_requires_an_affirmative_human_author(line):
    assert registry_scan(line + "\n") == (set(), set())


@pytest.mark.parametrize("line, batches", [
    ("* **Última homologação**: BATCH-907 por Otávio.", {"BATCH-907"}),
    ("  - (`BATCH-217`, ajuste em `BATCH-003`, homologado por Otávio em 2026-12-01)", {"BATCH-217"}),
    ("  - (`BATCH-218`, homologado por Otávio) e (`BATCH-219`, homologado por Otávio)", {"BATCH-218", "BATCH-219"}),
    ("- **Status:** `homologated` (2026-12-12; homologada pelo Engenheiro Chefe; [BATCH-196](x.md))", {"BATCH-196"}),
    ("* Otávio homologou o BATCH-110 em 13/12/2026.", {"BATCH-110"}),
])
def test_registry_keeps_explicit_human_positives(line, batches):
    assert registry_scan(line + "\n") == (batches, set())


def test_terminal_cards_follow_the_same_attribution(gamma):
    cards = _cards(gamma)
    # Registry: position does not set authorship; ambiguous lines promote none.
    assert cards["BATCH-901"]["column"] == "REVIEW_HOMOLOGATION"
    assert cards["BATCH-902"]["homologation_evidence"] == ["registry:human-requests/CURRENT.md"]
    for batch in ("BATCH-903", "BATCH-904"):
        assert cards[batch]["column"] == "REVIEW_HOMOLOGATION"
        assert "ambiguous_homologation_attribution" in _codes(cards[batch])
    for batch in ("BATCH-905", "BATCH-906", "BATCH-908", "BATCH-909"):
        assert cards[batch]["column"] == "REVIEW_HOMOLOGATION", batch
        assert cards[batch]["reason"] == "homologation_evidence_missing"
    for batch in ("BATCH-217", "BATCH-218", "BATCH-219", "BATCH-907"):
        assert cards[batch]["column"] == "DONE", batch
    # Body of the batch: the same line homologates BATCH-921 and never BATCH-920.
    assert cards["BATCH-920"]["column"] == "REVIEW_HOMOLOGATION"
    assert "ambiguous_homologation_attribution" not in _codes(cards["BATCH-920"])
    assert cards["BATCH-921"]["homologation_evidence"] == ["homologated_by_human", "human_decision_section"]


def test_composite_backlog_ids_are_kept_linked_and_serialized():
    data = build_board([FIXTURES / "home"], now=NOW)
    cards = _cards(data)
    assert data["projects"][0]["ignored"] == 0
    batch = cards["BATCH-031"]
    assert batch["links"]["request"]["id"] == "REQ-031"
    # Relative link (ARCH-HOME-022) and frontmatter field (FEAT-HOME-023) both attach to the promoted request.
    assert [b["id"] for b in batch["links"]["backlog"]] == ["ARCH-HOME-022", "FEAT-HOME-023"]
    assert cards["FEAT-HOME-024"]["column"] == "READY" and cards["FEAT-HOME-024"]["card_id"] == "home:FEAT-HOME-024"
    assert "ARCH-HOME-022" not in cards and "FEAT-HOME-023" not in cards
    schema = json.loads((CONTRACT / "schema.json").read_text(encoding="utf-8"))
    jsonschema.validate(data, schema)


@pytest.mark.parametrize("identifier,kind,accepted", [
    ("ARCH-HOME-022", "backlog", True), ("FEAT-HOME-023", "backlog", True), ("BATCH-111", "batch", True),
    ("REQ-HOME-031", "request", True), ("BATCH-HOME-7A", "batch", True), ("REP-022", "batch", True),
    ("ITERATION-CONTEXT-001", "batch", False), ("ARCH-HOME-022", "batch", False), ("BATCH-INDEX", "batch", False),
    ("arch-home-022", "backlog", False),
])
def test_artifact_id_accepts_composites_under_their_kind(identifier, kind, accepted):
    assert artifact_id(identifier, kind) is accepted


def test_composite_ids_in_two_roots_do_not_collide():
    data = build_board([FIXTURES / "home", FIXTURES / "twin" / "home"], now=NOW)
    first, second = (p["id"] for p in data["projects"])
    assert first != second and first.startswith("home#") and second.startswith("home#")
    twin = _cards(data, second)["ARCH-HOME-022"]
    assert twin["card_id"] == f"{second}:ARCH-HOME-022" and twin["column"] == "DISCOVERY"
    assert twin["external_refs"] == [{"type": "repo", "repo": None, "ref": "ARCH-HOME-022"}]
    assert "external_link_not_followed" in _codes(twin)
    assert [b["id"] for b in _cards(data, first)["BATCH-031"]["links"]["backlog"]] == ["ARCH-HOME-022", "FEAT-HOME-023"]
    # Mixed with a project without composite IDs, names stay plain.
    mixed = build_board([FIXTURES / "home", FIXTURES / "alpha"], now=NOW)
    assert [p["id"] for p in mixed["projects"]] == ["home", "alpha"]


# REQ-167 / BATCH-169: common read envelope, additive to v1.

SCHEMA = json.loads((CONTRACT / "schema.json").read_text(encoding="utf-8"))


def _without_envelope(data):
    """The payload as it was before REQ-167."""
    old = {k: v for k, v in data.items() if k not in ("read_status", "warnings")}
    return old | {"projects": [{k: v for k, v in p.items() if k != "root"} for p in data["projects"]]}


def _copy(tmp_path, name="alpha"):
    shutil.copytree(FIXTURES / name, tmp_path / name)
    return tmp_path / name


def test_envelope_of_a_complete_read_and_its_governance_alerts():
    data = build_board([FIXTURES / "alpha", FIXTURES / "gamma"], now=NOW)
    jsonschema.validate(data, SCHEMA)
    assert data["read_status"] == "complete" and data["warnings"] == []
    codes = {code for card in data["cards"] for code in _codes(card)}
    assert {"agent_homologation_rejected", "homologation_negated_in_text", "ambiguous_homologation_attribution",
            "review_status_without_decision"} <= codes
    assert all(card["homologation_evidence"] for card in data["cards"] if card["column"] == "DONE")


def test_root_names_the_path_argument_and_never_the_absolute_path():
    alpha, beta = FIXTURES / "alpha", FIXTURES / "beta"
    data = build_board([alpha, alpha, beta], now=NOW)  # A repeated root is read once.
    assert [(p["name"], p["root"]) for p in data["projects"]] == [
        ("alpha", {"path_index": 0, "memory_dir": "memory"}), ("beta", {"path_index": 2, "memory_dir": "memory"})]
    card = data["cards"][0]
    assert (alpha / data["projects"][0]["root"]["memory_dir"] / card["source"]["path"]).is_file()
    assert str(FIXTURES.resolve()) not in json.dumps(data, ensure_ascii=False).replace("\\\\", "\\")


def test_envelope_is_optional_in_the_schema():
    added = {"read_status", "warnings"}
    assert added <= set(SCHEMA["properties"]) and not added & set(SCHEMA["required"])
    assert "root" not in SCHEMA["$defs"]["project"]["required"]
    data = build_board([FIXTURES / "alpha", FIXTURES / "beta"], now=NOW)
    jsonschema.validate(_without_envelope(data), SCHEMA)


def test_degraded_read_keeps_the_board_and_reports_each_loss(tmp_path, monkeypatch):
    repo = _copy(tmp_path)
    complete = build_board([repo], now=NOW)
    batches = repo / "memory/implementation"
    (batches / "batch-900.md").write_bytes(b"# \xff\xfe\n")
    (batches / "batch-901.md").write_text("# BATCH-901\n", encoding="utf-8")
    (batches / "batch-902.md").write_text(
        '---\nid: "BATCH-902"\nid: "BATCH-902"\nstatus: "planned"\n---\n# BATCH-902\n', encoding="utf-8")
    read = Path.read_bytes

    def denied(path):
        if path.name == "batch-901.md":
            raise PermissionError(13, "denied", str(path))
        return read(path)
    monkeypatch.setattr(Path, "read_bytes", denied)
    data = build_board([repo], now=NOW)
    jsonschema.validate(data, SCHEMA)
    assert data["read_status"] == "partial"
    assert [(w["project_id"], w["severity"], w["code"], w["path"], w["detail"]) for w in data["warnings"]] == [
        ("alpha", "failure", "unreadable_document", "implementation/batch-900.md", "encoding"),
        ("alpha", "failure", "unreadable_document", "implementation/batch-901.md", "io"),
        ("alpha", "warning", "frontmatter_errors", "implementation/batch-902.md", "Duplicate field: id")]
    # The project alerts of v1 say the same, for consumers that only know them.
    assert [(a["code"], a["detail"]) for a in data["projects"][0]["alerts"]] == [
        (w["code"], w["path"]) for w in data["warnings"]]
    assert [c for c in data["cards"] if c["id"] != "BATCH-902"] == complete["cards"]


@pytest.mark.parametrize("cause,detail", [(None, "encoding"), (PermissionError(13, "denied"), "io")])
def test_unreadable_current_is_partial_and_never_homologates(tmp_path, monkeypatch, cause, detail):
    repo = _copy(tmp_path, "gamma")
    current = repo / "memory/human-requests/CURRENT.md"
    if cause is None:
        current.write_bytes(current.read_bytes() + b"\xff\n")
    else:
        read = Path.read_bytes

        def denied(path):
            if path.name == "CURRENT.md":
                raise cause
            return read(path)
        monkeypatch.setattr(Path, "read_bytes", denied)
    data = build_board([repo], now=NOW)
    jsonschema.validate(data, SCHEMA)
    assert data["read_status"] == "partial" and data["warnings"][0]["detail"] == detail
    # BATCH-208 had its only evidence in CURRENT: without the registry it waits, it is not DONE.
    assert _cards(data)["BATCH-208"]["column"] == "REVIEW_HOMOLOGATION"
    assert _cards(data)["BATCH-208"]["reason"] == "homologation_evidence_missing"


def test_unlistable_folder_is_reported_only_when_the_board_reads_it(tmp_path, monkeypatch):
    repo = _copy(tmp_path)
    (repo / "memory/raw").mkdir()
    scandir = os.scandir

    def denied(path):
        if Path(path).name in ("human-reviews", "raw"):
            raise PermissionError(13, "denied", str(path))
        return scandir(path)
    monkeypatch.setattr(os, "scandir", denied)
    data = build_board([repo], now=NOW)
    jsonschema.validate(data, SCHEMA)
    assert data["read_status"] == "partial" and data["warnings"] == [
        {"project_id": "alpha", "severity": "failure", "code": "unreadable_directory", "path": "human-reviews",
         "detail": "io"}]


def test_cli_declares_a_partial_read(tmp_path):
    repo = _copy(tmp_path)
    (repo / "memory/implementation/batch-900.md").write_bytes(b"\xff\n")
    runner = CliRunner()
    result = runner.invoke(app, ["board", "--path", str(repo), "--json"])
    assert result.exit_code == 0, result.output
    data = json.loads(result.output)
    jsonschema.validate(data, SCHEMA)
    assert data["read_status"] == "partial"
    table = runner.invoke(app, ["board", "--path", str(repo)])
    assert table.exit_code == 0 and "Partial read" in table.output and "batch-900.md" in table.output.replace("\n", "")
