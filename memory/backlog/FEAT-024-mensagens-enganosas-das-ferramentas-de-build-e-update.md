---
id: "FEAT-024"
title: "Mensagens enganosas de manager:update-all e build.py: mensagens finais claras, modo --sync e variáveis por idioma sem páginas"
status: "ICEBOX"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow"
summary_short: "Corrigir o falso ERROR DocumentRoot, a saída com código 1 sem causa no build.py e a pendência indevida de bloco es só com variables."
summary_medium: "Três ferramentas induzem diagnóstico errado e segunda passada manual. Propõe mensagens finais claras, modo --sync e aceitar variáveis por idioma sem páginas."
---

# FEAT-024 — Mensagens enganosas das ferramentas de update e build

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana)
* **Tipo**: Ferramental / CLI / DX
* **Origem**: Observação do Arquiteto de Execução, Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Relacionado**: `BL-084` do `conn2flow` (falso `ERROR DocumentRoot`) e `BL-095` do `conn2flow-site` (DX do `build.py`)
* **Repositórios alvo**: `conn2flow` (CLI) e `conn2flow-site` (`devops/distributed/build.py`); skills no workspace

## Contexto observado

1. `manager:update-all` imprime `ERROR DocumentRoot não informado` e conclui com sucesso.
2. `devops/distributed/build.py` sai com código 1 sem a causa na última linha, pede `project:sync-resources` e uma segunda passada.
3. Um bloco `es` contendo só `variables` em `<modulo>.json` de módulo com páginas vira pendência no `build.py`.

## Problema

Mensagens contraditórias com o resultado real levam o agente a investigar falsos erros ou a ignorar erros reais; a segunda passada manual é fonte de esquecimento.

## Proposta

1. `manager:update-all`: distinguir aviso informativo de erro real; nunca imprimir `ERROR` em execução bem-sucedida.
2. `build.py`: última linha sempre com a causa e a ação sugerida; código de saída coerente; modo `--sync` que executa a sincronização de recursos e a segunda passada automaticamente.
3. `build.py`: aceitar variáveis por idioma sem páginas (bloco só com `variables`) sem gerar pendência.
4. Registrar as mensagens esperadas nas skills `c2f-project-pipeline-and-tasks` e `conn2flow-site-modulo-distribuido`.

## Critérios de aceite sugeridos

1. `manager:update-all` bem-sucedido não contém a palavra `ERROR` na saída.
2. Toda falha do `build.py` termina com causa e comando de correção na última linha.
3. Módulo com bloco `es` só de `variables` constrói sem pendência.
4. Testes cobrem os três casos.

## Onde se aplica

Código no `conn2flow` e `conn2flow-site`; skills no workspace e propagação aos satélites. Evitar duplicar o escopo de BL-084/BL-095: promover alinhando os três itens.
