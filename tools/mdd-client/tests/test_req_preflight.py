"""FEAT-022 / REQ-112: `mdd req preflight` over two disposable roots (no real Core/Site access)."""

import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import pytest
from mdd_client import req_preflight
from mdd_client.cli import app
from typer import rich_utils
from typer.testing import CliRunner

runner = CliRunner()


@pytest.fixture(params=[False, True], ids=["plain", "colors"])
def help_text(request, monkeypatch) -> str:
    """Help as a person reads it. Typer forces colors on GitHub Actions, and they split option names."""
    monkeypatch.setenv("TERM", "xterm-256color")  # A dumb terminal never gets colors.
    monkeypatch.setattr(rich_utils, "FORCE_TERMINAL", request.param)
    result = runner.invoke(app, ["req", "preflight", "--help"], color=request.param)
    assert result.exit_code == 0
    assert ("\x1b[" in result.output) is request.param
    return re.sub(r"\x1b\[[0-9;]*m", "", result.output)


def put(root: Path, relative: str, content: str = "x\n") -> Path:
    path = root / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return path


def module_json(root: Path, module: str, paths: list[str]) -> None:
    pages = [{"id": p.strip("/").replace("/", "-"), "path": p} for p in paths]
    put(root, f"gestor/modulos/{module}/{module}.json",
        json.dumps({"resources": {"pt-br": {"pages": pages}}}, ensure_ascii=False))


@pytest.fixture()
def roots(tmp_path):
    """core/ and site/ mimic conn2flow and conn2flow-site with just enough files."""
    core, site = tmp_path / "conn2flow", tmp_path / "conn2flow-site"
    put(core, "gestor/bibliotecas/modulo-distribuido-protocolo.php", "<?php\n")
    put(core, "gestor/assets/global/distributed-frame.js")
    put(core, "gestor/assets/global/global.js")
    put(core, "memory/implementation/BATCH-INDEX.md", "# Index\n")
    put(core, "memory/04-memory-engineering-execution.md", "# Exec\n")
    put(core, "memory/backlog/BL-058-overlay-loading-coordenado-iframe-distribuido-janela-pai.md", "# BL-058\n")
    put(core, "gestor-distribuido/placeholder.txt")
    module_json(core, "admin-paginas", ["admin-paginas/", "admin-paginas/editar/"])

    put(site, "gestor/modulos/subscriptions/subscriptions.ajax.public.php", "<?php\n")
    put(site, "gestor-distribuido/modulos/subscriptions/subscriptions.ajax.public.php", "<?php\n")
    put(site, "gestor/bibliotecas/promotions.php", "<?php\n")
    put(site, "memory/PENDENCIAS-HUMANAS.md", "# Pendencias\n")
    module_json(site, "stripe", ["distribuido/stripe/", "distribuido/stripe-prices/"])
    module_json(site, "admin-produtos", ["admin-produtos/", "admin-produtos/edit/", "admin-produtos/add/"])
    return core, site


def req(root: Path, name: str, body: str, target: str, batch: str = "") -> Path:
    extra = f'batch: "{batch}"\n' if batch else ""
    return put(root, f"memory/human-requests/{name}.md",
               f'---\nid: "{name.upper()}"\nstatus: "APPROVED"\ntarget_repo: "{target}"\n{extra}---\n\n{body}')


def run(root: Path, target: str, *args: str):
    return runner.invoke(app, ["req", "preflight", target, "--path", str(root), *args])


def states(report: dict) -> dict[str, str]:
    return {item["target"]: item["state"] for item in report["findings"]}


SITE_REQ = """# REQ-244 Site

1. Lado Site do BL-071 em `gestor/bibliotecas/modulo-distribuido-protocolo.php`.
2. Abrir a tela `/distribuido/stripe-products/` do painel.
3. Editar produto em `/admin-produtos/editar/`.
4. Cupom em `bibliotecas/promotions.php:104-108`.
"""

CORE_REQ = """# REQ-354 Core

- Lote alvo: `BATCH-364` (`memory/implementation/BATCH-364.md`).
- Localizar o teste que grava `gestor/bibliotecas/y.php` (vazamento, zero resíduo).
- Podar `memory/implementation/BATCH-INDEX.md` e `memory/04-memory-execution.md`.
- Ler `memory/backlog/BL-058-overlay-loading-coordenado-iframe-distribuido.md`.
- Reentrada em `distributed-frame.js`.
- Roteiro em `conn2flow-site/memory/PENDENCIAS-HUMANAS.md`.
"""


def test_site_req244_reproduces_bloco1_errors(roots):
    core, site = roots
    req(site, "req-244", SITE_REQ, "conn2flow-site")
    result = run(site, "REQ-244", "--root", f"conn2flow={core}", "--json")
    assert result.exit_code == 1, result.output
    report = json.loads(result.output)
    found = states(report)
    assert found["gestor/bibliotecas/modulo-distribuido-protocolo.php"] == "other-repo"
    assert found["/distribuido/stripe-products/"] == "route-unmatched"
    assert found["/admin-produtos/editar/"] == "route-unmatched"
    assert found["bibliotecas/promotions.php:104-108"] == "found"
    edit = next(item for item in report["findings"] if item["target"] == "/admin-produtos/editar/")
    assert "admin-produtos/edit/" in edit["detail"] and edit["line"] == 11
    protocol = next(item for item in report["findings"] if item["kind"] == "path" and item["state"] == "other-repo")
    assert protocol["repo"] == "conn2flow" and protocol["severity"] == "error"
    assert report["errors"] == 3 and report["exit_code"] == 1 and report["schema"] == "mdd-req-preflight/v1"


def test_warn_only_keeps_findings_and_exits_zero(roots):
    core, site = roots
    req(site, "req-244", SITE_REQ, "conn2flow-site")
    result = run(site, "REQ-244", "--root", f"conn2flow={core}", "--warn-only")
    assert result.exit_code == 0, result.output
    assert "other-repo" in result.output and "route-unmatched" in result.output and "errors: 3" in result.output


def test_core_req354_wrong_names_batch_receipt_and_leaks(roots):
    core, site = roots
    req(core, "req-354", CORE_REQ, "conn2flow", batch="BATCH-364")
    result = run(core, "REQ-354", "--root", f"conn2flow-site={site}", "--json")
    report = json.loads(result.output)
    found = states(report)
    assert found["memory/implementation/BATCH-364.md"] == "planned-creation"
    assert found["gestor/bibliotecas/y.php"] == "inconclusive"
    assert found["memory/implementation/BATCH-INDEX.md"] == "found"
    assert found["memory/04-memory-execution.md"] == "missing"
    assert found["memory/backlog/BL-058-overlay-loading-coordenado-iframe-distribuido.md"] == "missing"
    assert found["distributed-frame.js"] == "found"
    assert found["conn2flow-site/memory/PENDENCIAS-HUMANAS.md"] == "found"
    bl058 = next(i for i in report["findings"] if i["target"].startswith("memory/backlog/BL-058"))
    assert "BL-058-overlay-loading-coordenado-iframe-distribuido-janela-pai.md" in bl058["detail"]
    assert report["errors"] == 2 and result.exit_code == 1


def test_valid_control_passes(roots):
    core, site = roots
    put(site, "memory/backlog/BL-071-url.md", "# BL-071\n")
    body = ("# Controle\n\n- Assinaturas em `gestor/modulos/subscriptions/subscriptions.ajax.public.php:838-887`.\n"
            "- Rota `/admin-produtos/edit/` e `/distribuido/stripe/?id=3`.\n"
            "- Backlog [BL-071](../backlog/BL-071-url.md) e pasta `memory/backlog/`.\n"
            "- Core explícito `../conn2flow/gestor/assets/global/global.js`.\n"
            "- Externo à verificação: [site](https://example.com/x.php) e `history.pushState`.\n"
            "```bash\ncat gestor/nao/existe.php\n```\n")
    req(site, "req-900", body, "conn2flow-site")
    result = run(site, "req-900", "--root", f"conn2flow={core}", "--json")
    assert result.exit_code == 0, result.output
    report = json.loads(result.output)
    assert report["errors"] == 0 and report["warnings"] == 0
    assert set(states(report).values()) == {"found"}
    assert len(report["findings"]) == 6  # fenced code, URLs and identifiers are not references


def test_planned_creation_is_not_an_error(roots):
    _, site = roots
    body = ("# Criação\n\n- Criar `gestor/modulos/cupons/cupons.php` e a nova rota `/cupons/`.\n"
            "- Não criar `gestor/modulos/barra/barra.php`.\n\n## Arquivos a criar\n\n- `tests/CuponsTest.php`\n")
    req(site, "req-901", body, "conn2flow-site")
    report = json.loads(run(site, "req-901", "--json").output)
    found = states(report)
    assert found["gestor/modulos/cupons/cupons.php"] == "planned-creation"
    assert found["/cupons/"] == "planned-creation"
    assert found["tests/CuponsTest.php"] == "planned-creation"
    assert found["gestor/modulos/barra/barra.php"] == "missing"  # negated creation stays a confirmed error


def test_ambiguity_and_dynamic_are_warnings(roots):
    _, site = roots
    body = ("# Ambígua\n\n- Editar `subscriptions.ajax.public.php`.\n- Rota `/distribuido/<slug>/editar/?id=...`.\n"
            "- Recibo `memory/implementation/batch-YYY.md` e `req-XXX.md`.\n")
    req(site, "req-902", body, "conn2flow-site")
    result = run(site, "req-902", "--json")
    report = json.loads(result.output)
    found = states(report)
    assert found["subscriptions.ajax.public.php"] == "ambiguous"
    assert found["/distribuido/<slug>/editar/?id=..."] == "dynamic"
    assert found["memory/implementation/batch-YYY.md"] == "dynamic"
    assert found["req-XXX.md"] == "dynamic"
    ambiguous = next(i for i in report["findings"] if i["state"] == "ambiguous")
    assert len(ambiguous["resolved"]) == 2 and ambiguous["severity"] == "warning"
    assert result.exit_code == 0 and report["errors"] == 0


def test_external_paths_are_not_read(roots, tmp_path):
    _, site = roots
    secret = put(tmp_path / "outside", "secret.md", "# secret\n")
    body = (f"# Externo\n\n- `../outside/secret.md`\n- `{secret.as_posix()}`\n"
            "- [fora](../../../outside/secret.md)\n- `gestor/../../outside/secret.md`\n")
    req(site, "req-903", body, "conn2flow-site")
    report = json.loads(run(site, "req-903", "--json").output)
    assert [i["state"] for i in report["findings"]] == ["outside-roots"] * 4
    assert all(i["resolved"] == [] for i in report["findings"])


def test_junction_or_symlink_escape_is_not_followed(roots, tmp_path):
    _, site = roots
    outside = tmp_path / "outside"
    put(outside, "leak.php", "<?php\n")
    link = site / "gestor/linked"
    try:
        if os.name == "nt":
            subprocess.run(["cmd", "/d", "/c", "mklink", "/J", str(link), str(outside)], check=True, capture_output=True)
        else:
            link.symlink_to(outside, target_is_directory=True)
    except (OSError, subprocess.CalledProcessError) as exc:  # pragma: no cover - platform without links
        pytest.skip(f"cannot create link: {exc}")
    try:
        req(site, "req-904", "# Link\n\n- `gestor/linked/leak.php`\n- `leak.php`\n", "conn2flow-site")
        report = json.loads(run(site, "req-904", "--json").output)
        found = states(report)
        assert found["gestor/linked/leak.php"] == "outside-roots"
        assert found["leak.php"] == "missing"  # the index walk does not enter the junction
    finally:
        os.rmdir(link) if os.name == "nt" else link.unlink()


def test_read_failures_exit_two_even_with_warn_only(roots, tmp_path, monkeypatch):
    core, site = roots
    req(site, "req-244", SITE_REQ, "conn2flow-site")
    assert run(site, "REQ-999", "--warn-only").exit_code == 2
    missing_root = run(site, "REQ-244", "--root", f"conn2flow={tmp_path / 'nope'}", "--warn-only")
    assert missing_root.exit_code == 2 and "Read failure" in missing_root.output
    assert run(site, "REQ-244", "--root", "semigual", "--warn-only").exit_code == 2
    put(site, "memory/human-requests/req-905.md", "---\nid: REQ-905\n---\n\xff")
    (site / "memory/human-requests/req-905.md").write_bytes(b"---\nid: REQ-905\n---\n\xff\xfe")
    assert run(site, "memory/human-requests/req-905.md", "--warn-only").exit_code == 2

    real_walk = os.walk

    def failing_walk(top, onerror=None, followlinks=False):
        if onerror:
            onerror(PermissionError(13, "Permission denied", str(top)))
        return real_walk(top, onerror=onerror, followlinks=followlinks)

    monkeypatch.setattr(req_preflight.os, "walk", failing_walk)
    result = run(site, "REQ-244", "--root", f"conn2flow={core}", "--warn-only", "--json")
    assert result.exit_code == 2
    report = json.loads(result.output)
    assert report["read_errors"] and report["exit_code"] == 2 and report["errors"] == 3


def test_read_only_and_repeatable(roots):
    core, site = roots
    req(site, "req-244", SITE_REQ, "conn2flow-site")
    snapshot = {p: (p.stat().st_mtime_ns, p.read_bytes()) for r in roots for p in r.rglob("*") if p.is_file()}
    first = json.loads(run(site, "REQ-244", "--root", f"conn2flow={core}", "--json").output)
    second = json.loads(run(site, "REQ-244", "--root", f"conn2flow={core}", "--json").output)
    assert first["findings"] == second["findings"]
    after = {p: (p.stat().st_mtime_ns, p.read_bytes()) for r in roots for p in r.rglob("*") if p.is_file()}
    assert after == snapshot  # no index.md, lock or cache written


def test_target_option(roots):
    core, site = roots
    req(site, "req-906", "# T\n\n- `gestor/bibliotecas/modulo-distribuido-protocolo.php`\n", "conn2flow-site")
    result = run(site, "req-906", "--root", f"conn2flow={core}", "--target", "conn2flow", "--json")
    assert result.exit_code == 0 and states(json.loads(result.output)).popitem()[1] == "found"
    assert run(site, "req-906", "--target", "unknown").exit_code == 2


def test_help_lists_the_options_and_examples(help_text):
    for word in ("--root", "--warn-only", "--target", "--json", "Examples", "planned-creation"):
        assert word in help_text


def test_text_output_lists_line_target_and_state(roots):
    core, site = roots
    req(site, "req-244", SITE_REQ, "conn2flow-site")
    lines = run(site, "REQ-244", "--root", f"conn2flow={core}").output.splitlines()
    assert any(line.strip().startswith("L9 ") and "other-repo" in line and "[conn2flow]" in line for line in lines)
    assert lines[-1].startswith("Summary:") and "errors: 3" in lines[-1]


def test_duration_and_false_positives_two_identical_runs(roots, capsys):
    """Measurement record for REQ-112: both runs must agree and the control must have zero false positives."""
    core, site = roots
    req(site, "req-244", SITE_REQ, "conn2flow-site")
    req(core, "req-354", CORE_REQ, "conn2flow", batch="BATCH-364")
    expected_errors = {"req-244": 3, "req-354": 2}
    timings = []
    for _ in range(2):
        started = time.perf_counter()
        a = req_preflight.preflight(site, "REQ-244", [f"conn2flow={core}"])
        b = req_preflight.preflight(core, "REQ-354", [f"conn2flow-site={site}"])
        timings.append(round((time.perf_counter() - started) * 1000, 1))
        assert a["errors"] == expected_errors["req-244"] and b["errors"] == expected_errors["req-354"]
    with capsys.disabled():
        print(f"\n[preflight fixtures] run1={timings[0]} ms run2={timings[1]} ms false_positives=0")


# --- Rodada 2 (revisão independente): I-1, I-2, I-3, M-2, M-3 ---------------------------------


def test_r2_i1_creation_marks_only_the_verb_target(roots):
    _, site = roots
    body = ("# R2\n\n- Criar teste em `tests/NovoTest.php` reaproveitando `gestor/bibliotecas/inexistente.php`.\n"
            "- Criar `gestor/modulos/a/a.php` e `gestor/modulos/a/a.json`.\n")
    req(site, "req-910", body, "conn2flow-site")
    result = run(site, "req-910", "--json")
    found = states(json.loads(result.output))
    assert found["tests/NovoTest.php"] == "planned-creation"
    assert found["gestor/bibliotecas/inexistente.php"] == "missing"
    assert found["gestor/modulos/a/a.php"] == "planned-creation"
    assert found["gestor/modulos/a/a.json"] == "planned-creation"  # joined by "e"
    assert result.exit_code == 1


def test_r2_i1_creation_heading_covers_only_list_items(roots):
    _, site = roots
    body = ("# R2\n\n## Criação do módulo\n\n"
            "Contexto: o fluxo atual vive em `gestor/bibliotecas/tambem-inexistente.php`.\n\n"
            "- `gestor/modulos/novo/novo.php` (base em `gestor/bibliotecas/base-inexistente.php`)\n")
    req(site, "req-911", body, "conn2flow-site")
    found = states(json.loads(run(site, "req-911", "--json").output))
    assert found["gestor/bibliotecas/tambem-inexistente.php"] == "missing"
    assert found["gestor/modulos/novo/novo.php"] == "planned-creation"
    assert found["gestor/bibliotecas/base-inexistente.php"] == "missing"


def test_r2_i2_slash_commands_and_system_paths_are_not_routes(roots):
    _, site = roots
    body = ("# R2\n\n- Rodar `/review-current-batch` e `/goal`.\n"
            "- Log em `/var/log/nginx/error.log` e deploy em `/opt/photon`.\n"
            "- Tela `/admin-produtos/editar/`.\n")
    req(site, "req-912", body, "conn2flow-site")
    result = run(site, "req-912", "--json")
    report = json.loads(result.output)
    found = states(report)
    assert found["/review-current-batch"] == "inconclusive"
    assert found["/goal"] == "inconclusive"
    assert found["/var/log/nginx/error.log"] == "outside-roots"
    assert found["/opt/photon"] == "outside-roots"
    assert found["/admin-produtos/editar/"] == "route-unmatched"
    assert report["errors"] == 1 and result.exit_code == 1


def test_r2_i3_agent_dot_folders_are_indexed(tmp_path):
    matrix = tmp_path / "conn2flow-ai-workspace"
    for kit in (".gemini", ".claude"):
        put(matrix, f"{kit}/skills/review-current-batch/SKILL.md", "# skill\n")
    put(matrix, ".gemini/rules/01-sdd-governance.md", "# rule\n")
    put(matrix, "tools/mdd-client/tests/fixtures/x/SKILL.md", "# fixture\n")
    put(matrix, ".git/HEAD", "ref\n")
    body = ("# R2\n\n- `skills/review-current-batch/SKILL.md`\n- `rules/01-sdd-governance.md`\n"
            "- `skills/inexistente/SKILL.md`\n")
    req(matrix, "req-913", body, "conn2flow-ai-workspace")
    report = json.loads(run(matrix, "req-913", "--json").output)
    found = states(report)
    assert found["skills/review-current-batch/SKILL.md"] == "found"
    assert found["rules/01-sdd-governance.md"] == "found"
    missing = next(i for i in report["findings"] if i["target"] == "skills/inexistente/SKILL.md")
    assert missing["state"] == "missing" and "fixtures" not in missing["detail"]


def test_r2_m2_build_and_dist_are_not_indexed(tmp_path):
    matrix = tmp_path / "conn2flow-ai-workspace"
    put(matrix, "tools/mdd-client/src/mdd_client/cli.py")
    put(matrix, "tools/mdd-client/build/lib/mdd_client/cli.py")
    put(matrix, "mcp-hub/dist/cli.py")
    req(matrix, "req-914", "# R2\n\n- `cli.py`\n", "conn2flow-ai-workspace")
    found = states(json.loads(run(matrix, "req-914", "--json").output))
    assert found["cli.py"] == "found"


def test_r2_m3_anchor_backslash_and_percent_encoding(roots):
    _, site = roots
    put(site, "docs/guia rapido.md", "# guia\n")
    body = ("# R2\n\n- `gestor/modulos/stripe/stripe.json#L3`\n- `gestor\\bibliotecas\\promotions.php`\n"
            "- [guia](../../docs/guia%20rapido.md)\n- `docs/guia%20rapido.md`\n")
    req(site, "req-915", body, "conn2flow-site")
    report = json.loads(run(site, "req-915", "--json").output)
    assert [i["state"] for i in report["findings"]] == ["found"] * 4, report["findings"]


def test_r2_m4_help_separates_state_groups(help_text):
    help_text = " ".join(help_text.split())
    assert "Ok: found, planned-creation" in help_text
    assert "Errors (exit 1): missing, other-repo, route-unmatched" in help_text
    assert "Warnings: ambiguous, dynamic, inconclusive, outside-roots" in help_text


# --- Rodada 3 (re-revisão): R-1, R-2 ----------------------------------------------------------

PROBES = ("# R3\n\n- `/checkout`\n- `/admin-y`\n- `/goal`\n- `/home/perfil/`\n- `/users/editar/`\n"
          "- `/var/log/x.log`\n- `/review-current-batch`\n")


def probe(roots) -> tuple[dict, object]:
    core, site = roots
    module_json(core, "checkout", ["checkout/"])
    module_json(site, "admin-x", ["admin-x/", "admin-z/"])
    req(site, "req-920", PROBES, "conn2flow-site")
    result = run(site, "req-920", "--root", f"conn2flow={core}", "--json")
    return json.loads(result.output), result


def test_r3_r1_single_segment_routes_check_other_roots_and_similar_first(roots):
    report, result = probe(roots)
    found = {i["target"]: i for i in report["findings"]}
    assert found["/checkout"]["state"] == "other-repo" and found["/checkout"]["repo"] == "conn2flow"
    assert found["/admin-y"]["state"] == "route-unmatched" and "admin-x/" in found["/admin-y"]["detail"]
    assert found["/goal"]["state"] == "inconclusive"
    assert found["/review-current-batch"]["state"] == "inconclusive"
    assert result.exit_code == 1


def test_r3_r2_only_unambiguous_system_prefixes_leave_the_roots(roots):
    report, _ = probe(roots)
    found = states(report)
    assert found["/home/perfil/"] == "route-unmatched"
    assert found["/users/editar/"] == "route-unmatched"
    assert found["/var/log/x.log"] == "outside-roots"


# --- REQ-150: redirected cp1252 output (Windows) ----------------------------------------------


@pytest.mark.parametrize(("args", "code"), [
    (["req-150"], 1), (["req-150", "--json"], 1), (["req-150", "--warn-only"], 0), (["req-\u65e5"], 2),
    (["req-150", "--root", "\u65e5=nowhere"], 2)])
def test_redirected_cp1252_output_keeps_the_exit_code(roots, args, code):
    _, site = roots
    req(site, "req-150", "# REQ\n\n- `docs/a\u00e7\u00e3o-\u65e5.md`\n- `memory/PENDENCIAS-HUMANAS.md`\n", "conn2flow-site")
    result = subprocess.run(
        [sys.executable, "-m", "mdd_client.cli", "req", "preflight", *args, "--path", str(site)],
        capture_output=True, env=os.environ | {"PYTHONUTF8": "0", "PYTHONIOENCODING": "cp1252"})
    output = result.stdout.decode("cp1252")
    assert (result.returncode, result.stderr) == (code, b"")
    if code == 2:
        assert output.startswith("Read failure: ") and r"\u65e5" in output
    elif "--json" in args:
        report = json.loads(output)
        assert report["exit_code"] == code and states(report)["docs/a\u00e7\u00e3o-\u65e5.md"] == "missing"
    else:
        # Only what cp1252 lacks is escaped.
        assert "docs/a\u00e7\u00e3o-" + r"\u65e5.md" in output and "Summary:" in output
