---
id: "BATCH-166"
title: "Rollout oficial de skills e trava atualizada em satélites privados e conn2flow-app/conn2flow-nexus (FEAT-053 P3, bloco A)"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-164 na Etapa 2 (rollout bloco A: app, nexus, lumix, transformamp, website-conn2flow, conn2flow-mkt)."
request: "REQ-164"
---

# BATCH-166 · Rollout bloco A (`FEAT-053` P3)

[REQ-164](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-164.md) · [Guia da Onda 14](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/README.md).

## Live Todo List

- [ ] Confirmar Etapa 1 (`REQ-163`) integrada e verde na `main` da matriz.
- [ ] Auditar elegibilidade dos 6 satélites do bloco A (pulando qualquer um sujo ou fora da `main`).
- [ ] Aplicar `rollout-satellites.cjs --local --repos` e `install-pre-tool-guard.ps1 -UpdateGuard` nos elegíveis (sem tocar `.gemini/mcp_config.json`).
- [ ] Realizar commit e push seletivos nos elegíveis com `origin` (e commit local em `conn2flow-mkt` se limpo na `main`).
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
