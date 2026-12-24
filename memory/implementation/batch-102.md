---
id: "BATCH-102"
title: "Chrome DevTools MCP 1.14+, FB-009 e higiene DEC-136"
status: "HOMOLOGATED"
date: "2026-12-01"
author: "executor"
target_repo: "conn2flow-ai-workspace"
request: "REQ-100"
topology: "dupla"
autonomy: "supervisionado"
category: "B"
summary_short: "FB-009 aceito, configuração MCP validada, subskill bilíngue, rollout local seletivo e curadoria autorizada."
summary_medium: "Valida o MCP 1.14.0 no Windows e documenta suas ferramentas, escopos e privacidade. Registra a propagação local, os checkouts excluídos por alterações ou falta de origin e a higiene DEC-136."
---

# BATCH-102 — REQ-100

Matriz `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`. Topologia dupla, autonomia supervisionada, Categoria B.

[Requisição](../human-requests/req-100.md) · [Checklist](../validation/VALIDATION-CHECKLIST.md#batch-102--req-100-2026-12-01) · [REP-019](../reports/archive/REP-019-batch102-chrome-devtools-and-dec136.md)

## Live Todo List

- [x] Triar FB-009 como ACCEPT e regenerar o índice da inbox.
- [x] Configurar e inicializar o Chrome DevTools MCP localmente.
- [x] Extrair a subskill PT-BR/EN, reconhecer o SHA-256, sincronizar os kits e validar EVAL-020.
- [x] Propagar nos cinco checkouts elegíveis e consolidar as configurações duplicadas encontradas nesses destinos.
- [x] Executar a higiene autorizada, conferir FEAT-015 e aplicar a Regra dos 10 Ativos.
- [x] Concluir os gates locais e regenerar os índices.
- [x] Revisão pelo Macro-Arquiteto e homologação humana aprovada em 2026-12-01.

## Evidências locais

| Gate | Resultado |
| --- | --- |
| Feedback | `mdd feedback triage` registrou `TRIAGED / ACCEPT` com `reviewer=curator` e regenerou o [índice da inbox](../inbox/feedback/index.md). |
| Inicialização MCP | `initialize` e `tools/list` via stdio com os argumentos da matriz. Versão 1.14.0 e 33 ferramentas em cada configuração Gemini da matriz, Core, Lumix e TransformAMP. A checagem local de URLPattern aprovou 12 combinações de domínios de produção e dois endereços permitidos. O JSON rejeita `noUsageStatistics`. A opção válida `usageStatistics: false` implementa o opt-out de `--no-usage-statistics`. O config também aplica `performanceCrux: false` e padrões de bloqueio para os domínios Conn2Flow selecionados. |
| Skill e kits | 174/300 linhas na skill PT-BR, 57 linhas por subskill e 7 traduções EN. Auditoria PASS em 19 alvos, zero divergências e zero drift. Índice PASS com 48 skills e `OVER: 0`. |
| EVAL-020 | `mdd eval --matrix .` retornou 20/20 EVAL-PASS. O EVAL-020 falhou com a fonte PT-BR e as sete traduções do HEAD anterior. |
| Documentação pública | 23 arquivos, 286 links relativos, 106 referências de fonte e zero falhas. |
| Testes TypeScript | `npm test --prefix mcp-hub` retornou 8/8, incluindo busca de tarefa arquivada por requisição e por ID da tarefa. O probe da extensão retornou 1/1. |
| Pytest | 223 PASS e 96,22% de cobertura, acima de 95%. Um aviso de depreciação Starlette/AnyIO. |
| Memória MDD | `ai:archive-memory --keep=10 --repair-links` arquivou REQ-093 e BATCH-097, com 14 links reescritos. A [validação do BATCH-097](../validation/archive/validation-097.md) saiu da janela ativa. `mdd compact` arquivou o REP-003 com original e síntese, preservando seu status. `mdd index --path .` regenerou 60 índices. Auditoria final com zero links órfãos e `healthy: true` (10 requisições, 10 lotes, 10 relatórios e 10 seções de validação). |

## Rollout local e configurações

| Repositório | Resultado |
| --- | --- |
| `conn2flow` | Skill e subskill em 5 kits. Configuração central aplicada e handshake PASS após a árvore voltar a ficar limpa. |
| `lumix` | Skill e subskill em 5 kits. As entradas DevTools dos clientes apontam para um arquivo de políticas. |
| `transformamp` | Skill e subskill em 5 kits. As entradas DevTools dos clientes apontam para um arquivo de políticas. |
| `conn2flow-app` | Skill e subskill em 1 kit. Sem configuração DevTools de projeto detectada. |
| `conn2flow-nexus` | Skill e subskill em 2 kits. Sem configuração DevTools de projeto detectada. |
| `conn2flow-site`, `website-conn2flow` | Pulados por alterações locais. A consolidação de configurações fica pendente em conn2flow-site. |
| `conn2flow-home`, `conn2flow-mkt` | Pulados por ausência de `origin`. |

`rollout-satellites.cjs --local` operou nos checkouts existentes. Aliases fora da seleção permanecem disponíveis para auditoria. Os 36 arquivos de skill propagados coincidem com a matriz. O kit Claude do Lumix está sob ignore local, conforme seu checkout. A consolidação conservou os pontos de entrada próprios dos cinco clientes. A matriz, Core, Lumix e TransformAMP mantêm as entradas necessárias a cada cliente MCP com a política centralizada em `.gemini/cd4a.config.json` dentro do respectivo repositório. Cada checkout mantém uma única worktree principal. Zero worktrees temporárias, commits, pushes ou deploys.

## Higiene DEC-136 e FEAT-015

- Removido apenas `.coverage` dentre os itens locais encontrados na faixa autorizada. Nenhum VSIX 1.0.0–1.1.6 estava presente. O 1.2.3 foi preservado por estar fora da faixa, junto com 1.1.7 e 1.2.4. `temp/`, `temp-images/` e `completions/` foram preservados.
- Movidos os registros concluídos `REQ-041`, `REQ-042`, `REQ-044`, `REQ-045`, `REQ-046` e `REQ-047` para `tasks/archive/`. O Hub procura no arquivo após o diretório ativo. O probe da tríade e as referências históricas editáveis seguem o novo caminho.
- Arquivados em `scripts/archive/` os protótipos `test-icons.html`, `test-stroke-icons.js` e `extract-icon.js`. As referências encontradas eram inventário de curadoria, a própria requisição e uma autorreferência. O instalador do kit Claude consome os três `CLAUDE.md` candidatos, que foram preservados.
- [FEAT-015](../backlog/archive/original/FEAT-015-sync-resources-receita-de-dados-de-modulo-nas-skills.md) já estava versionada em `4902f60` com a diretriz de 2026-12-01 e segue pronta para a REQ-101.

## Handoff

Macro-Arquiteto do `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, revisar REQ-100 / BATCH-102 e REP-019. A decisão sobre o próximo passo dos dois satélites com trabalho local fica para a revisão supervisionada.
