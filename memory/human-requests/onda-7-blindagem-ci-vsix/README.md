# Onda 7 · Blindagem Python, CI Node/TS Multiplataforma e Pacote VSIX v1.2.5

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 23/12/2026 ([DEC-007](../../decisions/DECISION-LOG.md)), a partir do `HEAD 46a2ec3` (pós-Onda 6).

## Escopo e paralelismo seguro (arquivos 100% disjuntos)

| Frente | REQ / BATCH | Escopo exclusivo (1 dono por arquivo) | Responsável |
| --- | --- | --- | --- |
| Python (Client + Hub) | [REQ-136](req-136.md) / [BATCH-138](../../implementation/onda-7-blindagem-ci-vsix/batch-138.md) | `tools/mdd-client/` e `tools/mdd-hub/` | Executor A (`Opus 5.6 Medium`) |
| CI Node/TS | [REQ-137](req-137.md) / [BATCH-139](../../implementation/onda-7-blindagem-ci-vsix/batch-139.md) | `.github/workflows/` (novo workflow Node/TS) + eventual ajuste CRLF em `mcp-hub/test/` | Executor B (`Opus 5.6 Medium`) |
| Pacote VSIX v1.2.5 | [REQ-138](req-138.md) / [BATCH-140](../../implementation/onda-7-blindagem-ci-vsix/batch-140.md) | `vscode-extension/` (`package.json`, `CHANGELOG.md`, build e `.vsix`) | Executor C (`Opus 5.6 Medium`) |
| Revisão Independente | Todas as 3 frentes | Leitura, mutações/testes isolados e auditoria de diffs | Revisor D (`Opus 5.6 Medium`) |
| Git (abertura/fechamento) | Fase 0 e Fase 2 | Commits seletivos, push, checagem das 2 CIs e `check-public-paths.cjs` | Subagente operacional (`Sonnet 5.6 Medium`) |

- **Modelos (escolha expressa de Otávio)**: `Opus 5.6 Medium` para coordenação, implementação e revisão independente; `Sonnet 5.6 Medium` para tarefas operacionais simples. Até 4 subagentes diretos simultâneos, sem redelegação.
- **Portão obrigatório antes de cada commit**: rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` sobre o stage preparado para garantir zero reincidência de caminhos com nome de usuário. Nunca commitar `memory/raw/` bruto nem usar `git add -A` / `git add .`.
- **Homologação**: parecer técnico favorável libera consolidação e push; homologação humana segue pelo uso (Otávio).
