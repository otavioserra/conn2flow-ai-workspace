"""Audit links with original-snapshot provenance; repair only known moved references."""
import json
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

from mdd_client import memory
from mdd_client.storage import lock, write

root = Path(__file__).resolve().parents[2]
receipt = json.loads((root / "completions/BATCH-105-retention.json").read_text(encoding="utf-8"))
moves = {root / item["source"]: root / item["original"] for item in receipt["originals_verified"]
         if item["source"] in receipt["plan"]["archive"]}
repaired = []
with lock(root):
    for path in memory.files(root):
        if path.suffix != ".md" or ("archive" in path.parts and "original" in path.parts):
            continue
        before = path.read_bytes().decode("utf-8")
        after = memory.relink(before, path, path, moves, root)
        if before != after:
            write(root, path, after)
            repaired.append(path.relative_to(root).as_posix())

# Immutable snapshots retain links relative to their documented source location.
# This does not rewrite snapshots or claim the legacy Core checker understands provenance.
origins = {}
relocated = {}
for path in memory.files(root):
    if path.suffix != ".md" or "compacted" not in path.parts:
        continue
    text = path.read_text(encoding="utf-8")
    origin = re.search(r"^Original location: (.+)$", text, re.M)
    original = re.search(r"\[Original\]\(<([^>]+)>\)", text)
    if origin and original:
        snapshot = (path.parent / unquote(original[1])).resolve()
        location = (root / origin[1]).resolve()
        origins[snapshot] = location
        relocated[location] = snapshot

broken, checked, provenance = [], 0, 0
for path in memory.files(root):
    if path.suffix != ".md":
        continue
    body = path.read_text(encoding="utf-8")
    body = re.sub(r"```.*?```|~~~.*?~~~|`[^`\n]*`", "", body, flags=re.S)
    for match in memory.LINK.finditer(body):
        target = match["target"].strip("<>")
        parts = urlsplit(target)
        if parts.scheme or parts.netloc or not parts.path:
            continue
        checked += 1
        physical = (path.parent / unquote(parts.path)).resolve()
        if physical.exists():
            continue
        context = origins.get(path.resolve())
        if context:
            logical = (context.parent / unquote(parts.path)).resolve()
            logical = relocated.get(logical, logical)
            if logical.exists():
                provenance += 1
                continue
        broken.append({"source": path.relative_to(root).as_posix(), "target": target})

report = {"status": "FAIL" if broken else "PASS", "checked": checked, "orphaned": len(broken),
          "snapshot_links_resolved_by_source_provenance": provenance,
          "repaired_narratives": repaired, "broken": broken,
          "legacy_core_limitation": "Core before REQ-341 scans snapshot links from their physical archive location."}
(root / "completions/BATCH-105-memory-links.json").write_bytes((json.dumps(report, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
print(json.dumps(report, ensure_ascii=False))
raise SystemExit(bool(broken))
