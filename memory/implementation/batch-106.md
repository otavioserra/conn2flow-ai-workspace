---
id: "BATCH-106"
title: "Hotfix CI MDD Python: lint ruff em infra.py e test_infra.py"
status: "HOMOLOGATED"
req: "REQ-104"
date: "2026-12-10"
topology: "dupla"
autonomy: "supervisionado"
category: "B"
---

# BATCH-106 — Hotfix CI `MDD Python` (REQ-104)

Categoria B (lint e testes locais); sem deploy, sem commit, sem push.

## Escopo executado

- `tools/mdd-client/src/mdd_client/infra.py`: `timezone.utc` ➔ `datetime.UTC` (import `from datetime import UTC, datetime`).
- `tools/mdd-client/tests/test_infra.py`: imports reordenados (`I001`) e `pathlib.Path` não usado removido (`F401`).
- `tools/mdd-client/tests/test_eval.py` (ajuste adicional necessário): `test_req103_evals_reject_the_previous_corpus` lia o corpus anterior em `HEAD:`; após o commit `fda3671` (REQ-103) o `HEAD` já contém a skill nova e 2 testes falhavam. A referência passou a ser o commit `90af52a` (último pré-REQ-103). Sem esse ajuste não havia 218/218.

## Evidências

| Comando | Resultado |
| --- | --- |
| `python -m ruff check tools` | `All checks passed!` (exit 0) |
| `pytest --cov=mdd_client` (em `tools/mdd-client`) | `218 passed`, cobertura total 96%, `infra.py` 100% |

Observação: `ruff --fix` reportou 6 correções (4 do CI + 2 de ordenação/formatação equivalentes). Ambiente local exigiu `pip install -e ".[test]"` (ruff, pytest-cov, dependências).

## Critérios de aceite

- [x] `ruff check tools` exit 0
- [x] `pytest` 218/218 PASS, cobertura >= 95%
- [x] Evidências registradas neste lote

## Pendências

- Revisão do Macro-Arquiteto (`dupla`); commit seletivo/push somente com autorização do operador.
- Arquivos do lote: `infra.py`, `test_infra.py`, `test_eval.py`, `batch-106.md`, `CURRENT.md`, `req-104.md`.
