---
id: "FEAT-021"
title: "Refatorar arquivos gigantes dos módulos de pagamento em bibliotecas por responsabilidade"
status: "ICEBOX"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow-site"
summary_short: "subscriptions.php (~3000 linhas) e subscriptions.hooks.php (~7800 linhas) levam a correções que fecham um caminho e esquecem outro; propõe bibliotecas menores."
summary_medium: "Propõe REQ de refatoração dos módulos de pagamento do conn2flow-site em bibliotecas por responsabilidade (cupom, webhook PayPal, Stripe, registro), com testes de caracterização antes de mover código."
---

# FEAT-021 — Refatoração dos arquivos gigantes dos módulos de pagamento

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana)
* **Tipo**: Arquitetura / Dívida técnica
* **Origem**: Observação do Arquiteto de Execução, Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Repositório alvo**: `conn2flow-site` (a regra de tamanho/estrutura pode ser registrada no workspace)

## Contexto observado

No `conn2flow-site`, `subscriptions.php` tem mais de 3000 linhas e `subscriptions.hooks.php` cerca de 7800. Cupom, webhook PayPal, Stripe e registro convivem nos mesmos arquivos. No Bloco 1, correções fecharam um caminho (por exemplo, consumo de cupom) e esqueceram outro equivalente, o que gerou rodadas extras de revisão.

## Problema

Arquivos grandes escondem caminhos paralelos e tornam a revisão e o teste impraticáveis; mudanças locais têm raio de impacto desconhecido.

## Proposta

1. Abrir uma REQ própria de refatoração, sem mudança de comportamento, dividindo por responsabilidade: cupom, webhook PayPal, Stripe, registro/ativação de plano e cálculo de preço.
2. Começar com testes de caracterização comportamentais (ver FEAT-020) sobre os fluxos atuais.
3. Mover o código em lotes pequenos (um domínio por lote), mantendo os hooks como camada fina de orquestração.
4. Registrar na skill `c2f-payment-gateways` o limite recomendado de tamanho por arquivo e a estrutura alvo.

## Critérios de aceite sugeridos

1. Nenhum arquivo de pagamento acima de um teto acordado (sugestão: 1500 linhas).
2. Suíte de caracterização verde antes e depois, sem alteração de comportamento.
3. Cada fluxo (cupom, webhook, Stripe, registro) tem ponto único de implementação.

## Onde se aplica

Execução no `conn2flow-site`; orientação de skill no workspace, propagada aos satélites.
