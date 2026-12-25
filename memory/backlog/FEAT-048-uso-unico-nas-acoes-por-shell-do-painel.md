---
id: "FEAT-048"
title: "Uso único também nas ações do painel que passam por shell"
status: "APPROVED"
date: "2026-12-24"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Esvaziar o log do PHP no Docker e as ações personalizadas ainda podem ser repetidas pelo VS Code sem novo aceite."
---

# FEAT-048 · Uso único nas ações do painel que passam por shell

Origem: Onda 10, [BATCH-149](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md) (REQ-147). Rascunho para o Arquiteto Master; não autoriza execução.

## Problema

Na 1.2.6, um comando aceito roda uma vez: "Rerun Task" é recusado. A proteção só vale para execução direta de programa. Duas ações ainda usam shell e podem ser repetidas pelo VS Code sem novo aceite:

- esvaziar o log do PHP no Docker local (`conn2flow.docker.truncatePhpLog`);
- ações personalizadas de `.c2f/actions.json`, que podem conter qualquer comando do operador.

O comportamento é anterior à Onda 10.

## Escopo sugerido

1. Levar o lançador de uso único (`vscode-extension/src/providers/singleUse.ts`) às ações `remote` e `destructive` que usam shell, sem mudar o shell escolhido pelo operador.
2. Esvaziar o log por execução direta do `docker`, sem shell.

## Aceite

- [ ] Repetir a tarefa dessas ações é recusado, com a mesma mensagem dos demais comandos.
- [ ] Ações de leitura continuam repetíveis.
- [ ] Testes com comando inofensivo, em Windows e Ubuntu.

## Situação após a Onda 13 (25/12/2026)

- **Feito:** ações personalizadas `remote` e `destructive` e a limpeza do log do PHP rodam uma vez por aceite (`REQ-161` / [BATCH-163](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-163.md)).
- **A confirmar:** o campo `impact`, com `destructive` como padrão, e a recusa em shell desconhecido.
- **Aberto:** prova em janela real do VS Code e pacote novo da extensão.

Aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)).
