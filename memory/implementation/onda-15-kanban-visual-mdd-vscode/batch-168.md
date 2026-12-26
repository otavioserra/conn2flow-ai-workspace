---
id: "BATCH-168"
title: "Camada de leitura board-v1, política pura de projeção Kanban e gerador de prompt 1-clique na extensão VS Code"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-166 (kanbanBoardPolicy.ts, kanbanBoardManager.ts e testes)."
request: "REQ-166"
---

# BATCH-168 · Camada `board-v1`, política Kanban e prompt 1-clique

[REQ-166](../../human-requests/onda-15-kanban-visual-mdd-vscode/req-166.md) · [Guia da Onda 15](../../human-requests/onda-15-kanban-visual-mdd-vscode/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 15 após commit de abertura (Fase 0).
- [ ] Criar `vscode-extension/src/kanbanBoardPolicy.ts` (puro, sem import de `vscode`) com projeção 6 colunas, alertas, filtros e prompt 1-clique.
- [ ] Criar `vscode-extension/src/providers/kanbanBoardManager.ts` executando `mdd board --json` sem shell e validando caminhos na raiz.
- [ ] Cobrir com testes em `vscode-extension/test/` (Windows e Ubuntu).
- [ ] Revisão independente favorável e Node CI verde.
- [ ] Homologação humana (Otávio).
