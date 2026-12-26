---
id: "BATCH-169"
title: "Consolidar envelope comum de leitura board-v1 no mdd-client e no mcp-hub (ARCH-020 K0.12)"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-167 (envelope comum board-v1 em mdd-client e mcp-hub com dist/ em dia)."
request: "REQ-167"
---

# BATCH-169 · Envelope comum `board-v1` (`mdd-client` e `mcp-hub`)

[REQ-167](../../human-requests/onda-15-kanban-visual-mdd-vscode/req-167.md) · [Guia da Onda 15](../../human-requests/onda-15-kanban-visual-mdd-vscode/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 15 após commit de abertura (Fase 0).
- [ ] Consolidar envelope comum `board-v1` em `tools/mdd-client/` sem quebrar retrocompatibilidade.
- [ ] Alinhar `mcp-hub/src/tools/boardQuery.ts` e recompilar `mcp-hub/dist/` (0 drift na CI).
- [ ] Cobrir validação de contrato em `tools/mdd-client/tests/` e `mcp-hub/test/` (`pytest >= 95%`, `ruff` 0).
- [ ] Revisão independente favorável e Node CI + MDD Python CI verdes.
- [ ] Homologação humana (Otávio).
