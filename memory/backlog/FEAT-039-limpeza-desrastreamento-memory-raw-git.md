---
id: "FEAT-039"
title: "Auditoria e desrastreamento seletivo de memory/raw/ já versionado no Git"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Avaliar os 284 arquivos já públicos em memory/raw/ que expõem caminho com nome de usuário e definir o que desrastrear com confirmação humana (DEC-136)."
summary_medium: "Avaliar os 284 arquivos já públicos em memory/raw/ que expõem caminho com nome de usuário e definir o que desrastrear com confirmação humana (DEC-136).\nOrigem: REP-036 §2.1 e DEC-007."
---

# FEAT-039 · Limpeza e desrastreamento seletivo de `memory/raw/` no Git

Origem: [REP-036](../reports/REP-036-onda-6-sanitizacao.md) §2.1 e [DEC-007](../decisions/DECISION-LOG.md).

Existem 284 arquivos já rastreados em `memory/raw/` contendo caminho com nome de usuário (oriundos de ondas anteriores, como `9775a54`). Pela `DEC-136`, nenhum arquivo é removido ou desrastreado (`git rm --cached`) sem inventário prévio e confirmação nominal de Otávio. O histórico antigo do Git não será reescrito.

**Complemento de 23/12/2026 (segunda opinião):** `git ls-files memory/raw` conta 626 arquivos rastreados, dos quais 402 são `.log`. A busca literal por caminho com o nome de usuário achou 228; o critério difere do usado para os 284. Otávio confirmou nominalmente só a retirada do zip de `completions/` ([FEAT-042](FEAT-042-evidencias-pesadas-completions-repo-publico.md)); para `memory/raw/`, apresentar o inventário e pedir a confirmação.

## Situação após a Onda 8 (23/12/2026)

Inventário concluído no [REP-038](../reports/REP-038-inventario-completions-e-memory-raw.md) (`REQ-141` / `BATCH-143`), sem retirada. Os 228 e os 284 arquivos medem o mesmo padrão: a diferença são 56 logs em UTF-16, que o `git grep` não lê. Falta a decisão nominal de Otávio; a retirada fica para a Onda 9.

## Situação após a Onda 9 (24/12/2026)

Os 384 arquivos confirmados na [DEC-008](../decisions/DECISION-LOG.md) saíram do Git, 351 deles de `memory/raw/`, com as cópias locais preservadas (`REQ-143` / `BATCH-145`, commit `db99ac0`). Continuam no histórico. Aguarda homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)).
