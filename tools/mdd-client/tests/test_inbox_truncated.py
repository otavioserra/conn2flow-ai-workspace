"""REQ-153: an index of memory/raw/inbox read or written halfway must not cost a note."""

import importlib
import inspect
import os
import random
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from mdd_client import memory, storage
from mdd_client.core import indexer, receipts

HUB = Path(__file__).resolve().parents[2] / "mdd-hub/src"
NAMES = [f"codex-{n}.json" for n in range(4)]
NOTES = "\n## Decisões\n\n- lido ação ✅\n- segundo\n"
START, END, HEAD = receipts.START, receipts.END, "\n".join(receipts.TABLE) + "\n"


def listing(names) -> str:
    return "# Review inbox\n\n" + "".join(f"- [{name[:-5]}]({name})\n" for name in sorted(names))


FULL = (listing(NAMES) + NOTES).encode()
NEW = (listing([*NAMES, "new.json"]) + NOTES).encode()


@pytest.fixture
def repo(tmp_path):
    root = tmp_path / "project"
    folder = root / "memory/raw/inbox"
    folder.mkdir(parents=True)
    for name in NAMES:
        (folder / name).write_text("{}", encoding="utf-8")
    (folder / "index.md").write_bytes(FULL)
    return root


@pytest.fixture
def index(repo):
    return repo / "memory/raw/inbox/index.md"


def pauses(monkeypatch, module, index, frames=()):
    """Instead of waiting, each pause writes the next content of the index; an endless wait fails."""
    seen, frames = [], iter(frames)

    def sleep(seconds):
        seen.append(seconds)
        assert len(seen) < 1000, "waiting without a limit"
        frame = next(frames, None)
        if frame is not None:
            index.write_bytes(frame)

    monkeypatch.setattr(module, "time", SimpleNamespace(sleep=sleep))
    return seen


def run(repo, route="index"):
    if route == "meta":
        (repo / "memory/raw/inbox/note.md").write_text("# Note\n", encoding="utf-8")
        indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
    elif route == "update_index":
        memory.update_index(repo, repo / "memory/raw/inbox")
    else:
        indexer.index(repo, "memory/raw/inbox")


def clean(index) -> bool:
    return not list(index.parent.glob(".mdd-*")) and not (index.parents[2] / ".mdd.lock").exists()


def test_index_cut_anywhere_with_the_same_receipts(repo, index, monkeypatch):
    written = []
    for cut in range(1, len(FULL)):
        index.write_bytes(FULL[:cut])
        pauses(monkeypatch, indexer, index, [None, FULL])
        run(repo)
        if index.read_bytes() not in (FULL[:cut], FULL):  # Untouched, the other program can still finish it.
            written.append(FULL[:cut])
    # Known limit: exactly one entry missing is also what the arrival of a receipt looks like.
    assert written == [listing(NAMES[:-1]).encode()]


def test_index_cut_anywhere_with_a_new_receipt(repo, index, monkeypatch, capsys):
    (index.parent / "new.json").write_text("{}", encoding="utf-8")
    lost = []
    for cut in range(1, len(FULL)):
        index.write_bytes(FULL[:cut])
        pauses(monkeypatch, indexer, index, [None, FULL])
        run(repo)
        if index.read_bytes() != NEW:
            lost.append(FULL[:cut])
    # Known limit: a cut exactly between two lines, with the old list complete, is a valid index.
    whole = [FULL[:n + 1] for n in range(len(FULL) - 1) if FULL[n:n + 1] == b"\n"]
    assert lost == [text for text in whole if text.startswith(listing(NAMES).encode())]
    assert capsys.readouterr().err == "" and clean(index)


CUTS = {
    "title": "# Review in",
    "only the title": "# Review inbox\n\n",
    "entry": listing(NAMES[:2]) + "- [codex-2](cod",
    "list between two entries": listing(NAMES[:3]),
    "note": listing(NAMES) + "\n## Decisões\n\n- lido aç",
    "table without its rule": listing(NAMES) + f"\nMine.\n\n{receipts.TABLE[0]}\n",
    "row": listing(NAMES) + f"\n{HEAD}| x | x | See so",
    "region without its end": listing(NAMES) + f"\n{START}\n{HEAD}| x | x | See source | [source](<x.json>) | indexed |\n",
    "front matter": "---\nid: x\ntitle: y\n",
    "generic title": "# Index — inbox\n\n",
    "code that does not close": listing(NAMES) + "\n```\ncode\n",
    "comment that does not close": listing(NAMES) + "\n<!-- remark\nmore\n",
    "front matter alone": "---\nid: x\n---\n",
    "middle of a character": (listing(NAMES) + "\nRevisã").encode()[:-1],
}


@pytest.mark.parametrize("route", ["index", "update_index", "meta"])
@pytest.mark.parametrize("cut", CUTS)
def test_half_written_index_is_read_again(repo, index, monkeypatch, capsys, route, cut):
    (index.parent / "new.json").write_text("{}", encoding="utf-8")
    text = CUTS[cut]
    index.write_bytes(text if isinstance(text, bytes) else text.encode())
    seen = pauses(monkeypatch, indexer, index, [None, None, FULL])
    run(repo, route)
    assert index.read_bytes() == NEW and len(seen) == 4 and clean(index)
    assert capsys.readouterr().err == ""


@pytest.mark.parametrize("cut", CUTS)
def test_index_that_stays_half_written_is_rebuilt_aloud(repo, index, monkeypatch, capsys, cut):
    (index.parent / "new.json").write_text("{}", encoding="utf-8")
    text = CUTS[cut]
    index.write_bytes(text if isinstance(text, bytes) else text.encode())
    seen = pauses(monkeypatch, indexer, index)
    if isinstance(text, bytes):
        with pytest.raises(ValueError, match="not UTF-8 and was left untouched"):
            run(repo)
        assert index.read_bytes() == text and len(seen) == receipts.GRACE and clean(index)
        return
    run(repo)
    result = index.read_text(encoding="utf-8")
    assert all(result.count(f"({name})") == 1 for name in [*NAMES, "new.json"])
    assert len(seen) - receipts.GRACE in (0, 1) and (err := capsys.readouterr().err).count("may be incomplete") == 1
    assert ("was left out" in err) == (cut in ("title", "entry"))
    lines = result.split("\n")
    for line in text.split("\n")[:-1]:  # Whatever had been written by hand is still there.
        assert line in lines or line.startswith(("|", "# Index"))
    assert ("# Review in" in lines, "- [codex-2](cod" in lines) == (False, False)  # The folder gave these back.
    assert ("- lido aç" in lines) == (cut == "note") and clean(index)


def test_index_cut_between_the_reading_and_the_replacement(repo, index, monkeypatch, capsys):
    """Even between two lines: an earlier reading had more."""
    (index.parent / "new.json").write_text("{}", encoding="utf-8")
    fsync, cut = os.fsync, []

    def staged(descriptor):
        fsync(descriptor)
        if not cut:
            cut.append(1)
            index.write_bytes(FULL.removesuffix(b"- segundo\n"))

    monkeypatch.setattr(storage.os, "fsync", staged)
    pauses(monkeypatch, indexer, index, [None, None, FULL + b"- terceiro\n"])
    run(repo)
    assert index.read_bytes() == NEW + b"- terceiro\n" and capsys.readouterr().err == ""


@pytest.mark.parametrize("left", [1, 2, 4])
def test_receipts_that_leave_are_not_a_cut(repo, index, monkeypatch, capsys, left):
    for notes in ("", NOTES):
        for name in NAMES:
            (index.parent / name).write_text("{}", encoding="utf-8")
        index.write_bytes((listing(NAMES) + notes).encode())
        for name in NAMES[-left:]:
            (index.parent / name).unlink()
        seen = pauses(monkeypatch, indexer, index)
        run(repo)
        kept = listing(NAMES[:-left]) + ("\n" if left == 4 and not notes else "")
        assert index.read_text(encoding="utf-8").split() == (kept + notes).split()
        assert seen == [] and capsys.readouterr().err == ""


LEGIT = {
    "marker quoted in code": listing(NAMES) + f"\n```\n{START}\n```\n",
    "rule on top": "---\n\n" + listing(NAMES) + "\nMine.\n",
    "address below a rule": "---\nhttps://example.com\n\n" + listing(NAMES) + "\nMine.\n",
}


@pytest.mark.parametrize("text", LEGIT)
def test_whole_index_is_not_taken_for_a_cut(repo, index, monkeypatch, capsys, text):
    index.write_bytes(LEGIT[text].encode())
    (index.parent / "new.json").write_text("{}", encoding="utf-8")
    seen = pauses(monkeypatch, indexer, index)
    run(repo)
    assert seen == [] and "(new.json)" in index.read_text(encoding="utf-8") and capsys.readouterr().err == ""


def test_blank_line_below_a_full_list_is_left_alone(repo, index, monkeypatch, capsys):
    text = (listing(NAMES) + "\n").encode()
    index.write_bytes(text)
    seen = pauses(monkeypatch, indexer, index)
    run(repo)
    assert seen == [] and index.read_bytes() == text and capsys.readouterr().err == ""


@pytest.mark.parametrize("space", ["\u00a0", "\x0c", "\u2028", "\ufeff\u00a0\r"])
def test_index_with_only_invisible_characters_is_empty(repo, index, monkeypatch, capsys, space):
    index.write_bytes(f"{space}\n".encode())
    seen = pauses(monkeypatch, indexer, index, [None, None, FULL])
    run(repo)
    assert index.read_bytes() == FULL and len(seen) == 4 and capsys.readouterr().err == ""
    index.write_bytes(f"{space}\n".encode())
    pauses(monkeypatch, indexer, index)
    run(repo)
    assert "stayed empty and was rebuilt" in capsys.readouterr().err
    index.write_bytes(f"---\nid: x\n---\n{space}\n".encode())
    pauses(monkeypatch, indexer, index)
    run(repo)
    assert all(f"({name})" in index.read_text(encoding="utf-8") for name in NAMES)


@pytest.mark.parametrize("last", ["- ", "- [c", "- [codex-2", "# "])
def test_beginning_of_a_note_is_kept(repo, index, monkeypatch, capsys, last):
    (index.parent / "new.json").write_text("{}", encoding="utf-8")
    index.write_bytes((listing(NAMES) + "\n" + last if last != "# " else last).encode())
    pauses(monkeypatch, indexer, index)
    run(repo)
    assert index.read_text(encoding="utf-8").endswith("\n" + last) and "left out" not in capsys.readouterr().err


@pytest.mark.parametrize("count", [2, 3])
def test_title_alone_is_a_cut_from_three_receipts(repo, index, monkeypatch, count):
    for name in NAMES[count:]:
        (index.parent / name).unlink()
    index.write_bytes(b"# Review inbox\n\n")
    seen = pauses(monkeypatch, indexer, index)
    run(repo)
    assert index.read_text(encoding="utf-8") == listing(NAMES[:count]) and bool(seen) == (count == 3)


def test_our_own_shorter_text_is_not_a_cut(repo, index, monkeypatch, capsys):
    """The last receipt left, so what was written is the beginning of what had been read."""
    index.write_bytes(listing(NAMES).encode())
    (index.parent / NAMES[-1]).unlink()
    replace, done = os.replace, []

    def followed(source, target):
        replace(source, target)
        if not done:
            done.append(1)
            (index.parent / "new.json").write_text("{}", encoding="utf-8")

    monkeypatch.setattr(storage.os, "replace", followed)
    seen = pauses(monkeypatch, indexer, index)
    run(repo)
    assert index.read_text(encoding="utf-8") == listing([*NAMES[:-1], "new.json"])
    assert done and seen == [] and capsys.readouterr().err == ""


def test_note_without_final_line_break_costs_nothing_until_a_receipt_arrives(repo, index, monkeypatch, capsys):
    index.write_bytes(FULL.removesuffix(b"\n"))
    seen = pauses(monkeypatch, indexer, index)
    run(repo)
    assert seen == [] and index.read_bytes() == FULL.removesuffix(b"\n")
    (index.parent / "new.json").write_text("{}", encoding="utf-8")
    run(repo)
    assert index.read_bytes() == NEW.removesuffix(b"\n") and capsys.readouterr().err.count("ignore this warning") == 1


def test_metadata_of_a_half_written_index_waits_and_then_warns(repo, index, monkeypatch, capsys):
    index.write_bytes(FULL[:60])
    pauses(monkeypatch, indexer, index, [None, FULL])
    indexer.set_metadata(repo, "memory/raw/inbox/index.md", {"status": "READ"})
    assert index.read_bytes().endswith(b"\n---\n" + FULL) and capsys.readouterr().err == ""
    index.write_bytes(FULL[:-3])
    pauses(monkeypatch, indexer, index)
    indexer.set_metadata(repo, "memory/raw/inbox/index.md", {"status": "READ"})
    assert index.read_bytes().endswith(b"\n---\n" + FULL[:-3]) and "may be incomplete" in capsys.readouterr().err


def test_compact_does_not_repair_the_links_of_half_an_index(repo, index, monkeypatch):
    memory.init(repo)
    for n in range(12):
        (repo / f"memory/reports/rep-{n:02}.md").write_text(
            f"---\nid: REP-{n:02}\ntitle: R\nstatus: HOMOLOGATED\ndate: 2026-01-01\n---\n# R\n", encoding="utf-8")
    link = "\nSee [the report](../../reports/rep-00.md).\n"
    index.write_bytes(FULL + b"- x")  # The list matches the folder: only the link says that something is missing.
    pauses(monkeypatch, indexer, index, [None, FULL + link.encode()])
    memory.compact(repo, apply=True)
    assert index.read_bytes() == FULL + link.replace("rep-00", "archive/original/rep-00").encode()


def test_hub_answers_the_same_to_every_cut(repo, index, monkeypatch, capsys, caplog):
    if not (HUB / "mdd_hub/receipts.py").is_file():
        pytest.skip("mdd-hub source unavailable")
    monkeypatch.syspath_prepend(str(HUB))
    twin = importlib.import_module("mdd_hub.receipts")
    assert receipts.PARTIAL == twin.PARTIAL
    for name in ("incomplete", "mend", "doubt", "blank", "Settling"):
        assert inspect.getsource(getattr(receipts, name)) == inspect.getsource(getattr(twin, name))
    for module in (receipts, twin):
        monkeypatch.setattr(module, "GRACE", 3)
        monkeypatch.setattr(module, "ATTEMPTS", 12)
    source, seen = random.Random(153), set()
    (index.parent / "new.json").write_text("{}", encoding="utf-8")
    texts = [FULL, *(text if isinstance(text, bytes) else text.encode() for text in CUTS.values())]
    for _ in range(150):
        frames = [source.choice([None, None, b"", FULL, source.choice(texts), FULL[:source.randrange(len(FULL))]])
                  for _ in range(source.randint(0, 12))]
        first, results = source.choice([FULL[:source.randrange(1, len(FULL))], source.choice(texts)]), []
        for module, call in ((indexer, lambda: run(repo)), (twin, lambda: twin.update(repo, index.parent))):
            index.write_bytes(first)
            caplog.clear()
            with monkeypatch.context() as patch:
                waited = pauses(patch, module, index, frames)
                try:
                    call()
                    error = ""
                except ValueError as exc:
                    error = str(exc)
            messages = capsys.readouterr().err + caplog.text
            changing = "kept changing" in error + messages
            results.append((changing, "UTF-8" in error, messages.count("may be incomplete"), len(waited), index.read_bytes()))
        assert results[0] == results[1], (first, frames)
        seen.add(results[0][:3])
    assert {(False, False, 0), (False, False, 1), (False, True, 0), (True, False, 0)} <= seen
    for name in [n for n in sys.modules if n.split(".")[0] == "mdd_hub"]:
        monkeypatch.delitem(sys.modules, name, raising=False)


@pytest.mark.parametrize("held", [3, None])
def test_replacement_denied_by_windows(tmp_path, monkeypatch, held):
    target, denied, asked = tmp_path / "state.json", [], []
    target.write_bytes(b"before")
    waited, replace = pauses(monkeypatch, storage, target), os.replace

    def busy(source, destination):
        if len(denied) == held:
            return replace(source, destination)
        denied.append(1)
        raise PermissionError("held")

    monkeypatch.setattr(storage.os, "replace", busy)
    if held:
        storage.write(tmp_path, target, "after", lambda: not asked.append(1))
        assert target.read_bytes() == b"after" and len(asked) == held + 1 and len(waited) == held
    else:
        with pytest.raises(PermissionError, match="state.json is held by another program and was left as it was: held"):
            storage.write(tmp_path, target, "after")
        assert target.read_bytes() == b"before" and len(denied) == storage.TRIES == len(waited) + 1
    assert [path.name for path in tmp_path.iterdir()] == ["state.json"]


def test_change_while_the_replacement_is_denied_is_kept(tmp_path, monkeypatch):
    target = tmp_path / "state.json"
    target.write_bytes(b"before")
    pauses(monkeypatch, storage, target, [b"theirs"])

    def busy(source, destination):
        raise PermissionError("held")

    monkeypatch.setattr(storage.os, "replace", busy)
    with pytest.raises(storage.Changed):
        storage.write(tmp_path, target, "after", lambda: target.read_bytes() == b"before")
    assert target.read_bytes() == b"theirs" and [path.name for path in tmp_path.iterdir()] == ["state.json"]


def test_lock_is_waited_for_and_then_refused(tmp_path, monkeypatch):
    path = tmp_path / "memory/.mdd.lock"
    path.parent.mkdir()
    path.write_text("1")
    waited = pauses(monkeypatch, storage, path)
    with pytest.raises(ValueError, match="Another MDD mutation owns"), storage.lock(tmp_path):
        raise AssertionError("entered")
    assert len(waited) == storage.WAITS - 1 and path.read_text() == "1"
    released = []
    monkeypatch.setattr(storage, "time", SimpleNamespace(sleep=lambda seconds: (released.append(1), path.unlink())))
    with storage.lock(tmp_path):
        assert released == [1] and path.read_text() == str(os.getpid())
    assert not path.exists()


@pytest.mark.parametrize("held", [2, None])
def test_lock_name_still_being_deleted_by_windows(tmp_path, monkeypatch, held):
    opened, denied = os.open, []

    def busy(path, *args):
        if str(path).endswith(".mdd.lock") and len(denied) != held:
            denied.append(1)
            raise PermissionError("being deleted")
        return opened(path, *args)

    waited = pauses(monkeypatch, storage, tmp_path)
    monkeypatch.setattr(storage.os, "open", busy)
    if held:
        with storage.lock(tmp_path):
            assert len(waited) == held
    else:
        with pytest.raises(PermissionError, match="being deleted"), storage.lock(tmp_path):
            raise AssertionError("entered")
        assert len(denied) == storage.WAITS


def test_file_resolved_while_it_is_replaced_stays_inside_the_project(tmp_path, monkeypatch):
    """Windows answers with the deleted copy, outside of the project."""
    resolve, target = Path.resolve, tmp_path / "index.md"
    deleted = Path("//?/D:/$Extend/$Deleted/0003" if os.name == "nt" else "/deleted/0003")
    monkeypatch.setattr(Path, "resolve", lambda path, strict=False: deleted if path == target else resolve(path, strict))
    assert storage.contained(tmp_path, target) == target
    with pytest.raises(ValueError, match="escapes project"):
        storage.contained(tmp_path, tmp_path / "../index.md")
