"""REQ-162: indexes do not link folders of memory/raw/ that stay outside Git."""

import subprocess

import pytest
from mdd_client import memory
from mdd_client.core import indexer


def git(root, *args):
    subprocess.run(["git", "-C", str(root), *args], check=True, capture_output=True)


def build(root):
    """One tracked and two local folders below raw/, plus a new theme that raw/ does not govern."""
    for name in ("raw", "raw/inbox", "raw/active", "raw/active/público", "raw/active/local", "handoffs/new"):
        folder = root / "memory" / name
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "index.md").write_text(f"# {name}\n", encoding="utf-8")
    (root / "memory/raw/active/público/README.md").write_text("# Local readme\n", encoding="utf-8")
    return root


@pytest.fixture
def repo(tmp_path):
    root = build(tmp_path / "repo")
    git(root, "init", "-q")
    git(root, "add", "--", "memory/raw/index.md", "memory/raw/active/index.md", "memory/raw/active/público/index.md")
    return root


def text(root, name=""):
    return (root / "memory" / name / "index.md").read_text(encoding="utf-8")


def test_untracked_raw_folders_are_omitted_from_every_index(repo):
    indexer.index(repo, "memory")
    indexer.index(repo, "memory/raw")
    indexer.index(repo, "memory/raw/active")
    catalog = text(repo)
    assert "raw/inbox" not in catalog
    assert "raw/active/local" not in catalog
    assert "(<raw/active/index.md>)" in catalog
    assert "p%C3%BAblico/index.md" in catalog  # The tracked document, not the local README beside it.
    assert "p%C3%BAblico/README.md" not in catalog
    assert "handoffs/new/index.md" in catalog  # New themes outside raw/ are listed before git add, as always.
    assert "inbox" not in text(repo, "raw")
    assert "(<active/index.md>)" in text(repo, "raw")
    assert "local" not in text(repo, "raw/active")
    assert "p%C3%BAblico" in text(repo, "raw/active")


def test_loose_untracked_file_is_omitted_until_staged(repo):
    for folder in ("raw", "handoffs/new"):
        (repo / "memory" / folder / "solto.md").write_text("# Loose note\n", encoding="utf-8")
    raw = repo / "memory/raw"
    (raw / "tracked.md").write_text("# Tracked note\n", encoding="utf-8")
    git(repo, "add", "--", "memory/raw/tracked.md")
    for generate in (lambda: indexer.index(repo, "memory/raw"), lambda: memory.update_index(repo, raw)):
        (raw / "index.md").unlink()
        (raw / "index.md").write_text("# raw\n", encoding="utf-8")
        generate()
        assert "tracked.md" in text(repo, "raw")
        assert "solto.md" not in text(repo, "raw")
    indexer.index(repo, "memory/handoffs/new")
    assert "solto.md" in text(repo, "handoffs/new")
    git(repo, "add", "--", "memory/raw/solto.md")
    indexer.index(repo, "memory/raw")
    memory.update_index(repo, raw)
    assert text(repo, "raw").count("(<solto.md>)") == 2


def test_folder_is_listed_once_staged(repo):
    git(repo, "add", "--", "memory/raw/inbox/index.md")
    indexer.index(repo, "memory")
    indexer.index(repo, "memory/raw")
    assert "(<raw/inbox/index.md>)" in text(repo)
    assert "(<inbox/index.md>)" in text(repo, "raw")


def test_marked_region_follows_the_same_rule(repo):
    memory.update_index(repo, repo / "memory/raw")
    assert "active/index.md" in text(repo, "raw")
    assert "inbox" not in text(repo, "raw")


def test_inherited_git_dir_does_not_answer_for_another_repository(repo, tmp_path, monkeypatch):
    other = tmp_path / "other"
    other.mkdir()
    git(other, "init", "-q")
    monkeypatch.setenv("GIT_DIR", str(other / ".git"))
    indexer.index(repo, "memory/raw")
    assert "inbox" not in text(repo, "raw")
    assert "(<active/index.md>)" in text(repo, "raw")


@pytest.mark.parametrize("case", ["outside a repository", "nothing tracked in memory", "git missing", "git stuck"])
def test_without_an_answer_from_git_everything_is_listed(tmp_path, monkeypatch, case):
    root = build(tmp_path / "repo")
    monkeypatch.setenv("GIT_CEILING_DIRECTORIES", str(tmp_path))
    if case != "outside a repository":
        git(root, "init", "-q")
    if case.startswith("git"):
        git(root, "add", "--", "memory/raw/index.md")
        error = FileNotFoundError("git") if case == "git missing" else subprocess.TimeoutExpired("git", 30)

        def fail(*args, **kwargs):
            raise error

        monkeypatch.setattr(indexer.subprocess, "run", fail)
    (root / "memory/raw/solto.md").write_text("# Loose note\n", encoding="utf-8")
    indexer.index(root, "memory")
    indexer.index(root, "memory/raw")
    assert "(<solto.md>)" in text(root, "raw")
    assert "(<raw/inbox/index.md>)" in text(root)
    assert "(<inbox/index.md>)" in text(root, "raw")
