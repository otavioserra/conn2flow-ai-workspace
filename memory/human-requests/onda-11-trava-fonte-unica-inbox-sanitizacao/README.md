---
id: "ONDA-11"
title: "Onda 11 · Trava PowerShell & FEAT-047, Fonte Única (FEAT-044), Inbox Atômica (FEAT-045) e Sanitização (FEAT-038)"
status: "APPROVED"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Guia da Onda 11: preparar integralmente a matriz (trava/pwsh7, fonte única, inbox atômica e sanitização de caminhos) antes do rollout único aos satélites na Onda 12."
---

# Onda 11 · Trava PowerShell & `FEAT-047`, Fonte Única (`FEAT-044`), Inbox Atômica (`FEAT-045`) e Sanitização (`FEAT-038`)

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 25/12/2026 ([DEC-010](../../decisions/DECISION-LOG.md)), a partir do `HEAD 4e4ecd6` (pós-Onda 10).

## Escopo e paralelismo seguro em 2 etapas

| Etapa | Frente | REQ / BATCH | Escopo exclusivo (1 dono por arquivo na etapa) | Responsável |
| --- | --- | --- | --- | --- |
| **Etapa 1** | Trava PowerShell + `FEAT-047` | [REQ-151](req-151.md) / [BATCH-153](../../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md) | `.claude/hooks/pre-tool-guard.{ps1,sh}` + réplicas nos kits, `scripts/lib/mdd-memory.ps1`, instaladores `.ps1`, `scripts/tests/check-pre-tool-guard.test.cjs` e `scripts/tests/check-installers-memory.cjs` | Executor A (`Opus 5.6 Medium`) |
| **Etapa 1** | Fonte única (`FEAT-044`) | [REQ-152](req-152.md) / [BATCH-154](../../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md) | Gerador/verificador em `scripts/docs/`, `docs/pt-br/`, `docs/en/`, `README.md`, `README-PT-BR.md`, `CHANGELOG.md` e skills faltantes nos kits privados PT-BR (`private-project-claude-kit` e `private-project-copilot-kit`) | Executor B (`Opus 5.6 Medium`) |
| **Etapa 1** | Inbox atômica (`FEAT-045`) | [REQ-153](req-153.md) / [BATCH-155](../../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md) | Escrita atômica e validação estrutural do índice da inbox em `tools/mdd-client/src/`, `tools/mdd-client/tests/`, `tools/mdd-hub/src/` e `tools/mdd-hub/tests/` | Executor C (`Opus 5.6 Medium`) |
| **Etapa 2** (após Etapa 1 commitada) | Sanitização (`FEAT-038`) | [REQ-154](req-154.md) / [BATCH-156](../../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md) | 5 skills canônicas + EN + `scripts/skills/translated.json` (`sync-skills.cjs` apenas na matriz), `AGENTS.md`/`GEMINI.md` nos templates PT/EN, `mcp-hub/src/` + `mcp-hub/dist/` + `mcp-hub/test/`, `mdd doctor` em `tools/mdd-client/`, `scripts/tests/check-public-paths.cjs` e `scripts/tests/check-public-paths.test.cjs` | Executor A/B (`Opus 5.6 Medium`) |
| **Todas** | Revisão Independente | Todas as 4 frentes | Leitura, mutações/testes isolados e auditoria de diffs | Revisor D (`Opus 5.6 Medium`) |
| **Fase 0 e 2** | Git e CIs | Abertura e fechamento | Commits seletivos, push, checagem das 2 CIs, `check-public-paths.cjs` e `mdd req report-gate REP-042` | Subagente operacional (`Sonnet 5.6 Medium`) |

## Regras invioláveis da Onda 11

- **Modelos e limite (`DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação** (`Opus 5.6 Medium` padrão; `Sonnet 5.6 Medium` para Git/tarefas simples).
- **Sequenciamento obrigatório**: executar `REQ-154` na **Etapa 2** somente após `REQ-151`, `REQ-152` e `REQ-153` estarem integradas na `main`, evitando colisão em `templates/`, `tools/mdd-client/` e `scripts/skills/sync-skills.cjs`.
- **Somente matriz nesta onda**: não alterar nem commitar nos repositórios satélites nesta onda (o rollout consolidado com `FEAT-050` + `FEAT-040` + `FEAT-026` entra na Onda 12).
- **Fase 0 (Barreira de Abertura)**: consolidar em commit seletivo próprio os arquivos normativos preparados pelo Master (`memory/decisions/DECISION-LOG.md`, `memory/backlog/BACKLOG-INDEX.md`, `memory/backlog/FEAT-050-sincronizar-skills-fim-paypal-global-e-trava-deploy.md`, frontmatters atualizados de `FEAT-038/044/045/047`, pasta da Onda 11 em `memory/human-requests/` e `memory/implementation/`, `CURRENT.md`, `BATCH-INDEX.md` e índices regenerados). Manter `memory/raw/index.md` e `memory/raw/` bruto fora do Git; incluir `memory/raw/active/index.md` no primeiro commit de código que já dispare a Node CI (`DEC-010`).
- **Portões obrigatórios (`FEAT-041`)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` sobre o stage preparado antes de todo commit (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. Rodar `mdd req report-gate REP-042 --path .` com `REP-042` já em status `ready-for-review` (saída `0`), e só encerrar com Node CI (11/11+) e MDD Python (4/4) verdes nos últimos commits que disparam cada CI (com links reais no relatório).
  3. Acrescentar `BATCH-153` a `BATCH-156` em `memory/PENDENCIAS-HUMANAS.md` no fechamento. Homologação humana exclusiva de Otávio.
