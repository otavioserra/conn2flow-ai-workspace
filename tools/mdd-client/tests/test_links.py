"""REQ-130: junctions are links on every supported Python; ``os.path.isjunction`` only exists since 3.12."""

import os
import shutil
import subprocess
from pathlib import Path

import pytest
from mdd_client import bootstrap, feedback, memory, skill_eval, storage
from mdd_client.core import indexer
from mdd_client.db import SQLiteMDDDriver, sync
from mdd_client.req_preflight import Root

HOMOLOGATED = "---\nid: {0}\ntitle: {0}\nstatus: HOMOLOGATED\ndate: 2026-01-01\n---\n# {0}\n"
CLOUD = [0x9000001A, *(0x9000001A + n * 0x1000 for n in range(1, 16))]  # IO_REPARSE_TAG_CLOUD to CLOUD_F (OneDrive).


class Tagged:
    """A real lstat result with another reparse tag."""

    def __init__(self, info, tag):
        self._info, self.st_reparse_tag = info, tag

    def __getattr__(self, name):
        return getattr(self._info, name)


@pytest.fixture
def tag(monkeypatch):
    """Report a reparse tag for some paths, so that Linux exercises the Windows rule too."""
    tags, lstat = {}, os.lstat
    monkeypatch.setattr(os, "lstat", lambda path, **options: Tagged(lstat(path, **options), tags[os.fspath(path)])
                        if os.fspath(path) in tags else lstat(path, **options))
    return lambda path, value: tags.__setitem__(os.fspath(path), value)


@pytest.fixture(params=["real", "simulated"])
def junction(request, tag, monkeypatch):
    """Create ``link`` to ``target``: a true junction on Windows (symlink elsewhere), or a folder that looks like one."""
    monkeypatch.delattr(os.path, "isjunction", raising=False)  # As in Python 3.11.
    created = []

    def create(link: Path, target: Path) -> None:
        if request.param == "simulated":
            shutil.copytree(target, link)
            tag(link, storage.MOUNT_POINT)
        elif os.name == "nt":
            subprocess.run(["cmd", "/d", "/c", "mklink", "/J", str(link), str(target)], check=True, capture_output=True)
            created.append(link)
        else:
            link.symlink_to(target, target_is_directory=True)

    yield create
    for link in created:
        os.rmdir(link)


@pytest.fixture
def outside(tmp_path):
    folder = tmp_path / "outside"
    (folder / "deep").mkdir(parents=True)
    for name in ("leak.md", "README.md", "deep/leak.md"):
        (folder / name).write_text(HOMOLOGATED.format("LEAK"), encoding="utf-8")
    return folder


@pytest.fixture
def repo(tmp_path):
    root = tmp_path / "project"
    memory.init(root)
    (root / "memory/area").mkdir()
    (root / "memory/area/README.md").write_text("# Area\n", encoding="utf-8")
    return root


def test_only_links_and_junctions_count(tmp_path, tag):
    folder = tmp_path / "folder"
    folder.mkdir()
    assert not storage.is_link(folder) and not storage.is_link(tmp_path / "absent")
    tag(folder, storage.MOUNT_POINT)
    assert storage.is_link(folder)
    # Deduplicated, app alias, cloud: content, not links. The tag decides, never the reparse attribute.
    for value in (0, 0x80000013, 0x8000001B, *CLOUD):
        tag(folder, value)
        assert not storage.is_link(folder), hex(value)


@pytest.mark.skipif(not hasattr(os.path, "isjunction"), reason="reference only exists since Python 3.12")
def test_same_answer_as_the_standard_library(tmp_path):
    target, link = tmp_path / "target", tmp_path / "link"
    target.mkdir()
    if os.name == "nt":
        subprocess.run(["cmd", "/d", "/c", "mklink", "/J", str(link), str(target)], check=True, capture_output=True)
        assert os.path.isjunction(link)
    for path in (target, link, tmp_path / "absent"):
        assert storage.is_link(path) == (path.is_symlink() or os.path.isjunction(path))
    if os.name == "nt":
        target.rmdir()
        assert storage.is_link(link) and os.path.isjunction(link)  # Broken, but still a junction.
        os.rmdir(link)


def test_folders_of_the_cloud_are_read_as_usual(repo, tag):
    path = repo / "memory/area/note.md"
    path.write_text("# NOTE-001 — Remark\n", encoding="utf-8")
    for value in CLOUD:
        for item in (repo, repo / "memory", path.parent, path):
            tag(item, value)
        assert path in memory.files(repo) and path in list(indexer._walk(repo))
        assert "area/README.md" in indexer.render(repo, repo / "memory")
        assert "memory/area/note.md" in Root("x", repo).files()
        assert storage.contained(repo, path) == path


def test_preflight_index_stays_outside(repo, outside, junction):
    junction(repo / "memory/area/shortcut", outside)
    found = Root("x", repo).files()
    assert "memory/area/README.md" in found and not [name for name in found if "shortcut" in name]


def test_indexing_stays_outside(repo, outside, junction):
    junction(repo / "memory/area/shortcut", outside)
    assert not [path for path in indexer._walk(repo) if "shortcut" in path.parts]
    indexer.index(repo)
    text = (repo / "memory/index.md").read_text(encoding="utf-8")
    assert "area/README.md" in text and "shortcut" not in text
    with pytest.raises(ValueError, match="not found"):
        indexer.resolve(repo, "LEAK")
    assert not (outside / "index.md").exists()


def test_retention_stays_outside(repo, outside, junction):
    for number in range(12):
        path = repo / f"memory/reports/rep-{number:02}.md"
        path.write_text(HOMOLOGATED.format(f"REP-{number:02}"), encoding="utf-8")
    junction(repo / "memory/area/shortcut", outside)
    before = {path: path.read_bytes() for path in outside.rglob("*") if path.is_file()}
    assert not [path for path in memory.files(repo) if "shortcut" in path.parts]
    plan = memory.compact(repo)
    assert plan["archive"] == ["memory/reports/rep-00.md", "memory/reports/rep-01.md"]
    assert "shortcut" not in str(plan)
    with pytest.raises(ValueError, match="every change was undone"):  # It would have to index the folder of the link.
        memory.compact(repo, apply=True)
    assert (repo / "memory/reports/rep-00.md").is_file()
    assert {path: path.read_bytes() for path in outside.rglob("*") if path.is_file()} == before


def test_writing_through_a_junction_is_refused(repo, junction):
    """The target is inside the project, so only the link itself can refuse it."""
    junction(repo / "memory/area/shortcut", repo / "memory/reports")
    with pytest.raises(ValueError, match="Linked path"):
        storage.write(repo, repo / "memory/area/shortcut/new.md", "x")
    assert not (repo / "memory/reports/new.md").exists()


def test_skill_copy_stays_outside(tmp_path, outside, junction):
    source, root = tmp_path / "source", tmp_path / "root"
    (source / "subskills").mkdir(parents=True)
    root.mkdir()
    (source / "SKILL.md").write_text("# Skill\n", encoding="utf-8")
    (source / "subskills/own.md").write_text("# Own\n", encoding="utf-8")
    junction(source / "subskills/link", outside)
    assert bootstrap._copy_tree(root, source, root / "skill") == 2
    assert not (root / "skill/subskills/link").exists()


def test_skill_evaluation_refuses_or_skips_linked_folders(tmp_path, outside, junction):
    copy = tmp_path / skill_eval.TEMPLATES / "en/templates/kit/.claude/skills/sample"
    for folder in (tmp_path / skill_eval.SKILLS / "sample", copy):
        (folder / "subskills").mkdir(parents=True)
        (folder / "SKILL.md").write_text("# Sample\n", encoding="utf-8")
    junction(copy / "subskills/link", outside)
    assert "LEAK" not in str(skill_eval.load_corpus(tmp_path, "sample", {"en"}).translations)
    junction(tmp_path / skill_eval.SKILLS / "sample/subskills/link", outside)
    with pytest.raises(ValueError, match="linked subskill"):
        skill_eval.load_corpus(tmp_path, "sample", set())


FEEDBACK = dict(persona="executor", skill="c2f-persona-executor", kind="gap", severity="high", summary="Lock", evidence="x:1", scope="local")


@pytest.mark.parametrize("place", ["feedback/shortcut", "shortcut", "feedback/archive/shortcut"])
@pytest.mark.parametrize("inside", [True, False])
def test_feedback_is_refused_before_the_first_write(repo, outside, junction, place, inside):
    """REQ-136: the record was stored, the indexes refused the link and a repetition stored it again."""
    target = repo / "memory/reports" if inside else outside
    link = repo / "memory/inbox" / place
    link.parent.mkdir(parents=True)
    junction(link, target)
    before = {path: path.read_bytes() for path in [*repo.rglob("*"), *outside.rglob("*")] if path.is_file()}
    calls = []
    for _ in range(2):
        with pytest.raises(ValueError, match="Linked path|escapes project"):
            feedback.submit(repo, FEEDBACK, github=True, runner=lambda command: calls.append(command) or "")
    after = {path: path.read_bytes() for path in [*repo.rglob("*"), *outside.rglob("*")] if path.is_file()}
    assert after == before and not calls


def test_feedback_works_without_links(repo):
    assert [feedback.submit(repo, FEEDBACK)["id"] for _ in range(2)] == ["FB-001", "FB-002"]


def test_database_reads_each_document_by_its_own_path(repo, outside, junction):
    """REQ-136: seen by two paths, the same document changed owner and was indexed again every time."""
    (repo / "memory/reports/rep-01.md").write_text(HOMOLOGATED.format("REP-01"), encoding="utf-8")
    junction(repo / "memory/area/shortcut", repo / "memory/reports")
    junction(repo / "memory/area/foreign", outside)
    with SQLiteMDDDriver(repo / "memory/.mdd.sqlite") as driver:
        first = sync(repo, driver)
        assert sync(repo, driver) == {"changed": 0, "unchanged": first["changed"]}
        sources = [row[0] for row in driver.connection.execute("SELECT source_path FROM mdd_memories")]
    assert "memory/reports/rep-01.md" in sources and not [s for s in sources if "shortcut" in s or "foreign" in s]


def test_database_reads_the_extension_as_the_system_does(repo):
    """Windows ignores the case of ``*.md``, POSIX does not: same selection as the previous ``rglob``."""
    (repo / "memory/reports/UPPER.MD").write_text(HOMOLOGATED.format("REP-02"), encoding="utf-8")
    with SQLiteMDDDriver(repo / "memory/.mdd.sqlite") as driver:
        sync(repo, driver)
        sources = [row[0] for row in driver.connection.execute("SELECT source_path FROM mdd_memories")]
    assert ("memory/reports/UPPER.MD" in sources) == (os.name == "nt")
