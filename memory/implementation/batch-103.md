---
id: "BATCH-103"
title: "FEAT-015: sementes de projeto pelo Sistema de Recursos e saneamento UTF-8"
status: "HOMOLOGATED"
date: "2026-12-01"
author: "executor"
target_repo: "conn2flow-ai-workspace"
request: "REQ-101"
topology: "dupla"
autonomy: "supervisionado"
category: "B"
summary_short: "Receita bilíngue de recursos dinâmicos, gate UTF-8, EVAL-021 e rollout local em cinco satélites."
summary_medium: "Implementa a diretriz 1..N e a exceção controlada, registra quatro armadilhas de portal e verifica os kits canônicos e traduzidos. Inclui o Adendo 1 e entrega 180 cópias verificadas por SHA-256."
---

# BATCH-103 — REQ-101

Matriz `conn2flow-ai-workspace` em `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`. Topologia dupla, autonomia supervisionada, Categoria B.

[Requisição](../human-requests/req-101.md) · [Checklist](../validation/VALIDATION-CHECKLIST.md#batch-103--req-101-2026-12-01) · [REP-020](../reports/archive/original/REP-020-batch103-resource-system.md)

## Live Todo List

- [x] Conferir a requisição, o caso BATCH-003 e as fontes do Core e dos projetos.
- [x] Implementar a FEAT-015 nas skills PT-BR e EN.
- [x] Demonstrar o red-green do EVAL-021.
- [x] Aplicar o Adendo 1. Corrigir o mojibake nas três skills, auditar templates e docs e adicionar o gate preventivo.
- [x] Atualizar os nove pares SHA-256, sincronizar os kits e executar os gates locais.
- [x] Propagar com `--local` nos cinco satélites elegíveis e verificar as worktrees.
- [x] Registrar evidências e entregar BATCH-103 e REP-020 em `ready-for-review`.

## FEAT-015

- A seção 5 de `c2f-resources-system` separa o registro de uma nova tabela da autoria de sementes de projeto para tabelas do Core. A subskill traz exemplos JSON completos para as cinco tabelas e um exemplo vinculado de `pages.json` e `publisher-pages.json`. Os exemplos foram comparados aos manifests do Site e do Website e conferidos em PT-BR e nas sete cópias EN.
- Recursos, pipeline, Executor e Arquiteto registram a regra 1..N e a exceção de último recurso. A saída e o lote devem indicar explicitamente o desvio, provar a inviabilidade inclusive com novo tipo e detalhar o PHP ou SQL usado. A Regra #6 documenta upsert, exclusão explícita sob DEC-136 e atualização forçada. A Regra #11 orienta como fornecer a semente ausente.
- As skills de widgets, templates e Tailwind e a subskill de recursos orientam sobre tokens sem arrobas, ordenação manual das publicações, dependências de templates em runtime e cascata das utilities responsivas.

## Adendo 1

O detector reconhece também pontuação e caracteres que o Windows-1252 produz fora da faixa ISO-8859-1 de continuação. Com ele foram corrigidas 66 sequências em `c2f-global-variables`, 58 em `c2f-modelo-templates` e 44 em `c2f-variables-system`. Foram corrigidas mais 168 sequências nas 21 cópias EN. O sincronizador regenerou os espelhos PT-BR. A varredura de texto na matriz, nos templates e em `docs/` encerrou com zero ocorrências.

`generate-skills-index.cjs` agora rejeita mojibake e UTF-8 inválido antes de escrever o índice e retorna caminho, linha e coluna. O pytest exercita escrita e `--check` com oito casos, incluindo skills, subskills, uma tradução EN e controles Unicode válidos. O workflow Python também passa a rodar em alterações de skills canônicas, templates de skills e scripts do catálogo.

## Evidências locais

| Gate | Resultado |
| --- | --- |
| `sync-skills.cjs --repos conn2flow-ai-workspace` | PASS em 19 alvos, zero divergências e zero drift. A matriz contempla os cinco clientes e os kits nos dois idiomas. |
| `generate-skills-index.cjs --check` e `--budget-report --text` | PASS, 48 skills e 13 subskills, 0 OVER. |
| `mdd eval --matrix .` | 21/21 EVAL-PASS. Contra o HEAD anterior `466450d`, com o mesmo cenário novo, apenas EVAL-021 falhou (20/21). |
| `pytest -q tools/mdd-client/tests tools/mdd-hub/tests tools/tests --cov=mdd_client --cov=mdd_hub --cov-fail-under=95` | 231 PASS, 96,22% de cobertura. Um aviso de depreciação Starlette/AnyIO. Ruff do teste alterado e `git diff --check` passaram. |
| `validate-public-docs.cjs` | PASS em 23 arquivos e 286 links relativos, zero quebrados. |
| `ai:archive-memory --keep=10 --status=HOMOLOGATED,REVIEWED --repair-links` | Exit 0. Arquivou REQ-094 e BATCH-098, ambos homologados, com 17 links reescritos. A validação do BATCH-098 foi preservada na pasta de arquivo. `mdd compact` preservou o REP-006 com original e síntese. A auditoria final reancorou cinco links e encontrou zero órfãos. Dois snapshots retêm os bytes anteriores à reancoragem em arquivos .md.txt com SHA-256 nas sínteses. |
| `mdd index --path .` e `mdd status --json` | 60 índices regenerados. `healthy: true`, com 10 requisições, 10 lotes, 10 relatórios e 10 seções de validação ativas. |

## Rollout local

| Satélite | Resultado |
| --- | --- |
| `conn2flow` | 5 kits, 50 arquivos, HEAD `81d1cbc26813` |
| `lumix` | 5 kits, 50 arquivos, HEAD `ff85a7c7aa3b` |
| `transformamp` | 5 kits, 50 arquivos, HEAD `4bdadb89bfaa` |
| `conn2flow-app` | 1 kit, 10 arquivos, HEAD `062318d30d64` |
| `conn2flow-nexus` | 2 kits, 20 arquivos, HEAD `2e98449090e3` |
| `conn2flow-site`, `website-conn2flow` | Pulados por alterações locais |
| `conn2flow-home`, `conn2flow-mkt` | Pulados por ausência de `origin` |

As 180 cópias conferem por SHA-256 de bytes exatos com a matriz. A primeira tentativa no Lumix parou na coexistência dos aliases ignorados de Arquiteto e Executor com os nomes canônicos. O rollout dirigido passou após isolamento temporário dos dois aliases, que voltaram aos caminhos originais com SHA-256 preservados. A coexistência continua relevante para futuras chamadas que selecionem essas personas. A matriz e os nove satélites têm apenas seus checkouts principais. Zero worktrees adicionais, commits, pushes ou deploys.

## Handoff para o Macro-Arquiteto

> No `conn2flow-ai-workspace`, raiz `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, revise REQ-101 / BATCH-103 e REP-020 em `ready-for-review`. Topologia dupla, autonomia supervisionada, Categoria B. Confira a FEAT-015, o Adendo 1, os gates locais e o rollout nos cinco checkouts elegíveis. Considere os quatro satélites pulados e a coexistência dos aliases locais no Lumix na revisão. Submeta o lote à homologação humana após a revisão.
