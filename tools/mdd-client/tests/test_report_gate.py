"""FEAT-041 / REQ-146: `mdd req report-gate` refuses closing reports with unfinished markers."""

import json
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest
from mdd_client import report_gate
from mdd_client.cli import app
from typer.testing import CliRunner

runner = CliRunner()
MARK = "[[PENDENTE: resultado das CIs]]"


@pytest.fixture()
def repo(tmp_path) -> Path:
    (tmp_path / "memory/reports").mkdir(parents=True)
    return tmp_path


def put(repo: Path, name: str, body: str, status: str | None = '"ready-for-review"') -> Path:
    path = repo / "memory/reports" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    header = "" if status is None else f'---\nid: "{path.stem}"\nstatus: {status}\n---\n\n'
    path.write_bytes((header + body).encode("utf-8"))
    return path


def run(repo: Path, *args: str):
    result = runner.invoke(app, ["req", "report-gate", *args, "--path", str(repo)])
    return result.exit_code, result.output


@pytest.mark.parametrize("status", [
    '"ready-for-review"', "Ready-For-Review", "'READY_FOR_REVIEW'", '"ready for review"', "complete", '"COMPLETED"',
    '"HOMOLOGATED"', "homologado", '"Concluído"', '"READY_FOR_ARCHITECT"', "HOMOLOGATED # by the operator",
])
def test_closing_status_with_marker_is_refused(repo, status):
    put(repo, "REP-040-onda-9.md", f"# Onda 9\n\nCIs: {MARK}\n", status)
    code, output = run(repo)
    assert code == 1
    assert "UNFINISHED memory/reports/REP-040-onda-9.md:8 [[PENDENTE" in output


@pytest.mark.parametrize("marker", [
    "[[PENDENTE", "[[pendente: x]]", "[[ PENDENTES ]]", "[[Pendência]]", "[[PENDE\u0302NCIA]]", "[[PENDING]]",
    "[[TODO]]", "[[TODO_CI]]", "[[TBD]]", "[[FIXME: x]]", "[[PREENCHER]]", "[[A  preencher]]", "[[a definir]]",
    r"\[\[PENDENTE\]\]", "[[**PENDENTE** x]]", "[[\nPENDENTE]]",
    "[[CI PENDENTE]]", "[[Link do run PENDENTE]]", "[[⏳ PENDENTE]]", "[[runs pendentes: 2]]", "[[CI: pending x]]",
    "[[CI_PENDENTE_X]]", r"\[\[CI PENDENTE\]\]", "[[CI [node] PENDENTE]]", "[[Link `run` PENDENTE]]",
])
def test_every_marker_of_the_closed_list(marker):
    assert [item["line"] for item in report_gate.markers(f"texto\n{marker}\n")] == [2]


@pytest.mark.parametrize("text", [
    "[PENDENTE]", "PENDENTE", "[[CI]] PENDENTE [[x]]", "[[CI INDEPENDENTE]]", "[[CI PENDENTEX]]", "[[CI PENDENTE",
    "[[CI\nPENDENTE]]", r"\[\[CI\]\] PENDENTE ]]", "[[lista TODO]]", "`[[CI PENDENTE]]`", "[[todos os itens]]", "[[TBDX]]", "[[wiki]]", "[[ -f x ]]", "Sem pendências.",
])
def test_similar_text_is_not_a_marker(text):
    assert report_gate.markers(text) == []


@pytest.mark.parametrize("text", [
    "Recusa `[[PENDENTE` e `[[PENDING: x]]`.",
    "Duplo ``a ` [[PENDENTE`` fim.",
    "Código `quebrado\n[[PENDENTE` na mesma frase.",
    "| gate | `[[PENDENTE` |",
    "```md\n[[PENDENTE]]\n```",
    "~~~~\n```\n[[PENDENTE]]\n~~~\n~~~~~\n",
    "- item\n\n  ```\n  [[PENDENTE]]\n\n  ```\n",
    "- ```\n  [[PENDENTE]]\n  ```\n",
    "````\n```\n[[PENDENTE]]\n````",
    "\ufeff```\n\n[[PENDENTE]]\n\n```",
    "> ```\n> [[PENDENTE]]\n> ```\n",
    r"Caminho `C:\temp\` e `[[PENDENTE`.",
])
def test_mention_in_code_is_ignored(text):
    assert report_gate.markers(text) == []
    assert report_gate.markers(text.replace("\n", "\r\n")) == []


@pytest.mark.parametrize(("text", "line"), [
    ("Um ` solto e [[PENDENTE]].", 1),
    ("Um ` solto\n\n[[PENDENTE]] e outro `.", 3),
    ("- um ` solto\n- [[PENDENTE]] e outro `", 2),
    ("# título `\n[[PENDENTE]] `", 2),
    ("título `\n---\n[[PENDENTE]] `", 3),
    ("| ` | [[PENDENTE]] | ` |", 1),
    (r"Escapado \`[[PENDENTE\`", 1),
    ("Um ` solto\n# [[PENDENTE]] `", 2),
    ("Um ` solto\n1. [[PENDENTE]] `", 2),
    ("Um ` solto\n> [[PENDENTE]] `", 2),
    ("Um ` solto\n<p>[[PENDENTE]] `", 2),
    ("Um ` solto e [[PENDENTE]] ``", 1),
    ("a\r\nb\r\n[[PENDENTE]]", 3),
    ("a\rb\r[[PENDENTE]]", 3),
    ("Runs ``diferentes [[PENDENTE` aqui", 1),
    ("`código` [[PENDENTE]] `código`", 1),
    ("```\ncerca aberta\n[[PENDENTE]]", 3),
    ("```\ncódigo\n```\n[[PENDENTE]]\n```\ncódigo\n```", 4),
    ("- ```\n  código\n  ```\n\n[[PENDENTE]]\n\n```\nx\n```", 5),
    ("- item\n  ```\nfora do item [[PENDENTE]]\n  ```", 3),
    ("> ```\n> código\n\n[[PENDENTE]]\n```", 4),
    ("    [[PENDENTE]] recuado", 1),
    ("<!-- [[PENDENTE]] -->", 1),
    ("```x``` [[PENDENTE]]\n```", 1),
])
def test_real_marker_does_not_escape(text, line):
    assert [item["line"] for item in report_gate.markers(text)] == [line]


def test_frontmatter_marker_counts_and_backticks_do_not_pair_across_fields():
    text = '---\ntitle: "um ` solto"\nsummary_short: "[[PENDENTE]] `"\nstatus: "complete"\n---\ncorpo\n'
    assert [item["line"] for item in report_gate.markers(text)] == [3]


@pytest.mark.parametrize("newline", ["\n", "\r\n"])
@pytest.mark.parametrize(("status", "expected"), [("draft", 0), ("complete", 1)])
def test_bom_and_crlf_keep_the_status_and_the_line(repo, newline, status, expected):
    text = f'\ufeff---\ntitle: "um ` solto"\nstatus: "{status}"\n---\n\n{MARK} `\n'
    (repo / "memory/reports/REP-040-bom.md").write_bytes(text.replace("\n", newline).encode())
    code, output = run(repo, "--json")
    report = json.loads(output)["reports"][0]
    assert code == expected
    assert (report["status"], report["markers"]) == (status, [{"line": 6, "marker": "[[PENDENTE"}])


def test_open_status_accepts_the_marker_but_shows_it(repo):
    put(repo, "REP-041-rascunho.md", MARK, '"IN_PROGRESS"')
    put(repo, "REP-042-limpo.md", "ok", "draft")
    code, output = run(repo)
    assert code == 0
    assert "OPEN       memory/reports/REP-041-rascunho.md status=IN_PROGRESS" in output
    assert "REP-042" not in output
    assert "open: 2" in output


@pytest.mark.parametrize(("status", "detail"), [
    (None, "no frontmatter"),
    ('""', "no status in the frontmatter"),
    ("redy-for-review", "status outside the known list"),
    ("[draft]", "invalid status in the frontmatter"),
    ('draft\nstatus: "draft"', "invalid status in the frontmatter"),
])
def test_missing_invalid_or_unknown_status_warns_and_never_opens_the_gate(repo, status, detail):
    path = put(repo, "REP-001-x.md", "Status: draft\n", status)
    code, output = run(repo)
    assert code == 0
    assert "WARNING" in output and detail in output and "unknown status: 1" in output
    path.write_bytes(path.read_bytes() + MARK.encode())
    code, output = run(repo)
    assert code == 1
    assert "UNFINISHED" in output and detail in output


def test_unclosed_frontmatter_is_not_silent(repo):
    (repo / "memory/reports/REP-001-x.md").write_text(f'---\nstatus: "draft"\n{MARK}\n', encoding="utf-8")
    code, output = run(repo)
    assert code == 1
    assert "unclosed frontmatter" in output


def test_one_report_by_id_or_path_and_whole_folder(repo):
    put(repo, "REP-039-ok.md", "`[[PENDENTE` citado")
    put(repo, "REP-040-ruim.md", MARK)
    put(repo, "archive/rep-010-antigo.MD", MARK, "HOMOLOGATED")
    put(repo, "notas.md", MARK)
    assert run(repo, "REP-039")[0] == 0
    assert run(repo, "REP-040")[0] == 1
    assert run(repo, "memory/reports/REP-040-ruim.md", "REP-040")[1].count("UNFINISHED") == 1
    assert run(repo, "memory/reports/notas.md")[0] == 1  # An explicit document is always checked.
    code, output = run(repo, "reports")
    assert code == 1
    assert "3 checked; unfinished: 2" in output
    assert "archive/rep-010-antigo.MD" in output and "notas.md" not in output


def test_json_contract(repo):
    put(repo, "REP-040-ruim.md", MARK)
    code, output = run(repo, "--json")
    data = json.loads(output)
    assert code == data["exit_code"] == data["errors"] == 1
    assert data["schema"] == "mdd-report-gate/v1"
    assert data["reports"] == [{
        "path": "memory/reports/REP-040-ruim.md", "status": "ready-for-review", "status_kind": "closed",
        "state": "unfinished", "markers": [{"line": 6, "marker": "[[PENDENTE"}], "detail": "",
    }]


def test_read_failures_exit_2_and_win_over_findings(repo, tmp_path):
    assert run(repo)[0] == 2  # Nothing to check is not a pass.
    put(repo, "REP-040-ruim.md", MARK)
    (repo / "memory/reports/REP-041-x.md").write_bytes("---\nstatus: draft\n---\né".encode("latin-1"))
    code, output = run(repo)
    assert code == 2
    assert "UNFINISHED" in output and "READ ERROR memory/reports/REP-041-x.md" in output
    assert run(repo, "REP-999")[0] == 2
    assert run(repo, "..")[0] == 2
    assert run(tmp_path / "missing")[0] == 2


def test_unreadable_folder_is_reported(repo, monkeypatch):
    put(repo, "REP-040-ok.md", "ok")
    walk = os.walk

    def denied(folder, onerror=None, **options):
        onerror(PermissionError("denied"))
        return walk(folder, onerror=onerror, **options)

    monkeypatch.setattr(report_gate.os, "walk", denied)
    code, output = run(repo)
    assert code == 2
    assert "READ ERROR denied" in output


def test_linked_folder_is_an_error_not_a_silent_skip(repo, tmp_path):
    put(repo, "REP-040-ok.md", "ok")
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "REP-099-fora.md").write_text(MARK, encoding="utf-8")
    link = repo / "memory/reports/linked"
    try:
        if os.name == "nt":
            subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(outside)], check=True, capture_output=True)
        else:
            link.symlink_to(outside, target_is_directory=True)
    except (OSError, subprocess.CalledProcessError) as exc:  # pragma: no cover - platform without links
        pytest.skip(f"links unavailable: {exc}")
    code, output = run(repo)
    assert code == 2
    assert "memory/reports/linked: link not followed" in output
    assert "1 checked; unfinished: 0" in output and "REP-099" not in output


@pytest.mark.parametrize("status", ["complete → ✅ 🚀", "draft"])
def test_redirected_cp1252_output_keeps_the_exit_code(repo, status):
    put(repo, "REP-040-→.md", "ok", f'"{status}"')
    for option in ([], ["--json"]):
        result = subprocess.run(
            [sys.executable, "-m", "mdd_client.cli", "req", "report-gate", "--path", str(repo), *option],
            capture_output=True, env=os.environ | {"PYTHONIOENCODING": "cp1252"})
        output = result.stdout.decode("cp1252")
        assert (result.returncode, result.stderr) == (0, b"")
        assert "1 checked" in output or json.loads(output)["reports"][0]["status"] == status
    path = repo / "memory/reports/REP-040-→.md"
    path.write_bytes(path.read_bytes() + MARK.encode())
    result = subprocess.run(
        [sys.executable, "-m", "mdd_client.cli", "req", "report-gate", "--path", str(repo)],
        capture_output=True, env=os.environ | {"PYTHONIOENCODING": "cp1252"})
    assert (result.returncode, result.stderr) == (0 if status == "draft" else 1, b"")
    assert rb"REP-040-\u2192.md" in result.stdout


def test_gate_only_reads(repo):
    path = put(repo, "REP-040-ruim.md", MARK)
    before = path.read_bytes(), path.stat().st_mtime_ns, sorted(repo.rglob("*"))
    run(repo)
    assert (path.read_bytes(), path.stat().st_mtime_ns, sorted(repo.rglob("*"))) == before


def test_help_lists_every_marker_and_open_status():
    result = runner.invoke(app, ["req", "report-gate", "--help"])
    # Typer forces colors on GitHub Actions; the frame and the wrapping are not part of the text.
    output = " ".join(re.sub(r"\x1b\[[0-9;]*m|[│|]", " ", result.output).split())
    documented = {marker.replace("PENDENTES", "PENDENTE(S)").replace("PENDENCIAS", "PENDENCIA(S)")
                  for marker in report_gate.MARKERS}
    for text in (documented - {"PENDENTE", "PENDENCIA"}) | (
            report_gate.OPEN - {"rascunho", "em-andamento", "em-execucao"}) | {"[[PENDENTE"}:
        assert text in output
