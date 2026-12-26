---
id: "ONDA-14"
title: "Onda 14 · Alinhamento Final da Matriz (por-tema, VSIX 1.2.7, poda 04) e Rollout dos Satélites (FEAT-053 P3)"
status: "APPROVED"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Guia da Onda 14: alinhar governança da raiz/por-tema, empacotar VSIX 1.2.7, podar 04-memory-engineering-execution.md (Etapa 1) e rodar rollout oficial nos satélites limpos na main (Etapa 2)."
---

# Onda 14 · Alinhamento Final da Matriz e Rollout dos Satélites (`FEAT-053` P3)

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 26/12/2026 ([DEC-013](../../decisions/DECISION-LOG.md)), a partir do `HEAD cb099ad` (pós-Onda 13).

## Escopo e paralelismo seguro em 2 etapas

| Etapa | Frente | REQ / BATCH | Escopo exclusivo | Responsável |
| --- | --- | --- | --- | --- |
| **Etapa 1 (Matriz)** | Raiz, `por-tema/`, poda `04` e VSIX `1.2.7` | [REQ-163](req-163.md) / [BATCH-165](../../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-165.md) | Regra única `project:update-all` na raiz, regra `por-tema/` nas skills PT/EN, poda de `memory/04-memory-engineering-execution.md` (298/300 linhas), empacotamento `vscode-extension/conn2flow-tools-1.2.7.vsix` + `public-facts.cjs --write` | Executor A (`Opus 5.6 Medium`) |
| **Etapa 2 (Satélites A, após Etapa 1 verde)** | Rollout privados + `app`/`nexus` | [REQ-164](req-164.md) / [BATCH-166](../../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-166.md) | Rollout oficial de skills + trava (`-UpdateGuard`) em `conn2flow-app`, `conn2flow-nexus`, `lumix`, `transformamp`, `website-conn2flow` e `conn2flow-mkt` (somente limpos na `main`, commit + push nos com `origin`) | Executor B (`Opus 5.6 Medium`) |
| **Etapa 2 (Satélites B + `por-tema/`)** | Rollout centrais + registro `por-tema/` | [REQ-165](req-165.md) / [BATCH-167](../../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-167.md) | Rollout oficial em `conn2flow` (`ai:sync`), `conn2flow-site` e `conn2flow-home` (somente se limpos na `main`, pulando intactos os com trabalho ativo) + registro das pendências das Ondas 13 e 14 em `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md` | Executor C (`Opus 5.6 Medium`) |
| **Todas** | Revisão Independente | Todas as 3 frentes | Auditoria de diffs, validações e CIs | Revisor D (`Opus 5.6 Medium`) |
| **Fase 0 e 2** | Git, CIs e Notificação | Abertura e fechamento | Commits seletivos, push na matriz e satélites elegíveis, CIs verdes, `report-gate REP-045` e notificação no celular (app Claude Code) | Subagente operacional (`Sonnet 5.6 Medium`) |

## Regras invioláveis da Onda 14

- **Modelos e limite (`DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação** (`Opus 5.6 Medium` padrão; `Sonnet 5.6 Medium` para Git/tarefas simples).
- **Sequenciamento obrigatório**: concluir e integrar **Etapa 1** (`REQ-163`) na `main` da matriz com Node CI 11/11 e MDD Python 4/4 verdes **antes** de iniciar a Etapa 2 (`REQ-164` e `REQ-165`, que operam em conjuntos disjuntos de satélites).
- **Segurança nos satélites (`DEC-013` + `DEC-136`)**:
  - Conferir `git branch --show-current` e `git status --short` em cada satélite antes de escrever. Pular intacto e reportar qualquer satélite fora da `main` ou com alterações locais.
  - Usar `scripts/skills/rollout-satellites.cjs --local --repos` e `scripts/install-pre-tool-guard.ps1 -UpdateGuard`; não alterar `.gemini/mcp_config.json` nos satélites.
  - Commit + push seletivos autorizados nos satélites limpos na `main` com `origin`; `conn2flow-mkt` apenas commit local se limpo na `main`.
  - Não remover `scripts/mcp/verify-devtools.cjs` sem confirmação explícita (`DEC-136`).
- **Portões obrigatórios (`FEAT-041`)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` antes de todo commit na matriz (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. Rodar `mdd req report-gate REP-045 --path .` com `REP-045` já em status `ready-for-review` (saída `0`), e só encerrar com Node CI e MDD Python verdes nos últimos commits que disparam cada CI.
  3. Acrescentar `BATCH-165` a `BATCH-167` em `memory/PENDENCIAS-HUMANAS.md` (preservando histórico) e em `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md` com origem `REQ/BATCH`, e **enviar notificação ao celular de Otávio (app Claude Code)** ao finalizar. Homologação humana exclusiva de Otávio.
