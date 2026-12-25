---
id: "ONDA-12"
title: "Onda 12 · Auditoria FEAT-050, Kits EN 50/50 e Rollout Oficial Consolidado aos Satélites"
status: "APPROVED"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Guia da Onda 12: auditar FEAT-050 e completar kits privados EN 50/50 na matriz (Etapa 1), depois propagar oficialmente skills, trava de Git e regras aos satélites elegíveis com commit e push autorizados (Etapa 2)."
---

# Onda 12 · Auditoria `FEAT-050`, Kits EN 50/50 e Rollout Oficial Consolidado aos Satélites

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 25/12/2026 ([DEC-011](../../decisions/DECISION-LOG.md)), a partir do `HEAD aeab0c7` (pós-Onda 11).

## Escopo e paralelismo seguro em 2 etapas

| Etapa | Frente | REQ / BATCH | Escopo exclusivo | Responsável |
| --- | --- | --- | --- | --- |
| **Etapa 1 (Matriz)** | Auditoria `FEAT-050` + skill MSYS | [REQ-155](req-155.md) / [BATCH-157](../../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-157.md) | Auditar `45e02b0` e `6df8390` (`c2f-environment-configuration`, `c2f-global-variables`, `c2f-project-pipeline-and-tasks`), conferir `scripts-e-caminhos-msys.md`, garantir paridade PT/EN + SHA-256 + `OVER: 0` + `mdd eval` e rodar `sync-skills.cjs` apenas na matriz | Executor A (`Opus 5.6 Medium`) |
| **Etapa 1 (Matriz)** | Kits privados EN 50/50 | [REQ-156](req-156.md) / [BATCH-158](../../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-158.md) | Completar as 4 skills EN faltantes em `templates/en/templates/private-project-claude-kit/` e `templates/en/templates/private-project-copilot-kit/`, traduzir `AGENTS.md`/`GEMINI.md` dos kits EN para inglês e remover a exceção 46/50 de `scripts/docs/public-facts.cjs` | Executor B (`Opus 5.6 Medium`) |
| **Etapa 2 (Satélites, após Etapa 1 verde)** | Rollout oficial de skills (`FEAT-050` + `FEAT-044`) | [REQ-157](req-157.md) / [BATCH-159](../../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-159.md) | Propagar oficialmente as 50 skills da matriz aos satélites elegíveis (árvore limpa na `main`) via `scripts/skills/rollout-satellites.cjs` / `sync-skills.cjs` e validar `php cli/c2f.php ai:sync` nos alvos aplicáveis | Executor A/C (`Opus 5.6 Medium`) |
| **Etapa 2 (Satélites, após `REQ-157` em cada satélite)** | Rollout oficial da trava (`FEAT-040`) e regras (`FEAT-026`) | [REQ-158](req-158.md) / [BATCH-160](../../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-160.md) | Propagar `pre-tool-guard.*`, registros de hooks (`.claude/settings.json`, `.codex/hooks.json`, `.agents/hooks.json`, `.gemini/settings.json`) e regras `.claude/rules` aos satélites elegíveis (árvore limpa na `main`), sem alterar `.gemini/mcp_config.json` | Executor B/C (`Opus 5.6 Medium`) |
| **Todas** | Revisão Independente | Todas as 4 frentes | Auditoria de diffs na matriz e nos satélites, validação de hashes, regras e CIs | Revisor D (`Opus 5.6 Medium`) |
| **Fase 0 e 2** | Git, CIs e Notificação | Abertura e fechamento | Commits seletivos, push na matriz e nos satélites elegíveis (`DEC-011`), CIs verdes, `report-gate REP-043` e notificação no celular (app Claude Code) | Subagente operacional (`Sonnet 5.6 Medium`) |

## Regras invioláveis da Onda 12

- **Modelos e limite (`DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação** (`Opus 5.6 Medium` padrão; `Sonnet 5.6 Medium` para Git/tarefas simples).
- **Sequenciamento obrigatório**:
  1. Concluir e integrar **Etapa 1** (`REQ-155` e `REQ-156`) na `main` da matriz com Node CI 11/11 e MDD Python 4/4 verdes **antes** de iniciar a Etapa 2.
  2. Na **Etapa 2**, **nunca** permitir dois subagentes escrevendo no mesmo repositório satélite ao mesmo tempo: execute `REQ-157` e depois `REQ-158` em sequência por satélite (ou um executor por conjunto disjunto de satélites).
- **Segurança nos satélites (`DEC-011` + `DEC-136`)**:
  - Conferir `git branch --show-current` e `git status --short` em cada satélite antes de tocar qualquer arquivo.
  - **Pular integralmente e reportar** qualquer satélite que esteja fora da `main` ou com alterações locais não commitadas (ex.: `conn2flow-home` se a Onda 15 estiver ativa). Nunca usar `git stash`, `git reset`, `git checkout --` nem sobrescrever trabalho alheio.
  - **Commit + push seletivo autorizado (`DEC-011`)** apenas nos satélites elegíveis (árvore limpa na `main` e `origin` configurado); satélites sem `origin` (ex.: `conn2flow-mkt`) recebem apenas commit local se estiverem limpos na `main`.
  - Não alterar `.gemini/mcp_config.json` nos satélites (`DEC-011` / `REP-042` §2.2). Não copiar arquivos manualmente: usar exclusivamente os fluxos oficiais (`rollout-satellites.cjs`, `sync-skills.cjs`, instaladores / `sync-all-repos.ps1` e `php cli/c2f.php ai:sync`).
- **Portões obrigatórios (`FEAT-041`)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` antes de todo commit na matriz (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. Rodar `mdd req report-gate REP-043 --path .` com `REP-043` já em status `ready-for-review` (saída `0`), e só encerrar com Node CI e MDD Python verdes nos últimos commits que disparam cada CI.
  3. Acrescentar `BATCH-157` a `BATCH-160` em `memory/PENDENCIAS-HUMANAS.md` no fechamento e **enviar notificação ao celular de Otávio (app Claude Code)** ao finalizar a onda. Homologação humana exclusiva de Otávio.
