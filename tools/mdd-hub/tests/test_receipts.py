"""REQ-127: queuing a receipt must keep what people wrote in memory/raw/inbox/index.md."""

import asyncio
import hashlib
import importlib.util
import json
import os
import random
import subprocess
import sys
import threading
from pathlib import Path

import httpx
import pytest
from mdd_hub import receipts, storage
from mdd_hub.evolution import Evolution
from mdd_hub.sources import Source
from mdd_hub.watcher import Watcher

CLIENT = Path(__file__).resolve().parents[2] / "mdd-client/src"
HUB = Path(receipts.__file__).resolve().parents[1]
NEW = "- [codex-aaaaaaaaaaaa](codex-aaaaaaaaaaaa.json)"
OLD = "- [antigravity-0123456789ab](antigravity-0123456789ab.json)"
GONE = "- [gone-0123456789ab](gone-0123456789ab.json)\n"
TABLE = "| ID | Title | Executive summary | Relative link | Status |\n| --- | --- | --- | --- | --- |\n"
REGION = f"<!-- mdd:index:start -->\n{TABLE}| x | x | See source | [source](<x.json>) | indexed |\n<!-- mdd:index:end -->\n"


@pytest.fixture
def inbox(tmp_path):
    folder = tmp_path / "memory/raw/inbox"
    folder.mkdir(parents=True)
    (folder / "antigravity-0123456789ab.json").write_bytes(b'{"status": "reviewed",  "kept": "as is"}\r\n')
    return folder


def digests(folder: Path) -> dict[str, str]:
    return {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in folder.glob("*.json")}


def write(folder: Path, text: str) -> None:
    (folder / "index.md").write_bytes(text.encode("utf-8"))


def read(folder: Path) -> str:
    return (folder / "index.md").read_bytes().decode("utf-8")


NOTES = {
    "plain text": "\nHandled on 20/12: nothing to do.\n",
    "links": f"\nSee [the report](../../reports/REP-1.md) and [docs](https://example.com/a.json).\n\n{GONE}",
    "unicode": "\nRevisão concluída — ação nº 3 ✅ 日本語 e\u0301\n",
    "section": f"\n## Decisões\n\n- [ ] ler amanhã\n{GONE}",
    "item": f"- https://example.com first\n{GONE}",
    "nested remark": GONE + "  - decided on 20/12\n",
    "nested remark after a blank line": GONE + "\n    decided on 20/12\n",
    "code": f"\n```md\n# Review inbox\n{GONE}```\n",
    "comment": f"\n<!--\n{GONE}-->\n",
    "without final newline": "\nlast words",
}


@pytest.mark.parametrize("note", NOTES)
@pytest.mark.parametrize("newline", ["\n", "\r\n"])
@pytest.mark.parametrize("bom", ["", "\ufeff"])
def test_new_receipt_keeps_handwritten_content(tmp_path, inbox, change, note, newline, bom):
    mine, before = NOTES[note].replace("\n", newline), digests(inbox)
    head = f"{bom}# Review inbox{newline * 2}{OLD}{newline}"
    write(inbox, head + mine)
    Evolution(tmp_path).handle(change)
    assert read(inbox) == head + NEW + newline + mine
    after = digests(inbox)
    assert after.pop("codex-aaaaaaaaaaaa.json") and after == before
    written = (inbox / "index.md").read_bytes()
    Evolution(tmp_path).handle(change)
    assert (inbox / "index.md").read_bytes() == written


LIST = f"# Review inbox\n\n{OLD}\n{NEW}\n"
STATES = {
    "absent": (None, LIST),
    "zero bytes": ("", LIST),
    "empty list": ("# Review inbox\n\n\n", LIST),
    "receipt that left": (f"# Review inbox\n\n{OLD}\n{GONE}", LIST),
    "table of the old Client": (f"# Index — inbox\n\n{TABLE}", LIST),
    "region of the old Client": (f"# Review inbox\n\n{OLD}\n\n{REGION}", LIST),
    "region and a note": (f"# Review inbox\n\n{OLD}\n\n{REGION}\nMine.\n", LIST + "\n\nMine.\n"),
    "no title": ("Only my note.\n", LIST + "\nOnly my note.\n"),
    "another title": ("# Mine\n\nText.\n", LIST + "\n# Mine\n\nText.\n"),
    "front matter": ("---\nowner: x\n---\n# Review inbox\n\nMine.\n", f"---\nowner: x\n---\n{LIST}\nMine.\n"),
}


@pytest.mark.parametrize("state", STATES)
def test_absent_empty_and_damaged_indexes(tmp_path, inbox, change, state):
    current, expected = STATES[state]
    if current is not None:
        write(inbox, current)
    Evolution(tmp_path).handle(change)
    assert read(inbox) == expected
    Evolution(tmp_path).handle(change)
    assert read(inbox) == expected


def test_first_receipt_creates_the_folder(tmp_path, change):
    Evolution(tmp_path).handle(change)
    assert read(tmp_path / "memory/raw/inbox") == f"# Review inbox\n\n{NEW}\n"


def test_index_in_another_encoding_is_refused_and_the_receipt_waits(tmp_path, inbox):
    body, damaged = ["Documentation version one --old"], b"# Review inbox\r\n\r\nRevis\xe3o\r\n"
    source = (Source("codex", "https://example.com/docs"),)
    transport = httpx.MockTransport(lambda request: httpx.Response(200, text=body[0]))
    watcher = Watcher(tmp_path, Evolution(tmp_path), source, transport)
    asyncio.run(watcher.cycle())
    checkpoint = tmp_path / "memory/raw/archive/watcher-state/codex.json"
    state = checkpoint.read_bytes()
    (inbox / "index.md").write_bytes(damaged)
    body[0] = "Documentation version two --new"
    for _ in range(2):
        error = asyncio.run(watcher.cycle())["errors"]["codex"]
        assert "not UTF-8" in error and "Receipt kept" in error
        assert (inbox / "index.md").read_bytes() == damaged and checkpoint.read_bytes() == state
    queued = digests(inbox)
    assert len(queued) == 2
    write(inbox, damaged.decode("latin-1"))
    result = asyncio.run(watcher.cycle())
    assert result["errors"] == {} and result["changes"] == 1
    assert digests(inbox) == queued and "Revisão\r\n" in read(inbox) and all(name in read(inbox) for name in queued)
    assert not list(inbox.glob(".mdd-*"))


def test_reprocessing_keeps_the_first_receipt(tmp_path, inbox, change, caplog):
    path = Path(Evolution(tmp_path).handle(change)["queued"])
    reviewed = json.loads(path.read_text(encoding="utf-8")) | {"status": "reviewed", "note": "lido"}
    path.write_text(json.dumps(reviewed), encoding="utf-8-sig")
    before = digests(inbox)
    Evolution(tmp_path).handle({**change, "detected_at": "2030-01-01T00:00:00+00:00"})
    assert digests(inbox) == before and caplog.text.count("the first one was kept") == 1
    Evolution(tmp_path).handle({**change, "previous_digest": "c" * 64})
    assert digests(inbox) == before and caplog.text.count("the first one was kept") == 2


@pytest.mark.parametrize("content", ["", "[]", "{}", '{"source": "codex", "digest": "%s"}' % ("a" * 12 + "b" * 52)])
def test_foreign_or_unreadable_receipt_is_not_overwritten(tmp_path, inbox, change, content):
    path = inbox / "codex-aaaaaaaaaaaa.json"
    path.write_text(content)
    with pytest.raises(ValueError, match="left untouched"):
        Evolution(tmp_path).handle(change)
    assert path.read_text() == content


def test_edit_made_while_the_index_was_rendered_is_kept(tmp_path, inbox, change, monkeypatch):
    write(inbox, f"# Review inbox\n\n{OLD}\n")
    fsync, edits = os.fsync, []

    def edited(descriptor):  # Runs after the render, before the file is replaced.
        fsync(descriptor)
        if (inbox / "codex-aaaaaaaaaaaa.json").exists() and len(edits) < 3:
            edits.append(f"\nNote {len(edits)}.\n")
            write(inbox, read(inbox) + edits[-1])

    monkeypatch.setattr(storage.os, "fsync", edited)
    Evolution(tmp_path).handle(change)
    assert read(inbox) == LIST + "".join(edits) and len(edits) == 3
    assert not list(inbox.glob(".mdd-*"))


def test_index_created_while_the_first_one_was_rendered_is_kept(tmp_path, inbox, change, monkeypatch):
    fsync = os.fsync

    def created(descriptor):
        fsync(descriptor)
        if (inbox / "codex-aaaaaaaaaaaa.json").exists() and not (inbox / "index.md").exists():
            write(inbox, "Mine.\n")

    monkeypatch.setattr(storage.os, "fsync", created)
    Evolution(tmp_path).handle(change)
    assert read(inbox) == LIST + "\nMine.\n"


@pytest.mark.parametrize("event", ["receipt stored", "stale index written"])
def test_change_right_after_the_replacement_is_picked_up(tmp_path, inbox, change, monkeypatch, event):
    note, replace, done = "\nMine.\n", os.replace, []
    write(inbox, f"# Review inbox\n\n{OLD}\n{note}")

    def followed(source, target):
        replace(source, target)
        if Path(target).name == "index.md" and not done:
            done.append(1)
            if event == "receipt stored":
                (inbox / "late-0123456789ab.json").write_text("{}")
            else:  # The Client had rendered before the new receipt existed.
                write(inbox, f"# Review inbox\n\n{OLD}\n{note}")

    monkeypatch.setattr(storage.os, "replace", followed)
    Evolution(tmp_path).handle(change)
    late = "- [late-0123456789ab](late-0123456789ab.json)\n" if event == "receipt stored" else ""
    assert done and read(inbox) == LIST + late + note


def test_index_that_never_settles_is_an_error_without_loss(tmp_path, inbox, change, monkeypatch):
    write(inbox, "# Review inbox\n\n")
    fsync = os.fsync
    monkeypatch.setattr(receipts, "PAUSE", 0)

    def busy(descriptor):
        fsync(descriptor)
        write(inbox, read(inbox) + "x\n")

    monkeypatch.setattr(storage.os, "fsync", busy)
    with pytest.raises(RuntimeError, match="Receipt kept .* busy or kept changing"):
        Evolution(tmp_path).handle(change)
    assert read(inbox) == "# Review inbox\n\n" + "x\n" * (receipts.ATTEMPTS + 1)
    assert (inbox / "codex-aaaaaaaaaaaa.json").is_file() and not list(inbox.glob(".mdd-*"))


@pytest.mark.skipif(os.name != "nt", reason="only Windows denies replacing an open file")
@pytest.mark.parametrize("released", [True, False])
def test_index_open_in_another_program(tmp_path, inbox, change, monkeypatch, released):
    write(inbox, f"# Review inbox\n\n{OLD}\n\nMine.\n")
    before = read(inbox)
    if not released:
        monkeypatch.setattr(receipts, "ATTEMPTS", 3)
    with open(inbox / "index.md", "rb") as held:
        timer = threading.Timer(0.3, held.close)
        if released:
            timer.start()
            Evolution(tmp_path).handle(change)
            assert held.closed and read(inbox) == LIST + "\nMine.\n"
        else:
            with pytest.raises(RuntimeError, match="busy"):
                Evolution(tmp_path).handle(change)
            assert read(inbox) == before
    Evolution(tmp_path).handle(change)
    assert read(inbox) == LIST + "\nMine.\n"


# Parity with the MDD Client: compared by behavior, loaded from the sibling source, never imported by the package.


@pytest.fixture(scope="module")
def client():
    path = CLIENT / "mdd_client/core/receipts.py"
    if not path.is_file():
        pytest.skip(f"PARITY NOT CHECKED: MDD Client source unavailable at {path}")
    spec = importlib.util.spec_from_file_location("client_receipts_twin", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


PIECES = [
    "# Review inbox\n", "# Index — inbox\n", "# Mine\n", "## Notes\n", "Notes\n", "-----\n", "\n", "\n", "\n",
    f"{OLD}\n", f"{NEW}\n", f"{NEW} — read\n", GONE, GONE, "- [ ] [x](codex-aaaaaaaaaaaa.json)\n", "* loose item\n",
    "  - nested\n", "Texto à mão ✅\n", "[a](https://example.com/x.json)\n", "```\n", "~~~\n", "<!--\n", "-->\n",
    "<!-- mdd:index:start -->\n", "<!-- mdd:index:end -->\n", TABLE, REGION, "| mine | x |\n",
    "| x | x | See source | [source](<x.json>) | indexed |\n", "## Directories\n\n- [archive](<archive/index.md>)\n",
    "- [a b](<a%20b.json>)\n", "- [a&#38;b](<a%26b.json>)\n", "---\n", "---\nowner: x\n---\n", "tail without newline",
]
FILES = ["antigravity-0123456789ab.json", "codex-aaaaaaaaaaaa.json", "a b.json", "a&b.json", "[x](y).json", "ação.json"]


def test_same_bytes_as_the_client(tmp_path, client):
    source = random.Random(127)
    folders = []
    for n in range(8):
        folder = tmp_path / str(n)
        folder.mkdir()
        for name in source.sample(FILES, source.randint(0, len(FILES)) if n else 0):
            (folder / name).write_text("{}")
        folders.append(folder)
    samples = [None, *(state[0] for state in STATES.values()), *(LIST + note for note in NOTES.values())]
    for _ in range(3000):
        text = "".join(source.choices(PIECES, k=source.randint(0, 9)))
        if source.random() < 0.5:
            text = "# Review inbox\n\n" + text
        if source.random() < 0.3:
            text = text.replace("\n", "\r\n")
        samples.append(("\ufeff" if source.random() < 0.2 else "") + text)
    for n, text in enumerate(samples):
        folder = folders[n % len(folders)]
        assert receipts.render(folder, text) == client.render(folder, text), repr(text)


PRODUCER = """
import sys
from pathlib import Path
from mdd_hub.evolution import Evolution
for n in range(30):
    Evolution(Path(sys.argv[1])).handle({"source": f"race-{n}", "digest": f"{n:064x}"})
"""
CONSUMER = """
import sys
from pathlib import Path
from mdd_client.core import indexer
root, stop, count = Path(sys.argv[1]), Path(sys.argv[2]), 0
while not stop.exists() or not count:
    try:
        indexer.index(root, "memory/raw/inbox")
        count += 1
    except PermissionError:  # The Client does not retry a sharing violation on its own.
        pass
print(count)
"""


def test_producer_and_client_processes_lose_nothing(tmp_path, inbox, client):
    note = "\nRevisão à mão — [link](https://example.com/x.json)\n\n" + GONE
    write(inbox, f"# Review inbox\n\n{OLD}\n{note}")
    before = digests(inbox)
    stop = tmp_path / "stop"
    env = {**os.environ, "PYTHONPATH": os.pathsep.join([str(HUB), str(CLIENT), os.environ.get("PYTHONPATH", "")])}
    options = {
        "env": env, "stdout": subprocess.PIPE, "stderr": subprocess.STDOUT, "text": True,
        "creationflags": getattr(subprocess, "CREATE_NO_WINDOW", 0),
    }
    consumer = subprocess.Popen([sys.executable, "-c", CONSUMER, str(tmp_path), str(stop)], **options)
    try:
        producer = subprocess.run([sys.executable, "-c", PRODUCER, str(tmp_path)], timeout=120, **options)
    finally:
        stop.touch()
        output = consumer.communicate(timeout=60)[0]
    assert producer.returncode == 0, producer.stdout
    assert consumer.returncode == 0 and int(output.splitlines()[-1]) > 0, output
    entries = "".join(f"- [{p.stem}]({p.name})\n" for p in sorted(inbox.glob("*.json")))
    assert read(inbox) == f"# Review inbox\n\n{entries}{note}" and entries.count("race-") == 60
    after = digests(inbox)
    assert len(after) == 31 and before.items() <= after.items()
