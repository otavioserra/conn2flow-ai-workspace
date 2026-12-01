---
id: "BATCH-104"
title: "Transporte do Core e Gate Final do Arquiteto"
status: "HOMOLOGATED"
date: "2026-12-01"
author: "executor"
target_repo: "conn2flow-ai-workspace"
request: "REQ-102"
topology: "dupla"
autonomy: "supervisionado"
category: "B"
summary_short: "Alinha as skills ao transporte da REQ-314 do Core e torna obrigatórios a proatividade e o handoff enxuto do Arquiteto."
summary_medium: "Atualiza nove pares PT-BR e EN, mantém o orçamento de 48 skills, adiciona EVAL-022/023 e aplica rollout local seletivo e Regra dos 10 Ativos."
---

# BATCH-104 — REQ-102

Matriz `conn2flow-ai-workspace`, raiz `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`. Topologia dupla, autonomia supervisionada, Categoria B.

[Requisição](../human-requests/req-102.md) · [Checklist](../validation/VALIDATION-CHECKLIST.md#batch-104--req-102-2026-12-01) · [REP-021](../reports/REP-021-batch104-core-transport-and-architect.md)

## Live Todo List

- [x] Ler a REQ-102, conferir o contrato e a implementação local da REQ-314 do Core.
- [x] Reproduzir a falha inicial do EVAL-022 e EVAL-023.
- [x] Atualizar transporte e Gate Final nas skills PT-BR e EN e nas regras da matriz e templates.
- [x] Sincronizar os espelhos e verificar hashes, índice, orçamento, encoding, evals e docs públicas.
- [x] Fechar a suíte Python e a cobertura.
- [x] Aplicar a Regra dos 10 Ativos e regenerar índices.
- [x] Auditar as cópias do rollout local.
- [x] Entregar BATCH-104 e REP-021 para revisão supervisionada.


## Evidências

| Gate | Resultado |
| --- | --- |
| Transporte do Core | Contrato da REQ-314 conferido na worktree preexistente `conn2flow-req314`. `manager:update-all` resolve transporte para arquivos, banco, CSS e publicação. `manager:sync-files` e `db:update` também recebem `--target` e `--transport`. Os comandos avulsos de CSS e assets documentam `--project`. A API instala release ou pacote já existente no servidor. |
| Matriz e traduções | Nove pares PT-BR/EN com SHA-256 atualizado. Regras `AGENTS.md` e `GEMINI.md` atualizadas na matriz e nos templates aplicáveis. Auditoria `sync-skills.cjs --repos conn2flow-ai-workspace` PASS em 19 alvos, zero divergências, drift ou traduções discordantes. |
| Catálogo | `generate-skills-index.cjs --check` PASS. 48 skills, `OVER: 0` e zero mojibake no gate do catálogo. Executor 168/200, Pipeline 286/300 e Arquiteto 101/200. |
| Evals red-green | Antes, 21/23 com falhas nos EVAL-022 e EVAL-023. Depois, 23/23 EVAL-PASS. As avaliações verificam os contratos textuais e as traduções. |
| Pytest | `.venv-mdd/Scripts/pytest.exe -q tools/mdd-client/tests --cov=mdd_client --cov-fail-under=95` exit 0. 200 testes, 95,60% de cobertura. |
| Docs públicas | `node scripts/docs/validate-public-docs.cjs` PASS em 23 arquivos e 286 links relativos, com zero links quebrados. |
| Regra dos 10 | `ai:archive-memory --keep=10 --status=HOMOLOGATED,REVIEWED --repair-links` exit 0. Arquivou REQ-095, BATCH-099 e REP-019, todos homologados, com 20 links reescritos e zero órfãos. A seção homologada do BATCH-100 foi preservada em [validation-100.md](../validation/archive/validation-100.md). A memória de execução estava em 11.591 bytes e 59 linhas. |
| Índices e saúde | `mdd index --path .` regenerou 60 índices. `mdd status --json` retornou `healthy: true`, com dez requisições, lotes e relatórios nas respectivas raízes. O checklist tem dez seções ativas de lote. |

## Rollout local

| Satélite | Kits | Arquivos gravados / verificados | HEAD conferido |
| --- | ---: | ---: | --- |
| `conn2flow-site` | 5 | 50 / 50 | `9f3562f3a35e` |
| `transformamp` | 5 | 45 / 50 | `aaad5f3371a4` |
| `conn2flow-app` | 1 | 9 / 10 | `92b53e24aa5e` |
| `conn2flow-nexus` | 2 | 18 / 20 | `ea2a64db4505` |

O rollout seletivo `--local` gravou 122 arquivos e verificou por conteúdo as 130 cópias em 13 kits. As 122 gravações conferem por SHA-256 de bytes exatos. Oito cópias já existentes da subskill Chrome DevTools MCP diferiam apenas em CRLF/LF e conferiram após a normalização usada pelo sincronizador.

Foram pulados por árvore suja `conn2flow`, `lumix` e `website-conn2flow`. `conn2flow-home` e `conn2flow-mkt` foram pulados por ausência de `origin`. O rollout criou zero worktrees e preservou `conn2flow-req314`, que já existia no Core. HEAD permaneceu no mesmo commit nos quatro satélites atualizados. Zero commits, pushes ou deploys.

## Handoff supervisionado

`conn2flow-ai-workspace`, raiz `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, REQ-102 / BATCH-104. Topologia dupla, autonomia supervisionada, Categoria B. Revisão do Macro-Arquiteto e homologação humana pendentes. As verificações do Core nesta rodada foram leituras do contrato e código, conforme a Categoria B.
