---
id: "FEAT-042"
title: "Evidências pesadas e dados de projetos privados em completions/"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Inventariar completions/ e definir o que pode ser público (prioridade alta)."
summary_medium: "Evidências pesadas e dados de projetos privados em completions/.\nInventariar completions/ e definir o que pode ser público (prioridade alta).\nOrigem: parecer de segunda opinião pedido por Otávio em 23/12/2026."
---

# FEAT-042 · Evidências pesadas e dados de projetos privados em completions/

Origem: parecer de segunda opinião pedido por Otávio em 23/12/2026. Rascunho para o Arquiteto Master; não autoriza execução.

## Problema

O repositório é público e `completions/` versiona evidências brutas, algumas geradas a partir de projetos privados.

## Já feito

Em 23/12/2026, Otávio confirmou a retirada de `BATCH-078-site-css-preimage.zip` (DEC-136). Saiu do versionamento em `030299b`; a cópia local permanece, com SHA-256 `8e028f38279b628b7fa40049144f4e7ba6d9170e4fa78d8fd43be1efa10b8a1f`, ignorada só neste computador por `.git/info/exclude`. Os links em `batch-078.md` e `rev-078.md` funcionam localmente, mas não no GitHub.

## Escopo sugerido

1. Inventariar `completions/`, começando por `BATCH-079-worktree-audit.json` (10,8 MB) e `BATCH-078-css-audit.json` (2 MB), e submeter a lista a Otávio antes de retirar qualquer outro arquivo.
2. Bloquear no verificador público arquivos compactados e evidências acima de um tamanho definido.
3. Guardar evidência bruta fora do repositório público e versionar só a síntese.
4. Decidir com Otávio sobre o histórico do Git, que ainda contém o arquivo retirado. Reescrevê-lo exige push forçado e autorização própria.

## Situação após a Onda 8 (23/12/2026)

Itens 1 e 2 feitos (`REQ-141` / `BATCH-143`): inventário no [REP-038](../reports/REP-038-inventario-completions-e-memory-raw.md) e recusa de pacotes e arquivos novos acima de 256 KB em `completions/` e `memory/raw/`. A guarda roda só no comando local, não na CI. Faltam a decisão de Otávio, a retirada (Onda 9) e a decisão sobre o histórico do Git.

## Situação após a Onda 9 (24/12/2026)

Retirada feita: 384 arquivos, 33 deles de `completions/` (`REQ-143` / `BATCH-145`, commit `db99ac0`). A CI passou a recusar pacotes e arquivos acima de 256 KB (`REQ-144` / `BATCH-146`, commit `0747f97`). Aguarda homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)). **Parte aberta:** a decisão sobre reescrever o histórico do Git.
