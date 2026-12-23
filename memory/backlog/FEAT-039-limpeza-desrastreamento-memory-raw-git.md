---
id: "FEAT-039"
title: "Auditoria e desrastreamento seletivo de memory/raw/ já versionado no Git"
status: "ICEBOX"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Avaliar os 284 arquivos já públicos em memory/raw/ que expõem caminho com nome de usuário e definir o que desrastrear com confirmação humana (DEC-136)."
summary_medium: "Avaliar os 284 arquivos já públicos em memory/raw/ que expõem caminho com nome de usuário e definir o que desrastrear com confirmação humana (DEC-136).\nOrigem: REP-036 §2.1 e DEC-007."
---

# FEAT-039 · Limpeza e desrastreamento seletivo de `memory/raw/` no Git

Origem: [REP-036](../reports/REP-036-onda-6-sanitizacao.md) §2.1 e [DEC-007](../decisions/DECISION-LOG.md).

Existem 284 arquivos já rastreados em `memory/raw/` contendo caminho com nome de usuário (oriundos de ondas anteriores, como `9775a54`). Pela `DEC-136`, nenhum arquivo é removido ou desrastreado (`git rm --cached`) sem inventário prévio e confirmação nominal de Otávio. O histórico antigo do Git não será reescrito.
