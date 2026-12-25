"""REQ-153: an index of memory/raw/inbox read or written halfway must not cost a note."""

import os
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from mdd_hub import receipts, storage
from mdd_hub.evolution import Evolution

CLIENT = Path(__file__).resolve().parents[2] / "mdd-client/src"
HUB = Path(receipts.__file__).resolve().parents[1]
NAMES = [f"claude-{n}.json" for n in range(4)]
CHANGE = "codex-aaaaaaaaaaaa.json"
NOTES = "\n## Decisões\n\n- lido ação ✅\n- segundo\n"


def listing(names) -> str:
    return "# Review inbox\n\n" + "".join(f"- [{name[:-5]}]({name})\n" for name in sorted(names))


FULL = (listing(NAMES) + NOTES).encode()
NEW = (listing([*NAMES, CHANGE]) + NOTES).encode()


@pytest.fixture
def index(tmp_path):
    folder = tmp_path / "memory/raw/inbox"
    folder.mkdir(parents=True)
    for name in NAMES:
        (folder / name).write_text("{}", encoding="utf-8")
    (folder / "index.md").write_bytes(FULL)
    return folder / "index.md"


def pauses(monkeypatch, module, actions=()):
    """Instead of waiting, each pause runs the next action; an endless wait fails."""
    seen, actions = [], iter(actions)

    def sleep(seconds):
        seen.append(seconds)
        assert len(seen) < 10_000, "waiting without a limit"
        action = next(actions, None)
        if action:
            action()

    monkeypatch.setattr(module, "time", SimpleNamespace(sleep=sleep))
    return seen


CUTS = {
    "title": "# Review in",
    "entry": listing(NAMES[:2]) + "- [claude-2](cla",
    "list between two entries": listing(NAMES[:3]),
    "note": listing(NAMES) + "\n## Decisões\n\n- lido aç",
    "table without its rule": listing(NAMES) + f"\nMine.\n\n{receipts.TABLE[0]}\n",
    "region without its end": listing(NAMES) + f"\n{receipts.START}\n" + "\n".join(receipts.TABLE) + "\n",
    "front matter": "---\nid: x\n",
    "generic title": "# Index — inbox\n\n",
    "code that does not close": listing(NAMES) + "\n```\ncode\n",
    "comment that does not close": listing(NAMES) + "\n<!-- remark\nmore\n",
    "front matter alone": "---\nid: x\n---\n",
    "middle of a character": (listing(NAMES) + "\nRevisã").encode()[:-1],
}


@pytest.mark.parametrize("cut", CUTS)
def test_half_written_index_is_read_again(tmp_path, index, change, monkeypatch, caplog, cut):
    text = CUTS[cut]
    index.write_bytes(text if isinstance(text, bytes) else text.encode())
    seen = pauses(monkeypatch, receipts, [None, None, lambda: index.write_bytes(FULL)])
    Evolution(tmp_path).handle(change)
    assert index.read_bytes() == NEW and seen == [receipts.PAUSE] * 4 and not caplog.text
    assert not list(index.parent.glob(".mdd-*")) and not (tmp_path / "memory/.mdd.lock").exists()


@pytest.mark.parametrize("cut", CUTS)
def test_index_that_stays_half_written_is_rebuilt_aloud(tmp_path, index, change, monkeypatch, caplog, cut):
    text = CUTS[cut]
    index.write_bytes(text if isinstance(text, bytes) else text.encode())
    seen = pauses(monkeypatch, receipts)
    if isinstance(text, bytes):
        with pytest.raises(RuntimeError, match="Receipt kept .* not UTF-8 and was left untouched"):
            Evolution(tmp_path).handle(change)
        assert index.read_bytes() == text and (index.parent / CHANGE).is_file()
        return
    Evolution(tmp_path).handle(change)
    result = index.read_text(encoding="utf-8")
    assert all(result.count(f"({name})") == 1 for name in [*NAMES, CHANGE])
    assert len(seen) - receipts.GRACE in (0, 1) and caplog.text.count("may be incomplete") == 1
    assert ("was left out" in caplog.text) == (cut in ("title", "entry"))
    assert "# Review in\n" not in result and not result.endswith("(cla") and ("- lido aç" in result) == (cut == "note")


def test_receipts_that_leave_are_not_a_cut(tmp_path, index, monkeypatch, caplog):
    index.write_text(listing(NAMES), encoding="utf-8", newline="\n")
    for name in NAMES[2:]:
        (index.parent / name).unlink()
    seen = pauses(monkeypatch, receipts)
    receipts.update(tmp_path, index.parent)
    assert index.read_text(encoding="utf-8") == listing(NAMES[:2]) and seen == [] and not caplog.text


@pytest.mark.parametrize("space", ["\u00a0", "\x0c", "\u2028"])
def test_index_with_only_invisible_characters_is_empty(tmp_path, index, change, monkeypatch, caplog, space):
    index.write_bytes(f"{space}\n".encode())
    pauses(monkeypatch, receipts, [None, None, lambda: index.write_bytes(FULL)])
    Evolution(tmp_path).handle(change)
    assert index.read_bytes() == NEW and not caplog.text
    index.write_bytes(f"{space}\n".encode())
    pauses(monkeypatch, receipts)
    Evolution(tmp_path).handle(change)
    assert "stayed empty and was rebuilt" in caplog.text


def test_index_that_never_stops_changing_is_an_error_without_loss(tmp_path, index, change, monkeypatch):
    index.write_bytes(FULL[:30])
    grow = [lambda n=n: index.write_bytes(FULL + b"x" * n) for n in range(1, 2000)]
    seen = pauses(monkeypatch, receipts, grow)
    with pytest.raises(RuntimeError, match="Receipt kept .* busy or kept changing: incomplete or still being saved"):
        Evolution(tmp_path).handle(change)
    assert len(seen) == receipts.ATTEMPTS - 1 and index.read_bytes() == FULL + b"x" * len(seen)


@pytest.mark.parametrize("last", ["- ", "- [c"])
def test_beginning_of_a_note_is_kept(tmp_path, index, change, monkeypatch, caplog, last):
    index.write_bytes((listing(NAMES) + "\n" + last).encode())
    pauses(monkeypatch, receipts)
    Evolution(tmp_path).handle(change)
    assert index.read_text(encoding="utf-8").endswith("\n" + last)
    assert "may be incomplete" in caplog.text and "left out" not in caplog.text


@pytest.mark.parametrize("text", [
    listing(NAMES) + f"\n```\n{receipts.START}\n```\n", "---\n\n" + listing(NAMES) + "\nMine.\n"])
def test_whole_index_is_not_taken_for_a_cut(tmp_path, index, change, monkeypatch, caplog, text):
    index.write_bytes(text.encode())
    seen = pauses(monkeypatch, receipts)
    Evolution(tmp_path).handle(change)
    assert seen == [] and f"({CHANGE})" in index.read_text(encoding="utf-8") and not caplog.text


@pytest.mark.parametrize("count", [2, 3])
def test_title_alone_is_a_cut_from_three_receipts(tmp_path, index, monkeypatch, count):
    for name in NAMES[count:]:
        (index.parent / name).unlink()
    index.write_bytes(b"# Review inbox\n\n")
    seen = pauses(monkeypatch, receipts)
    receipts.update(tmp_path, index.parent)
    assert index.read_text(encoding="utf-8") == listing(NAMES[:count]) and bool(seen) == (count == 3)


def test_our_own_shorter_text_is_not_a_cut(tmp_path, index, monkeypatch, caplog):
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
    seen = pauses(monkeypatch, receipts)
    receipts.update(tmp_path, index.parent)
    assert index.read_text(encoding="utf-8") == listing([*NAMES[:-1], "new.json"])
    assert done and seen == [] and not caplog.text


def test_change_while_the_replacement_is_denied_is_kept(tmp_path, monkeypatch):
    target = tmp_path / "state.json"
    target.write_bytes(b"before")
    pauses(monkeypatch, storage, [lambda: target.write_bytes(b"theirs")])

    def busy(source, destination):
        raise PermissionError("held")

    monkeypatch.setattr(storage.os, "replace", busy)
    with pytest.raises(storage.Changed):
        storage.store(tmp_path, target, "after", lambda: target.read_bytes() == b"before")
    assert target.read_bytes() == b"theirs" and [path.name for path in tmp_path.iterdir()] == ["state.json"]


def test_lock_of_the_client_is_waited_for_without_writing(tmp_path, index, change, monkeypatch):
    lock = tmp_path / "memory/.mdd.lock"
    lock.write_text("1")
    read, readings = receipts._read, []
    monkeypatch.setattr(receipts, "_read", lambda path: (readings.append(lock.stat().st_size), read(path))[1])
    seen = pauses(monkeypatch, receipts, [None] * 200 + [lock.unlink])
    Evolution(tmp_path).handle(change)
    assert index.read_bytes() == NEW and seen == [receipts.TURN] * 201
    assert readings and set(readings) == {0} and not lock.exists()  # Every reading was made under its own lock.


def test_lock_that_is_never_released_is_an_error_without_loss(tmp_path, index, change, monkeypatch):
    lock = tmp_path / "memory/.mdd.lock"
    lock.write_text("1")
    seen = pauses(monkeypatch, receipts)
    with pytest.raises(RuntimeError, match=r"Receipt kept .* Another mdd operation is active; it owns .*\.mdd\.lock"):
        Evolution(tmp_path).handle(change)
    assert index.read_bytes() == FULL and (index.parent / CHANGE).is_file()
    assert len(seen) == receipts.WAITS - 1 and lock.read_text() == "1"


@pytest.mark.parametrize("held", [3, None])
def test_replacement_denied_by_windows(tmp_path, monkeypatch, held):
    target, denied, replace = tmp_path / "state.json", [], os.replace
    target.write_bytes(b"before")
    seen = pauses(monkeypatch, storage)

    def busy(source, destination):
        if len(denied) == held:
            return replace(source, destination)
        denied.append(1)
        raise PermissionError("held")

    monkeypatch.setattr(storage.os, "replace", busy)
    if held:
        storage.store(tmp_path, target, "after")
        assert target.read_bytes() == b"after" and len(seen) == held
    else:
        with pytest.raises(PermissionError, match="state.json is held by another program and was left as it was: held"):
            storage.store(tmp_path, target, "after")
        assert target.read_bytes() == b"before" and len(denied) == storage.TRIES
    assert [path.name for path in tmp_path.iterdir()] == ["state.json"]


def test_file_resolved_while_it_is_replaced_stays_inside_the_root(tmp_path, monkeypatch):
    """Windows answers with the deleted copy, outside of the project."""
    resolve, target = Path.resolve, tmp_path / "index.md"
    deleted = Path("//?/D:/$Extend/$Deleted/0003" if os.name == "nt" else "/deleted/0003")
    monkeypatch.setattr(Path, "resolve", lambda path, strict=False: deleted if path == target else resolve(path, strict))
    assert storage.safe(tmp_path, target) == target


PRODUCER = """
import sys
from pathlib import Path
from mdd_hub.evolution import Evolution
for n in range(12):
    Evolution(Path(sys.argv[1])).handle({"source": f"race-{n}", "digest": f"{n:064x}"})
"""
CONSUMER = """
import sys
from pathlib import Path
from mdd_client.core import indexer
for n in range(12):
    indexer.index(Path(sys.argv[1]), "memory/raw/inbox")
"""
# Saves in place and in parts, without any lock, and stops in the middle of a note.
EDITOR = """
import sys, time
from pathlib import Path
index = Path(sys.argv[1]) / "memory/raw/inbox/index.md"
def insist(call):
    for left in reversed(range(1000)):
        try:
            return call()
        except PermissionError:
            if not left:
                raise
            time.sleep(0.005)
for n in range(12):
    text = insist(index.read_bytes)
    with insist(lambda: open(index, "wb", buffering=0)) as stream:
        stream.write(text[:-5])
        time.sleep(0.03)
        stream.write(text[-5:])
"""


def test_three_programs_at_once_lose_no_note(tmp_path, index):
    if not (CLIENT / "mdd_client").is_dir():
        pytest.skip("mdd-client source unavailable")
    env = {**os.environ, "PYTHONPATH": os.pathsep.join([str(HUB), str(CLIENT), os.environ.get("PYTHONPATH", "")])}
    running = [subprocess.Popen([sys.executable, "-c", code, str(tmp_path)], env=env, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, text=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
               for code in (PRODUCER, CONSUMER, CONSUMER, EDITOR)]
    try:
        outputs = [process.communicate(timeout=120)[0] for process in running]
    finally:
        for process in running:
            process.kill()
    assert [process.returncode for process in running] == [0] * 4, "\n".join(outputs)
    receipts.update(tmp_path, index.parent)  # The editor may have saved an older list last.
    names = [path.name for path in index.parent.glob("*.json")]
    assert len(names) == 16 and index.read_bytes() == (listing(names) + NOTES).encode()
    assert not list(index.parent.glob(".mdd-*")) and not (tmp_path / "memory/.mdd.lock").exists()
