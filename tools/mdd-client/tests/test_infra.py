"""Infrastructure success, degradation, repair and preservation contracts."""
import json
import os
import subprocess
import sys
from types import SimpleNamespace
from contextlib import nullcontext
from pathlib import Path

import pytest
from typer.testing import CliRunner

from mdd_client import infra
from mdd_client.cli import app


@pytest.fixture
def setup(tmp_path, monkeypatch):
    root, matrix, core = [tmp_path / name for name in ("satellite", "matrix", "core")]
    root.mkdir()
    for path in (matrix / ".gemini/skills", matrix / "tools/mdd-client"):
        path.mkdir(parents=True)
    hub = matrix / "mcp-hub/dist/index.js"
    hub.parent.mkdir(parents=True)
    hub.write_text("server", encoding="utf-8")
    source = core / "cli/src/Commands/AiArchiveMemoryCommand.php"
    source.parent.mkdir(parents=True)
    source.write_text("Recursive archive/original archive/compacted", encoding="utf-8")
    for persona in infra.PERSONAS:
        path = root / f".gemini/skills/c2f-persona-{persona}/SKILL.md"
        path.parent.mkdir(parents=True)
        path.touch()
    monkeypatch.setattr(infra.shutil, "which", lambda command: "node" if command == "node" else "mdd" if command == "mdd" else None)
    monkeypatch.setattr(infra, "_runs", lambda _: True)
    monkeypatch.setattr(infra, "expose_cli", lambda: None)
    return root, matrix, core


def test_fix_is_idempotent_and_cached_path_never_probes(setup, monkeypatch):
    root, matrix, core = setup
    state = infra.doctor(root, matrix=matrix, core=core, fix=True)
    assert state["status"] == "ok" and all(state["checks"].values())
    before = {p: p.read_bytes() for p in root.rglob("*") if p.is_file()}
    assert infra.doctor(root, matrix=matrix, core=core, fix=True) == state
    assert {p: p.read_bytes() for p in before} == before
    monkeypatch.setattr(infra, "lock", lambda _: pytest.fail("cached path acquired lock"))
    monkeypatch.setattr(infra, "_runs", lambda _: pytest.fail("cached path probed commands"))
    assert infra.doctor(root) == state


def test_missing_and_stale_state_are_diagnosed(setup, monkeypatch):
    root, matrix, core = setup
    monkeypatch.setattr(infra.shutil, "which", lambda _: None)
    state = infra.doctor(root, core=core)
    assert state["status"] == "needs_setup" and not state["checks"]["mdd_cli_in_path"]
    assert state["feedback_channel"] == "github"
    state["infra_version"] = 0
    state["status"] = "ok"
    (root / infra.STATE).write_text(json.dumps(state), encoding="utf-8")
    assert infra.cached(root) is None
    assert infra.doctor(root, core=core)["status"] == "needs_setup"
    assert not infra._archive_v2(None)
    assert not infra._archive_v2(matrix)
    (core / "cli/src/Commands/AiArchiveMemoryCommand.php").write_text("legacy", encoding="utf-8")
    assert not infra._archive_v2(core)


def test_existing_mcp_and_legacy_personas_are_preserved(setup):
    root, matrix, core = setup
    config = {"other": "keep", "mcpServers": {"another": {"command": "custom"}, "conn2flow-hub": {"disabled": True}}}
    target = root / ".gemini/mcp_config.json"
    target.write_text(json.dumps(config), encoding="utf-8")
    legacy = root / ".gemini/skills/c2f-executor-agent"
    legacy.mkdir()
    state = infra.doctor(root, matrix=matrix, core=core, fix=True)
    assert not state["checks"]["personas_v2_synced"]
    assert not state["checks"]["mcp_conn2flow_hub"]
    assert json.loads(target.read_text()) == config and legacy.exists()


@pytest.mark.parametrize("content", ["broken", "[]", '{"mcpServers": []}'])
def test_bad_config_is_never_replaced(setup, content):
    root, matrix, core = setup
    target = root / ".gemini/mcp_config.json"
    target.write_text(content, encoding="utf-8")
    with pytest.raises(ValueError, match="Invalid MCP"):
        infra.doctor(root, matrix=matrix, core=core, fix=True)
    assert target.read_text() == content


def test_unavailable_hub_and_cloud_fallback(setup, monkeypatch):
    root, matrix, core = setup
    monkeypatch.setattr(infra.shutil, "which", lambda command: command)
    state = infra.doctor(root, fix=True)
    assert state["checks"]["cloud_feedback_channel"] and not state["checks"]["mcp_conn2flow_hub"]
    assert not infra._hub_valid({})
    assert not infra._hub_valid({"mcpServers": {"conn2flow-hub": []}})
    assert not infra._hub_valid({"mcpServers": {"conn2flow-hub": {"command": "node", "args": []}}})
    with pytest.raises(ValueError, match="does not exist"):
        infra.doctor(root / "absent")
    (root / infra.STATE).write_text("[]", encoding="utf-8")
    assert infra.cached(root) is None


def test_runs_success_failure_and_timeout(monkeypatch):
    monkeypatch.setattr(subprocess, "run", lambda *a, **k: subprocess.CompletedProcess(a, 0))
    assert infra._runs(["mdd", "--help"])
    monkeypatch.setattr(subprocess, "run", lambda *a, **k: subprocess.CompletedProcess(a, 1))
    assert not infra._runs(["mdd"])
    def fail(*args, **kwargs):
        raise subprocess.TimeoutExpired("mdd", 15)
    monkeypatch.setattr(subprocess, "run", fail)
    assert not infra._runs(["mdd"])


def test_expose_cli_and_path(monkeypatch, tmp_path):
    monkeypatch.setattr(infra.sys, "executable", str(tmp_path / "python.exe"))
    # Restore the actual implementation rather than the setup fixture's stub.
    with pytest.raises(ValueError, match="Install mdd-client"):
        infra.expose_cli()
    (tmp_path / ("mdd.exe" if os.name == "nt" else "mdd")).touch()
    calls = []
    monkeypatch.setattr(infra, "_user_path", calls.append)
    infra.expose_cli()
    assert calls == [tmp_path]


def test_cli_reports_pending_and_success(setup):
    root, matrix, core = setup
    args = ["doctor", "--path", str(root), "--matrix", str(matrix), "--core", str(core)]
    result = CliRunner().invoke(app, args + ["--json"])
    assert result.exit_code == 1 and json.loads(result.stdout)["status"] == "needs_setup"
    result = CliRunner().invoke(app, args)
    assert result.exit_code == 1 and "--fix" in result.stdout
    result = CliRunner().invoke(app, args + ["--fix", "--json"])
    assert result.exit_code == 0 and json.loads(result.stdout)["status"] == "ok"
    assert CliRunner().invoke(app, args).exit_code == 0


def test_user_path_preserves_existing_entries_and_handles_absent_value(monkeypatch, tmp_path):
    writes = []
    values = ["old", str(tmp_path), None]
    def query(*args):
        value = values.pop(0)
        if value is None:
            raise FileNotFoundError()
        return value, 2
    registry = SimpleNamespace(HKEY_CURRENT_USER=1, REG_EXPAND_SZ=2,
        CreateKey=lambda *args: nullcontext("key"), QueryValueEx=query,
        SetValueEx=lambda *args: writes.append(args[-1]))
    monkeypatch.setitem(sys.modules, "winreg", registry)
    monkeypatch.setenv("PATH", "old")
    infra._user_path(tmp_path)
    infra._user_path(tmp_path)
    infra._user_path(tmp_path)
    if os.name == "nt":
        assert writes == ["old" + os.pathsep + str(tmp_path), str(tmp_path)]
    assert os.environ["PATH"].split(os.pathsep) == [str(tmp_path), "old"]


def test_empty_config_and_absent_kits_stay_honest(setup):
    root, matrix, core = setup
    (root / ".gemini/mcp_config.json").write_text("{}", encoding="utf-8")
    state = infra.doctor(root, matrix=matrix, core=core, fix=True)
    assert state["status"] == "ok"
    other = root / "empty"
    other.mkdir()
    assert not infra.doctor(other)["checks"]["personas_v2_synced"]
