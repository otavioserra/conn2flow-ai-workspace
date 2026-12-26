---
id: "ONDA-15"
title: "Onda 15 · Quadro Kanban Visual MDD na Extensão VS Code v1.3.0 (ARCH-020 / ARCH-023)"
status: "APPROVED"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Guia da Onda 15: primeira onda de entrega de produto — Quadro Kanban Visual MDD na extensão VS Code v1.3.0 sobre board-v1, com política reutilizável pelo Home e 3 micro-ajustes do REP-045."
---

# Onda 15 · Quadro Kanban Visual MDD na Extensão VS Code `v1.3.0` (`ARCH-020` / `ARCH-023`)

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 26/12/2026 ([DEC-014](../../decisions/DECISION-LOG.md)), a partir do `HEAD 7fe3709` (pós-Onda 14).

## Escopo e paralelismo seguro em 2 etapas

| Etapa | Frente | REQ / BATCH | Escopo exclusivo (1 dono por arquivo na etapa) | Responsável |
| --- | --- | --- | --- | --- |
| **Etapa 1** | Camada `board-v1` e política Kanban na extensão | [REQ-166](req-166.md) / [BATCH-168](../../implementation/onda-15-kanban-visual-mdd-vscode/batch-168.md) | Novos módulos `vscode-extension/src/kanbanBoardPolicy.ts` (puro, reaproveitável no Home), `vscode-extension/src/providers/kanbanBoardManager.ts` e testes em `vscode-extension/test/` | Executor A (`Opus 5.6 Medium`) |
| **Etapa 1** | Envelope estável `board-v1` no `mdd-client` e `mcp-hub` | [REQ-167](req-167.md) / [BATCH-169](../../implementation/onda-15-kanban-visual-mdd-vscode/batch-169.md) | `tools/mdd-client/contracts/board-v1/schema.json`, `tools/mdd-client/src/`, `tools/mdd-client/tests/`, `mcp-hub/src/tools/boardQuery.ts`, `mcp-hub/dist/` e `mcp-hub/test/` | Executor B (`Opus 5.6 Medium`) |
| **Etapa 1** | 3 micro-ajustes do `REP-045` §2 | [REQ-168](req-168.md) / [BATCH-170](../../implementation/onda-15-kanban-visual-mdd-vscode/batch-170.md) | `.gemini/skills/c2f-tailwind-module-migration/SKILL.md`, `c2f-persona-architect`/`c2f-persona-execution-architect` (fallback local sem `conn2flow-site`), EN + `translated.json` + `sync-skills.cjs` apenas na matriz e aviso de segurança em `scripts/skills/req077-governance.py` | Executor C (`Opus 5.6 Medium`) |
| **Etapa 2** (após Etapa 1 verde) | Webview Kanban MDD + Release VSIX `v1.3.0` | [REQ-169](req-169.md) / [BATCH-171](../../implementation/onda-15-kanban-visual-mdd-vscode/batch-171.md) | Novo `vscode-extension/src/providers/kanbanBoardPanel.ts`, integração em `vscode-extension/src/extension.ts`, `mddHubTreeProvider.ts`, `localizationCatalog.ts`, `package.json`, `CHANGELOG.md`, `vscode-extension/conn2flow-tools-1.3.0.vsix`, `tools/devtools-catalog/` e `public-facts.cjs --write` | Executor A (`Opus 5.6 Medium`) |
| **Todas** | Revisão Independente | Todas as 4 frentes | Auditoria de diffs, mutações/testes, CSP da Webview e CIs | Revisor D (`Opus 5.6 Medium`) |
| **Fase 0 e 2** | Git, CIs e Notificação | Abertura e fechamento | Commits seletivos, push na matriz, CIs verdes, `report-gate REP-046`, registro em `por-tema/08` e notificação no celular (app Claude Code) | Subagente operacional (`Sonnet 5.6 Medium`) |

## Regras invioláveis da Onda 15

- **Modelos e limite (`DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação** (`Opus 5.6 Medium` padrão; `Sonnet 5.6 Medium` para Git/tarefas simples).
- **Sequenciamento obrigatório**: concluir e integrar **Etapa 1** (`REQ-166`, `REQ-167`, `REQ-168`) na `main` com Node CI 11/11 e MDD Python 4/4 verdes **antes** de iniciar a Etapa 2 (`REQ-169`).
- **Fronteira somente leitura (`ARCH-020` / `ARCH-023`)**: o Quadro Kanban `v1.3.0` é estritamente somente leitura + abertura de artefatos + cópia de prompt 1-clique; nunca altera frontmatter YAML nem simula homologação humana.
- **Somente matriz nesta onda**: não tocar nos repositórios satélites (apenas acrescentar pendências novas em `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md` no fechamento, sem commit lá).
- **Portões obrigatórios (`FEAT-041`)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` antes de todo commit (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. Rodar `mdd req report-gate REP-046 --path .` com `REP-046` já em status `ready-for-review` (saída `0`), e só encerrar com Node CI (11/11+) e MDD Python (4/4) verdes nos últimos commits que disparam cada CI.
  3. Acrescentar `BATCH-168` a `BATCH-171` em `memory/PENDENCIAS-HUMANAS.md` (histórico) e em `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md` (com origem `REQ/BATCH`), e **enviar notificação ao celular de Otávio (app Claude Code)** ao finalizar. Homologação humana exclusiva de Otávio.
