---
id: "BATCH-159"
title: "Rollout oficial consolidado de skills (FEAT-050 + FEAT-044) aos repositórios satélites elegíveis"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "50 skills da matriz publicadas em conn2flow-app (08cd717) e conn2flow-nexus (fb25213), com revisão independente favorável; sete satélites pulados pela DEC-136."
request: "REQ-157"
---

# BATCH-159 · Rollout oficial de skills aos satélites

[REQ-157](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-157.md) · [Guia da Onda 12](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md).

## Live Todo List

- [x] Confirmar Etapa 1 (`REQ-155` e `REQ-156`) integrada e verde na `main` da matriz.
- [x] Auditar branch, `git status --short` e `origin` de todos os satélites (registrando elegíveis e pulados pela `DEC-136`).
- [x] Propagar oficialmente as 50 skills via `rollout-satellites.cjs` / `sync-skills.cjs` (`ai:sync` não aplicável: só existe no `conn2flow`, pulado).
- [x] Realizar commit e push seletivos nos satélites elegíveis (`DEC-011`) e registrar hashes/resumo.
- [x] Revisão independente favorável (25/12/2026).
- [ ] Homologação humana (Otávio).

## Auditoria de elegibilidade (25/12/2026, antes de qualquer escrita)

Elegível = branch `main`, árvore limpa e `HEAD` igual a `origin/main`. `git fetch` só nos limpos na `main`; nos demais, a distância usa a referência remota já existente em disco.

Esta matriz é pública: dos satélites privados consta só a situação, sem branch, `HEAD`, contagem ou distância.

| Satélite | Situação | Classificação |
| --- | --- | --- |
| `conn2flow-app` | `main`, limpo e alinhado à `origin/main` | **Elegível** |
| `conn2flow-nexus` | `main` em `f6b528a`, limpo e alinhado à `origin/main` | **Elegível** |
| `conn2flow` | fora da `main` e sujo | Pulado |
| `website-conn2flow` | `main` em `19e0a66`, 1 item no status, 1 à frente e 6 atrás | Pulado: sujo e divergente |
| `conn2flow-site` | fora da `main`, sujo | Pulado |
| `lumix` | fora da `main`, sujo | Pulado |
| `transformamp` | fora da `main`, sujo | Pulado |
| `conn2flow-home` | sujo | Pulado |
| `conn2flow-mkt` | sujo, sem `origin` | Pulado |

Sem `origin`: só `conn2flow-mkt`, que também está sujo; portanto não há commit local a fazer nele.

Os outros repositórios Git da mesma pasta não são satélites oficiais e não foram tocados.

`php cli/c2f.php ai:sync` só existe no `conn2flow`, pulado: não aplicável nesta rodada.

## Propagação e diff preparado (Rodada 1)

Fluxo por satélite, um por vez: `rollout-satellites.cjs --local --repos <satélite>` → `git add --pathspec-from-file` com a lista do relatório → `sync-skills.cjs --target <satélite> --existing-kits` em modo de conferência. O commit só veio depois da revisão independente do diff preparado.

| Conferência | `conn2flow-app` | `conn2flow-nexus` |
| --- | --- | --- |
| Status do rollout | `LOCAL_UPDATED`, 5 kits | `LOCAL_UPDATED`, 5 kits |
| Base (`HEAD` = `origin/main`) | conferida antes do commit | `f6b528a` |
| Árvore preparada (`git write-tree`) igual à do commit | sim | sim (`95846d33`) |
| Arquivos preparados | 65, todos modificados (13 por kit) | 65, todos modificados (13 por kit) |
| Relatório = status = preparado; fora de `*/skills/*` | idênticos; 0 | idênticos; 0 |
| Linhas | +445 / −290, igual ignorando fim de linha | +445 / −290, igual ignorando fim de linha |
| Conferência canônica | PASS, 250 iguais, 0 divergentes, 115 subskills iguais | PASS, 250 iguais, 0 divergentes, 115 subskills iguais |
| Skills canônicas por kit | 50 em cada um dos 5 | 50 em cada um dos 5 |
| Skills próprias intactas | sim | sim (`nexus-validation`) |
| Nome de usuário ou credencial nas linhas novas | 0 | 0 |

Os 13 arquivos por kit: `SKILL.md` de `c2f-environment-configuration`, `c2f-global-variables`, `c2f-infra-health-check`, `c2f-mdd-indexing-and-handoffs`, `c2f-persona-architect`, `c2f-persona-execution-architect`, `c2f-persona-executor`, `c2f-persona-reviewer`, `c2f-project-pipeline-and-tasks`, `c2f-shell-and-windows-traps` e `c2f-tailwind-module-migration`, mais as subskills `cli-e-ssh.md` e `scripts-e-caminhos-msys.md`.

Os satélites pulados foram relidos ao final: nada mudou neles e nenhum arquivo de skill alterado.

## Revisão e publicação

Parecer do Revisor Independente em 25/12/2026: **favorável** nos dois satélites, para as árvores exatas preparadas. Commit e push seletivos autorizados na `DEC-011`, feitos sem novo `git add`, sem force nem `--no-verify`.

| Satélite | Commit | Push em `origin/main` | Árvore depois |
| --- | --- | --- | --- |
| `conn2flow-app` | `08cd717` | confirmado com `ls-remote` | limpa |
| `conn2flow-nexus` | `fb25213` | confirmado com `ls-remote` | limpa |

- **`ai:sync`**: não aplicável nesta rodada.
- **P2-1 (corrigido)**: este lote trazia detalhes locais de repositórios privados; foram retirados antes de qualquer commit na matriz.
- **P3-1 (nota)**: as bases de `c2f-persona-architect` e `c2f-persona-executor` nos satélites eram uma versão intermediária da própria fonte, igual à do Core público. Nenhuma personalização foi perdida.
- **CI**: esses dois repositórios não têm CI.
- **Satélites pulados**: aguardam nova rodada ([FEAT-053](../../backlog/FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md)).
- **Homologação**: pendente, exclusiva de Otávio.

Retorno: [REP-043](../../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md).
