---
id: "BATCH-165"
title: "Alinhar regra project:update-all na raiz, governança por-tema nas skills, podar memória 04 e empacotar VSIX v1.2.7"
status: "ready-for-review"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Regra da raiz, por-tema nas skills, poda da memória 04 e VSIX 1.2.7 publicados em 0fbf546, com revisão favorável com ressalvas e CIs verdes. Falta a homologação."
request: "REQ-163"
---

# BATCH-165 · Raiz, `por-tema/`, poda `04` e VSIX `v1.2.7`

[REQ-163](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-163.md) · [Guia da Onda 14](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/README.md).

## Live Todo List

- [x] Confirmar base da Onda 14 após commit de abertura (Fase 0).
- [x] Aplicar regra única de `project:update-all` nos 7 arquivos da raiz.
- [x] Registrar governança `por-tema/` nas skills `c2f-persona-architect` e `c2f-persona-execution-architect` (PT/EN, `OVER: 0`, `mdd eval`, `sync-skills.cjs` na matriz).
- [x] Podar `memory/04-memory-engineering-execution.md` (~25 KB, preservando 20–25 tarefas recentes e cópia arquivada).
- [x] Empacotar `vscode-extension/conn2flow-tools-1.2.7.vsix` e atualizar guias via `public-facts.cjs --write`.
- [x] Revisão independente favorável com ressalvas e CIs verdes na matriz: commit `0fbf546`; [Node CI 51945824933](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824933) (11 de 11 jobs) e [MDD Python 51945824922](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824922) (4 de 4).
- [ ] Homologação humana (Otávio).

## Recibo do Executor A (26/12/2026)

Base `22fbc4f`, branch `main`. Categoria B, sem deploy, sem commit e sem tocar em satélite.

| Item | Entrega |
| --- | --- |
| 1. `project:update-all` | Sete arquivos com a redação dos kits da Onda 13. Em `resources/CLAUDE.md`, a indicação para projetos passou a ser `project:deploy`. Em `req077-governance.py`, o texto embutido e quatro trechos com a exceção antiga foram trocados; o script não foi executado |
| 2. Pendências por tema | Uma regra em cada skill de arquiteto, em PT-BR e nos sete kits EN. Hashes das traduções em dia |
| 3. Memória `04` | De 298 para 196 linhas e de 42.972 para 27.046 bytes. Os 17 registros da REQ-113 à REQ-162 têm o mesmo texto, sem as linhas em branco junto aos títulos; os da REQ-105 à REQ-112 e as particularidades do ambiente foram condensados. [Integral](../../raw/archive/original/04-memory-engineering-execution-07899eedcfed.md) e [síntese](../../raw/archive/compacted/04-memory-engineering-execution-07899eedcfed.md) arquivados |
| 4. Extensão 1.2.7 | Versão, os dois `CHANGELOG.md`, guias e pacote. Nenhuma mudança em `src/` nem em `out/` |

**Integral arquivado:** só os destinos dos links mudaram, para funcionar na pasta nova. O texto original está em `22fbc4f` (SHA-256 `07899eed…c863a4`, com LF).

**Pacote:** `conn2flow-tools-1.2.7.vsix`, 305.486 bytes, 118 arquivos, SHA-256 `fa2e92ddecc1877ef86b3ad8ce0ea526eb495b148023fe012f8c6697b18891f8`. Gerado com `@vscode/vsce@3.9.2 package --no-dependencies` no Node 22.24.0. Tem a mesma lista de arquivos do 1.2.6 e o uso único da REQ-161. O `.gitignore` ignora `*.vsix`: ele existe só neste computador. O 1.2.6 e os anteriores mantêm o SHA-256.

**Extensão de escopo:** `tools/devtools-catalog`, porque a Node CI confere a extensão por ele, como na REQ-147. Entre a 1.2.6 e a 1.2.7 nenhum comando entrou ou saiu e nenhuma classificação mudou. Foram revistos `docker.truncatePhpLog` e a nota de `custom.runTerminal`. Revisão feita por agente; aguarda a conferência de Otávio.

### Validação (Windows, Node 22.24.0 e Python de `.venv-mdd`)

| Verificação | Resultado (aprovados / falhas / pulados) |
| --- | --- |
| Extensão VS Code | 451 / 0 / 3 |
| MCP Hub, com `C2F_BOARD_REAL_CLI=1`, sobre o `dist/` existente | 288 / 0 / 0 |
| `check-public-paths.test`, `check-public-facts.test`, `check-mcp-connectors.test` | 37 / 0 / 1, 33 / 0 / 0 e 10 / 0 / 0 |
| `check-pre-tool-guard.test`, `check-install-pre-tool-guard.test`, `check-rollout-tools.test` | 53 / 0 / 1, 13 / 0 / 0 e 8 / 0 / 0 |
| Catálogo DevTools, `test` e `check` | 30 / 0 / 0 e em dia |
| Instaladores, `sh` e `ps1` | 150 / 0 / 0; 150 / 0 / 0 |
| `pytest` do MDD | 1385 / 0 / 1, cobertura de 96,75% |
| `ruff` e `verify_mdd.py` | sem erros; `PASS`, 11 verificações |
| `check-agent-rules.cjs`, `validate-public-docs.cjs`, `check-public-paths.cjs --user` | saída 0 nos três |
| `public-facts.cjs` | `50 skills · extension 1.2.7 · 14 kits · 0 failure(s)` |
| Skills | 0 OVER; índice em dia; auditoria com 600 iguais, 350 traduzidas e 0 divergentes; `mdd eval` com `EVAL-PASS` |

### Limites e atenção no commit

- O Ubuntu não foi testado aqui; fica para a CI. O pacote 1.2.7 não foi instalado nem aberto numa janela do VS Code.
- `check-public-paths.cjs` só lê arquivos do Git. Repetir depois de preparar os dois arquivos novos de `memory/raw/archive/`.
- O `mdd index` só lista arquivo de `memory/raw/` que já está no Git. As linhas novas dos índices de `original/` e `compacted/` foram geradas pelo próprio `mdd index` numa cópia descartável. Se ele rodar aqui antes de os arquivos serem preparados, elas somem.
- `memory/raw/archive/` e `tools/` disparam as CIs.

## Revisão independente e publicação (26/12/2026)

**Parecer: favorável com ressalvas, sem impedimento.** Publicado em `0fbf546` (70 arquivos), com [Node CI 51945824933](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824933) e [MDD Python 51945824922](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51945824922) verdes. A CI cobriu o Ubuntu.

- **Corrigido no mesmo commit:** a pendência do BATCH-063 na memória `04`.
- **Desvios aceitos:** seis arquivos de `tools/devtools-catalog` e o `CHANGELOG.md` da raiz, exigidos pela Node CI e pelo `public-facts.cjs`.
- **Encaminhado ao Arquiteto Master, sem mudança nesta onda:**
  - a linha 41 de `c2f-tailwind-module-migration` ainda aponta a fila antiga de pendências;
  - a regra por tema não prevê projeto sem `conn2flow-site`;
  - `scripts/skills/req077-governance.py` é uma migração única: executá-lo de novo corromperia a regra nova.
