"""REQ-124: regenerating indexes must keep the Hub's list of receipts in memory/raw/inbox."""

import asyncio
import hashlib
import html
import importlib
import inspect
import os
import random
import re
import shutil
import subprocess
import sys
import threading
from pathlib import Path, PurePosixPath
from types import SimpleNamespace
from urllib.parse import unquote

import pytest
from mdd_client import memory, storage
from mdd_client.cli import app
from mdd_client.core import indexer, receipts
from mdd_client.storage import lock
from typer.testing import CliRunner

HUB = Path(__file__).resolve().parents[2] / "mdd-hub/src"
TABLE_HEAD = "| ID | Title | Executive summary | Relative link | Status |\n| --- | --- | --- | --- | --- |\n"
NAMES = ("codex-0123456789ab.json", "antigravity-0123456789ab.json", "claude-code-0123456789ab.json")


def produced(folder: Path) -> str:
    """Literal copy of the producer's expression (mdd_hub.evolution.Evolution.handle)."""
    return "# Review inbox\n\n" + "\n".join(f"- [{p.stem}]({p.name})" for p in sorted(folder.glob("*.json"))) + "\n"


def digests(folder: Path) -> dict[str, str]:
    return {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in folder.iterdir() if p.name != "index.md"}


@pytest.fixture
def repo(tmp_path):
    root = tmp_path / "project"
    inbox = root / "memory/raw/inbox"
    inbox.mkdir(parents=True)
    for name in NAMES:
        (inbox / name).write_bytes(b'{"status": "awaiting-review", "title": "SECRET-CONTENT"}\r\n')
    (inbox / "index.md").write_bytes(produced(inbox).encode())
    (root / "memory/raw/index.md").write_text("# Raw\n", encoding="utf-8")
    return root


@pytest.fixture
def inbox(repo):
    return repo / "memory/raw/inbox"


def read(inbox: Path) -> str:
    return (inbox / "index.md").read_bytes().decode("utf-8")


def by_cli(root):
    result = CliRunner().invoke(app, ["index", "--path", str(root)])
    assert result.exit_code == 0, result.output


def by_mcp(root):
    from mdd_client.mcp_server import create_server

    asyncio.run(create_server(root).call_tool("mdd_index", {}))


ROUTES = {
    "global": lambda root: indexer.index(root),
    "explicit": lambda root: indexer.index(root, "memory/raw/inbox"),
    "absolute": lambda root: indexer.index(root, str(root / "memory/raw/../raw/inbox")),
    "cli": by_cli,
    "mcp": by_mcp,
    "init": lambda root: memory.init(root),
    "compact": lambda root: memory.compact(root, apply=True),
    "update_index": lambda root: memory.update_index(root, root / "memory/raw/inbox"),
}


@pytest.mark.parametrize("route", ROUTES)
def test_every_regeneration_route_keeps_the_producer_bytes(repo, inbox, route):
    if route == "compact":
        memory.init(repo)
    expected, before = produced(inbox), digests(inbox)
    for _ in range(2):
        ROUTES[route](repo)
        assert read(inbox) == expected
    assert digests(inbox) == before
    assert "SECRET-CONTENT" not in "".join(p.read_text(encoding="utf-8") for p in repo.rglob("*.md"))


def test_meta_set_inside_the_inbox_keeps_the_list(repo, inbox):
    (inbox / "note.md").write_text("# NOTE-001 — Remark\n\nText.\n", encoding="utf-8")
    indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "REVIEWED"})
    assert read(inbox) == produced(inbox)  # The producer does not list .md; doing so would alternate.
    assert indexer.get(repo, "memory/raw/inbox/note.md", "status") == "REVIEWED"


def test_new_missing_and_no_receipts(repo, inbox):
    (inbox / "b-new.json").write_text("not json at all", encoding="utf-8")
    (inbox / NAMES[0]).unlink()
    indexer.index(repo)
    assert read(inbox) == produced(inbox) and "b-new" in read(inbox) and NAMES[0] not in read(inbox)
    for path in inbox.glob("*.json"):
        path.unlink()
    indexer.index(repo)
    assert read(inbox) == produced(inbox) == "# Review inbox\n\n\n"
    assert "|" not in read(inbox)
    (inbox / NAMES[0]).write_text("{}", encoding="utf-8")
    indexer.index(repo)
    assert read(inbox) == produced(inbox)


def test_index_absent_is_created_only_on_request(repo, inbox):
    (inbox / "index.md").unlink()
    indexer.index(repo)
    assert not (inbox / "index.md").exists()
    indexer.index(repo, "memory/raw/inbox")
    assert read(inbox) == produced(inbox)


@pytest.mark.parametrize("damage", ["table", "region", "appended", "documents"])
def test_index_damaged_by_the_previous_renderers_is_repaired(repo, inbox, damage):
    region = f"<!-- mdd:index:start -->\n{TABLE_HEAD}| x | x | See source | [source](<x.json>) | indexed |\n<!-- mdd:index:end -->"
    text = {
        "table": f"# Index — inbox\n\n{TABLE_HEAD}",
        "region": f"# Index — inbox\n\n\n\n{region}\n",
        "appended": produced(inbox).rstrip() + f"\n\n{region}\n",
        "documents": f"# Index — inbox\n\n{TABLE_HEAD}| N | N | s | [source](<n.md>) | indexed |\n"
                     "\n## Directories\n\n- [archive](<archive/index.md>)\n",
    }[damage]
    (inbox / "index.md").write_text(text, encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert read(inbox) == produced(inbox)
    (inbox / "index.md").write_text(text + "\nMy note.\n", encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert "My note." in read(inbox) and "|" not in read(inbox) and "mdd:index" not in read(inbox)
    assert all(f"]({name})" in read(inbox) for name in NAMES)


ANNOTATED = """---
owner: "Otávio"
---

Preamble before the title.

# Review inbox

Triage every Monday, see [guide](https://example.com/a.json) and [site](../../README.md).

- [antigravity-0123456789ab](antigravity-0123456789ab.json) — read, nothing to do
  - nested remark

  loose paragraph of the entry
- [gone-000000000000](gone-000000000000.json)
- [gone-111111111111](gone-111111111111.json) — decided on 20/12
- [https://example.com/x](https://example.com/x.json)
- [codex-0123456789ab](codex-0123456789ab.json)

<!-- - [hidden](hidden.json) -->

```text
# Review inbox
- [sample](sample.json)
```

## Reviewed

- [gone-222222222222](gone-222222222222.json)
| a | b |
"""


@pytest.mark.parametrize("newline", ["\n", "\r\n"])
@pytest.mark.parametrize("bom", ["", "\ufeff"])
def test_handwritten_content_survives(repo, inbox, newline, bom):
    source = (bom + ANNOTATED).replace("\n", newline)
    (inbox / "index.md").write_bytes(source.encode())
    indexer.index(repo)
    result = read(inbox)
    head = "# Review inbox" + newline * 2
    entry = "- [claude-code-0123456789ab](claude-code-0123456789ab.json)" + newline * 2
    expected = source.replace(head, head + entry, 1)  # The others are already listed below the remarks.
    assert result == expected
    indexer.index(repo)
    memory.update_index(repo, inbox)
    assert read(inbox) == result


def test_sections_and_foreign_title_are_untouched(repo, inbox):
    tail = "## Reviewed\n\n- [codex-0123456789ab](codex-0123456789ab.json)\n\n\nend without newline"
    (inbox / "index.md").write_text(produced(inbox) + "\n" + tail, encoding="utf-8", newline="\n")
    (inbox / "zz.json").write_text("{}", encoding="utf-8")
    indexer.index(repo)
    assert read(inbox) == produced(inbox) + "\n" + tail
    mine = "# Caixa de revisão\n\nNotas próprias.\n"
    (inbox / "index.md").write_text(mine, encoding="utf-8", newline="\n")
    for _ in range(2):
        indexer.index(repo)
        assert read(inbox) == produced(inbox) + "\n" + mine


@pytest.mark.parametrize("front", ["", "---\nowner: x\nsample: |\n```\n---\n"])
def test_index_without_any_heading_is_stable_from_the_first_pass(repo, inbox, front):
    text = front + "Loose remark.\n\n- [gone](gone.json)\n- [codex-0123456789ab](codex-0123456789ab.json) — read"
    (inbox / "index.md").write_text(text, encoding="utf-8", newline="\n")
    indexer.index(repo)
    first = read(inbox)
    assert first == front + ("# Review inbox\n\n"
                             "- [antigravity-0123456789ab](antigravity-0123456789ab.json)\n"
                             "- [claude-code-0123456789ab](claude-code-0123456789ab.json)\n\n" + text.removeprefix(front))
    indexer.index(repo)
    assert read(inbox) == first


def test_code_comments_duplicates_and_ambiguous_annotations(repo, inbox):
    (inbox / "j&amp;.json").write_text("{}", encoding="utf-8")
    code = "```md\n# Review inbox\n- [old](old.json)\n```\n"
    lines = "- [codex-0123456789ab](codex-0123456789ab.json)\n"
    text = (code + "\n# Review inbox\n\n```md\n- [old](old.json)\n```\n\n<!--\n- [old](old.json)\n-->\n\n"
            + "- [j&amp;](j&amp;.json) — entity\n" + lines * 2)
    (inbox / "index.md").write_text(text, encoding="utf-8", newline="\n")
    indexer.index(repo)
    result = read(inbox)
    assert result.startswith(code) and result.count("- [old](old.json)") == 3
    assert result.count(lines) == 2  # Both sit below a remark: they are the person's, not the list's.
    # The renderer decodes the entity, so that note opens another file and cannot stand for the receipt.
    assert "- [j&amp;](j&amp;.json) — entity\n" in result
    assert "- [j&#38;amp&#59;](<j%26amp%3B.json>)\n" in result


GONE = "- [gone-0123456789ab](gone-0123456789ab.json)\n"
REGION = f"<!-- mdd:index:start -->\n{TABLE_HEAD}| x | x | See source | [source](<x.json>) | indexed |\n%s<!-- mdd:index:end -->\n"
HANDWRITTEN = {
    "missing receipt under a remark": f"\nHandled on 20/12:\n\n{GONE}",
    "missing receipt under an item": f"- Handled on 20/12:\n{GONE}",
    "missing receipt after a blank line": f"\n{GONE}",
    "present receipt under a remark": "\nHandled:\n\n- [codex-0123456789ab](codex-0123456789ab.json)\n" * 2,
    "setext section": f"\nHandled\n-------\n{GONE}",
    "setext section glued to the list": f"Handled\n===\n{GONE}",
    "missing receipt with a nested remark": GONE + "  - decided on 20/12\n",
    "missing receipt with a remark after a blank line": GONE + "\n    decided on 20/12\n",
    "missing receipt continued on the next line": GONE + "decided on 20/12\n",
    "region inside a fence": f"\n```html\n{REGION % ''}```\n",
    "table inside a fence": f"\n~~~\n{TABLE_HEAD}~~~\n",
    "table inside a comment": f"\n<!--\n{TABLE_HEAD}-->\n",
    "table in another section": f"\n## Mine\n\n{TABLE_HEAD}| N | N | mine | [source](<n.md>) | open |\n",
    "markers quoted in prose": "\nFrom <!-- mdd:index:start --> on.\n\nMiddle.\n\nUp to <!-- mdd:index:end --> here.\n",
    "directories written by hand": "\n## Directories\n\n- [archive](<archive/index.md>)\n",
    "region without an end": f"\n<!-- mdd:index:start -->\n\nMiddle.\n\n{GONE}",
}


@pytest.mark.parametrize("case", HANDWRITTEN)
@pytest.mark.parametrize("newline", ["\n", "\r\n"])
@pytest.mark.parametrize("bom", ["", "\ufeff"])  # The BOM touches "# Review inbox" here.
def test_every_handwritten_line_is_kept(repo, inbox, case, newline, bom):
    mine = HANDWRITTEN[case].replace("\n", newline)
    (inbox / "index.md").write_bytes((bom + produced(inbox).replace("\n", newline) + mine).encode())
    for _ in range(2):
        indexer.index(repo)
        result = read(inbox)
        assert result.endswith(mine) and result.startswith(bom + "# Review inbox" + newline * 2 + "- [")
        assert result.count("# Review inbox") == 1
        assert result.removesuffix(mine).strip() == (bom + produced(inbox).replace("\n", newline)).strip()


def test_remarks_typed_inside_a_generated_region_stay(repo, inbox):
    noted = "| x | x | my remark | [source](<x.json>) | indexed |\n"
    for extra, table in ((noted, TABLE_HEAD), ("\nLoose remark.\n", "")):
        (inbox / "index.md").write_text(produced(inbox) + "\n" + REGION % extra, encoding="utf-8", newline="\n")
        for _ in range(2):
            indexer.index(repo)
            assert read(inbox) == (produced(inbox) + "\n<!-- mdd:index:start -->\n" + table + extra + "<!-- mdd:index:end -->\n")


def test_region_appended_below_other_sections_is_removed(repo, inbox):
    mine = produced(inbox) + "\n## Mine\n\nText.\n"
    (inbox / "index.md").write_text(mine + "\n" + REGION % "", encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert read(inbox) == mine + "\n"


def test_external_link_first_in_the_list_stays(repo, inbox):
    mine = "- [https://example.com/x](https://example.com/x.json)\n"
    (inbox / "index.md").write_text("# Review inbox\n\n" + mine, encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert read(inbox) == produced(inbox) + mine


@pytest.mark.parametrize("opening", ["```yaml\n---\n```", "<!-- remark\n---\n-->"])
def test_opening_line_of_a_block_is_not_a_heading(repo, inbox, opening):
    noted = "- [codex-0123456789ab](codex-0123456789ab.json) — read\n"
    mine = f"Remark.\n\n{opening}\n\n{noted}"
    (inbox / "index.md").write_text("# Review inbox\n\n" + mine, encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert read(inbox).endswith("\n\n" + mine) and read(inbox).count("codex-0123456789ab.json") == 1


def test_setext_section_is_neither_repaired_nor_counted(repo, inbox):
    mine = f"Handled\n-------\n\n- [codex-0123456789ab](codex-0123456789ab.json) — read\n\n{TABLE_HEAD}"
    (inbox / "index.md").write_text("# Review inbox\n\n" + mine, encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert read(inbox) == produced(inbox) + "\n" + mine


def test_unclosed_marker_generic_title_and_fenced_sample_below_the_list(repo, inbox):
    unclosed = "\n<!-- mdd:index:start -->\nMiddle.\n"
    text = produced(inbox) + unclosed
    (inbox / "index.md").write_text(text + REGION % "", encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert read(inbox) == text
    text = produced(inbox) + "\n# Index — inbox\n\nMine.\n"
    (inbox / "index.md").write_text(text, encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert read(inbox) == text
    sample = "Remark.\n\n```\n- [codex-0123456789ab](codex-0123456789ab.json) — sample\n```\n"
    (inbox / "index.md").write_text("# Review inbox\n\n" + sample, encoding="utf-8", newline="\n")
    indexer.index(repo)
    assert read(inbox) == produced(inbox) + "\n" + sample


def test_empty_list_does_not_adopt_the_lines_below_it(repo, inbox):
    for path in inbox.glob("*.json"):
        path.unlink()
    (inbox / "index.md").write_text(f"# Review inbox\n\n- [a](a.json)\n\n{GONE}", encoding="utf-8", newline="\n")
    for _ in range(2):
        indexer.index(repo)
        assert read(inbox) == "# Review inbox\n\n\n" + GONE
    (inbox / NAMES[0]).write_text("{}", encoding="utf-8")
    for _ in range(2):
        indexer.index(repo)
        assert read(inbox) == produced(inbox) + "\n" + GONE


def test_leftovers_that_hide_each_other_leave_in_one_pass(repo, inbox):
    loose = TABLE_HEAD + "| N | N | s | [source](<n.md>) | indexed |\n"
    (inbox / "index.md").write_text("# Index — inbox\n\n" + loose + "\n" + REGION % "" + "---\n" + loose, encoding="utf-8", newline="\n")
    assert indexer.render(repo, inbox) == produced(inbox) + "\n---\n"  # Without the retries of write_index.
    indexer.index(repo)
    first = read(inbox)
    assert first == produced(inbox) + "\n---\n"
    indexer.index(repo)
    assert read(inbox) == first


def test_index_that_never_settles_warns_without_failing(repo, inbox, monkeypatch, capsys):
    original, count = indexer.write, iter(range(1000))

    def busy(root, path, content, *guard, **options):
        original(root, path, content, *guard, **options)
        (inbox / f"new-{next(count):03}.json").write_text("{}", encoding="utf-8")

    (inbox / "first.json").write_text("{}", encoding="utf-8")
    monkeypatch.setattr(indexer, "write", busy)
    append(inbox)
    monkeypatch.setattr(receipts, "ATTEMPTS", 5)
    indexer.index(repo, "memory/raw/inbox")
    streams = capsys.readouterr()
    assert "[INDEX-WARNING]" in streams.err and streams.out == ""
    assert read(inbox).endswith(MINE) and not (repo / "memory/.mdd.lock").exists()
    monkeypatch.setattr(indexer, "write", original)
    indexer.index(repo, "memory/raw/inbox")
    assert capsys.readouterr().err == "" and read(inbox) == produced(inbox) + MINE


@pytest.mark.parametrize("route", ["index", "update_index", "meta"])
def test_index_edited_without_pause_warns_and_keeps_every_note(repo, inbox, monkeypatch, capsys, route):
    """An error would make set_metadata undo the document (deliberate difference from the Hub)."""
    (inbox / LATE).write_text("{}", encoding="utf-8")
    note = inbox / "note.md"
    note.write_text("# Note\n", encoding="utf-8")
    monkeypatch.setattr(receipts, "PAUSE", 0)
    before, runs = read(inbox), stage(monkeypatch, inbox, lambda: append(inbox), 1000)
    if route == "meta":
        indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
    else:
        ROUTES[route if route != "index" else "explicit"](repo)
    assert "[INDEX-WARNING]" in capsys.readouterr().err and len(runs) == receipts.ATTEMPTS + (route == "meta")
    assert read(inbox) == before + MINE * len(runs)
    assert ('status: "READ"' in note.read_text(encoding="utf-8")) == (route == "meta")


def test_note_after_the_last_entry_without_final_newline(repo, inbox):
    text = produced(inbox).rstrip("\n") + " — keep"
    (inbox / "index.md").write_text(text, encoding="utf-8", newline="\n")
    (inbox / "zz.json").write_text("{}", encoding="utf-8")
    indexer.index(repo)
    noted = text.rpartition("\n")[2]
    assert read(inbox) == text.removesuffix(noted) + "- [zz](zz.json)\n" + noted


HOSTILE = ["a b.json", "a [b](c).json", "a](evil.example) x.json", "100%25 & co.json", "`code` #1.json",
           "emoji 🐙.json", "ação.json", "a'b;c.json", "x)y(.json", "a_b__c.json", "~~~.json"]
if os.name != "nt":
    HOSTILE += ["line\nbreak.json", "# title\n- [x](y).json", "<script>.json", "pipe|back\\slash.json", 'q"uote.json']


def test_hostile_names_make_one_valid_entry_each(repo, inbox):
    for name in HOSTILE:
        (inbox / name).write_text("{}", encoding="utf-8")
    # The producer writes these names raw; the entries must be replaced, not duplicated.
    (inbox / "index.md").write_bytes(produced(inbox).encode())
    indexer.index(repo)
    text = read(inbox)
    assert text.count("\n") == len(NAMES) + len(HOSTILE) + 2  # One line each: the dictionary below hides duplicates.
    entries = re.findall(r"^- \[([^\[\]]*)\]\((?:<([^<>\s]*)>|([\w.~-]*))\)$", text, re.M)
    found = {unquote(angle or bare): " ".join(html.unescape(label).split()) for label, angle, bare in entries}
    assert set(found) == {*NAMES, *HOSTILE}
    assert all(found[name] == " ".join(name.removesuffix(".json").split()) for name in found)
    assert "- [ação](ação.json)\n" in text  # Harmless names keep the producer's form.
    indexer.index(repo)
    assert read(inbox) == text
    for name in HOSTILE:
        (inbox / name).unlink()
    indexer.index(repo)
    assert read(inbox) == produced(inbox)


@pytest.mark.parametrize("folder", ["memory/inbox", "memory/inbox/feedback", "memory/raw/other", "memory/raw/active/raw/inbox",
                                    "memory/raw/inbox/sub"])
def test_other_folders_keep_the_generic_table(repo, folder):
    target = repo / folder
    target.mkdir(parents=True, exist_ok=True)
    (target / "x.json").write_text("{}", encoding="utf-8")
    (target / "index.md").write_text("# Old\n\n- [x](x.json)\n", encoding="utf-8")
    indexer.index(repo)
    assert (target / "index.md").read_text(encoding="utf-8") == f"# Index — {target.name}\n\n{TABLE_HEAD}"


def test_receipt_content_is_never_opened(repo, inbox, monkeypatch):
    original = Path.read_bytes

    def guarded(path, *args, **kwargs):
        assert path.suffix != ".json", path
        return original(path, *args, **kwargs)

    monkeypatch.setattr(Path, "read_bytes", guarded)
    monkeypatch.setattr(Path, "read_text", lambda *a, **k: pytest.fail("receipt read"))
    indexer.index(repo, "memory/raw/inbox")
    memory.update_index(repo, inbox)


def test_lock_undecodable_index_and_links_refuse_without_writing(repo, inbox, tmp_path):
    before = read(inbox)
    with lock(repo), pytest.raises(ValueError, match="mdd.lock"):
        indexer.index(repo, "memory/raw/inbox")
    (inbox / "index.md").write_bytes(b"# Review inbox\n\n\xff note\n")
    with pytest.raises(ValueError):
        indexer.index(repo, "memory/raw/inbox")
    assert (inbox / "index.md").read_bytes() == b"# Review inbox\n\n\xff note\n"
    (inbox / "index.md").write_bytes(before.encode())
    outside = tmp_path / "outside"
    outside.mkdir()
    link = inbox / "linked.json"
    try:
        if os.name == "nt":
            subprocess.run(["cmd", "/d", "/c", "mklink", "/J", str(link), str(outside)], check=True, capture_output=True)
        else:
            link.symlink_to(outside, target_is_directory=True)
    except (OSError, subprocess.CalledProcessError) as exc:  # pragma: no cover
        pytest.skip(str(exc))
    for call in (lambda: indexer.index(repo), lambda: memory.update_index(repo, inbox)):
        with pytest.raises(ValueError):
            call()
    assert read(inbox) == before and not (repo / "memory/.mdd.lock").exists()
    link.rmdir() if os.name == "nt" else link.unlink()


@pytest.mark.parametrize("route", ["index", "meta"])
def test_receipt_stored_during_the_write_is_not_lost(repo, inbox, monkeypatch, route):
    original, raced = indexer.write, []

    def racing(root, path, content, *guard, **options):
        if path == inbox / "index.md" and not raced:
            raced.append(1)  # The producer finishes a whole cycle between our render and our write.
            (inbox / "late-0123456789ab.json").write_text("{}", encoding="utf-8")
            (inbox / "index.md").write_bytes(produced(inbox).encode())
        original(root, path, content, *guard, **options)

    (inbox / "early-0123456789ab.json").write_text("{}", encoding="utf-8")
    (inbox / "note.md").write_text("# Note\n", encoding="utf-8")
    monkeypatch.setattr(indexer, "write", racing)
    if route == "meta":
        indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
    else:
        indexer.index(repo, "memory/raw/inbox")
    assert raced and "late-0123456789ab" in read(inbox) and read(inbox) == produced(inbox)


@pytest.fixture
def evolution(monkeypatch):
    if not (HUB / "mdd_hub/evolution.py").is_file():
        pytest.skip("mdd-hub source unavailable")
    monkeypatch.syspath_prepend(str(HUB))
    yield importlib.import_module("mdd_hub.evolution").Evolution
    for name in [n for n in sys.modules if n.split(".")[0] == "mdd_hub"]:
        monkeypatch.delitem(sys.modules, name, raising=False)


def test_real_producer_and_client_agree(repo, inbox, evolution):
    producer = evolution(repo)
    for n in range(4):
        producer.handle({"source": f"source-{n}", "digest": f"{n:064x}"})
        written = (inbox / "index.md").read_bytes()
        assert written == produced(inbox).encode()
        indexer.index(repo)
        memory.update_index(repo, inbox)
        assert (inbox / "index.md").read_bytes() == written


def test_concurrent_producer_converges_with_every_receipt(repo, inbox, evolution):
    producer, failures = evolution(repo), []

    def attempt(call):
        for _ in range(200):
            try:
                return call()
            except PermissionError:  # Windows sharing violation: neither side retries on its own.
                continue
        failures.append(call)

    def produce():
        for n in range(40):
            attempt(lambda n=n: producer.handle({"source": f"race-{n}", "digest": f"{n:064x}"}))

    worker = threading.Thread(target=produce)
    worker.start()
    while worker.is_alive():
        attempt(lambda: indexer.index(repo, "memory/raw/inbox"))
    worker.join()
    assert not failures
    assert len(list(inbox.glob("race-*.json"))) == 40
    assert read(inbox) == produced(inbox)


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


# REQ-134: the Hub and editors write the index without memory/.mdd.lock.

MINE = "\nMine: revisão ✅.\n"
LATE = "late-0123456789ab.json"


def stage(monkeypatch, inbox, action, times=1):
    """Run ``action`` between the reading of the inbox index and its replacement."""
    fsync, runs = os.fsync, []

    def staged(descriptor):
        fsync(descriptor)
        if len(runs) < times and list(inbox.glob(".mdd-*")):
            runs.append(1)
            action()

    monkeypatch.setattr(storage.os, "fsync", staged)
    return runs


def append(inbox, text=MINE):
    (inbox / "index.md").write_bytes((inbox / "index.md").read_bytes() + text.encode())


@pytest.mark.parametrize("route", [*ROUTES, "meta"])
def test_note_written_before_the_replacement_is_kept_by_every_route(repo, inbox, monkeypatch, route):
    if route == "compact":
        memory.init(repo)
    (inbox / LATE).write_text("{}", encoding="utf-8")
    (inbox / "note.md").write_text("# Note\n", encoding="utf-8")
    monkeypatch.setattr(receipts, "PAUSE", 0)
    runs = stage(monkeypatch, inbox, lambda: append(inbox, f"\nNote {len(runs)}.\n"), 3)
    if route == "meta":  # The document of the same folder is written first: the hook sees that write too.
        indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
    else:
        ROUTES[route](repo)
    assert len(runs) == 3 and read(inbox) == produced(inbox) + "\nNote 1.\n\nNote 2.\n\nNote 3.\n"
    assert not list(inbox.glob(".mdd-*")) and not (repo / "memory/.mdd.lock").exists()


@pytest.mark.parametrize("event", ["created", "removed", "undecodable", "receipt stored", "receipt removed"])
def test_index_that_appears_vanishes_or_breaks_before_the_replacement(repo, inbox, monkeypatch, event):
    index, broken = inbox / "index.md", b"# Review inbox\n\n\xff note\n"
    (inbox / LATE).write_text("{}", encoding="utf-8")
    if event == "created":
        index.unlink()
    actions = {"created": lambda: index.write_bytes(MINE.lstrip().encode()), "removed": index.unlink,
               "undecodable": lambda: index.write_bytes(broken),
               "receipt stored": lambda: (inbox / "zz.json").write_text("{}", encoding="utf-8"),
               "receipt removed": (inbox / LATE).unlink}
    runs = stage(monkeypatch, inbox, actions[event])
    if event == "undecodable":
        with pytest.raises(ValueError, match="not UTF-8 and was left untouched"):
            indexer.index(repo, "memory/raw/inbox")
        assert index.read_bytes() == broken
    else:
        indexer.index(repo, "memory/raw/inbox")
        assert read(inbox) == produced(inbox) + (MINE if event == "created" else "")
    assert runs


@pytest.mark.parametrize("event", ["receipt stored", "stale index written", "note"])
def test_change_right_after_the_replacement_is_picked_up(repo, inbox, monkeypatch, event):
    replace, done, stale = os.replace, [], read(inbox)
    (inbox / LATE).write_text("{}", encoding="utf-8")

    def followed(source, target):
        replace(source, target)
        if not done:
            done.append(1)
            if event == "receipt stored":
                (inbox / "zz.json").write_text("{}", encoding="utf-8")
            elif event == "note":
                append(inbox)
            else:
                (inbox / "index.md").write_bytes((stale + MINE).encode())

    monkeypatch.setattr(storage.os, "replace", followed)
    indexer.index(repo, "memory/raw/inbox")
    assert done and read(inbox) == produced(inbox) + ("" if event == "receipt stored" else MINE)


@pytest.mark.parametrize("released", [True, False])
def test_access_denied_is_tried_again_and_then_reported(repo, inbox, monkeypatch, released):
    """What Windows answers while another program holds the file, on every system."""
    append(inbox)
    before, replace, denied = read(inbox), os.replace, []
    (inbox / LATE).write_text("{}", encoding="utf-8")
    monkeypatch.setattr(receipts, "PAUSE", 0)

    def busy(source, target):
        if released and len(denied) == 3:
            return replace(source, target)
        denied.append(1)
        raise PermissionError("held")

    monkeypatch.setattr(storage.os, "replace", busy)
    if released:
        indexer.index(repo, "memory/raw/inbox")
        assert read(inbox) == produced(inbox) + MINE
    else:
        with pytest.raises(PermissionError, match="held"):
            indexer.index(repo, "memory/raw/inbox")
        assert read(inbox) == before and len(denied) == receipts.ATTEMPTS
    assert not list(inbox.glob(".mdd-*"))


@pytest.mark.parametrize("route", ["explicit", "update_index", "meta"])
def test_denied_reading_is_tried_again_after_a_pause(repo, inbox, monkeypatch, route):
    append(inbox)
    (inbox / LATE).write_text("{}", encoding="utf-8")
    note = inbox / "note.md"
    note.write_text("# Note\n", encoding="utf-8")
    original, denied, pauses = Path.read_bytes, [], []

    def busy(path):
        if path == inbox / "index.md" and len(denied) < 3:
            denied.append(1)
            raise PermissionError("held")
        return original(path)

    with monkeypatch.context() as patch:
        patch.setattr(Path, "read_bytes", busy)
        patch.setattr(indexer, "time", SimpleNamespace(sleep=pauses.append))
        if route == "meta":
            indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
        else:
            ROUTES[route](repo)
    assert len(denied) == 3 and pauses == [receipts.PAUSE] * 3  # Only after a refusal, never after a success.
    assert read(inbox) == produced(inbox) + MINE
    assert ('status: "READ"' in note.read_text(encoding="utf-8")) == (route == "meta")


@pytest.mark.parametrize("failure", ["undecodable", "denied"])
def test_metadata_is_undone_when_the_index_cannot_be_written(repo, inbox, monkeypatch, failure):
    note, index = inbox / "note.md", inbox / "index.md"
    note.write_bytes(b"# Note\r\n")
    if failure == "undecodable":
        index.write_bytes(b"\xff\n")
    before, original = index.read_bytes(), Path.read_bytes

    def busy(path):
        if path == index and failure == "denied":
            raise PermissionError("held")
        return original(path)

    with monkeypatch.context() as patch:
        patch.setattr(Path, "read_bytes", busy)
        patch.setattr(receipts, "PAUSE", 0)
        with pytest.raises(ValueError if failure == "undecodable" else PermissionError):
            indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
    assert note.read_bytes() == b"# Note\r\n" and index.read_bytes() == before


@pytest.mark.skipif(os.name != "nt", reason="only Windows denies replacing an open file")
def test_index_open_in_another_program(repo, inbox):
    append(inbox)
    (inbox / LATE).write_text("{}", encoding="utf-8")
    with open(inbox / "index.md", "rb") as held:
        threading.Timer(0.3, held.close).start()
        indexer.index(repo, "memory/raw/inbox")
        assert held.closed
    assert read(inbox) == produced(inbox) + MINE


def test_metadata_of_the_index_itself(repo, inbox, monkeypatch):
    with monkeypatch.context() as patch:
        runs = stage(patch, inbox, lambda: append(inbox))
        with pytest.raises(ValueError, match="changed by another process"):
            indexer.set_metadata(repo, "memory/raw/inbox/index.md", {"status": "READ"})
    assert runs and read(inbox) == produced(inbox) + MINE
    indexer.set_metadata(repo, "memory/raw/inbox/index.md", {"status": "READ"})
    front, _, rest = read(inbox).partition("\n---\n")
    assert 'status: "READ"' in front and rest == produced(inbox) + MINE


def test_failed_index_does_not_restore_over_a_newer_edit(repo, inbox, monkeypatch):
    note = inbox / "note.md"
    note.write_text("# Note\n", encoding="utf-8")

    def fail(*args):
        note.write_bytes(note.read_bytes() + MINE.encode())
        raise OSError("Injected")

    monkeypatch.setattr(indexer, "write_index", fail)
    with pytest.raises(OSError, match="Injected"):
        indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
    assert note.read_bytes().endswith(MINE.encode())


@pytest.mark.parametrize("noted", [True, False])
def test_undone_compact_keeps_a_note_written_meanwhile(repo, inbox, monkeypatch, noted):
    memory.init(repo)
    before = read(inbox)
    (inbox / LATE).write_text("{}", encoding="utf-8")
    runs = stage(monkeypatch, inbox, lambda: append(inbox)) if noted else []
    update = memory.update_index

    def fail(root, directory):
        if directory.name == "memory":  # The last one.
            raise OSError("Injected")
        update(root, directory)

    monkeypatch.setattr(memory, "update_index", fail)
    with pytest.raises(ValueError, match="Injected; every change was undone"):
        memory.compact(repo, apply=True)
    assert bool(runs) == noted and read(inbox) == before + (MINE if noted else "")


def test_undone_compact_removes_the_index_it_created(repo, inbox, monkeypatch):
    memory.init(repo)
    (inbox / "index.md").unlink()
    update, seen = memory.update_index, []

    def fail(root, directory):
        if directory.name == "memory":  # The last one.
            seen.append((inbox / "index.md").exists())
            raise OSError("Injected")
        update(root, directory)

    monkeypatch.setattr(memory, "update_index", fail)
    with pytest.raises(ValueError, match="Injected; every change was undone"):
        memory.compact(repo, apply=True)
    assert seen == [True] and not (inbox / "index.md").exists()  # Absent, not empty.


SCRIPTS = {
    "note": lambda inbox: append(inbox),
    "removed": lambda inbox: (inbox / "index.md").unlink(missing_ok=True),
    "undecodable": lambda inbox: (inbox / "index.md").write_bytes(b"\xff\n"),
    "receipt": lambda inbox: (inbox / f"r-{len(list(inbox.iterdir()))}.json").write_text("{}", encoding="utf-8"),
    "raw entry": lambda inbox: append(inbox, "- [a b](a b.json)\n- [p\\!q](p\\!q.json)\n"),
}


@pytest.mark.parametrize("script", SCRIPTS)
@pytest.mark.parametrize("times", [1, 3, 1000])
def test_same_interleaving_ends_the_same_in_the_hub(repo, inbox, evolution, monkeypatch, capsys, script, times):
    twin = importlib.import_module("mdd_hub.receipts")
    assert (receipts.ATTEMPTS, receipts.PAUSE) == (twin.ATTEMPTS, twin.PAUSE)
    (inbox / "a b.json").write_text("{}", encoding="utf-8")
    other = repo.parent / "twin"
    shutil.copytree(repo, other)
    results = []
    for module, call, root in ((receipts, lambda: indexer.index(repo, "memory/raw/inbox"), repo),
                               (twin, lambda: twin.update(other, other / "memory/raw/inbox"), other)):
        folder = root / "memory/raw/inbox"
        monkeypatch.setattr(module, "PAUSE", 0)
        monkeypatch.setattr(module, "ATTEMPTS", 5)
        with monkeypatch.context() as patch:
            runs = stage(patch, folder, lambda folder=folder: SCRIPTS[script](folder), times)
            try:
                call()
                error = None
            except ValueError as exc:
                error = str(exc).replace(str(root), "")
        results.append((error, len(runs), {p.name: p.read_bytes() for p in folder.iterdir()}))
    client, hub = results
    if times == 1000 and script in ("note", "receipt", "raw entry"):  # Deliberate: the Client warns where the Hub fails and tries later.
        assert client[0] is None and "kept changing" in hub[0] and "[INDEX-WARNING]" in capsys.readouterr().err
        client = (hub[0], *client[1:])
    assert client == hub and client[1]


# REQ-136: many programs empty the index before writing it again.

INDEX_ROUTES = ["explicit", "update_index", "meta"]


def timeline(monkeypatch, module, index, frames):
    """Replace the pauses: each one writes the next content (None: delete; "keep": nothing happens)."""
    pauses, frames = [], iter(frames)

    def sleep(seconds):
        pauses.append(seconds)
        frame = next(frames, "keep")
        if frame is None:
            index.unlink(missing_ok=True)
        elif frame != "keep":
            index.write_bytes(frame)

    monkeypatch.setattr(module, "time", SimpleNamespace(sleep=sleep))
    return pauses


def run(repo, inbox, route):
    if route == "meta":
        (inbox / "note.md").write_text("# Note\n", encoding="utf-8")
        indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
    else:
        ROUTES[route](repo)


@pytest.mark.parametrize("route", INDEX_ROUTES)
@pytest.mark.parametrize("empty", [b"", b"\xef\xbb\xbf", b"\r\n \t\n"])
@pytest.mark.parametrize("moment", ["before the reading", "before the replacement"])
def test_index_emptied_by_another_program_keeps_the_notes(repo, inbox, monkeypatch, capsys, route, empty, moment):
    append(inbox)
    index, full = inbox / "index.md", (inbox / "index.md").read_bytes()
    (inbox / LATE).write_text("{}", encoding="utf-8")
    pauses = timeline(monkeypatch, indexer, index, ["keep", "keep", full[:20], full + b"More.\n"])
    if moment == "before the reading":
        index.write_bytes(empty)
    elif route == "meta":  # The first write of this route is the document: empty the index right after it.
        original = indexer.write_index
        monkeypatch.setattr(indexer, "write_index", lambda *args, **options: (stage(monkeypatch, inbox, lambda: index.write_bytes(empty)),
                                                                              original(*args, **options)))
    else:
        stage(monkeypatch, inbox, lambda: index.write_bytes(empty))
    run(repo, inbox, route)
    assert read(inbox) == produced(inbox) + MINE + "More.\n"  # Neither the empty file nor the first half was used.
    assert len(pauses) >= 5 and capsys.readouterr().err == "" and not list(inbox.glob(".mdd-*"))


@pytest.mark.parametrize("route", INDEX_ROUTES)
@pytest.mark.parametrize("empty", [b"", b"\xef\xbb\xbf\r\n"])
def test_index_that_stays_empty_is_rebuilt_with_a_warning(repo, inbox, monkeypatch, capsys, route, empty):
    (inbox / "index.md").write_bytes(empty)
    pauses = timeline(monkeypatch, indexer, inbox / "index.md", [])
    run(repo, inbox, route)
    assert read(inbox).removeprefix("\ufeff").split() == produced(inbox).split()
    assert len(pauses) == receipts.GRACE + 1 < receipts.ATTEMPTS  # The last one confirms what was written.
    streams = capsys.readouterr()
    assert streams.err.count("[INDEX-WARNING]") == 1 and "stayed empty and was rebuilt" in streams.err and streams.out == ""
    indexer.index(repo, "memory/raw/inbox")
    assert capsys.readouterr().err == ""


def test_notes_that_return_after_the_grace_are_kept(repo, inbox, monkeypatch, capsys):
    index = inbox / "index.md"
    append(inbox)
    full = index.read_bytes()
    index.write_bytes(b"")
    timeline(monkeypatch, indexer, index, [])
    runs = stage(monkeypatch, inbox, lambda: index.write_bytes(full))
    indexer.index(repo, "memory/raw/inbox")
    assert runs and read(inbox) == produced(inbox) + MINE and capsys.readouterr().err == ""


@pytest.mark.parametrize("target", ["note.md", "index.md"])
def test_index_that_keeps_being_emptied_is_left_alone(repo, inbox, monkeypatch, capsys, target):
    index = inbox / "index.md"
    (inbox / "note.md").write_text("# Note\n", encoding="utf-8")
    index.write_bytes(b"")
    pauses = timeline(monkeypatch, indexer, index, [b"" if n % 2 else b"Part %d" % n for n in range(1000)])
    if target == "note.md":
        indexer.set_metadata(repo, "memory/raw/inbox/note.md", {"status": "READ"})
        assert "[INDEX-WARNING]" in capsys.readouterr().err
    else:
        with pytest.raises(ValueError, match="still being saved"):
            indexer.set_metadata(repo, "memory/raw/inbox/index.md", {"status": "READ"})
    assert len(pauses) == receipts.ATTEMPTS - 1 and index.read_bytes() in (b"", b"Part %d" % (len(pauses) - 1))


def test_metadata_of_an_emptied_index_waits_for_its_text(repo, inbox, monkeypatch):
    append(inbox)
    index, full, original, denied = inbox / "index.md", (inbox / "index.md").read_bytes(), Path.read_bytes, []

    def busy(path):
        if path == index and len(denied) < 2:
            denied.append(1)
            raise PermissionError("held")
        return original(path)

    index.write_bytes(b"")
    timeline(monkeypatch, indexer, index, ["keep", "keep", "keep", full])
    monkeypatch.setattr(Path, "read_bytes", busy)
    indexer.set_metadata(repo, "memory/raw/inbox/index.md", {"status": "READ"})
    front, _, rest = read(inbox).partition("\n---\n")
    assert len(denied) == 2 and 'status: "READ"' in front and rest == produced(inbox) + MINE


def test_hub_answers_the_same_to_every_timeline(repo, inbox, evolution, monkeypatch, capsys, caplog):
    twin = importlib.import_module("mdd_hub.receipts")
    assert receipts.GRACE == twin.GRACE and receipts.GRACE < receipts.ATTEMPTS
    for name in ("blank", "Settling"):
        assert inspect.getsource(getattr(receipts, name)) == inspect.getsource(getattr(twin, name))
    monkeypatch.setattr(receipts, "GRACE", 3)
    monkeypatch.setattr(twin, "GRACE", 3)
    monkeypatch.setattr(receipts, "ATTEMPTS", 12)
    monkeypatch.setattr(twin, "ATTEMPTS", 12)
    source, index, seen = random.Random(136), inbox / "index.md", set()
    full = produced(inbox).encode() + MINE.encode()
    for _ in range(400):
        frames = source.choices([b"", b"", b"\r\n", None, full, full[:40], b"Other.\n", "keep", "keep"], k=source.randint(1, 14))
        results = []
        for module, call in ((indexer, lambda: indexer.index(repo, "memory/raw/inbox")), (twin, lambda: twin.update(repo, inbox))):
            index.write_bytes(b"")
            caplog.clear()
            with monkeypatch.context() as patch:
                pauses = timeline(patch, module, index, frames)
                try:
                    call()
                    failed = False
                except ValueError as exc:
                    assert "busy or kept changing" in str(exc)
                    failed = True
            messages = capsys.readouterr().err + caplog.text
            failed = failed or "kept changing" in messages
            results.append((failed, messages.count("stayed empty and was rebuilt"), len(pauses), index.read_bytes() if index.exists() else None))
        assert results[0] == results[1], frames
        seen.add(results[0][:2])
    assert {(False, 0), (False, 1), (True, 0)} <= seen


def leaving(repo):
    """Twelve homologated reports: the two oldest leave, and the inbox index links to the first."""
    memory.init(repo)
    for n in range(12):
        (repo / f"memory/reports/rep-{n:02}.md").write_text(
            f"---\nid: REP-{n:02}\ntitle: R\nstatus: HOMOLOGATED\ndate: 2026-01-01\n---\n# R\n", encoding="utf-8")
    append(repo / "memory/raw/inbox", LINK)


LINK = "\nSee [the report](../../reports/rep-00.md).\n"
MOVED = LINK.replace("rep-00", "archive/original/rep-00")


@pytest.mark.parametrize("event", ["note", "emptied"])
def test_compact_repairs_links_from_fresh_bytes(repo, inbox, monkeypatch, capsys, event):
    leaving(repo)
    index = inbox / "index.md"
    full = index.read_bytes()
    timeline(monkeypatch, indexer, index, ["keep", full[:30], full + MINE.encode()] if event == "emptied" else [])
    runs = stage(monkeypatch, inbox, lambda: index.write_bytes(b"") if event == "emptied" else append(inbox, LINK + MINE))
    memory.compact(repo, apply=True)
    assert runs and read(inbox) == produced(inbox) + MOVED + (MOVED if event == "note" else "") + MINE
    assert not (repo / "memory/reports/rep-00.md").exists() and capsys.readouterr().err == ""


@pytest.mark.parametrize("moment", ["first", "second"])
def test_compact_starts_over_an_emptied_index(repo, inbox, monkeypatch, moment):
    """Empty while the plan is made, whichever reading sees it."""
    leaving(repo)
    index, prepare, calls = inbox / "index.md", memory._prepare, []
    full = index.read_bytes()

    def emptied(*args):
        calls.append(1)
        index.write_bytes(b"" if len(calls) == ["first", "second"].index(moment) + 1 else full)
        return prepare(*args)

    timeline(monkeypatch, indexer, index, ["keep", full])
    monkeypatch.setattr(memory, "_prepare", emptied)
    memory.compact(repo, apply=True)
    assert len(calls) == 2 and read(inbox) == produced(inbox) + MOVED


def test_compact_is_undone_when_the_links_cannot_be_repaired(repo, inbox, monkeypatch):
    leaving(repo)
    before = {path: path.read_bytes() for path in repo.rglob("*") if path.is_file()}
    monkeypatch.setattr(receipts, "PAUSE", 0)
    runs = stage(monkeypatch, inbox, lambda: append(inbox), 1000)
    with pytest.raises(ValueError, match="still has links to repair; every change was undone"):
        memory.compact(repo, apply=True)
    assert read(inbox).endswith(MOVED) is False and read(inbox) == produced(inbox) + LINK + MINE * len(runs)
    after = {path: path.read_bytes() for path in repo.rglob("*") if path.is_file()}
    assert {path for path in after if after[path] != before.get(path)} == {inbox / "index.md"} and after.keys() == before.keys()


def test_note_saved_while_compact_is_undone_is_kept(repo, inbox, monkeypatch):
    leaving(repo)
    update, runs = memory.update_index, []

    def fail(root, directory):
        if directory.name == "memory":  # The last one: from here on, only the undoing writes in the inbox.
            runs.append(stage(monkeypatch, inbox, lambda: append(inbox)))
            raise OSError("Injected")
        update(root, directory)

    monkeypatch.setattr(memory, "update_index", fail)
    with pytest.raises(ValueError, match="not undone, check by hand: memory/raw/inbox/index.md"):
        memory.compact(repo, apply=True)
    assert runs[0] and read(inbox) == produced(inbox) + MOVED + MINE


def test_old_link_that_arrives_after_the_first_repair_is_repaired(repo, inbox, monkeypatch):
    leaving(repo)
    write_index, calls = indexer.write_index, []

    def followed(root, directory, *args, **options):
        write_index(root, directory, *args, **options)
        if directory == inbox:
            calls.append(1)
            if len(calls) == 1:
                append(inbox, LINK)

    monkeypatch.setattr(indexer, "write_index", followed)
    memory.compact(repo, apply=True)
    assert len(calls) == 2 and read(inbox) == produced(inbox) + MOVED * 2


def test_links_are_repaired_before_any_document_leaves(repo, inbox, monkeypatch):
    leaving(repo)
    unlink, gone = Path.unlink, []

    def recorded(path, **options):
        gone.append(path.name)
        unlink(path, **options)

    monkeypatch.setattr(receipts, "PAUSE", 0)
    monkeypatch.setattr(Path, "unlink", recorded)
    stage(monkeypatch, inbox, lambda: append(inbox), 1000)
    with pytest.raises(ValueError, match="still has links to repair"):
        memory.compact(repo, apply=True)
    assert "rep-00.md" in {path.name for path in (repo / "memory/reports").iterdir()}
    # Undoing removes the copies in archive/original, which have the same names: once each.
    assert [gone.count(f"rep-{n:02}.md") for n in range(2)] == [1, 1]


def test_absent_index_is_not_created_to_repair_links(repo, inbox):
    leaving(repo)
    for path in inbox.iterdir():
        path.unlink()
    memory.compact(repo, apply=True)
    assert not list(inbox.iterdir()) and not (repo / "memory/reports/rep-00.md").exists()


def test_links_repaired_in_the_last_attempt_count(repo, inbox, monkeypatch, capsys):
    leaving(repo)
    monkeypatch.setattr(receipts, "ATTEMPTS", 1)
    memory.compact(repo, apply=True)
    assert "[INDEX-WARNING]" in capsys.readouterr().err and read(inbox) == produced(inbox) + MOVED


def test_busy_index_without_links_only_warns_in_compact(repo, inbox, monkeypatch, capsys):
    leaving(repo)
    (inbox / "index.md").write_bytes(produced(inbox).encode())
    (inbox / LATE).write_text("{}", encoding="utf-8")
    monkeypatch.setattr(receipts, "PAUSE", 0)
    stage(monkeypatch, inbox, lambda: append(inbox), 1000)
    memory.compact(repo, apply=True)
    assert "[INDEX-WARNING]" in capsys.readouterr().err and not (repo / "memory/reports/rep-00.md").exists()


def test_undone_compact_waits_for_an_emptied_index(repo, inbox, monkeypatch):
    leaving(repo)
    index, before, update, repaired = inbox / "index.md", read(inbox), memory.update_index, []

    def fail(root, directory):
        if directory.name == "memory":  # The last one.
            repaired.append(index.read_bytes())
            timeline(monkeypatch, indexer, index, ["keep", repaired[0][:30], repaired[0]])
            index.write_bytes(b"")
            raise OSError("Injected")
        update(root, directory)

    monkeypatch.setattr(memory, "update_index", fail)
    with pytest.raises(ValueError, match="Injected; every change was undone"):
        memory.compact(repo, apply=True)
    assert MOVED.encode() in repaired[0] and read(inbox) == before
