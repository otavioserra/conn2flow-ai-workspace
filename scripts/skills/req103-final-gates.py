"""Collect final local gate results without claiming unavailable Core capabilities."""
import json
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET

from mdd_client import memory, skill_eval

ROOT = Path(__file__).resolve().parents[2]


def load(relative):
    return json.loads((ROOT / relative).read_text(encoding="utf-8"))


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, encoding="utf-8", check=False)


evals = skill_eval.run(ROOT)
(ROOT / "completions/BATCH-105-evals.json").write_bytes((json.dumps(evals, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
assert evals["status"] == "EVAL-PASS" and evals["passed"] == 25
budget = run(["node", "scripts/skills/generate-skills-index.cjs", "--budget-report"])
budget = json.loads(budget.stdout)
assert budget["skills"] == 49 and budget["counts"] == {"OVER": 0, "NEAR": 0, "OK": 49}
index = run(["node", "scripts/skills/generate-skills-index.cjs", "--check"])
assert index.returncode == 0, index.stdout + index.stderr
docs = run(["node", "scripts/docs/validate-public-docs.cjs", "--report", "completions/BATCH-105-public-docs.json"])
assert docs.returncode == 0, docs.stdout + docs.stderr
audit = load("completions/BATCH-105-skills-audit.json")
assert audit["status"] == "PASS" and not audit["translation_drift"] and not audit["translation_copy_divergence"]
health = memory.status(ROOT)
assert health["healthy"]
links = load("completions/BATCH-105-memory-links.json")
assert links["orphaned"] == 0
suite = ET.parse(ROOT / "completions/BATCH-105-pytest.xml").getroot().find("testsuite")
assert suite is not None and int(suite.get("failures")) == 0 and int(suite.get("errors")) == 0
coverage = load("completions/BATCH-105-coverage.json")
assert coverage["totals"]["percent_covered"] >= 95
infra = next(value for key, value in coverage["files"].items() if key.replace("\\", "/").endswith("/infra.py"))
assert infra["summary"]["percent_covered"] >= 95
diff = run(["git", "-c", "core.safecrlf=false", "diff", "--check"])
assert diff.returncode == 0, diff.stdout + diff.stderr
report = {"status": "LOCAL-GATES-PASS", "core_dependency": "REQ-341 / BATCH-350: archive_memory_v2 unavailable on Core main",
          "evals": {"passed": evals["passed"], "total": evals["scenarios"]}, "budget": budget,
          "pytest": {key: suite.get(key) for key in ("tests", "failures", "errors", "skipped", "time")},
          "coverage_percent": coverage["totals"]["percent_covered"], "doctor_coverage_percent": infra["summary"]["percent_covered"],
          "skills_targets": audit["alvos"], "translation_drift": 0, "memory": health,
          "links": links, "rollout": load("completions/BATCH-105-rollout-verification.json"),
          "public_docs": {key: load("completions/BATCH-105-public-docs.json")[key] for key in ("status", "relativeLinks", "canonicalSkills")},
          "diff_check": "PASS"}
(ROOT / "completions/BATCH-105-final-gates.json").write_bytes((json.dumps(report, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
print(json.dumps({key: value for key, value in report.items() if key not in ("budget", "rollout", "links", "memory")}, ensure_ascii=False))
