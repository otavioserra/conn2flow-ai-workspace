"""Apply approved-only retention and record byte preservation; no ad hoc moves."""
import hashlib
import json
import sys
from pathlib import Path

from mdd_client import memory

root = Path(__file__).resolve().parents[2]
plan = memory.compact(root, approved_only=True)
if not plan["archive"] and not plan["trim"] and (root / "completions/BATCH-105-retention.json").exists():
    print("Retention already applied; original preservation receipt retained.")
    sys.exit(0)
before = {relative: hashlib.sha256((root / relative).read_bytes()).hexdigest() for relative in [*plan["archive"], *plan["trim"]]}
result = memory.compact(root, apply=True, approved_only=True)
preserved = []
for relative, digest in before.items():
    source = root / relative
    candidates = list((source.parent / "archive/original").glob(source.stem + "*" + source.suffix))
    matches = [path for path in candidates if hashlib.sha256(path.read_bytes()).hexdigest() == digest]
    assert matches, f"Original bytes not preserved: {relative}"
    preserved.append({"source": relative, "original": matches[0].relative_to(root).as_posix(), "sha256": digest})
report = {"plan": plan, "result": result, "originals_verified": preserved}
target = root / "completions/BATCH-105-retention.json"
target.write_bytes((json.dumps(report, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
print(json.dumps({"archived": plan["archive"], "trimmed": plan["trim"], "originals_verified": len(preserved), "health": result["health"]}, ensure_ascii=False))
