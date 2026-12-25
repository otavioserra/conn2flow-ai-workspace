---
id: "ONDA-13"
title: "Onda 13 · Fechamento Final da Infraestrutura (FEAT-052, FEAT-053 Partes 1–2, FEAT-048, FEAT-049 e FEAT-051)"
status: "APPROVED"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Guia da Onda 13: fechar todos os itens finais de infraestrutura da matriz e acertar memórias/regras em conn2flow-app e conn2flow-nexus, liberando a Onda 14 para entregas de produto."
---

# Onda 13 · Fechamento Final da Infraestrutura (`FEAT-052`, `FEAT-053` P1–2, `FEAT-048`, `FEAT-049`, `FEAT-051`)

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 25/12/2026 ([DEC-012](../../decisions/DECISION-LOG.md)), a partir do `HEAD 559bcc4` (pós-Onda 12).

## Escopo e paralelismo seguro (arquivos 100% disjuntos)

| Frente | REQ / BATCH | Escopo exclusivo (1 dono por arquivo) | Responsável |
| --- | --- | --- | --- |
| Trava em subpasta & rollout (`FEAT-052`) | [REQ-159](req-159.md) / [BATCH-161](../../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-161.md) | `.agents/hooks.json`, `.gemini/settings.json` (matriz + kits Gemini), `scripts/install-spec-driven-claude-kit.{ps1,sh}`, `scripts/install-pre-tool-guard.ps1` (+ equivalente `.sh`/modo update), `scripts/skills/rollout-satellites.cjs`, `scripts/skills/sync-skills.cjs` e testes de trava/instalador | Executor A (`Opus 5.6 Medium`) |
| Kits matriz + `conn2flow-app`/`conn2flow-nexus` (`FEAT-053` P1–2) | [REQ-160](req-160.md) / [BATCH-162](../../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-162.md) | `templates/en/templates/` (`.gemini/rules/`, `.gemini/agents/c2f_executor.json`, `.gemini/config.json`, `CLAUDE.md` em subpastas), `AGENTS.md` dos kits Codex PT/EN, regra `project:update-all` nos kits; e nos satélites `conn2flow-app` e `conn2flow-nexus` (se limpos na `main`): renomear memórias `03`/`04`, trocar `.claude/rules/`, limpar `CLAUDE.md` e sanitizar caminhos antigos | Executor B (`Opus 5.6 Medium`) |
| Uso único por shell no painel (`FEAT-048`) | [REQ-161](req-161.md) / [BATCH-163](../../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-163.md) | `vscode-extension/` (`src/providers/singleUse.ts`, `conn2flow.docker.truncatePhpLog`, `.c2f/actions.json` `remote`/`destructive` e testes; manter versão `1.2.6` sem alterar `public-facts.cjs`) | Executor C (`Opus 5.6 Medium`) |
| Hub sem SDK + `setup-mcp-connectors` + `mdd index` (`FEAT-049`, `FEAT-051`) | [REQ-162](req-162.md) / [BATCH-164](../../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-164.md) | `mcp-hub/` (retirar `@modelcontextprotocol/sdk`, `dist/`, `npm audit` 0, build Docker), `scripts/setup-mcp-connectors.{ps1,sh}`, `scripts/inject-mcp-connector.cjs` e `tools/mdd-client/` (`mdd index` sem link quebrado para `memory/raw/inbox/index.md`) | Executor A/C na Etapa 2 (sem exceder 4 subagentes diretos, `Opus 5.6 Medium`) |
| Revisão Independente | Todas as 4 frentes | Auditoria de diffs, mutações/testes isolados e CIs | Revisor D (`Opus 5.6 Medium`) |
| Git, CIs e Notificação | Fase 0 e Fase 2 | Commits seletivos, push na matriz e nos 2 satélites (`DEC-012`), CIs verdes, `report-gate REP-044` e notificação no celular (app Claude Code) | Subagente operacional (`Sonnet 5.6 Medium`) |

## Regras invioláveis da Onda 13

- **Modelos e limite (`DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação** (`Opus 5.6 Medium` padrão; `Sonnet 5.6 Medium` para Git/tarefas simples).
- **Fase 0 (Barreira de Abertura)**: consolidar em commit seletivo próprio os arquivos normativos preparados pelo Master (`memory/decisions/DECISION-LOG.md`, `memory/backlog/BACKLOG-INDEX.md`, frontmatters atualizados de `FEAT-048/049/051/052/053`, pasta da Onda 13 em `memory/human-requests/` e `memory/implementation/`, `CURRENT.md`, `BATCH-INDEX.md` e índices regenerados), preservando `memory/raw/` fora do Git.
- **Preservação nos satélites (`DEC-012` + `DEC-136`)**: na `REQ-160` Parte 2, conferir `git branch --show-current` e `git status --short` em `conn2flow-app` e `conn2flow-nexus` antes de escrever; **não tocar** nos outros 7 satélites pulados nesta onda. Commit + push seletivos autorizados em `conn2flow-app` e `conn2flow-nexus` se estiverem limpos na `main`.
- **Portões obrigatórios (`FEAT-041`)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` antes de todo commit na matriz (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. Rodar `mdd req report-gate REP-044 --path .` com `REP-044` já em status `ready-for-review` (saída `0`), e só encerrar com Node CI (11/11+) e MDD Python (4/4) verdes nos últimos commits que disparam cada CI.
  3. Acrescentar `BATCH-161` a `BATCH-164` em `memory/PENDENCIAS-HUMANAS.md` (dando baixa na decisão das regras de `conn2flow-app`/`conn2flow-nexus` já decidida em `DEC-012`) e **enviar notificação ao celular de Otávio (app Claude Code)** ao finalizar. Homologação humana exclusiva de Otávio.
