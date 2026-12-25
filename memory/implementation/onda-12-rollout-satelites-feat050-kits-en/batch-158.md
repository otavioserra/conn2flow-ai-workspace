---
id: "BATCH-158"
title: "Completar os kits privados EN (50/50 skills), traduzir AGENTS.md/GEMINI.md EN e remover exceção de public-facts.cjs"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-156 implementada: 14 kits com 50 skills, AGENTS.md/GEMINI.md EN em inglês e public-facts.cjs sem exceção. Revisão favorável e CIs verdes; falta a homologação."
request: "REQ-156"
---

# BATCH-158 · Kits privados EN 50/50 e `public-facts.cjs`

[REQ-156](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-156.md) · [Guia da Onda 12](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md).

## Live Todo List

- [x] Confirmar base da Onda 12 após commit de abertura (Fase 0).
- [x] Incluir as 4 skills EN faltantes em `private-project-claude-kit` e `private-project-copilot-kit` (50/50 skills).
- [x] Traduzir `AGENTS.md` e `GEMINI.md` dos kits EN para inglês e validar `check-agent-rules.cjs` e `check-installers-memory.cjs`.
- [x] Remover a exceção 46/50 de `scripts/docs/public-facts.cjs` e validar `0 failure(s)` nos 14 kits.
- [x] Revisão independente favorável.
- [x] Commit `5226a43`, com CIs verdes: [Node CI 51820313346](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51820313346) (11 de 11 jobs) e [MDD Python 51820313336](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51820313336) (4 de 4).
- [ ] Homologação humana (Otávio).

## Evidências da implementação (25/12/2026, base `cac0da8`)

- **Skills:** 8 arquivos novos, 4 em cada kit privado EN, com os mesmos bytes dos demais kits EN. Nenhuma das 4 tem subskills.
- **Guias EN:** `AGENTS.md` (kit Codex) e `GEMINI.md` (kit Gemini), os únicos com esses nomes em `templates/en/templates/`. Títulos, itens de lista e trechos em código conferidos com a versão PT-BR.
- **Regras que faltavam no EN e voltaram:** escolha da persona no meio da conversa, uso do contexto MDD quando não há persona definida, confirmação antes de alterar arquivos em caso de dúvida e proibição de `project:update-all` na rotina só de projeto.
- **`project:update-all`:** a regra ficou igual à dos pares PT-BR: só em lote que altera Core e projeto ao mesmo tempo. O texto EN anterior também permitia lote só de Core.
- **Verificador:** `public-facts.cjs` não aceita mais lacuna em nenhum kit. O teste novo retira cada uma das 4 skills de cada kit privado EN e exige a reprovação com 49 de 50.
- **Documentação pública:** nenhuma citava a exceção.

| Verificação (Node 22, salvo indicação) | Resultado |
| --- | --- |
| `public-facts.cjs` | 0 · 14 kits, 0 falha |
| `check-public-facts.test.cjs` | 0 · 33 de 33 |
| `validate-public-docs.cjs` | 0 |
| `check-agent-rules.cjs` | 0 |
| `check-public-paths.cjs --user` e `--archives-and-size-only` (Node 24) | 0 e 0 |
| `check-public-paths.test.cjs` | 0 |
| `check-pre-tool-guard.test.cjs` | 0 · 48 aprovados, 1 pulado |
| `tools/devtools-catalog`: `npm test` e `npm run check` (Node 24) | 0 e 0 |
| `pytest` de `test_memory_single_req122` e `test_translation_drift` | 0 · 69 de 69 |
| `check-installers-memory.cjs --shell ps1` | 1 · 149 de 150. O caso `caminho-com-espacos` passou de 260 caracteres na pasta temporária usada; em pasta curta, passou (0) |
| `check-installers-memory.cjs --shell sh` | 0 · 150 de 150 |

**Pendências para o Master** (fora do escopo da REQ-156, registradas no [FEAT-053](../../backlog/FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md)):

- **`project:update-all`:** o `AGENTS.md` e o `GEMINI.md` da raiz também o permitem em lote só de Core, validado no Lab de um projeto `local: true`. Os kits PT-BR e EN, não. Decidir qual texto vale.
- **Kits EN ainda em português:** no kit Gemini, `.gemini/rules/` (3 arquivos), `.gemini/agents/c2f_executor.json` e `.gemini/config.json`; no kit Claude, `cli/CLAUDE.md`, `resources/CLAUDE.md` e `gestor/modulos/CLAUDE.md`.
- **Catálogo do `AGENTS.md` do kit Codex, em PT-BR e EN:** anuncia 34 skills de core e lista 29, algumas fora das 50 atuais, como `c2f-file-system-operations`.
- **`STARTER-PROMPTS.md`:** `AGENTS.md:34` aponta para `memory/process/STARTER-PROMPTS.md`, que o boilerplate não entrega (PT-BR e EN).
- **`c2f-persona-executor`:** a skill permite `project:update-all` em lote só de Core e diverge dos guias.

## Revisão independente (25/12/2026)

- Parecer favorável, sem P0 a P2 em aberto.
- A menção a `--skip-css` também saiu dos guias EN, igual ao par PT-BR.

Retorno: [REP-043](../../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md).
