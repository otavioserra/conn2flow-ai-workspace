---
id: "BATCH-171"
title: "Webview interativa do Quadro Kanban MDD na extensão VS Code e empacotamento VSIX v1.3.0"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-169 na Etapa 2 (Webview Kanban MDD, comando na árvore e VSIX v1.3.0)."
request: "REQ-169"
---

# BATCH-171 · Webview Kanban MDD e Release VSIX `v1.3.0`

[REQ-169](../../human-requests/onda-15-kanban-visual-mdd-vscode/req-169.md) · [Guia da Onda 15](../../human-requests/onda-15-kanban-visual-mdd-vscode/README.md).

## Live Todo List

- [ ] Confirmar Etapa 1 (`REQ-166`, `REQ-167` e `REQ-168`) integrada e verde na `main`.
- [ ] Criar `vscode-extension/src/providers/kanbanBoardPanel.ts` (Webview somente leitura, CSP + nonce, XSS escape, 6 colunas, filtros, abrir `.md`, Copiar Prompt 1-clique).
- [ ] Integrar `conn2flow.mdd.openKanbanBoard` em `package.json`, `extension.ts`, `mddHubTreeProvider.ts` e `localizationCatalog.ts` (PT-BR/EN).
- [ ] Cobrir Webview, CSP e validação de mensagens em `vscode-extension/test/`.
- [ ] Atualizar para `v1.3.0`, empacotar `vscode-extension/conn2flow-tools-1.3.0.vsix`, alinhar `tools/devtools-catalog/` e rodar `public-facts.cjs --write`.
- [ ] Revisão independente favorável e Node CI 11/11 + MDD Python 4/4 verdes.
- [ ] Homologação humana visual (Otávio).
