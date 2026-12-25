---
id: "BATCH-162"
title: "Alinhar documentos/regras dos kits na matriz e concluir memórias/regras em conn2flow-app e conn2flow-nexus (FEAT-053 P1–2)"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Kits alinhados e Opção A publicada em conn2flow-app e conn2flow-nexus, com revisão favorável; regra antiga ainda na raiz. Falta homologar."
request: "REQ-160"
---

# BATCH-162 · Kits na matriz e `conn2flow-app`/`conn2flow-nexus` (`FEAT-053` P1–2)

[REQ-160](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-160.md) · [Guia da Onda 13](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md).

## Live Todo List

- [x] Confirmar base da Onda 13 após commit de abertura (Fase 0): `77233ce`.
- [x] Unificar a regra `project:update-all` nos documentos e regras de todos os kits PT-BR/EN.
- [x] Traduzir arquivos EN restantes (Gemini e Claude) e corrigir `AGENTS.md` dos kits Codex PT-BR/EN.
- [x] Em `conn2flow-app` e `conn2flow-nexus` (limpos na `main`): renomear memórias, trocar `.claude/rules/`, limpar `CLAUDE.md` e sanitizar caminhos, só na árvore de trabalho.
- [x] Commit e push seletivos nos dois satélites: `conn2flow-app` em `0afc9ad` (47 arquivos) e `conn2flow-nexus` em `0ef0d76` (39 arquivos).
- [x] Revisão independente favorável com ressalvas; correções reconferidas.
- [x] Publicação na matriz e CIs verdes: commit `4e7416b`; [Node CI 51841481371](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481371) (11 de 11 jobs) e [MDD Python 51841481381](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481381) (4 de 4), sobre `f731bb5`.
- [ ] Homologação humana (Otávio).

## Evidências do Executor (25/12/2026)

| Item | Prova | Resultado |
| --- | --- | --- |
| 1 · regra única | Busca da redação antiga em `templates/`, fora de `skills/` | 24 arquivos no `HEAD`, 0 agora; 24 linhas canônicas (12 PT-BR + 12 EN), com o texto PT-BR idêntico ao de `AGENTS.md` e `GEMINI.md` da raiz |
| 2 · tradução EN | Busca de acentos e palavras em português nos kits EN, fora de `skills/` | Os 8 arquivos da requisição traduzidos; restam só nomes próprios, gatilhos em português citados de propósito e os comentários da trava `pre-tool-guard` |
| 3 · catálogo Codex | Lista comparada com as pastas de `.gemini/skills/` | 50 de 50 (6 + 34 + 10); nenhuma citação a `STARTER-PROMPTS.md` em `templates/` |
| 4 · satélites | `git diff HEAD -M`; busca do nome de usuário; checagem de links em `memory/` | Memórias renomeadas sem mudança de conteúdo; 0 ocorrência no disco; regra igual à do kit; 0 link quebrado no app e 1 no nexus, anterior ao lote (`human-requests/CURRENT.md` não existe) |

Verificadores na matriz: `check-agent-rules.cjs` 0 · `public-facts.cjs` 0 (50 skills, 14 kits) · `check-public-paths.cjs --user` 0 · `check-installers-memory.cjs` saiu com 1 na rodada completa: matriz 112/112 e complementares 186/188. As duas falhas foram da rodada: o instalador do kit Claude foi regravado pela REQ-159 durante um caso, e a pasta de teste passou de 260 caracteres. Os dois conjuntos repetidos (Claude `sh`, em cópia do `HEAD` com os kits deste lote, e Copilot privado `ps1`, na árvore) saíram com 0. Repetir a rodada completa depois que a REQ-159 fechar.

Nos satélites, `check-public-paths.cjs --root` saía com 1 antes do `git add`, porque o índice do Git guardava a versão antiga. Repetido no fechamento: saída 0 nos dois.

## Correção pós-revisão · seis skills (25/12/2026)

O Revisor Independente apontou que seis skills ainda proibiam `project:update-all` em lote só de Core. Correção na matriz, sem commit:

- **Fonte PT-BR**: 6 arquivos em `.gemini/skills/`, com a linha idêntica à de `AGENTS.md`. A frase curta da linha 38 de `c2f-tailwind-module-migration` também foi trocada.
- **Cópias PT-BR**: 66 arquivos gravados por `sync-skills.cjs --apply` com `--repos conn2flow-ai-workspace` (24 nos outros quatro clientes da raiz, dos quais 6 em `.cursor/`, fora do Git; 42 nos kits).
- **Traduções EN**: 42 arquivos (6 skills em 7 kits), com a frase do `CLAUDE.md` do kit Claude EN; 6 hashes registrados em `translated.json`.
- **Derivado**: `.gemini/skills/index.md` regenerado (6 linhas), porque o tamanho das skills mudou.
- **Texto ambíguo**: item 2 de `cli/CLAUDE.md` do kit Claude EN.

| Verificação | Resultado |
| --- | --- |
| Frases antigas nas skills dos cinco clientes e em `templates/` | 0 |
| Auditoria do `sync-skills.cjs` restrita à matriz | PASS: 600 iguais, 350 traduzidas, 0 divergentes |
| `check-agent-rules.cjs`, `public-facts.cjs`, `check-public-paths.cjs --user` | saída 0 nos três |
| `test_skill_migration.py` e `test_sync.py` | 8 aprovados |
| `git status` de `conn2flow-app` e `conn2flow-nexus` | igual antes e depois (47 e 39 entradas) |

A redação antiga continua em arquivos fora desta correção; a lista está nas pendências abaixo.

## Pendências fora do escopo deste lote

- A redação antiga de `project:update-all` continua em `CLAUDE.md:100`, `.gemini/rules/01-sdd-governance.md:29`, `.gemini/rules/03-resources-tailwind.md:24` e `memory/02-policy.md:92` da raiz, à espera de decisão humana; no script `scripts/skills/req077-governance.py:9`; e nas cópias das seis skills nos satélites. Na mesma decisão entram, com outra redação, `.gemini/rules/01-sdd-governance.md:21` (exceção só para lote misto), `resources/CLAUDE.md:10` (indica `project:update-all` para projetos) e `.gemini/agents/c2f_executor.json:4`.
- `check-agent-rules.cjs` reprova os dois satélites por textos anteriores ao lote que chamam os documentos de "sdd".
- `sdd-workflow` segue citada em `.claude/agents/` dos dois satélites e em `.github/` do nexus.
- As seis skills corrigidas e a linha nova da trava não foram levadas a nenhum satélite, nem a estes dois.
- `.claude/rules/sdd.md` do kit difere da versão curta usada na matriz e em quatro satélites. Falta decidir qual é a canônica.

## Publicação nos satélites (25/12/2026)

| Satélite | Commit | Arquivos | Árvore antes e depois |
| --- | --- | --- | --- |
| `conn2flow-app` | `0afc9ad`, na `origin/main` | 47 | limpa |
| `conn2flow-nexus` | `0ef0d76`, na `origin/main` | 39 | limpa |

Commits autorizados na [DEC-012](../../decisions/DECISION-LOG.md), depois da revisão. Os índices foram regenerados com o gerador já corrigido na REQ-162. Os outros sete satélites não foram tocados.

Retorno: [REP-044](../../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md).
