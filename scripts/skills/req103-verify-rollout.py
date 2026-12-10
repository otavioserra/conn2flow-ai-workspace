"""Refresh the approved selection and prove all other skill bytes were preserved."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
SELECTED = ["c2f-infra-health-check", "c2f-payment-gateways", "c2f-persona-executor", "mdd-workflow",
            "c2f-project-pipeline-and-tasks", "mdd-memory-gardening", "c2f-mdd-indexing-and-handoffs",
            "c2f-persona-architect", "c2f-hooks-system", "c2f-ai-features"]
KITS = [".gemini", ".claude", ".codex", ".cursor", ".github"]


def unselected(root):
    result = {}
    for kit in KITS:
        folder = root / kit / "skills"
        if not folder.is_dir():
            continue
        for skill in folder.iterdir():
            if skill.name in SELECTED or not skill.is_dir() or skill.is_symlink():
                continue
            for path in skill.rglob("*"):
                if path.is_file():
                    result[path.relative_to(root).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return result


summary = {"selected": SELECTED, "new_worktrees": 0, "satellites": []}
for name in ("conn2flow", "conn2flow-site"):
    root = ROOT.parent / name
    before = unselected(root)
    report = ROOT / f"completions/BATCH-105-{name}-final-sync.json"
    result = subprocess.run(["node", str(ROOT / "scripts/skills/sync-skills.cjs"), "--apply", *SELECTED,
                             "--target", str(root), "--existing-kits", "--report", str(report)],
                            capture_output=True, encoding="utf-8", cwd=ROOT, check=False)
    if result.returncode not in (0, 1) or not report.is_file():
        raise RuntimeError(result.stderr or result.stdout)
    data = json.loads(report.read_text(encoding="utf-8"))
    selected_failures = [item for item in data["divergentes"] if item["skill"].split("/")[0] in SELECTED]
    assert not selected_failures and not data["skills_locais_alteradas"], selected_failures
    assert unselected(root) == before, "Unselected skill bytes changed"
    checked = 0
    for kit in KITS:
        folder = root / kit / "skills"
        if not folder.is_dir():
            continue
        for skill in SELECTED:
            for source in (ROOT / ".gemini/skills" / skill).rglob("*.md"):
                target = folder / skill / source.relative_to(ROOT / ".gemini/skills" / skill)
                assert target.read_bytes().replace(b"\r\n", b"\n") == source.read_bytes().replace(b"\r\n", b"\n"), str(target)
                checked += 1
    doctor = subprocess.run([sys.executable, "-m", "mdd_client.cli", "doctor", "--fix", "--refresh",
                             "--path", str(root), "--matrix", str(ROOT), "--core", str(ROOT.parent / "conn2flow"), "--json"],
                            capture_output=True, encoding="utf-8", cwd=ROOT, check=False,
                            env={**os.environ, "PYTHONUTF8": "1"})
    state = json.loads(doctor.stdout)
    assert state["pending"] == ["archive_memory_v2"], state
    summary["satellites"].append({"repo": name, "selected_status": "PASS", "selected_files_verified": checked,
                                  "unselected_files_preserved": len(before), "full_catalog_status": data["status"],
                                  "out_of_scope_divergences": len(data["divergentes"]), "infra": state})
(ROOT / "completions/BATCH-105-rollout-verification.json").write_bytes((json.dumps(summary, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
print(json.dumps({"satellites": [{key: value for key, value in item.items() if key != "infra"} for item in summary["satellites"]],
                  "new_worktrees": 0}, ensure_ascii=False))
