---
id: "FEAT-026"
title: "Alinhar .claude/rules/01-sdd-governance.md com memory/ e project:deploy"
status: "APPROVED"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow-ai-workspace"
summary_short: "A regra 01-sdd-governance.md cita sdd/ e project:update-all, enquanto CLAUDE.md e REQ-077 mandam memory/ e project:deploy."
summary_medium: "Corrige a contradição entre as regras em .claude/rules e o CLAUDE.md/REQ-077 no workspace e propaga aos satélites."
---

# FEAT-026 — Regras desencontradas em `.claude/rules/`

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana)
* **Tipo**: Governança / Regras de agente
* **Origem**: Observação do Arquiteto de Execução, Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Repositórios alvo**: `conn2flow-ai-workspace` (fonte) com propagação a `conn2flow`, `conn2flow-site` e demais satélites

## Contexto observado

`.claude/rules/01-sdd-governance.md` fala em `sdd/` (SPEC, `sdd/human-requests/CURRENT.md`, `sdd/decisions/`) e em `./c2f project:update-all <id>` como pipeline de projetos. O `CLAUDE.md` e a REQ-077/DEC-136 determinam `memory/` como fonte normativa e `./c2f project:deploy <id>` como padrão, restringindo `project:update-all` a lotes que alteram Core e projeto simultaneamente. A mesma regra 01 também exige `c2f css:rebuild` ao final de todo deploy, o que precisa ser conferido contra o comportamento atual de `project:deploy`.

## Problema

Regras carregadas automaticamente contradizem o `CLAUDE.md`; o agente pode seguir o comando proibido ou procurar diretórios que não existem.

## Proposta

1. Reescrever `01-sdd-governance.md` (e conferir `02` e `03`) para `memory/`, `memory/human-requests/CURRENT.md`, `memory/decisions/` e `project:deploy`, citando REQ-077/DEC-136 e a regra de "manter por padrão".
2. Verificar se `project:deploy` já inclui `css:rebuild` e ajustar o texto da regra 5.
3. Propagar pelo sync de skills/regras aos satélites no mesmo lote (regra de que o workspace é a fonte).

## Critérios de aceite sugeridos

1. Nenhuma regra em `.claude/rules/` cita `sdd/` ou recomenda `project:update-all` como rotina de projeto.
2. Regras e `CLAUDE.md` não se contradizem (verificação por busca textual documentada).
3. Satélites recebem a versão corrigida.

## Onde se aplica

Workspace, depois todos os satélites (`conn2flow`, `conn2flow-site` e demais).

## Situação após a Onda 12 (25/12/2026)

Rollout **não feito**. As regras de `conn2flow-app` e `conn2flow-nexus` já usam `memory/`, mas não citam `project:deploy`; as do kit apontam para memórias que lá têm outro nome. Aguarda a decisão de Otávio ([REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md), seção 2). Os demais satélites estão no [FEAT-053](FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md).

## Situação após a Onda 13 (25/12/2026)

A Opção A foi aplicada em `conn2flow-app` e `conn2flow-nexus` (`REQ-160`): memórias renomeadas e regras iguais às do kit, com `project:deploy`. Os outros sete satélites estão no [FEAT-053](FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md).

Aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)).
