---
id: "BATCH-169"
title: "Consolidar envelope comum de leitura board-v1 no mdd-client e no mcp-hub (ARCH-020 K0.12)"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Envelope aditivo read_status/warnings/projects[].root no mdd-client e no Hub, com limite de avisos warnings_total/warnings_truncated; revisão favorável, faltam CI e homologação."
request: "REQ-167"
---

# BATCH-169 · Envelope comum `board-v1` (`mdd-client` e `mcp-hub`)

[REQ-167](../../human-requests/onda-15-kanban-visual-mdd-vscode/req-167.md) · [Guia da Onda 15](../../human-requests/onda-15-kanban-visual-mdd-vscode/README.md).

## Live Todo List

- [x] Confirmar base da Onda 15 após commit de abertura (Fase 0): `b3afcd2`.
- [x] Consolidar envelope comum `board-v1` em `tools/mdd-client/` sem quebrar retrocompatibilidade: `read_status`, `warnings[]` e `projects[].root`, todos opcionais no schema; sem eles, a saída é igual à de `b3afcd2` nas fixtures e em quatro repositórios reais.
- [x] Alinhar `mcp-hub/src/tools/boardQuery.ts` e recompilar `mcp-hub/dist/` (build limpo local idêntico; a CI ainda não rodou).
- [x] Cobrir validação de contrato em `tools/mdd-client/tests/` e `mcp-hub/test/`: `pytest` 1393 passed, 1 skipped, 96,91%; `ruff` 0; Hub 299/299 no Node 22 (Windows).
- [x] Revisão independente favorável.
- [ ] Node CI + MDD Python CI verdes.
- [ ] Homologação humana (Otávio).
