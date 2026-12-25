---
id: "BATCH-164"
title: "Retirar @modelcontextprotocol/sdk do Hub (FEAT-049), sanitizar setup-mcp-connectors e corrigir link raw/inbox no mdd index (FEAT-051)"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Hub sem SDK, conectores MCP portáteis e mdd index sem link para arquivo fora do Git, com revisão favorável. Falta a homologação."
request: "REQ-162"
---

# BATCH-164 · Hub sem SDK, `setup-mcp-connectors` e `mdd index` (`FEAT-049`, `FEAT-051`)

[REQ-162](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-162.md) · [Guia da Onda 13](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md).

## Live Todo List

- [x] Confirmar base da Onda 13 após commit de abertura (Fase 0).
- [x] Remover `@modelcontextprotocol/sdk` de `mcp-hub/package.json` e `package-lock.json`, recompilar `dist/`, validar `npm audit` 0, suíte Windows/Ubuntu e build Docker.
- [x] Sanitizar `scripts/setup-mcp-connectors.ps1`, `scripts/setup-mcp-connectors.sh` e `scripts/inject-mcp-connector.cjs` com teste automatizado.
- [x] Ajustar `mdd index` em `tools/mdd-client/` para não emitir link quebrado para `memory/raw/inbox/index.md`, com teste unitário (`pytest >= 95%`, `ruff` 0).
- [x] Revisão independente favorável com ressalvas; correções reconferidas.
- [x] Publicação na matriz e CIs verdes: commit `dbcaa94`; [Node CI 51841481371](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481371) (11 de 11 jobs) e [MDD Python 51841481381](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481381) (4 de 4), sobre `f731bb5`.
- [ ] Homologação humana (Otávio).

## Rodada 1 · Evidências do Executor (25/12/2026)

Base: `main` em `77233ce`. Sem commit, sem `mdd index` na matriz e sem deploy.

### 1. Hub sem SDK

| Prova | Resultado |
| --- | --- |
| Busca por `modelcontextprotocol` em `src/`, `test/`, `dist/`, `Dockerfile`, `README.md` e `docker-compose.yml` | nenhuma ocorrência |
| `npm uninstall @modelcontextprotocol/sdk` | 93 pacotes a menos; restam `typescript`, `@types/node` e `undici-types`, só de desenvolvimento |
| `npm --prefix mcp-hub audit` | 0 vulnerabilidades |
| `npm ci`, `dist/` apagado e recompilado em cópia limpa | conteúdo igual ao versionado, em Windows e Linux |
| Suíte no Windows, Node 22.24 | 288 testes: 285 aprovados, 3 pulados, 0 falhas |
| Suíte no Ubuntu 24.04 (contêiner), Node 22.21 | 288 testes: 283 aprovados, 5 pulados, 0 falhas |
| `docker build` pelo WSL | imagem construída; o contêiner respondeu a `initialize` e `tools/list` (imagem de teste removida) |

**Pendência fora do escopo:** `scripts/mcp/verify-devtools.cjs`, sonda manual do BATCH-065, carrega o SDK de `mcp-hub/node_modules/` e deixa de funcionar. A premissa "sem uso" do FEAT-049 vale para o Hub, não para esse script. Nenhuma CI ou documentação ativa o chama.

### 2. Conectores MCP

O caminho portátil é decidido em `inject-mcp-connector.cjs`; os dois instaladores só o chamam e receberam um comentário.

| Configuração | Caminho gravado |
| --- | --- |
| `.cursor/mcp.json` e `.vscode/mcp.json` da matriz | `${workspaceFolder}/mcp-hub/dist/index.js` |
| `.agents/mcp_config.json` | `mcp-hub/dist/index.js` |
| `.cursor/` ou `.vscode/` fora da matriz | `${userHome}/...` |
| Claude Desktop (perfil do usuário, fora do Git) | absoluto, porque esse cliente não expande variáveis |

`scripts/tests/check-mcp-connectors.test.cjs`, incluído na Node CI, roda os instaladores em pasta temporária e passa o resultado pelo `check-public-paths.cjs`: 6/6 no Windows; no Ubuntu, 5 aprovados e o `.ps1` pulado. Com os scripts antigos, 5 dos 6 falham.

### 3. `mdd index`

- Um documento em `memory/raw/` só recebe link se estiver rastreado pelo Git (`git add` basta). `raw/inbox` não está no `.gitignore`, então consultar só os ignorados não resolveria.
- Vale para `memory/index.md` (catálogo), para os índices dentro de `memory/raw/` e para a região marcada de `memory.update_index`.
- Sem Git, fora de repositório, com erro do Git ou sem nada rastreado em `memory/`, tudo é listado, como antes.
- Simulação sem gravar na matriz: nenhum link para arquivo não rastreado em `memory/`, `raw/`, `raw/active/` e `raw/archive/`.

| Prova | Resultado |
| --- | --- |
| `test_index_published.py` | 8/8; com o código antigo, os casos de omissão falham |
| `ruff check tools` | sem erros, Windows e Ubuntu |
| `pytest` completo no Ubuntu | 1368 aprovados, 3 pulados, cobertura de 96,61% |
| `pytest` completo no Windows | 1368 aprovados, 1 pulado, **2 falhas**, cobertura de 96,62% |

As 2 falhas (`test_real_migration_preserves_helpers_and_is_idempotent` e `test_real_50_skill_pipeline_preserves_local`) vêm do `scripts/skills/sync-skills.cjs` em edição pela REQ-159, que passou a gravar arquivos novos em LF. Em cópia do `HEAD` com CRLF, os dois passam com as mudanças desta REQ e falham ao acrescentar só aquele arquivo. **Resolvidas depois pela REQ-159; ver a Rodada 2.**

### Limites

- Não foi conferido o carregamento das configurações nos clientes reais (Cursor, VS Code, Antigravity, Claude Desktop).
- Pasta nova em `memory/raw/` só entra nos índices depois do `git add`.
- O `memory:index` do Core (PHP) não foi alterado e ainda listaria essas pastas.

## Rodada 2 · Correções pós-revisão independente (25/12/2026)

Veredito da revisão: favorável com ressalvas. Sem commit e sem gravar índices na matriz ou nos satélites.

| Achado | Correção |
| --- | --- |
| `metadata()` lia `status: str` de bloco de código e ignorava `> **Status**: ...` | o conteúdo de blocos cercados por crases ou til é ignorado e o prefixo de citação é aceito; o frontmatter continua com precedência, e sem status o padrão segue `indexed` ou `archived` |
| M1: `.md` solto e não rastreado em `memory/raw/` recebia link | a regra de rastreado vale também para arquivos, em `indexer.render` e `memory.update_index` |
| P1: `mcp.json` com JSON inválido era tratado como vazio e perdia os outros servidores | o injector sai com 1, não grava nada e não repete o conteúdo do arquivo; arquivo inexistente ou vazio segue como antes. O `.ps1` passou a parar no primeiro erro, como o `.sh` já fazia |

| Prova | Resultado |
| --- | --- |
| `check-mcp-connectors.test.cjs` | Windows 10/10; Ubuntu 24.04: 8 aprovados e os 2 do `.ps1` pulados |
| `pytest` completo no Windows | 1385 aprovados, 1 pulado, 0 falhas, cobertura de 96,75% |
| `pytest` completo no Ubuntu 24.04 | 1383 aprovados, 3 pulados, 0 falhas, cobertura de 96,62% |
| `ruff check tools` | sem erros, Windows e Ubuntu |
| Índice do `conn2flow-nexus` em memória | `SPEC-00` a `SPEC-10` com `✅ Approved` |
| Status em toda a matriz, regra antiga × nova | só `memory/learnings/README.md` muda, e ele não entra nas tabelas de índice |

As 2 falhas do `pytest` no Windows da Rodada 1 não ocorrem mais: a REQ-159 corrigiu o `sync-skills.cjs`.

### Pendência para o Arquiteto Master

`scripts/mcp/verify-devtools.cjs`, sonda manual do BATCH-065, deixa de funcionar sem o SDK em `mcp-hub/node_modules/`. Não foi alterada nesta onda; falta decidir entre adaptá-la e aposentá-la.

### Limites

- As regras novas de status não existem no `memory:index` do Core (PHP): nesses documentos, os dois geradores podem divergir.
- O índice local de uma pasta de `memory/raw/` não rastreada também deixa de listar o que não está no Git.
- A suíte do Hub no Ubuntu foi confirmada pela Node CI. O `docker build` foi verificado só pelo executor, via `wsl docker`; nem o revisor nem a CI o repetiram.

Retorno: [REP-044](../../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md).
