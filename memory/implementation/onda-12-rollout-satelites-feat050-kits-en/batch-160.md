---
id: "BATCH-160"
title: "Rollout oficial da trava PreToolUse (FEAT-040) e regras .claude/rules (FEAT-026) aos satélites elegíveis"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Trava publicada em conn2flow-app (8bdf803) e conn2flow-nexus (f6a90ac), com revisão favorável; regras .claude/rules PARCIAL e limite em subpasta."
request: "REQ-158"
---

# BATCH-160 · Rollout oficial da trava e regras aos satélites

[REQ-158](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-158.md) · [Guia da Onda 12](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md).

## Live Todo List

- [x] Confirmar conclusão da `REQ-157` em cada satélite elegível antes de escrever nele.
- [ ] Propagar oficialmente `pre-tool-guard.*`, registros de hooks e regras `.claude/rules/` aos satélites elegíveis (sem tocar `.gemini/mcp_config.json`). **PARCIAL**: trava e registros publicados; regras não substituídas (motivo abaixo).
- [x] Validar JSONs, LF nos `.sh`, ausência de nome de usuário e bloqueio de `git add -A` em cada satélite atualizado.
- [x] Revisão independente favorável, sem P0 nem P1.
- [x] Instalador publicado na matriz em `cc67f72`, com [Node CI 51823173221](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51823173221) verde (11 de 11 jobs).
- [x] Commit e push seletivos nos satélites elegíveis (`DEC-011`), com hashes abaixo.
- [ ] Homologação humana (Otávio).

## Elegibilidade da rodada (25/12/2026)

Mesma regra do [BATCH-159](batch-159.md): branch `main`, árvore limpa e `HEAD` igual a `origin/main`, conferidos com `git fetch` logo antes da escrita. Dos satélites privados consta só a situação.

| Satélite | Situação | Classificação |
| --- | --- | --- |
| `conn2flow-app` | `main` em `08cd717` (commit da `REQ-157`), limpo e alinhado | **Elegível** |
| `conn2flow-nexus` | `main` em `fb25213` (commit da `REQ-157`), limpo e alinhado | **Elegível** |
| Os outros sete satélites oficiais | sujos ou fora da `main` na auditoria do BATCH-159 | Pulados, sem nenhuma escrita (`DEC-136`) |

## Por que um instalador novo

A `REQ-158` pede só a trava, por fluxo oficial e sem cópia manual. Os instaladores completos entregam os kits inteiros, muito além desse escopo. O `scripts/install-pre-tool-guard.ps1` entrega apenas a trava e seus registros:

- recusa alvo fora da `main`, com mudança pendente ou com link no caminho;
- acrescenta o registro ao JSON existente sem trocar o resto e para se houver uma trava diferente;
- calcula tudo antes da primeira escrita, desfaz em caso de falha e tem `-DryRun`.

O hash do instalador foi conferido antes e depois de cada uso, sem mudança.

## Arquivos preparados (iguais nos dois satélites)

| Ação | Arquivos |
| --- | --- |
| Criados (9) | `.claude/hooks/pre-tool-guard.ps1` e `.sh`; `.codex/hooks/pre-tool-guard.ps1` e `.sh`; `.codex/hooks.json`; `.gemini/hooks/pre-tool-guard.ps1` e `.sh`; `.gemini/settings.json`; `.agents/hooks.json` |
| Mesclado (1) | `.claude/settings.json` (+13 linhas, nenhuma removida) |

Nenhum `mcp_config.json` foi criado ou alterado.

## Validações

| Conferência | `conn2flow-app` | `conn2flow-nexus` |
| --- | --- | --- |
| `-DryRun` | 9 `create` e 1 `merge`, saída 0, nada escrito | igual |
| Instalação real | 10 arquivos, saída 0 | igual |
| Mudou = preparado = os 10 caminhos | sim; 0 fora da lista | sim; 0 fora da lista |
| Linhas | +2388 / −0 | +2388 / −0 |
| Quatro JSONs válidos | sim | sim |
| `.claude/settings.json` sem o `PreToolUse` novo é igual ao anterior (`permissions.deny` e hooks próprios) | sim | sim |
| `.sh` em LF no índice e no disco | sim | sim |
| Scripts da trava iguais aos do kit | 6 de 6 | 6 de 6 |
| Nome de usuário ou caminho pessoal nas linhas novas | 0 | 0 |
| Trava: `git add -A` bloqueado e `git add README.md` liberado, nos 6 scripts e nos 6 registros | TUDO OK | TUDO OK |

O teste da trava só entrega à trava o payload que o cliente enviaria; nenhum `git add -A` é executado. Ele não abre os clientes reais (Claude Code, Codex, Gemini CLI, Antigravity).

## Regras `.claude/rules`: PARCIAL

A coordenação decidiu não substituir as regras nesta rodada. O critério **não está cumprido** e a decisão final fica para Otávio.

- As regras atuais (`.claude/rules/sdd.md`) já usam `memory/` e não citam a pasta `sdd/` nem `project:update-all`. Resta só o termo antigo "sdd numerados", sem caminho errado.
- Também não citam `project:deploy`; nesse ponto o alinhamento pedido não existe.
- A regra do kit manda ler e atualizar `memory/03-memory-engineering-chief.md` e `memory/04-memory-engineering-execution.md`. Nenhum dos dois existe nesses satélites, que ainda usam `MEMORIA-ENGENHARIA-CHEFIA.md` e `MEMORIA-ENGENHARIA-EXECUCAO.md`. A troca apontaria para arquivos ausentes e contradiria o `CLAUDE.md` deles.
- A troca só é segura depois de renomear as memórias e ajustar o `CLAUDE.md`, o que está fora do escopo da `REQ-158`.

## Limite em subpasta

`.gemini/settings.json` e `.agents/hooks.json` chamam a trava por caminho relativo. No Gemini CLI e no Antigravity, ela só bloqueia se o cliente abrir na raiz do repositório; em subpasta, o comando passa. O limite vem do kit da matriz e não foi testado nos clientes reais. Correção proposta no [FEAT-052](../../backlog/FEAT-052-robustecer-trava-e-ferramental-de-rollout.md).

## Revisão, CI e publicação

Parecer do Revisor Independente em 25/12/2026: **favorável** ao instalador e aos dois satélites, sem P0 nem P1. A pedido dele, o teste do instalador reprova na CI se faltar PowerShell; isso foi simulado no Windows, não em um Linux real.

[Node CI 51823173221](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51823173221) verde em `cc67f72`, 11 de 11 jobs. O teste novo passou sem casos pulados: 15 de 15 no Windows e 8 de 8 no Ubuntu. A MDD Python não dispara para esses 5 arquivos; a última verde é a [MDD Python 51820313336](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51820313336), em `5226a43`.

| Satélite | Commit | Push em `origin/main` | Árvore igual à aprovada | `-DryRun` depois |
| --- | --- | --- | --- | --- |
| `conn2flow-app` | `8bdf803` | confirmado com `ls-remote` | sim | 0 mudanças |
| `conn2flow-nexus` | `f6a90ac` | confirmado com `ls-remote` | sim | 0 mudanças |

Os sete satélites pulados não mudaram. Os dois atualizados não têm CI.

## Em aberto

- Decisão de Otávio sobre as regras `.claude/rules`.
- Prova da trava em sessão real nos dois satélites.
- Homologação de Otávio.

Retorno: [REP-043](../../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md).
