import hashlib
import os

import pytest
from mdd_client.memory import LIMIT, compact, init

HOMOLOGATED = b'---\nstatus: "HOMOLOGATED"\n---\n'


def populate(tmp_path, area="reports", count=12, front=HOMOLOGATED):
    init(tmp_path)
    directory = tmp_path / "memory" / area
    for number in range(count):
        path = directory / f"item-{number:02}.md"
        path.write_bytes(front + f"# Item {number}\r\n\r\nExact original é\r\n".encode())
        os.utime(path, (number + 1, number + 1))
    return directory


def test_window_dual_archive_and_links(tmp_path):
    directory = populate(tmp_path)
    original = (directory / "item-00.md").read_bytes()
    pointer = tmp_path / "memory/handoffs/example.md"
    pointer.write_text(
        "[old](../reports/item-00.md#anchor) [external](https://example.com/item-00.md) [sibling](../../../other/item-00.md)",
        encoding="utf-8",
    )
    assert len(compact(tmp_path)["archive"]) == 2
    assert (directory / "item-00.md").exists()
    result = compact(tmp_path, True)
    assert result["health"]["windows"]["reports"] == 10
    archived = directory / "archive/original/item-00.md"
    assert archived.read_bytes() == original
    summary = next((directory / "archive/compacted").glob("item-00-*.md"))
    assert hashlib.sha256(original).hexdigest() in summary.read_text()
    text = pointer.read_text()
    assert "../reports/archive/original/item-00.md#anchor" in text
    assert "https://example.com/item-00.md" in text
    assert "../../../other/item-00.md" in text
    assert not compact(tmp_path, True)["archive"]


@pytest.mark.parametrize("size", [LIMIT, LIMIT + 1000, 200000])
def test_split_keeps_all_original_bytes(tmp_path, size):
    init(tmp_path)
    path = tmp_path / "memory/sessions/large.md"
    data = HOMOLOGATED + ("# Content é\r\n" + "x" * size).encode()
    path.write_bytes(data)
    result = compact(tmp_path, True)
    assert result["health"]["healthy"]
    archive = path.parent / "archive/original"
    assert next(archive.glob("large-*.md")).read_bytes() == data
    pieces = sorted((path.parent / "archive/compacted").glob("large-*-part-*.md"))
    assert b"".join(p.read_bytes() for p in pieces) == data
    assert path.stat().st_size < LIMIT
    assert not compact(tmp_path)["split"]


def test_current_and_chief_protected(tmp_path):
    directory = populate(tmp_path, "human-requests")
    first = directory / "item-00.md"
    first.rename(directory / "req-001.md")
    (directory / "CURRENT.md").write_text("Active req-001 and BATCH-003", encoding="utf-8")
    (tmp_path / "memory/ENGINEERING-MEMORY-CHIEF.md").write_text("x" * LIMIT)
    plan = compact(tmp_path, True)
    assert (directory / "req-001.md").exists()
    assert "memory/ENGINEERING-MEMORY-CHIEF.md" in plan["protected"]
    assert not plan["health"]["healthy"]


def test_collision_aborts_without_removing_source(tmp_path):
    directory = populate(tmp_path)
    destination = directory / "archive/original/item-00.md"
    destination.write_text("different archive", encoding="utf-8")
    for apply in (False, True):  # The simulation already announces it.
        with pytest.raises(ValueError, match="collision"):
            compact(tmp_path, apply)
    assert (directory / "item-00.md").exists()
    assert destination.read_text() == "different archive"


def test_healthy_memory_remains_identical(tmp_path):
    init(tmp_path)
    before = {p: p.read_bytes() for p in tmp_path.rglob("*.md")}
    result = compact(tmp_path, True)
    assert not result["archive"] and not result["split"]
    assert before == {p: p.read_bytes() for p in tmp_path.rglob("*.md")}


def test_approved_retention_preserves_pending_active_pointers_and_originals(tmp_path):
    directory = populate(tmp_path, "human-requests", 12, front=b"")
    for number in range(3):
        path = directory / f"item-{number:02}.md"
        path.write_bytes(b'---\nstatus: "HOMOLOGATED"\n---\n' + path.read_bytes())
    pending = directory / "item-03.md"
    pending.write_text('---\nstatus: "ready-for-review"\n---\n# Pending', encoding="utf-8")
    # A historical ID is not an active pointer. Test real req/batch names.
    first = directory / "item-00.md"
    original = first.read_bytes()
    first.rename(directory / "req-001.md")
    second = directory / "item-01.md"
    second.rename(directory / "req-002.md")
    (directory / "CURRENT.md").write_text("Active request: req-002\n\n## History\n\nreq-001\n", encoding="utf-8")
    plan = compact(tmp_path, approved_only=True)
    assert set(plan["archive"]) == {"memory/human-requests/req-001.md", "memory/human-requests/item-02.md"}
    result = compact(tmp_path, True, approved_only=True)
    assert result["health"]["healthy"] and pending.exists() and (directory / "req-002.md").exists()
    assert (directory / "archive/original/req-001.md").read_bytes() == original


def test_approved_checklist_retention_keeps_older_pending_sections(tmp_path):
    init(tmp_path)
    checklist = tmp_path / "memory/validation/VALIDATION-CHECKLIST.md"
    text = "# Validation\n\n" + "".join(f"## BATCH-{number:03}\n\n" +
        ("Lote HOMOLOGATED por Otávio.\n\n" if number == 5 else "- [ ] Homologação humana.\n\n") for number in range(1, 12))
    checklist.write_text(text, encoding="utf-8")
    compact(tmp_path, True, approved_only=True)
    result = checklist.read_text(encoding="utf-8")
    assert "## BATCH-001" in result and "## BATCH-005" not in result and "## BATCH-011" in result
    assert next((checklist.parent / "archive/original").glob("VALIDATION-CHECKLIST-*.md")).read_text(encoding="utf-8") == text


def test_retention_repairs_archive_narratives_without_rewriting_originals(tmp_path):
    directory = populate(tmp_path)
    narrative = directory / "archive/old.md"
    snapshot = directory / "archive/original/old.md"
    narrative.write_text("[old](../item-00.md)", encoding="utf-8")
    snapshot.write_text("[old](../../item-00.md)", encoding="utf-8")
    before = snapshot.read_bytes()
    compact(tmp_path, True)
    assert narrative.read_text() == "[old](original/item-00.md)"
    assert snapshot.read_bytes() == before
