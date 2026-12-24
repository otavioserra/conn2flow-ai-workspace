---
id: "FEAT-041"
title: "Fechar onda somente com CI verde e relatório sem PENDENTE"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Levar a regra ao Arquiteto de Execução e ao Revisor."
summary_medium: "Fechar onda somente com CI verde e relatório sem PENDENTE.\nLevar a regra ao Arquiteto de Execução e ao Revisor.\nOrigem: parecer de segunda opinião pedido por Otávio em 23/12/2026."
---

# FEAT-041 · Fechar onda somente com CI verde e relatório sem PENDENTE

Origem: parecer de segunda opinião pedido por Otávio em 23/12/2026. Rascunho para o Arquiteto Master; não autoriza execução.

## Problema

A Onda 7 constava como encerrada tecnicamente com a Node CI vermelha na `main` (`17b2b75`, [run 51404880238](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51404880238)) e com `[[PENDENTE: ...]]` no lugar do resultado das CIs no [REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md).

## Evidência (23/12/2026)

- `scripts-tests (ubuntu-latest)` falhou nas duas tentativas, no teste "nome ausente é inconclusivo e o nome do runner é recusado na CI".
- `mcp-hub (windows-latest)` foi cancelado na primeira tentativa e passou na segunda.
- Às 15h48 outro agente já alterava `scripts/tests/check-public-paths.*`. Conferir se o teste foi resolvido antes de abrir requisição para ele.

## Escopo sugerido

1. Exigir, no fechamento, o run verde do commit final, com link.
2. Fazer o preflight ou o `mdd` recusar `[[PENDENTE` em relatório de onda encerrada.
3. Avaliar os testes de Node antes do push.

## Situação após a Onda 8 (23/12/2026)

Regra cumprida à mão no fechamento: CIs verdes com link e relatório sem marcador pendente ([REP-039](../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md)). Falta a recusa automática no `mdd` ou no preflight e a regra nas skills (Onda 9).

## Situação após a Onda 9 (24/12/2026)

Itens 1 e 2 feitos: o `mdd req report-gate` recusa relatório fechado com marcador de pendência, e as skills exigem CI verde com link (`REQ-146` / `BATCH-148`, commit `6a6e5d9`). O comando não roda sozinho nem consulta as CIs. Aguarda homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)).
