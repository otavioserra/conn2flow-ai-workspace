import hashlib
import json

import pytest
from mdd_client.cli import app
from mdd_client.memory import init
from mdd_client.sync import customize, sync
from test_sync import MATRIX
from typer.testing import CliRunner


def test_exact_customization_survives_sync_and_local_change_reopens(tmp_path):
    init(tmp_path)
    sync(tmp_path, MATRIX)
    target = ".claude/skills/c2f-ai-features/SKILL.md"
    local = tmp_path / target
    local.write_bytes(b"intentional local behavior")
    missing = tmp_path / ".codex/skills/c2f-ai-features/SKILL.md"
    seed = missing.read_bytes()
    missing.unlink()
    mixed = sync(tmp_path, MATRIX, True)
    assert mixed["status"] == "FAIL"
    assert all(item["path"] for item in mixed["divergentes"])
    assert {item["motivo"] for item in mixed["divergentes"]} == {"ausente", "conteúdo diferente"}
    missing.write_bytes(seed)
    result = CliRunner().invoke(app, ["sync", "--path", str(tmp_path), "--matrix", str(MATRIX), "--customize", target])
    assert result.exit_code == 0, result.output
    entry = json.loads(result.output)["customization"]
    assert entry["local_sha256"] == hashlib.sha256(local.read_bytes()).hexdigest()
    audit = sync(tmp_path, MATRIX, True)
    assert audit["status"] == "PASS" and audit["customizadas"][0]["path"] == target
    assert len(audit["sha256"]) == 50
    assert sync(tmp_path, MATRIX)["status"] == "PASS"
    assert local.read_bytes() == b"intentional local behavior"
    customize(tmp_path, MATRIX, target)  # Existing manifest, atomic update.
    with pytest.raises(ValueError, match="changed since audit"):
        customize(tmp_path, MATRIX, target, "stale", entry["seed_sha256"])
    customize(tmp_path, MATRIX, target, entry["local_sha256"], entry["seed_sha256"])
    manifest = tmp_path / "memory/sync-customizations.json"
    data = json.loads(manifest.read_text())
    data[target]["seed_sha256"] = "old seed"
    manifest.write_text(json.dumps(data))
    assert sync(tmp_path, MATRIX, True)["status"] == "FAIL"
    customize(tmp_path, MATRIX, target)
    local.write_bytes(b"new local change")
    assert sync(tmp_path, MATRIX, True)["status"] == "FAIL"


LF_LOCAL = b"---\nname: local\n---\nintentional behavior\n"
CUSTOMIZED = ".claude/skills/c2f-ai-features/SKILL.md"


def _lf(data: bytes) -> bytes:
    return data.replace(b"\r\n", b"\n")


def _crlf(data: bytes) -> bytes:
    return _lf(data).replace(b"\n", b"\r\n")


def _acknowledge(root, local: bytes, recorded_local: bytes, recorded_seed: bytes):
    """Kits in sync, one local copy on disk and a manifest with the given recorded bytes."""
    init(root)
    sync(root, MATRIX)
    path = root / CUSTOMIZED
    path.write_bytes(local)
    entry = {"local_sha256": hashlib.sha256(recorded_local).hexdigest(),
             "seed_sha256": hashlib.sha256(recorded_seed).hexdigest()}
    (root / "memory/sync-customizations.json").write_text(json.dumps({CUSTOMIZED: entry}), encoding="utf-8")
    return path


@pytest.mark.parametrize(("on_disk", "recorded"), [(_crlf, _lf), (_lf, _crlf)], ids=["crlf-disk-lf-manifest", "lf-disk-crlf-manifest"])
def test_customization_is_recognized_across_line_endings(tmp_path, on_disk, recorded):
    seed = (MATRIX / ".gemini/skills/c2f-ai-features/SKILL.md").read_bytes()
    local = _acknowledge(tmp_path, on_disk(LF_LOCAL), recorded(LF_LOCAL), recorded(seed))
    audit = sync(tmp_path, MATRIX, True)
    assert audit["status"] != "FAIL" and audit["divergentes"] == []
    assert [item["path"] for item in audit["customizadas"]] == [CUSTOMIZED]
    assert sync(tmp_path, MATRIX)["escritos"] == []  # --apply --all must not overwrite it.
    assert local.read_bytes() == on_disk(LF_LOCAL)


@pytest.mark.parametrize("changed", ["local", "seed"])
def test_real_content_change_is_refused_despite_line_endings(tmp_path, changed):
    seed = _lf((MATRIX / ".gemini/skills/c2f-ai-features/SKILL.md").read_bytes())
    local = LF_LOCAL + b"unreviewed\n" if changed == "local" else LF_LOCAL
    _acknowledge(tmp_path, _crlf(local), LF_LOCAL, seed + b"older seed\n" if changed == "seed" else seed)
    audit = sync(tmp_path, MATRIX, True)
    assert audit["status"] == "FAIL" and audit["customizadas"] == []
    assert [item["path"] for item in audit["divergentes"]] == [CUSTOMIZED]


def test_changed_seed_reopens_and_missing_files_fail(tmp_path):
    init(tmp_path)
    matrix = tmp_path / "matrix"
    source = matrix / ".gemini/skills/example/SKILL.md"
    source.parent.mkdir(parents=True)
    source.write_bytes(b"seed")
    target = ".codex/skills/example/SKILL.md"
    local = tmp_path / target
    local.parent.mkdir(parents=True)
    local.write_bytes(b"local")
    old = customize(tmp_path, matrix, target)
    source.write_bytes(b"new seed")
    assert old["seed_sha256"] != hashlib.sha256(source.read_bytes()).hexdigest()
    with pytest.raises(ValueError):
        customize(tmp_path, matrix, "../escape")
    with pytest.raises(ValueError, match="kit/skills"):
        customize(tmp_path, matrix, "README.md")
    with pytest.raises(FileNotFoundError):
        customize(tmp_path, matrix, ".codex/skills/absent/SKILL.md")
