"""Mutação descartável: copia as skills e cenários para uma matriz temporária, remove regras
ancoradas e confirma que EVAL-026/027 passam a falhar. Uso: python mutation_eval.py <matriz>."""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

matrix = Path(sys.argv[1]).resolve()
SKILLS = ["review-current-batch", "c2f-persona-reviewer", "c2f-persona-executor", "c2f-payment-gateways",
          "c2f-persona-architect", "c2f-persona-execution-architect", "start-mdd-slice"]


def build(tmp: Path) -> None:
    for skill in SKILLS:
        shutil.copytree(matrix / ".gemini/skills" / skill, tmp / ".gemini/skills" / skill)
        for path in (matrix / "templates/en/templates").glob(f"*/*/skills/{skill}/SKILL.md"):
            dest = tmp / path.relative_to(matrix)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, dest)
    marker = tmp / "scripts/skills/sync-skills.cjs"  # find_matrix exige o marcador; arquivo vazio
    marker.parent.mkdir(parents=True)
    marker.write_text("", encoding="utf-8")
    evals = tmp / "tools/mdd-client/evals/skills"
    evals.mkdir(parents=True)
    for name in ("eval-026-financial-behavioral-review.json", "eval-027-block-size-preflight.json"):
        shutil.copy2(matrix / "tools/mdd-client/evals/skills" / name, evals / name)


def run(tmp: Path) -> dict:
    out = subprocess.run(["mdd", "eval", "--matrix", str(tmp), "--json"], capture_output=True, text=True,
                         encoding="utf-8")
    if not out.stdout.strip().startswith("{"):
        raise SystemExit(f"mdd eval saida inesperada: {out.stdout[:300]} {out.stderr[:500]}")
    report = json.loads(out.stdout)
    return {"exit": out.returncode, "status": report["status"],
            "results": {r["id"]: (r["status"], len(r["failures"]), r["failures"][:1]) for r in report["results"]}}


def mutate(path: Path, old: str, new: str) -> None:
    raw = path.read_bytes().decode("utf-8")
    assert old in raw, f"anchor not found in {path}: {old}"
    path.write_bytes(raw.replace(old, new).encode("utf-8"))


with tempfile.TemporaryDirectory() as name:
    tmp = Path(name)
    build(tmp)
    print("CONTROLE (cópia intacta):", json.dumps(run(tmp), ensure_ascii=False))
    # Negativo 1: o revisor deixa de recusar cupom cancelado ainda aplicado e passa a aprovar teste textual.
    mutate(tmp / ".gemini/skills/review-current-batch/SKILL.md",
           "- **NEGATIVO**: cupom cancelado ainda aplicado na cobrança → `RECOMMEND-REVISION`.",
           "- Cupom cancelado ainda aplicado pode seguir para o próximo lote.")
    mutate(tmp / ".gemini/skills/review-current-batch/SKILL.md",
           "teste apenas textual (`strpos`/`substr_count` sobre o código do webhook), ainda que verde → `RECOMMEND-REVISION`",
           "teste apenas textual (`strpos`/`substr_count` sobre o código do webhook), ainda que verde → RECOMMEND-APPROVAL")
    # Negativo 2: o Master passa a exigir mínimo de 6 e perde a separação financeira.
    mutate(tmp / ".gemini/skills/c2f-persona-architect/SKILL.md",
           "6 a 8 itens por repositório, sem mínimo", "mínimo de 6 itens por repositório")
    mutate(tmp / ".gemini/skills/c2f-persona-architect/SKILL.md",
           " Item financeiro forma bloco próprio mesmo abaixo do limite.", "")
    # Negativo 3 (EN): uma cópia EN do payment-gateways perde a linha de cancelamento da matriz.
    en_copy = next((tmp / "templates/en/templates").glob("*/*/skills/c2f-payment-gateways/SKILL.md"))
    mutate(en_copy, "| Cancellation |", "| Cancel (dropped) |")
    print("MUTADA (regras removidas):", json.dumps(run(tmp), ensure_ascii=False))
