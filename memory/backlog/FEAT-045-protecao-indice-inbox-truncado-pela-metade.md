---
id: "FEAT-045"
title: "Blindagem contra leitura truncada (pela metade) do índice da inbox"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Evitar perda silenciosa de notas caso outro escritor grave o índice da inbox em partes sem passar por arquivo vazio."
summary_medium: "Evitar perda silenciosa de notas caso outro escritor grave o índice da inbox em partes sem passar por arquivo vazio.\nOrigem: REP-037 §2.3 e §4 (achado médio A1 da REQ-136)."
---

# FEAT-045 · Blindagem contra leitura truncada (pela metade) do índice da inbox

Origem: [REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md) §2 (pedido 3 ao Master) e §4 (achado médio `A1` da `REQ-136`).

## Problema

A `REQ-136` / `BATCH-138` protegeu o `mdd-client` e o `mdd-hub` contra o caso em que outro processo trunca `memory/raw/inbox/index.md` a zero bytes antes de regravá-lo (aguardando até ~2 s pelo retorno do conteúdo). Contudo, se um escritor externo gravar o arquivo em partes (sem que o leitor observe o estado vazio) e o leitor capturar apenas a primeira metade do texto, o conteúdo parcial é aceito sem aviso, podendo descartar notas da metade final.

## Limites já medidos na Onda 7

- Exigir sempre duas leituras consecutivas iguais só protege janelas de escrita inferiores a ~50 ms e quebra 19 testes existentes que fixam a contagem de pausas.
- A solução definitiva exige coordenação nos escritores (substituição atômica via arquivo temporário + `replace` sob `memory/.mdd.lock` e/ou validação estrutural de fechamento da tabela/marcador final antes de aceitar uma redução abrupta de linhas existentes), alinhada também com o indexador PHP da inbox no Core (`conn2flow`, já encaminhado separadamente).

## Escopo sugerido (Onda 9+)

1. Validar integridade estrutural mínima ao reler `memory/raw/inbox/index.md` quando o conteúdo encolher em relação às notas conhecidas no disco, sem acoplar os testes unitários a contagens fixas de `sleep`.
2. Garantir escrita 100% atômica (`temp + os.replace`) em todos os escritores Python e alinhar contrato com o Core PHP.

## Situação após a Onda 11 (25/12/2026)

Entregue no Client e no Hub Python (`REQ-153` / [BATCH-155](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md), commit `48b3abb`). Aguarda homologação de Otávio ([REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)). Alguns cortes não dão sinal e continuam sem proteção; estão nos limites do lote.

**Parte aberta, no Core:** a correção do `memory:index` que preserva as notas da inbox ainda não está na `main` dele.
