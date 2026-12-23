"""REQ-127: queuing a receipt must keep what people wrote in memory/raw/inbox/index.md."""

import asyncio
import hashlib
import importlib.util
import json
import os
import random
import re
import subprocess
import sys
import threading
from pathlib import Path, PurePosixPath
from types import SimpleNamespace
from urllib.parse import unquote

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


def test_same_bytes_as_the_client_for_raw_posix_names(client, monkeypatch):
    source = random.Random(130)
    for twin in (client, receipts):
        monkeypatch.setattr(twin, "Path", PurePosixPath)
    changed = 0
    for _ in range(3000):
        names = source.sample(RAW, source.randint(1, len(RAW)))
        folder = SimpleNamespace(glob=lambda pattern, names=names: [PurePosixPath(n) for n in names])
        entries = listing(source.sample(RAW, source.randint(0, 4)) + names).partition("\n\n")[2].splitlines(keepends=True)
        for piece in source.choices(PIECES, k=source.randint(0, 3)):
            entries.insert(source.randint(0, len(entries)), piece)
        text = "# Review inbox\n\n" + "".join(entries)
        if source.random() < 0.3:
            text = text.replace("\n", "\r\n")
        result = receipts.render(folder, text)
        assert result == client.render(folder, text), repr(text)
        changed += result != text
    assert changed > 1000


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


# Raw indexes of old producers. No file is created, so names that only POSIX accepts are checked on Windows too.
RAW = ["a b.json", "a [b](c).json", "a'b;c.json", "codex-1.json", "x)y(.json", "zz top.json",
       "line\nbreak.json", "a\n# b.json", "a\n```.json", "# title\n- [x](y).json", "pipe|back\\slash.json", "p\\!q.json",
       "<script>.json", 'q"uote.json']


def listing(names) -> str:
    return "# Review inbox\n\n" + "\n".join(f"- [{n.removesuffix('.json')}]({n})" for n in sorted(names)) + "\n"


@pytest.fixture
def posix(monkeypatch):
    """Render over a folder that only exists as a list of names, with POSIX rules for them."""
    monkeypatch.setattr(receipts, "Path", PurePosixPath)

    def render(names, text):
        return receipts.render(SimpleNamespace(glob=lambda pattern: [PurePosixPath(n) for n in names]), text)

    return render


def targets(text: str) -> list[str]:
    """One item per LINE of the list, so that a duplicate or a leftover shows up."""
    lines = text.removeprefix("# Review inbox\n\n").splitlines()
    matches = [re.fullmatch(r"- \[[^\[\]]*\]\((?:<([^<>\s]+)>|([\w.~-]+))\)", line) for line in lines]
    assert all(matches), text
    return [unquote(match[1] or match[2]) for match in matches]


@pytest.mark.parametrize("newline", ["\n", "\r\n"])
@pytest.mark.parametrize("names", [RAW, *([name, "zz top.json"] for name in RAW[:5] + RAW[6:])], ids=lambda names: repr(names[0]))
def test_raw_index_of_an_old_producer_becomes_one_line_per_receipt(posix, names, newline):
    names = sorted(set(names))
    text = posix(names, listing(names).replace("\n", newline))
    assert targets(text.replace(newline, "\n")) == names and text.count("\r") == (len(names) + 2) * (newline != "\n")
    assert posix(names, text) == text
    # The previous version left the raw list under the escaped one; that is repaired as well.
    clean = posix(names, None)
    assert posix(names, clean + listing(names).partition("\n\n")[2]) == clean
    assert targets(posix(names[1:], text).replace(newline, "\n")) == names[1:]  # A receipt that left.
    assert posix([], text) == f"# Review inbox{newline * 3}"


def test_section_glued_below_the_raw_list_is_kept(posix):
    names, section = ["codex-1.json", "line\nbreak.json"], "## Notes\n\nMine.\n"
    text = posix(names, listing(names) + section)
    assert text == posix(names, None) + "\n" + section and posix(names, text) == text


REMARKS = {
    "after a blank line": "\n{raw}\n",
    "in a sentence": "\nI found this in the list:\n{raw}\nand kept it.\n",
    "in a section": "## Notes\n\n{raw}\n",
    "in a code block": "\n```\n{raw}\n```\n",
    "in a comment": "\n<!--\n{raw}\n-->\n",
    "with a nested remark": "{raw}\n  - decided on 20/12\n",
    "with a remark glued below": "{raw}\nread on 20/12\n",
}


@pytest.mark.parametrize("name", ["line\nbreak.json", "pipe|back\\slash.json", "<script>.json"])
@pytest.mark.parametrize("remark", REMARKS)
def test_raw_text_of_a_receipt_inside_a_note_is_not_touched(posix, name, remark):
    note = REMARKS[remark].format(raw=f"- [{name.removesuffix('.json')}]({name})")
    names = [name, "codex-1.json"]
    before = posix(["codex-1.json"], None)
    text = posix(names, before + note)
    head = text.removesuffix(note)
    assert head + note == text and head.startswith("# Review inbox\n\n")
    listed = targets(head.rstrip("\n"))  # A section keeps a blank line above it.
    linked = name.startswith("pipe") and remark not in ("in a code block", "in a comment", "in a section")
    assert sorted([*listed, *[name] * linked]) == sorted(names)  # That raw text already is a valid link.
    assert posix(names, text) == text


@pytest.mark.parametrize("blank", ["", "\n"])
def test_raw_text_under_an_empty_list_is_a_note(posix, blank):
    for name in ("line\nbreak.json", "a\n# b.json"):
        note = f"\n{blank}- [{name.removesuffix('.json')}]({name})\n"
        text = posix([name], "# Review inbox\n\n" + note)
        assert text.endswith("\n\n" + note.lstrip("\n")) and text.count("](<") == 1
        assert posix([name], text) == text


@pytest.mark.parametrize("link", ["[p\\!q](p\\!q.json)", "[p\\!q](<p\\!q.json>)"])
@pytest.mark.parametrize("above, below", [("- [a\n# b](a\n# b.json)\n", "<!-- note -->\n"), ("- [gone\nx](gone\nx.json)\n", "")])
def test_escaped_target_in_a_note_does_not_count_as_a_link(posix, link, above, below):
    """Markdown drops the backslash before punctuation, so that text points to ``p!q.json``."""
    names, note = ["a\n# b.json", "p\\!q.json"], f"- {link}\n{below}"
    text = posix(names, f"# Review inbox\n\n{above}{note}")
    kept = note if below else above + note
    assert text.endswith(kept) and targets(text.removesuffix(kept).rstrip("\n")) == names
    assert posix(names, text) == text


# REQ-136: many programs empty the index before writing it again.


def during_pauses(monkeypatch, inbox, frames):
    """Replace the pauses: each one writes the next content; "keep" and the end of the list change nothing."""
    pauses, frames = [], iter(frames)

    def sleep(seconds):
        pauses.append(seconds)
        frame = next(frames, "keep")
        if frame != "keep":
            (inbox / "index.md").write_bytes(frame)

    monkeypatch.setattr(receipts, "time", SimpleNamespace(sleep=sleep))
    return pauses


@pytest.mark.parametrize("empty", [b"", b"\xef\xbb\xbf", b"\r\n \t\n"])
@pytest.mark.parametrize("moment", ["before the reading", "before the replacement"])
def test_index_emptied_by_another_program_keeps_the_notes(tmp_path, inbox, change, monkeypatch, caplog, empty, moment):
    full, fsync, emptied = f"# Review inbox\n\n{OLD}\n\nMine.\n".encode(), os.fsync, []
    (inbox / "index.md").write_bytes(empty if moment == "before the reading" else full)

    def staged(descriptor):
        fsync(descriptor)
        if moment == "before the replacement" and (inbox / "codex-aaaaaaaaaaaa.json").exists() and not emptied:
            emptied.append(1)
            (inbox / "index.md").write_bytes(empty)

    monkeypatch.setattr(storage.os, "fsync", staged)
    during_pauses(monkeypatch, inbox, ["keep", "keep", full[:20], full + b"More.\n"])
    Evolution(tmp_path).handle(change)
    assert read(inbox) == LIST + "\nMine.\nMore.\n" and not caplog.text and not list(inbox.glob(".mdd-*"))


def test_index_that_stays_empty_is_rebuilt_with_a_warning(tmp_path, inbox, change, monkeypatch, caplog):
    write(inbox, "")
    pauses = during_pauses(monkeypatch, inbox, [])
    Evolution(tmp_path).handle(change)
    assert read(inbox) == LIST and caplog.text.count("stayed empty and was rebuilt") == 1
    assert len(pauses) == receipts.GRACE + 1 < receipts.ATTEMPTS


def test_index_that_keeps_being_emptied_is_an_error_without_loss(tmp_path, inbox, change, monkeypatch):
    write(inbox, "")
    pauses = during_pauses(monkeypatch, inbox, [b"" if n % 2 else b"Part %d" % n for n in range(1000)])
    with pytest.raises(RuntimeError, match="Receipt kept .* still being saved"):
        Evolution(tmp_path).handle(change)
    assert len(pauses) == receipts.ATTEMPTS - 1 and read(inbox) in ("", f"Part {len(pauses) - 1}")
