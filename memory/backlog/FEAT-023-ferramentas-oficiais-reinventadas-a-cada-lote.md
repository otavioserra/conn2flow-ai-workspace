---
id: "FEAT-023"
title: "Ferramentas oficiais para o que é reinventado a cada lote: allowlist WASM, suíte LF e harness Playwright"
status: "ICEBOX"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow-ai-workspace"
summary_short: "Transformar três rotinas ad hoc em comandos/scripts versionados e citados nas skills: renovação da allowlist, suíte PHPUnit em clone LF e harness Playwright com auth:cookie."
summary_medium: "Lado workspace do BL-084 do Core: documentar nas skills os comandos oficiais assim que existirem e remover instruções de scripts avulsos."
---

# FEAT-023 — Ferramentas oficiais no lugar de scripts avulsos

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana)
* **Tipo**: Ferramental / CLI / Skills
* **Origem**: Observação do Arquiteto de Execução, Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Relacionado**: `BL-084` do `conn2flow` (implementação do CLI no Core). Este item cobre a parte de skills/governança no workspace e a propagação.

## Contexto observado

Três rotinas foram refeitas à mão em lotes sucessivos:

1. **Renovação de `cli/demo-wasm.allowlist`**: scripts ad hoc em `memory/raw`. Proposta: comando oficial `c2f demo:allowlist --renew` (o BL-084 usa o nome `demo:allowlist-sync`; alinhar o nome definitivo na promoção).
2. **Suíte PHPUnit de referência em clone LF no `ssh lab`**: montada à mão em `~/c2f-lf-baseline`. Proposta: `c2f test:lf --core <commit> --site <commit>`.
3. **Harness Playwright com `./c2f auth:cookie`**: refeito em `temp/` a cada validação, porque o chrome-devtools MCP não injeta o cookie HttpOnly particionado do iframe distribuído. Proposta: script versionado e citado na skill `c2f-agent-visual-inspection`.

## Problema

Retrabalho em cada lote, resultados pouco reprodutíveis e conhecimento operacional perdido em `memory/raw` e `temp/`.

## Proposta

1. Após a entrega dos comandos no Core (BL-084), atualizar as skills `c2f-agent-visual-inspection`, `c2f-project-pipeline-and-tasks`, `project-validation` e `c2f-dev-scripts` para citar os comandos e o harness oficial.
2. Marcar como obsoleto o uso de scripts avulsos e orientar a não recriá-los.
3. Propagar às skills dos satélites e kits (PT-BR/EN, hash pairing).

## Critérios de aceite sugeridos

1. Skills citam os três recursos com sintaxe real e exemplo verificado.
2. Nenhuma skill orienta criar script avulso para as três tarefas.
3. Sync de skills sem drift de hash.

## Onde se aplica

Skills no workspace, propagadas a `conn2flow` e `conn2flow-site`; implementação no Core conforme BL-084.
