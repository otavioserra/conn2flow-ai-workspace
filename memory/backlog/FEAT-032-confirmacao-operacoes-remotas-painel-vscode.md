---
id: "FEAT-032"
title: "Confirmação obrigatória para operações remotas e destrutivas no painel VS Code"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Exigir confirmação explícita no painel VS Code antes de disparar project:update-all, project:sync-core e ações de impacto remoto SSH."
summary_medium: "Exigir confirmação explícita no painel VS Code antes de disparar project:update-all, project:sync-core e ações de impacto remoto SSH.\nPromovida à REQ-133 / BATCH-135 na Onda 5."
---

# FEAT-032 · Confirmação obrigatória para operações remotas no painel VS Code

Origem: [REP-033](../reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md) §2.1 e [BATCH-128](../implementation/onda-2212-r3/batch-128.md).

## Problema
`project:update-all` e `project:sync-core` (e outros comandos de impacto no painel) executam com um clique sem formulário de confirmação. Atualmente, 5 de 28 projetos cadastrados usam transporte SSH sem `local: true`, e `project:update-all` coloca o site em manutenção durante a execução.

## Diretriz
Reaproveitar o padrão de confirmação introduzido na `REQ-126` (`project:sync-files`), exibindo origem, destino, transporte (`local` vs. `ssh`/remoto) e efeito antes de despachar, recusando destino ambíguo ou cancelamento. Promovida para [REQ-133](../human-requests/melhorias-p0/req-133.md) / [BATCH-135](../implementation/melhorias-p0/batch-135.md).
