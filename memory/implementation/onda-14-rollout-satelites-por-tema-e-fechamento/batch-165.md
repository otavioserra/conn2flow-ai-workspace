---
id: "BATCH-165"
title: "Alinhar regra project:update-all na raiz, governança por-tema nas skills, podar memória 04 e empacotar VSIX v1.2.7"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-163 (regra raiz, por-tema nas skills, poda da memória 04 e VSIX v1.2.7)."
request: "REQ-163"
---

# BATCH-165 · Raiz, `por-tema/`, poda `04` e VSIX `v1.2.7`

[REQ-163](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-163.md) · [Guia da Onda 14](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 14 após commit de abertura (Fase 0).
- [ ] Aplicar regra única de `project:update-all` nos 7 arquivos da raiz.
- [ ] Registrar governança `por-tema/` nas skills `c2f-persona-architect` e `c2f-persona-execution-architect` (PT/EN, `OVER: 0`, `mdd eval`, `sync-skills.cjs` na matriz).
- [ ] Podar `memory/04-memory-engineering-execution.md` (~25 KB, preservando 20–25 tarefas recentes e cópia arquivada).
- [ ] Empacotar `vscode-extension/conn2flow-tools-1.2.7.vsix` e atualizar guias via `public-facts.cjs --write`.
- [ ] Revisão independente favorável e CIs verdes na matriz.
- [ ] Homologação humana (Otávio).
