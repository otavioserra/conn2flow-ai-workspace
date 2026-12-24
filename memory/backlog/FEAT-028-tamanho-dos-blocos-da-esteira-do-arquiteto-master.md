---
id: "FEAT-028"
title: "Orientação ao Arquiteto Master: blocos de 6 a 8 itens por repositório"
status: "APPROVED"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow-ai-workspace"
summary_short: "O Bloco 1 tinha cerca de 20 itens em dois repositórios, com checkpoint lento e três rodadas de revisão; propõe blocos menores."
summary_medium: "Registra na skill c2f-architect-master a recomendação de blocos de 6 a 8 itens por repositório, com critérios de quebra e checkpoint por bloco."
---

# FEAT-028 — Tamanho dos blocos da esteira

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana)
* **Tipo**: Governança / Processo / Skills
* **Origem**: Observação do Arquiteto de Execução, Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Repositórios alvo**: `conn2flow-ai-workspace` (skills `c2f-architect-master`, `c2f-persona-architect`, `c2f-persona-execution-architect`) com propagação aos satélites

## Contexto observado

O Bloco 1 reuniu cerca de 20 itens em dois repositórios (conn2flow REQ-354 e conn2flow-site REQ-244). O checkpoint demorou e houve três rodadas de revisão, com correções de uma rodada reabrindo pontos da anterior.

## Problema

Blocos grandes aumentam o custo de coordenação, o tamanho da revisão e a chance de regressão cruzada entre itens, e atrasam o feedback ao humano.

## Proposta

1. Orientar o Arquiteto Master a compor blocos de 6 a 8 itens por repositório, agrupando por afinidade de arquivos e risco (isolar itens financeiros, ver FEAT-020).
2. Definir critérios de quebra: itens que tocam o mesmo arquivo grande, mudança de contrato, dependência entre repositórios.
3. Um checkpoint e uma revisão por bloco; itens excedentes viram o bloco seguinte.
4. Refletir a orientação no gabarito de requisição e no handoff do Arquiteto de Execução.

## Critérios de aceite sugeridos

1. Skills do Arquiteto Master e do Arquiteto de Execução (PT-BR, EN e kits) contêm a orientação e os critérios de quebra.
2. O gabarito de requisição tem campo de contagem de itens por repositório com aviso acima de 8.
3. Sem drift de hash entre traduções.

## Onde se aplica

Workspace, propagado aos satélites `conn2flow` e `conn2flow-site`.
