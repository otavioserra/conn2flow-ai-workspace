---
id: "FEAT-020"
title: "Testes comportamentais e revisão financeira independente obrigatória em lotes que tocam dinheiro"
status: "APPROVED"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow-ai-workspace"
summary_short: "Proíbe testes de fachada (busca de trechos no código-fonte) em pagamento, cupom e webhook e exige revisão financeira independente antes do commit."
summary_medium: "No Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), testes que só usavam strpos/substr_count passaram com bugs reais de webhook PayPal e cupom. Propõe regra na skill do executor e revisão financeira independente obrigatória."
---

# FEAT-020 — Testes comportamentais e revisão financeira independente em lotes financeiros

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana para `memory/human-requests/`)
* **Tipo**: Governança / Skills / Qualidade
* **Origem**: Observação do Arquiteto de Execução na esteira do Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Repositórios alvo**: `conn2flow-ai-workspace` (skills) com propagação aos satélites `conn2flow` e `conn2flow-site`

## Contexto observado

Implementadores escreveram testes "de fachada": verificações que apenas procuram trechos no código-fonte (`strpos`, `substr_count`) em vez de executar o comportamento. Esses testes passaram com dois bugs reais:

1. Webhook PayPal revertendo o plano do cliente em uma renovação.
2. Desconto cobrado com o uso do cupom cancelado.

Somente a revisão Opus independente identificou ambos.

## Problema

Em fluxos financeiros, um teste verde que não exercita o comportamento gera falsa segurança. A barreira real passou a ser a revisão posterior, que não é obrigatória.

## Proposta

1. Acrescentar à skill do executor (`c2f-persona-executor`, `c2f-executor-agent`) e à `c2f-payment-gateways` a regra: em pagamento, cupom, assinatura e webhook, o teste deve ser comportamental (executa a função/rota com entradas simuladas e afirma estado final, valores e efeitos colaterais). Testes que só inspecionam texto do código-fonte não contam como cobertura.
2. Tornar obrigatória a revisão financeira independente (`c2f-persona-reviewer`, `review-current-batch`) antes do commit em qualquer lote que toque dinheiro, com checklist: idempotência de webhook, renovação x upgrade, cupom (consumo, cancelamento, estorno), arredondamento e moeda.
3. Registrar o critério no gabarito de handoff do Arquiteto de Execução.

## Critérios de aceite sugeridos

1. Skills do executor e do revisor (PT-BR, EN e kits) contêm a regra, sem drift de tradução/hash.
2. O checklist financeiro existe em `review-current-batch` e é citado na ficha de revisão.
3. Um lote financeiro de exemplo é recusado pelo Revisor quando só tem teste de fachada.

## Onde se aplica

Skills canônicas do workspace, depois propagadas aos satélites `conn2flow` e `conn2flow-site` (e demais kits).
