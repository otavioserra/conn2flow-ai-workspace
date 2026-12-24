# Onda 9 · Higiene Pública (`DEC-008`), `mcp-hub/dist/` e CIs, Hooks Antigravity/Gemini e Memória Enxuta (`FEAT-041`/`FEAT-043`)

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 24/12/2026 ([DEC-008](../../decisions/DECISION-LOG.md)), a partir do `HEAD 53803be` (pós-Onda 8).

## Escopo e paralelismo seguro (arquivos 100% disjuntos)

| Frente | REQ / BATCH | Escopo exclusivo (1 dono por arquivo) | Responsável |
| --- | --- | --- | --- |
| Higiene pública (`REP-038`) | [REQ-143](req-143.md) / [BATCH-145](../../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-145.md) | `git rm --cached` dos blocos confirmados em `completions/` e `memory/raw/`, `.gitignore`, notas com SHA-256 nos docs com links, `B2b`, `batch-114.md`, `FB-018`, `scripts/tests/check-public-paths.cjs` e `scripts/tests/check-public-paths.test.cjs` | Executor A (`Opus 5.6 Medium`) |
| `mcp-hub/dist/`, catálogo e CIs | [REQ-144](req-144.md) / [BATCH-146](../../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-146.md) | `mcp-hub/src/`, `mcp-hub/dist/`, `mcp-hub/test/`, `.gitattributes` (novo), `tools/devtools-catalog/`, `.github/workflows/node-ci.yml` e `.github/workflows/mdd-python.yml` | Executor B (`Opus 5.6 Medium`) |
| Hooks Antigravity e Gemini CLI | [REQ-145](req-145.md) / [BATCH-147](../../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md) | `.agents/hooks.json` (novo), `.gemini/settings.json` (novo), `.gemini/hooks.json`, kits Gemini em `templates/{pt-br,en}/` e `scripts/tests/check-pre-tool-guard.test.cjs` | Executor C (`Opus 5.6 Medium`) |
| Memória enxuta + Gate `FEAT-041` | [REQ-146](req-146.md) / [BATCH-148](../../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-148.md) | `tools/mdd-client/`, `.gemini/skills/c2f-persona-execution-architect/`, `.gemini/skills/c2f-persona-reviewer/` (+ EN e `sync-skills.cjs` na matriz), `memory/human-requests/CURRENT.md` e `memory/backlog/BACKLOG-INDEX.md` + arquivamento só de `COMPLETED` homologados | Executor B ou C na etapa 2 (sem exceder 4 subagentes diretos, `Opus 5.6 Medium`) |
| Revisão Independente | Todas as 4 frentes | Leitura, mutações/testes isolados e auditoria de diffs | Revisor D (`Opus 5.6 Medium`) |
| Git (abertura e fechamento) | Fase 0 e Fase 2 | Commits seletivos (incluindo `memory/03-memory-engineering-chief.md` na Fase 0), push, checagem das 2 CIs e `check-public-paths.cjs` | Subagente operacional (`Sonnet 5.6 Medium`) |

## Regras invioláveis da Onda 9

- **Modelos e limite (`DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação** (`Opus 5.6 Medium` padrão; `Sonnet 5.6 Medium` para Git/tarefas simples).
- **Fase 0 (Barreira de Abertura)**: consolidar em commit seletivo próprio os arquivos normativos preparados pelo Master (`memory/03-memory-engineering-chief.md`, `memory/decisions/DECISION-LOG.md`, `memory/backlog/BACKLOG-INDEX.md`, pasta da Onda 9 em `memory/human-requests/` e `memory/implementation/`, `CURRENT.md`, `BATCH-INDEX.md` e `index.md` regenerados), preservando `memory/raw/` fora do Git.
- **Preservação (`DEC-136` + `DEC-008`)**:
  - Somente os 384 arquivos dos blocos nominalmente confirmados (`A1, A2, A3, A4a, B1, B2a, B3a, B3c` do `REP-038`) podem sofrer `git rm --cached` (mantendo a cópia local intacta no disco!). Proibido `git rm` sem `--cached` e proibido reescrever histórico Git.
  - Na `REQ-146`, arquivar **exclusivamente** itens `COMPLETED` já homologados; **nunca** arquivar lotes pendentes listados em `memory/PENDENCIAS-HUMANAS.md`.
- **Portões obrigatórios (`FEAT-041`)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` sobre o stage preparado antes de todo commit (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. **Proibido encerrar a onda com CI vermelha/pendente ou com `[[PENDENTE` no relatório final (`REP-040`)**.
  3. Acrescentar `BATCH-145` a `BATCH-148` em `memory/PENDENCIAS-HUMANAS.md` no fechamento. Homologação humana exclusiva de Otávio.
