---
id: "ONDA-10"
title: "Onda 10 · Painel VS Code 1.2.6 (FEAT-046), Segurança do Hub, Trava Windows/Instaladores e Verificadores na CI"
status: "APPROVED"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Guia da Onda 10: FEAT-046 + VSIX 1.2.6, segurança e confiabilidade do mcp-hub, trava PowerShell/instaladores .agents/ e verificadores na CI."
---

# Onda 10 · Painel VS Code `1.2.6` (`FEAT-046`), Segurança do Hub, Trava Windows/Instaladores e Verificadores na CI

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 24/12/2026 ([DEC-009](../../decisions/DECISION-LOG.md)), a partir do `HEAD 215c279` (pós-Onda 9).

## Escopo e paralelismo seguro (arquivos 100% disjuntos)

| Frente | REQ / BATCH | Escopo exclusivo (1 dono por arquivo) | Responsável |
| --- | --- | --- | --- |
| Painel VS Code `1.2.6` (`FEAT-046`) | [REQ-147](req-147.md) / [BATCH-149](../../implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md) | `vscode-extension/` (`src/providers/projectsManager.ts`, textos/i18n incluindo `core.cssRebuildRefused`, testes com Core falso, `package.json`, `CHANGELOG.md` e pacote `conn2flow-tools-1.2.6.vsix`) | Executor A (`Opus 5.6 Medium`) |
| Segurança e confiabilidade do `mcp-hub` | [REQ-148](req-148.md) / [BATCH-150](../../implementation/onda-10-painel-hub-hooks-windows-ci/batch-150.md) | `mcp-hub/` (`package.json`, `package-lock.json`, `src/tools/atomicFile.ts`, `src/challengeHook.ts`, `dist/`, `test/` e `README.md`) | Executor B (`Opus 5.6 Medium`) |
| Trava PowerShell & instaladores `.agents/` | [REQ-149](req-149.md) / [BATCH-151](../../implementation/onda-10-painel-hub-hooks-windows-ci/batch-151.md) | `.claude/hooks/pre-tool-guard.ps1`, `.claude/hooks/pre-tool-guard.sh`, réplicas nos kits em `templates/{pt-br,en}/templates/`, `GEMINI.md`, `AGENTS.md`, `AGENTS.md` dos kits Codex, `scripts/install-spec-driven-gemini-kit.{ps1,sh}`, `scripts/sync-all-repos.ps1` e `scripts/tests/check-pre-tool-guard.test.cjs` | Executor C (`Opus 5.6 Medium`) |
| Verificadores na CI & higiene de memória | [REQ-150](req-150.md) / [BATCH-152](../../implementation/onda-10-painel-hub-hooks-windows-ci/batch-152.md) | `scripts/docs/validate-public-docs.cjs`, `scripts/tests/check-installers-memory.cjs`, `.github/workflows/node-ci.yml`, `memory/process/01-WORKFLOW.md`, frontmatter dos 8 arquivos `FEAT-*` no backlog, `memory/validation/VALIDATION-CHECKLIST.md` (só homologados arquivados) e `tools/mdd-client/` (`preflight` com símbolo incomum no Windows) | Executor B ou C na etapa 2 (sem exceder 4 subagentes diretos, `Opus 5.6 Medium`) |
| Revisão Independente | Todas as 4 frentes | Leitura, mutações/testes isolados e auditoria de diffs | Revisor D (`Opus 5.6 Medium`) |
| Git (abertura e fechamento) | Fase 0 e Fase 2 | Commits seletivos, push, checagem das 2 CIs, `check-public-paths.cjs` e `mdd req report-gate` | Subagente operacional (`Sonnet 5.6 Medium`) |

## Nota de integração

- `REQ-149` (instaladores Gemini com `.agents/`) e `REQ-150` (`check-installers-memory.cjs` na Node CI) têm arquivos 100% disjuntos, mas o job da Node CI na `REQ-150` valida os instaladores. Publique a `REQ-149` antes ou no mesmo push da `REQ-150` e confirme Node CI e MDD Python verdes após a integração final.

## Regras invioláveis da Onda 10

- **Modelos e limite (`DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação** (`Opus 5.6 Medium` padrão; `Sonnet 5.6 Medium` para Git/tarefas simples).
- **Fase 0 (Barreira de Abertura)**: consolidar em commit seletivo próprio os arquivos normativos preparados pelo Master (`memory/decisions/DECISION-LOG.md`, `memory/backlog/BACKLOG-INDEX.md`, pasta da Onda 10 em `memory/human-requests/` e `memory/implementation/`, `CURRENT.md`, `BATCH-INDEX.md` e índices regenerados), preservando `memory/raw/` fora do Git.
- **Preservação (`DEC-136`)**: na `REQ-150`, arquivar no `VALIDATION-CHECKLIST.md` **exclusivamente** itens já homologados; **nunca** arquivar nem remover lotes pendentes listados em `memory/PENDENCIAS-HUMANAS.md`, nem os 3 JSON de `memory/raw/` sem confirmação nominal de Otávio.
- **Portões obrigatórios (`FEAT-041`)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` sobre o stage preparado antes de todo commit (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. Rodar `mdd req report-gate REP-041 --path .` com o `REP-041` já em status `ready-for-review` (saída `0`), e só encerrar a onda com Node CI e MDD Python verdes nos últimos commits que disparam cada CI (com links reais no relatório).
  3. Acrescentar `BATCH-149` a `BATCH-152` em `memory/PENDENCIAS-HUMANAS.md` no fechamento. Homologação humana exclusiva de Otávio.
