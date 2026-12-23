import asyncio
import importlib.util
import inspect
import os
import subprocess
from datetime import UTC
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from mdd_hub import storage
from mdd_hub.api import create_app
from mdd_hub.evolution import Evolution, git
from mdd_hub.sources import Source, load
from mdd_hub.storage import exclusive, safe, store
from mdd_hub.watcher import Watcher


def test_watcher_continuous_stops_and_records_failed_cycle(tmp_path):
    watcher = Watcher(tmp_path, Evolution(tmp_path), ())

    async def exercise():
        stop = asyncio.Event()
        count = 0

        async def cycle():
            nonlocal count
            count += 1
            if count == 1:
                raise ValueError("busy mutation lock")
            stop.set()
            return {}

        watcher.cycle = cycle
        await asyncio.wait_for(watcher.run(1, stop), 5)
        assert count == 2
        assert "cycle" in watcher.health["errors"]

    asyncio.run(exercise())
    with pytest.raises(ValueError):
        asyncio.run(watcher.run(0, asyncio.Event()))


@pytest.mark.parametrize(
    "code,body", [(404, "not found"), (200, "x" * (2 * 1024 * 1024 + 1))], ids=["http-404", "oversized-body"]
)
def test_fetch_rejects_bad_response(tmp_path, code, body):
    watcher = Watcher(
        tmp_path,
        Evolution(tmp_path),
        (Source("codex", "https://example.com/docs"),),
        httpx.MockTransport(lambda r: httpx.Response(code, text=body)),
    )
    assert "codex" in asyncio.run(watcher.cycle())["errors"]
    assert not (tmp_path / "memory/raw/archive/watcher-state/codex.json").exists()


def test_source_invalid_structure_or_duplicates(tmp_path):
    path = tmp_path / "sources.yaml"
    for content in (
        "sources: {}",
        "sources: []",
        "sources:\n- name: test\n  url: https://example.com\n- name: test\n  url: https://example.com",
    ):
        path.write_text(content)
        with pytest.raises(ValueError):
            load(path)


def test_storage_containment_and_lock(tmp_path):
    with pytest.raises(ValueError):
        safe(tmp_path, tmp_path / "../escape")
    with exclusive(tmp_path, "test"), pytest.raises(ValueError, match="active"):
        with exclusive(tmp_path, "test"):
            pass


def test_date_and_lesson_limits(tmp_path, report_data):
    with TestClient(create_app(tmp_path)) as client:
        report_data["created_at"] = "2026-10-09T00:00:00"
        assert client.post("/api/v1/reports", json=report_data).status_code == 422
        report_data["created_at"] += "Z"
        report_data["lessons"] = ["x" * 2001]
        assert client.post("/api/v1/reports", json=report_data).status_code == 422


def test_headless_publication_to_local_bare_remote(tmp_path, change):
    project = tmp_path / "project"
    remote = tmp_path / "remote.git"
    project.mkdir()
    remote.mkdir()
    git(remote, "init", "--bare")
    git(project, "init")
    git(project, "config", "user.name", "MDD Test")
    git(project, "config", "user.email", "mdd-test@example.invalid")
    (project / "seed.md").write_text("seed")
    git(project, "add", "--", "seed.md")
    git(project, "commit", "-m", "initial")
    git(project, "remote", "add", "origin", str(remote))
    result = Evolution(project, "headless", publish=True).handle(change)
    assert result["status"] == "branch-pushed"
    assert git(remote, "rev-parse", result["branch"]) == result["commit"]


def test_incomplete_existing_branch_rejected(tmp_path, change):
    from datetime import datetime

    git(tmp_path, "init")
    git(tmp_path, "config", "user.name", "MDD Test")
    git(tmp_path, "config", "user.email", "mdd-test@example.invalid")
    (tmp_path / "seed").write_text("seed")
    git(tmp_path, "add", "--", "seed")
    git(tmp_path, "commit", "-m", "seed")
    branch = f"auto/docs-update-{datetime.now(UTC):%Y%m%d}-codex-{'a' * 12}"
    git(tmp_path, "branch", branch)
    with pytest.raises(RuntimeError):
        Evolution(tmp_path, "headless").handle(change)


@pytest.mark.parametrize("simulated", [False, True])
def test_storage_refuses_a_junction_even_without_isjunction(tmp_path, monkeypatch, simulated):
    """REQ-130: Python 3.11 has no os.path.isjunction. The target is inside the root, so only the link refuses."""
    monkeypatch.delattr(os.path, "isjunction", raising=False)
    target, link = tmp_path / "memory/raw", tmp_path / "memory/link"
    target.mkdir(parents=True)
    if simulated:
        tag, lstat = [storage.MOUNT_POINT], os.lstat
        link.mkdir()

        class Tagged:  # A real lstat result with another reparse tag.
            def __init__(self, info):
                self._info, self.st_reparse_tag = info, tag[0]

            def __getattr__(self, name):
                return getattr(self._info, name)

        monkeypatch.setattr(os, "lstat", lambda path, **options: Tagged(lstat(path, **options))
                            if os.fspath(path) == os.fspath(link) else lstat(path, **options))
    elif os.name == "nt":
        subprocess.run(["cmd", "/d", "/c", "mklink", "/J", str(link), str(target)], check=True, capture_output=True)
    else:
        link.symlink_to(target, target_is_directory=True)
    with pytest.raises(ValueError, match="linked path"):
        store(tmp_path, link / "x.json", {})
    assert not list(target.iterdir())
    if simulated:
        for cloud in range(0x9000001A, 0x9001001A, 0x1000):  # OneDrive content is not a link.
            tag[0] = cloud
            assert safe(tmp_path, link / "x.json") == link / "x.json"
    elif os.name == "nt":
        os.rmdir(link)


def test_link_rule_is_the_same_as_the_client(tmp_path):
    source = Path(__file__).resolve().parents[2] / "mdd-client/src/mdd_client/storage.py"
    if not source.is_file():
        pytest.skip(f"PARITY NOT CHECKED: MDD Client source unavailable at {source}")
    spec = importlib.util.spec_from_file_location("client_storage_twin", source)
    client = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(client)
    assert client.MOUNT_POINT == storage.MOUNT_POINT
    assert inspect.getsource(client.is_link) == inspect.getsource(storage.is_link)
