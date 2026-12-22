---
id: "BATCH-112"
title: "Consulta do quadro pelo Hub MCP"
status: "ready-for-review"
date: "2026-12-13"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Expor o contrato de leitura do quadro a clientes autorizados, sem permitir transições ou execução de tarefas."
summary_medium: "Expor o contrato de leitura do quadro a clientes autorizados, sem permitir transições ou execução de tarefas.\nExecução supervisionada com evidências por lote e homologação de Otávio."
req: "REQ-110"
topology: "dupla"
autonomy: "supervisionado"
branch: "main"
category: "B"
---

# BATCH-112 — Consulta do quadro pelo Hub MCP

[REQ-110 e Live Todo](../../human-requests/kanban/req-110.md) · Frente G em paralelo. Início manual pelo bloco de Otávio. Autorizada somente a preparação e validação isolada do adaptador no Hub. Integração real depende da revisão do BATCH-111.

## Evidências do Executor

- [x] Registrar início, contexto e arquivos alterados.
- [x] Registrar evidências de cada critério da requisição e eventuais bloqueios (corte isolado; a comparação final com a CLI está pendente).
- [x] Entregar relatório parcial ao Master pelo operador.

### Rodada 1 — corte isolado — 13/12/2026 (Executor Opus 5.5, categoria B, sem deploy)

**Início.** O início foi manual, pelo bloco de Otávio, que autorizou somente a frente G em `mcp-hub/`. A branch `main` foi conferida. A infraestrutura (`.gemini/c2f-infra-state.json`) está `ok`. O Hub já tinha trabalho anterior não commitado das REQ-105 a 108: `server.ts`, `dispatchTask`, `reportCompletion`, `README.md`, `skillFeedback.test.cjs` e os arquivos não rastreados de sinais, desafios, canal, monitor e ponte. Esse trabalho foi preservado. No `server.ts` houve só acréscimos. O `tools/mdd-client/`, que pertence à frente C, não foi editado. Não houve worktree, troca de branch, commit, push, deploy, instalação de serviço, alteração de `.mcp.json` ou de configuração MCP do usuário, uso da fila real, criação de tarefa no Hub nem despacho.

**Arquivos (todos em `mcp-hub/`).**

| Arquivo | Mudança |
| --- | --- |
| `src/tools/boardQuery.ts` | Novo. Adaptador `createBoardQuery`, transporte substituível (`BoardTransport`), transporte padrão `createCliBoardTransport` (`mdd board --json --path <raiz>…`, argv explícito, `shell: false`, limite de saída e `kill` no timeout), contrato `mdd-board-query/v1` e `BOARD_QUERY_TOOL` |
| `src/server.ts` | Acréscimos: `McpServerOptions.boardQuery` opcional. A tool `query_mdd_board` só é registrada e atendida quando a opção é passada |
| `dist/server.js`, `dist/server.d.ts`, `dist/tools/boardQuery.{js,d.ts}` | Recompilados por `tsc` |
| `test/boardQuery.test.cjs` | Novo. 15 testes |
| `test/fixtures/board-v1/example.json` | Cópia congelada do `tools/mdd-client/contracts/board-v1/example.json` da rodada 1 do BATCH-111 (SHA-256 `6da514246a47d14f595864bba4b99c9dac7935d7320e180f01318a085afcbe08`, 20.733 bytes, verificado no teste) |
| `README.md` | Seção “Consulta do quadro MDD”, que é o guia de consumo |

**Desenho.** O cliente informa somente `organization` e as chaves de `projects`. O mapa `{chave → raiz, organização}` pertence ao servidor e é validado na construção: a raiz precisa ser absoluta e existente, e a chave e a organização seguem um padrão fixo. Uma chave desconhecida e um projeto de outra organização recebem o mesmo `project_not_authorized`, e o transporte não é chamado. O schema de entrada é fechado (`additionalProperties: false`): `path`, `root`, `command` e `args` são recusados. Há filtros de `columns` (com `PENDING`) e `kinds` e uma allowlist de `fields`, com `card_id` sempre presente. O tamanho de página é limitado por `maxPageSize`. O orçamento `maxResponseBytes` encolhe a página, e um card isolado acima dele gera `response_too_large`. O cursor opaco fica preso ao hash da consulta e ao `snapshot` (IDs, colunas, `source.sha256` e revisões), e uma mudança entre páginas gera `stale_cursor`. As versões são conferidas nos dois lados: `schema_version` da consulta e `schema == mdd-board/v1` com `read_only` no transporte. O transporte também passa por conferência de coerência: a contagem e a unicidade de projetos precisam bater, e um card fora dos projetos pedidos é recusado. A privacidade tem uma segunda camada: as raízes do servidor e os caminhos absolutos (drive, UNC, `/home…`) viram `[path]`, com a contagem em `privacy_redactions`. O stderr do transporte nunca é devolvido.

**Critérios do corte isolado.**

| Critério | Evidência |
| --- | --- |
| Fixture própria, sem depender do cliente em edição | A CLI falsa (`node`, spawn real sem shell) lê a fixture congelada e filtra pelos `--path` recebidos. O Python e o `mdd-client` não são carregados |
| Transporte substituível | Testes com a CLI falsa e com funções em processo |
| Só servidor de teste e desligado por padrão | `new McpServer()` mantém a lista de tools, e `query_mdd_board` devolve `-32601`. `src/index.ts` não foi alterado |
| Negação por padrão e caminhos arbitrários | Casos de projeto desconhecido, outra organização, mistura de organizações, `C:/Windows`, `../alpha`, `constructor`, `__proto__` e argumentos extras. O log de argv da CLI falsa fica vazio |
| Separação por organização | Na `org-b`, a consulta a `gamma` devolve só `gamma`, sem `alpha` ou `beta` no JSON. O argv recebe só a raiz de `gamma` |
| Timeout | Uma CLI que trava gera `timeout` em cerca de 0,4 s e o processo é encerrado. Uma promessa que nunca resolve também gera `timeout` |
| Versão incompatível | `mdd-board/v2` gera `incompatible_board_version`. `mdd-board-query/v2` gera `incompatible_query_version`. Saída não JSON gera `invalid_board_output` |
| Limites e paginação | Um pedido de `limit` 1000 fica limitado a 3. Com um orçamento de 6.000 bytes, todas as páginas ficam abaixo do orçamento e o conjunto reunido é igual ao exemplo. Os casos de cursor alheio, adulterado e desatualizado estão cobertos |
| Privacidade | Com um título contaminado, a raiz, `C:\Users\…` e `/home/…` são trocados por `[path]`. No exemplo limpo, `privacy_redactions` é 0 e não aparece raiz nem `tmpdir` |
| Equivalência com o exemplo congelado | A paginação de 4 em 4 com todos os campos reproduz `example.cards` com `deepEqual`. `totals` por coluna e `PENDING`, `generated_at` e `documents` também conferem. O recorte só de `beta` é igual ao filtro do exemplo |
| Ausência de mutação | Uma fila descartável (`C2F_HUB_QUEUE_DIR` temporário com tarefa) e as raízes e a fixture têm o mesmo SHA-256 e mtime antes e depois das chamadas JSON-RPC |

**Comandos e resultados** (Node em `mcp-hub/`).

| Comando | Resultado |
| --- | --- |
| `npx tsc` | Sem erros |
| `node --test test/boardQuery.test.cjs` | 15/15. Na primeira execução houve 14/15: o caso de `response_too_large` estava mal montado, porque o primeiro card do exemplo cabe em 2 KiB. O teste foi corrigido para usar um card de 5.000 caracteres |
| `npm test` (build + suíte inteira) | 114/114 pass, 0 fail, cerca de 7,2 s. Os testes pré-existentes seguem verdes, entre eles a lista exata de tools do `skillFeedback.test.cjs` |

**Pendências e limitações.**

- A comparação final com a CLI corrigida está pendente da rodada 2 do BATCH-111. O Master pediu revisão em `_ARTIFACT_ID` (IDs `ARCH-HOME-022`), na evidência textual e em `review_homologated`. A equivalência desta rodada vale contra o exemplo congelado da rodada 1. Se o `example.json` mudar, é preciso atualizar a fixture e o SHA no teste.
- Não houve teste com o `mdd board` real. O transporte padrão (`createCliBoardTransport`) só foi exercitado com a CLI falsa.
- A ativação real (configuração do mapa de projetos no `index.ts` ou por variável de ambiente, e registro no cliente MCP) não foi feita e exige autorização específica.
- A redação é heurística, como no cliente. Ela é uma segunda camada e não substitui o cuidado na memória.
- `excluded` e `orphans` do v1 não são expostos nesta rodada, só os cards e os totais por coluna. A exposição fica para decisão do Master.
- Os índices, o CURRENT, o BATCH-INDEX, o checklist central e a memória 04 não foram editados, porque cabem ao Master.

**Resumo copiável.**

```text
REQ-110 / BATCH-112 — Frente G, rodada 1 (corte isolado) — in-progress (Executor Opus 5.5, 13/12/2026, categoria B, sem commit/push/deploy)
Entrega: tool query_mdd_board (contrato mdd-board-query/v1 sobre mdd-board/v1) em mcp-hub/src/tools/boardQuery.ts; registrada só via new McpServer({ boardQuery }) — servidor stdio inalterado; transporte substituível (padrão: mdd board --json, argv sem shell).
Segurança: mapa de projetos do servidor, negação por padrão, organizações isoladas, schema fechado, paginação por cursor preso a consulta+snapshot, limite de página e de bytes, timeout com kill, versão conferida nos dois lados, redação de caminhos, stderr nunca devolvido.
Validação: boardQuery 15/15; npm test 114/114; equivalência paginada == example.json congelado (SHA-256 6da51424…cbe08); fila descartável, raízes e fixture intactas (SHA-256+mtime).
Pendente: comparação com a CLI corrigida após rodada 2 do BATCH-111, teste com mdd real, ativação autorizada, parecer do Master e homologação de Otávio.
```

### Rodada 2 — comparação com a CLI real — 13/12/2026 (Executor Opus 5.5, categoria B, sem deploy)

**Início.** Conversa nova, com bloco manual de Otávio que autoriza a frente G e a comparação com a CLI real em ambiente descartável. Branch `main` conferida. Infraestrutura `ok`. Escrita só em `mcp-hub/`, nesta REQ e neste lote. `tools/mdd-client/` (frente C, em edição simultânea) foi apenas lido e executado. Sem worktree, commit, push, deploy, alteração de `.mcp.json`/`src/index.ts`/stdio, uso da fila real, chamada ao Hub de trabalho, criação de tarefa ou despacho.

**Origem da CLI.** `.venv-mdd/Scripts/mdd.exe` (o mesmo que `resolveMddCommand` escolhe). `pip show mdd-client`: 0.1.0, *editable project location* `tools/mdd-client`, e `mdd_client.__file__` aponta para `tools/mdd-client/src/mdd_client/`. A instalação carrega o código vivo da matriz, não uma cópia.

**Hashes das fontes medidas** (SHA-256, iguais antes, durante e depois de todas as execuções; o teste com a CLI real compara os hashes no início e no fim).

| Arquivo | SHA-256 | Tamanho / mtime |
| --- | --- | --- |
| `src/mdd_client/board.py` | `79aed9142f39c0c436ae9a710e20c878b0fa0d645c13deffe05f41bb653e7471` | 41.863 B · 15:57:23 |
| `src/mdd_client/cli.py` | `a5f23ab34ff413d9d01bef1d71ee5ad2faf5825aa794ce11415fc9601a93174f` | 21.267 B · 15:12:10 |
| `contracts/board-v1/schema.json` | `53b2e63e2eacc10f9fc9c3497c7179bf28a8ac77d46d608401afdbd5f1740c78` | 8.295 B · 15:51:02 |
| `contracts/board-v1/example.json` | `c75decc5aeebedbca2388d903f1f5853bd86ecb05ff5936f074cb6fac75a7ffc` | 20.827 B · 15:52:39 |
| `src/mdd_client/core/indexer.py` | `6cd8a44116a0c759b796192791ef7f6b07ffc6176627a3bc4384a09897ae3b9f` | — |
| lista de arquivos de `tests/fixtures/board/` | `172c41354f8423889929a2627c12de9b4f9540cfd412c1ed7817cf881bdeae6a` | — |

Às 16:02 o BATCH-111 passou a declarar a rodada 2 `ready-for-review`. O exemplo regenerado tem como única diferença o alerta `agent_homologation_rejected` no BATCH-105, o mesmo resultado medido aqui. Ainda não há parecer do Master sobre essa rodada.

**Arquivos (todos em `mcp-hub/`).**

| Arquivo | Mudança |
| --- | --- |
| `src/tools/boardQuery.ts` | O `snapshot` do cursor passa a cobrir o conteúdo integral dos cards selecionados (`canonicalJson`, chaves ordenadas) e a revisão, documentos e alertas dos projetos. Antes cobria só `card_id`, coluna, `source.sha256` e revisão. `generated_at`, `excluded` e `orphans` ficam de fora |
| `dist/tools/boardQuery.js` | Recompilado por `tsc` |
| `test/boardQuery.test.cjs` | +2 testes: regressão de alerta e vínculo derivados entre páginas (com HEAD, coluna e hash principal iguais, verificado no teste), cursor estável com diferença só de `generated_at`, `excluded`, `orphans` ou ordem de chaves; `excluded`/`orphans` fora de `cards`, `totals` e `total_cards` |
| `test/boardQuery.realCli.test.cjs` | Novo. Três testes com a CLI real, desligados por padrão (`C2F_BOARD_REAL_CLI=1`) |
| `README.md` | Guia: semântica do `snapshot`, `excluded`/`orphans` fora da v1 e como repetir a comparação real |

A fixture congelada `test/fixtures/board-v1/example.json` (`6da51424…cbe08`) foi mantida sem alteração como referência histórica da rodada 1. Os testes com CLI falsa continuam usando essa fixture, e a comparação nova usa a CLI real.

**Ambiente descartável.** O teste copia as fixtures do cliente para `os.tmpdir()/c2f-board-real-*` e monta três organizações sintéticas: `org-a` {alpha, beta}, `org-b` {home, home-twin, gamma} e `org-c` {alpha-twin}. Ele também cria uma fila descartável (`C2F_HUB_QUEUE_DIR` temporário com uma tarefa) e um `new McpServer({ boardQuery })` de teste. Tudo é apagado ao fim.

**Comparação com a CLI real** (`fields` = os 17 campos, `limit` 4, todas as páginas reunidas; `deepEqual` com `mdd board --json` nas mesmas raízes e filtros).

| Cenário | Cards | Páginas | Observado |
| --- | --- | --- | --- |
| org-a alpha+beta | 15 | 4 | `excluded` 1 e `orphans` 1 só na CLI. `totals` por coluna iguais |
| org-b home + home-twin + gamma | 19 | 5 | IDs compostos `home#…:ARCH-HOME-022` e `home#…:FEAT-HOME-024`; `project_name_collision` ×2; `ambiguous_homologation_attribution` (BATCH-210/211) |
| org-b gamma, REVIEW_HOMOLOGATION+DONE, `batch` | 16 | 4 | Filtros iguais ao recorte da CLI |
| org-a alpha, PENDING/DISCOVERY/READY, backlog+request | 2 | 1 | Filtros com `PENDING` |
| org-a alpha `include_archive` | 14 | 4 | `--include-archive` repassado |
| org-c alpha-twin | 1 | 1 | Organização isolada |

Resultado: igualdade integral dos cards. `projects` (chave, ID do board, revisão, documentos, alertas) iguais. `total_cards` igual ao número de cards da CLI. `privacy_redactions` 0 e nenhuma raiz temporária na resposta. **Normalização:** nenhuma no conteúdo dos cards. `generated_at` não é comparado (volátil). Não houve remoção de dado privado, porque as fixtures não têm caminho absoluto. **Diferenças:** nenhuma entre o Hub e a CLI. Entre o exemplo congelado da rodada 1 e o exemplo atual de C existe uma única diferença: `alpha:BATCH-105.alerts` ganhou `agent_homologation_rejected`, por correção da frente C, e o Hub a reproduz. Sobre o schema: `artifact_id` é um `$defs` para o `id`, não um campo novo. Os 17 campos dos cards continuam iguais à allowlist do Hub, e o Hub não valida o enum de alertas. Sem impacto no adaptador. Também conferi à parte que a CLI sobre alpha+beta é igual ao `example.json` atual quando só `generated_at` é normalizado.

**`excluded` e `orphans`.** Ficam fora de `cards`, de `totals` e de `total_cards`, e a resposta v1 não tem chaves com esses nomes. Isso foi verificado com a CLI falsa e com a real (`total_cards` = `cli.cards.length` com `excluded` 1 e `orphans` 1). A escolha está documentada no README.

**Cursor e vínculo derivado com a CLI real.** Na página 1 (alpha, limite 4), uma segunda leitura sem mudança mantém o cursor válido: só `generated_at` diferiu. Em seguida, `human-reviews/rev-777.md` (segundo documento, antes órfão) foi reapontado para o último card, `alpha:BATCH-102`, sem tocar em `batch-102.md`. A CLI mostra a coluna e o `source.sha256` do card iguais e a revisão `null` igual. Os `links.reviews` passaram de `[]` para `[REV-777 …]`. A página 2 com o cursor antigo devolve `stale_cursor`. O mesmo caso para alerta derivado e alerta de projeto está coberto em processo.

**Transporte, erro e timeout** (servidor JSON-RPC descartável). Leitura real ok, com `total_cards` igual ao da CLI. `timeoutMs` 50 contra a CLI real gera `[timeout] board query exceeded 50 ms`. Um executável inexistente gera `[transport_failed] mdd board could not be started`. A CLI real com opção inválida gera `[transport_failed] mdd board exited with code 2`, e o stderr não é devolvido. Nenhuma resposta contém raiz.

**Ausência de mutação.** A fila descartável e todas as raízes sintéticas têm o mesmo SHA-256 e mtime antes e depois das consultas. As fontes do `mdd-client` têm os mesmos hashes. A fila real e o Hub de trabalho não foram acessados.

**Comandos e resultados** (Node em `mcp-hub/`).

| Comando | Resultado |
| --- | --- |
| `npx tsc` | Sem erros |
| `node --test test/boardQuery.test.cjs` | 17/17 |
| `C2F_BOARD_REAL_CLI=1 node --test test/boardQuery.realCli.test.cjs` | 3/3 em cerca de 11 s (comparação em 7,9 s; vínculo derivado em 2,0 s; erros em 1,1 s) |
| `npm test` (build + suíte inteira) | 119 testes: 116 pass, 0 fail, 3 skipped (os reais, desligados por padrão), cerca de 7,2 s |

**Atrito registrado.** No Windows, `mdd board --json` redirecionado no shell sem `PYTHONUTF8=1` sai em cp1252 e quebra o `JSON.parse`. O transporte do Hub já define `PYTHONUTF8`/`PYTHONIOENCODING`, e o teste usa o mesmo ambiente. Isso afeta só quem chama a CLI à mão.

**Pendências.**

- O BATCH-111 está `ready-for-review`, sem parecer do Master. O adendo condiciona o fechamento a esse parecer. Depois dele, é preciso reconferir os hashes da tabela acima e repetir `C2F_BOARD_REAL_CLI=1 node --test test/boardQuery.realCli.test.cjs` se houver divergência. Por isso o lote segue `in-progress`.
- A ativação permanente no stdio e no cliente do operador está fora do aceite e é decisão futura.
- O parecer do Master e a homologação de Otávio continuam pendentes.

**Resumo copiável.**

```text
REQ-110 / BATCH-112 — Frente G, rodada 2 (CLI real) — in-progress, preliminar (Executor Opus 5.5, 13/12/2026, categoria B, sem commit/push/deploy)
CLI: .venv-mdd/Scripts/mdd.exe, instalação editável → tools/mdd-client/src. Hashes medidos: board.py 79aed914…, cli.py a5f23ab3…, schema 53b2e63e…, example c75decc5… (iguais antes/depois).
Equivalência: 6 cenários, 67 cards paginados == mdd board --json (IDs compostos, colisão de nomes, homologação ambígua, 3 organizações, filtros, archive); sem normalização de cards; diferença única vs exemplo congelado = alerta BATCH-105 da correção de C.
Cursor: snapshot passa a cobrir o card inteiro (JSON canônico) + alertas de projeto; review reapontada entre páginas → stale_cursor com HEAD/coluna/hash iguais; só generated_at → cursor válido. excluded/orphans fora de cards, totals e total_cards.
Validação: boardQuery 17/17; real 3/3 (timeout, exe ausente, exit 2 sem stderr); npm test 116 pass/0 fail/3 skip; fila descartável, raízes e fontes intactas.
Pendente: parecer do Master no BATCH-111 → reconferir hashes e repetir se divergir; então ready-for-review. Ativação fora do aceite.
```

### Rodada 3 — reconferência conjunta com a CLI estabilizada — 13/12/2026 (Executor Opus 5.5, categoria B, sem deploy)

**Início.** Conversa única de Otávio: primeiro a rodada 3 de C ([BATCH-111](batch-111.md)), depois esta prova, conforme o adendo de reconferência conjunta. Escrita só nesta REQ e neste lote. **Nenhum arquivo de `mcp-hub/` foi alterado.** O `npm test` não foi usado, porque recompila `dist/` com `tsc`. Os testes rodaram com `node --test` sobre o `dist/` existente, que estava coerente com o `src/` (`dist/tools/boardQuery.js` gravado às 16:02, depois de `src/tools/boardQuery.ts`, às 16:00). Não houve alteração no servidor padrão, em `.mcp.json`, na fila real, no Hub de trabalho, commit, push, deploy ou despacho.

**Origem da CLI.** `.venv-mdd/Scripts/mdd.exe`, `mdd-client` 0.1.0, *editable project location* `tools/mdd-client` (`pip show`). É o mesmo executável que `resolveMddCommand` escolhe.

**Quatro hashes completos** (SHA-256 em `tools/mdd-client/`).

| Arquivo | Antes (fim da rodada 2 de C) | Depois (rodada 3 de C, final) |
| --- | --- | --- |
| `src/mdd_client/board.py` | `79aed9142f39c0c436ae9a710e20c878b0fa0d645c13deffe05f41bb653e7471` · 41.863 B · 15:57:23 | `13b1d471e3b2be0eed3ee60ba79844f01dfc551fe95c5bb286dc0c0b1bdeea05` · 43.488 B · 16:17:40 |
| `src/mdd_client/cli.py` | `a5f23ab34ff413d9d01bef1d71ee5ad2faf5825aa794ce11415fc9601a93174f` · 21.267 B · 15:12:10 | igual |
| `contracts/board-v1/schema.json` | `53b2e63e2eacc10f9fc9c3497c7179bf28a8ac77d46d608401afdbd5f1740c78` · 8.295 B · 15:51:02 | igual |
| `contracts/board-v1/example.json` | `c75decc5aeebedbca2388d903f1f5853bd86ecb05ff5936f074cb6fac75a7ffc` · 20.827 B · 15:52:39 | `5105ab5beeba5e6459e132ce867e45b37b823ba609619d3c6d7f98861bb90217` · 20.994 B · 16:17:53 |

Os valores “antes” coincidem com a tabela da rodada 2 deste lote. O teste real imprime os hashes lidos no início e confere os mesmos no fim. Os valores impressos são iguais à coluna “depois”, e os hashes conferidos depois da execução também são iguais. Houve uma execução intermediária, com `board.py` em `fd6a7a07…`, antes da correção do falso positivo descrita no BATCH-111 (atrito d). Ela também deu 3/3 e foi substituída por esta.

**Diferença do exemplo** (`c75decc5…` → `5105ab5b…`): só o card `alpha:BATCH-101` passa de `DONE` a `REVIEW_HOMOLOGATION` (`homologation_evidence_missing` e `status_conflict` com a REQ-099), e os totais passam de 4/3 para 5/2. O motivo é que o CURRENT da fixture só tem `HOMOLOGATED`, sem autor humano (regra da rodada 3). A fixture congelada do Hub (`6da51424…`) segue como referência histórica, sem alteração.

**Comparação com a CLI real** (`fields` = os 17 campos, `limit` 4, todas as páginas; `deepEqual` com `mdd board --json` nas mesmas raízes e filtros).

| Cenário | Cards | Páginas | Observado |
| --- | --- | --- | --- |
| org-a alpha+beta | 15 | 4 | `excluded` 1 e `orphans` 1 só na CLI, fora de `cards` e `total_cards` |
| org-b home + home-twin + gamma | 33 | 9 | IDs compostos `home#…:ARCH-HOME-022` e `home#…:FEAT-HOME-024`; `project_name_collision` ×2; `ambiguous_homologation_attribution` |
| org-b gamma, REVIEW_HOMOLOGATION+DONE, `batch` | 30 | 8 | Inclui os lotes 217–219 e 901–921 da rodada 3 de C |
| org-a alpha, PENDING/DISCOVERY, backlog+request | 2 | 1 | Filtros com `PENDING` |
| org-a alpha `include_archive` | 14 | 4 | `--include-archive` repassado |
| org-c alpha-twin | 1 | 1 | Organização isolada |

Resultado: igualdade integral dos 95 cards, de `projects` e de `total_cards`. Sem normalização de cards. `generated_at` não é comparado. O sufixo `home#<hash>` muda entre execuções porque deriva da raiz temporária; nas duas leituras da mesma execução, ele é igual. Os cenários com gamma passaram de 19 e 16 cards para 33 e 30 por causa das fixtures novas de C. **Divergências: nenhuma.**

**Cursor.** Com a CLI real, a review `rev-777.md` foi reapontada para `alpha:BATCH-102` entre as páginas, mantendo HEAD, coluna e `source.sha256`. Os `links.reviews` passaram de `[]` para `[REV-777]`, e a página 2 com o cursor antigo recebeu `stale_cursor`. Uma releitura que só mudou `generated_at` manteve o cursor válido.

**Transporte, erro e timeout** (servidor JSON-RPC descartável). `timeoutMs` 50 gerou `[timeout] board query exceeded 50 ms`. Um executável ausente gerou `[transport_failed] mdd board could not be started`. A opção inválida gerou `[transport_failed] mdd board exited with code 2`, sem devolver o stderr.

**Preservação.** A fila descartável, as raízes sintéticas e as fontes do cliente ficaram iguais antes e depois (conferido pelo próprio teste). Os 80 arquivos de `mcp-hub/` (sem `node_modules`) têm SHA-256 idêntico do início da conversa ao fim. Não ficou nenhum `c2f-board-*` no diretório temporário. A fila real e o Hub de trabalho não foram acessados.

**Comandos e resultados** (Node em `mcp-hub/`).

| Comando | Resultado |
| --- | --- |
| `C2F_BOARD_REAL_CLI=1 node --test --test-reporter=spec test/boardQuery.realCli.test.cjs` | 3/3 (comparação em 14,4 s; cursor em 2,4 s; erros em 1,6 s) |
| `node --test test/boardQuery.test.cjs` | 17/17 |
| `node --test test/**/*.test.cjs` (suíte inteira, sem rebuild) | 119 testes: 116 pass, 0 fail, 3 skipped (os reais, desligados por padrão) |
| `sha256sum` de `mcp-hub/` antes e depois | 80 arquivos, sem diferença |

**Limitações.** O `npm test` (build + suíte) não foi rodado, para não regravar `dist/`. A equivalência entre `src/` e `dist/` vem da rodada 2 e da ordem de gravação dos arquivos, não de um novo `tsc`. A ativação permanente continua fora do aceite.

**Resumo copiável.**

```text
REQ-110 / BATCH-112 — reconferência conjunta após a rodada 3 de C — in-progress (Executor Opus 5.5, 13/12/2026, categoria B, sem commit/push/deploy; Hub não alterado)
Hashes antes → depois: board.py 79aed914…7471 → 13b1d471…ea05; cli.py a5f23ab3…174f (igual); schema 53b2e63e…0c78 (igual); example c75decc5…7ffc → 5105ab5b…0217 (só alpha:BATCH-101 DONE → REVIEW_HOMOLOGATION).
Prova: C2F_BOARD_REAL_CLI=1 realCli 3/3; 6 cenários, 95 cards paginados == mdd board --json; cursor stale com vínculo derivado; timeout/exe ausente/exit 2 sem stderr; boardQuery 17/17; suíte 116 pass/0 fail/3 skip sem rebuild.
Preservação: fila descartável, raízes sintéticas e fontes intactas; mcp-hub/ 80 arquivos com SHA-256 idêntico; sem sobras em tmp. Divergências: nenhuma.
Pendente: parecer do Master sobre C e reconferência dos hashes finais; homologação de Otávio.
```

## Revisão

- [x] Parecer do Master.
- [ ] Homologação por Otávio.

## Parecer parcial do Master — 13/12/2026

Corte isolado aceito. Inspeção de boardQuery.ts, contrato e evidências. Os exemplos do Hub e do cliente têm SHA-256 idêntico 6da514246a47d14f595864bba4b99c9dac7935d7320e180f01318a085afcbe08. O executor reportou 15/15 e 114/114. Igualdade de exemplos não comprova a execução real. Manter in-progress.

Rodada 2 liberada em servidor descartável com CLI real em leitura, sem ativação permanente. Um cursor baseado somente em ID, coluna, hash do documento principal e revisão Git pode não detectar alteração em alertas ou vínculos derivados de um segundo documento com HEAD inalterado. Verificar com regressão. Manter listas de excluídos e órfãos fora da resposta de cartões v1. A equivalência refere-se aos cartões autorizados após projeção e remoção de dados privados. Detalhes administrativos ficam na CLI.

A frente C já tem alterações no código e exemplos de regressão, mas ainda não declarou a rodada 2 concluída no momento deste parecer. Comparação preliminar permitida. Só consolidar depois de conferir a revisão final e sua correspondência com a versão medida. Ativação no stdio e no cliente do operador é decisão futura separada.

Na reconferência de 13/12 durante a rodada 2 de C, o exemplo do cliente passou a c75decc5aeebedbca2388d903f1f5853bd86ecb05ff5936f074cb6fac75a7ffc. O exemplo congelado de G tem hash 6da514246a47d14f595864bba4b99c9dac7935d7320e180f01318a085afcbe08. A igualdade anterior é histórica. Reconciliar as diferenças antes do fechamento.

## Parecer parcial do Master — rodada 2 · 13/12/2026

Comparação aceita para a revisão medida. Reconferi os quatro SHA-256 completos da tabela, todos idênticos. O exemplo antigo difere por alerta derivado e fica histórico. O cursor cobre cards e alertas e exclui generated_at. Executor reportou 67 cards em seis cenários, 17/17 do adaptador, 116 aprovados na suíte padrão com três opcionais pulados e 3/3 em execução explícita. O transporte está apto para nova comparação após a correção da fonte. Permanece in-progress até parecer final sobre C e reconferência. Nenhuma ativação permanente.

## Parecer final do Master — 13/12/2026

RECOMMEND-APPROVAL · ready-for-review. Revisão estática das fontes e evidências. Homologação pendente de Otávio.

Após parecer favorável de C, conferi os SHA-256 completos de board.py, cli.py, schema.json e example.json. Todos coincidem com a tabela final da rodada 3. Executor reportou 95 cards idênticos em seis cenários, cursor invalidado por vínculo, 17/17, 116 na suíte padrão e 3/3 opcionais em separado sobre o dist existente. Aceite da consulta isolada. A ativação permanente permanece fora do lote.
