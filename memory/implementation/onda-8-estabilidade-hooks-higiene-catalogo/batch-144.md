---
id: "BATCH-144"
title: "Catálogo devtools-catalog para v1.2.5, endurecimento da Node CI e atualização dos READMEs e CHANGELOG"
status: "ready-for-intake"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Lote reservado para a REQ-142: catálogo 1.2.5 sem falhas, realpathSync.native em memoryScope, Node CI ampliada e READMEs/CHANGELOG em 1.2.5."
summary_medium: "Lote reservado para a REQ-142 (Onda 8).\nPreserva intactos vscode-extension/src/ e vscode-extension/package.json (conn2flow-tools-1.2.5.vsix)."
request: "REQ-142"
---

# BATCH-144 · Catálogo `devtools-catalog` (`v1.2.5`), Node CI e READMEs/CHANGELOG

[REQ-142](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-142.md) · [Guia da Onda 8](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 8 após commit de abertura (Fase 0).
- [ ] Revisar `tools/devtools-catalog` para `v1.2.5`, corrigir as 2 falhas antigas da suíte e validar `npm test` + `npm run check` com 0 falhas.
- [ ] Corrigir `vscode-extension/test/memoryScope.test.cjs` com `fs.realpathSync.native` (sem tocar em `src/` ou `package.json`).
- [ ] Atualizar `.github/workflows/node-ci.yml` (`paths`, actions, `devtools-catalog` e `check-pre-tool-guard.test.cjs`).
- [ ] Atualizar `README.md`, `README-PT-BR.md` e `CHANGELOG.md` para `v1.2.5` e `50` skills canônicas.
- [ ] Revisão independente favorável e Node CI 6/6 verde em Ubuntu e Windows.
- [ ] Homologação humana (Otávio).
