# Onda 8 · Estabilidade Windows do `mcp-hub`, Bloqueio Real `PreToolUse`, Higiene Pública (`DEC-136`) e Catálogo/Docs `v1.2.5`

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Preparada em 23/12/2026 a partir do `HEAD f738943` (pós-Onda 7).

## Escopo e paralelismo seguro (arquivos 100% disjuntos)

| Frente | REQ / BATCH | Escopo exclusivo (1 dono por arquivo) | Responsável |
| --- | --- | --- | --- |
| `mcp-hub` Windows (`EPERM`) e ensaio | [REQ-139](req-139.md) / [BATCH-141](../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-141.md) | `mcp-hub/src/` e `mcp-hub/test/` | Executor A (`Opus 5.6 Medium`) |
| Trava `PreToolUse` (`git add -A`) | [REQ-140](req-140.md) / [BATCH-142](../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md) | `.claude/hooks/`, `.claude/settings.json`, `.gemini/hooks.json`, `.codex/hooks.json`, `templates/{pt-br,en}/` (hooks/configs) e `scripts/tests/check-pre-tool-guard.test.cjs` (novo) | Executor B (`Opus 5.6 Medium`) |
| Inventário `DEC-136` + guarda pública | [REQ-141](req-141.md) / [BATCH-143](../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-143.md) | `scripts/tests/check-public-paths.cjs`, `scripts/tests/check-public-paths.test.cjs`, `memory/reports/REP-038-inventario-completions-e-memory-raw.md` (novo), `memory/implementation/batch-078.md` e `memory/human-reviews/rev-078.md` | Executor C (`Opus 5.6 Medium`) |
| Catálogo `1.2.5`, Node CI e READMEs | [REQ-142](req-142.md) / [BATCH-144](../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md) | `tools/devtools-catalog/`, `.github/workflows/node-ci.yml`, `vscode-extension/test/memoryScope.test.cjs`, `README.md`, `README-PT-BR.md` e `CHANGELOG.md` | Executor A ou B na etapa 2 / Coordenador delega sem exceder 4 subagentes (`Opus 5.6 Medium`) |
| Revisão Independente | Todas as 4 frentes | Leitura, testes de estresse/mutação em cópia isolada e auditoria de diffs | Revisor D (`Opus 5.6 Medium`) |
| Git (abertura e fechamento) | Fase 0 e Fase 2 | Commits seletivos (incluindo artefatos pendentes da abertura), push, checagem das 2 CIs e `check-public-paths.cjs` | Subagente operacional (`Sonnet 5.6 Medium`) |

## Regras invioláveis da Onda 8

- **Modelos e limite de subagentes (escolha expressa de Otávio, `DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação**, usando `Opus 5.6 Medium` como padrão (implementação e revisão independente) e `Sonnet 5.6 Medium` para tarefas operacionais simples/Git.
- **Fase 0 (Barreira de Abertura)**: consolidar em commit seletivo próprio os artefatos normativos locais preparados antes da execução (`memory/PENDENCIAS-HUMANAS.md`, `memory/backlog/FEAT-039..045`, `memory/backlog/BACKLOG-INDEX.md`, pasta da Onda 8 em `memory/human-requests/` e `memory/implementation/`, `CURRENT.md`, `BATCH-INDEX.md` e `index.md` regenerados), preservando `memory/raw/` fora do Git.
- **Preservação do pacote `v1.2.5` e `DEC-136`**: proibido editar `vscode-extension/src/` ou `vscode-extension/package.json` (preserva `conn2flow-tools-1.2.5.vsix` auditado na Onda 7) e proibido executar `git rm` / `git rm --cached` em `completions/` ou `memory/raw/` (a `REQ-141` produz o inventário `REP-038` para confirmação nominal de Otávio e trava novas adições indevidas).
- **Portões obrigatórios antes de cada commit e no fechamento (`FEAT-041` aplicada já nesta onda)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` sobre o stage preparado (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. **Proibido encerrar a onda com qualquer CI vermelha/pendente ou com marcadores `[[PENDENTE` no relatório final (`REP-039`)**: aguardar os runs finais verdes das CIs aplicáveis (Node CI e, se disparada, MDD Python) no commit publicado e registrar os links reais antes do commit final de memória (ou validar as CIs no commit de código e confirmar que o commit documental final manteve a árvore limpa e sem alterar código coberto).
  3. Acrescentar os lotes `BATCH-141` a `BATCH-144` em `memory/PENDENCIAS-HUMANAS.md` no fechamento. Homologação humana exclusiva de Otávio.
