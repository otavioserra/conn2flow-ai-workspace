# Conn2Flow Dual-Mode MCP Hub (`conn2flow-mcp-hub`)

Servidor MCP (Model Context Protocol) de orquestração multi-agente para o ecossistema Conn2Flow.

## 🛠️ Ferramentas Disponíveis

| Ferramenta | Descrição |
|---|---|
| `c2f_run_command` | Executa comandos do CLI nativo `c2f` (`resources:sync`, `ai:sync`, `module:create`, `db:test`, `docker:status`). |
| `dispatch_task` | Despacha tarefas para filas de agentes no modo **Supervisionado** (IDE) ou **Headless** (Background). |
| `report_completion` | Registra e notifica a conclusão de lotes/batches com evidências de execução. |
| `log_session_event` | Acrescenta um evento à sessão do lote em `memory/sessions/`. |

`report_completion` aceita `task_id`, `req_id` e `role` (`executor`, `reviewer` ou `architect`) para
correlacionar o recibo com o despacho. Quando o papel é informado, o Hub mantém um recibo específico
em `completions/<batch>-<role>-receipt.json`, sincroniza o recibo canônico e transiciona a tarefa
identificada para `completed` ou `failed`.

### Onde fica o Core (`c2f_run_command`, REQ-154)

A primeira opção válida vence:

1. `repoPath` da chamada, se a pasta existir.
2. `C2F_CORE_ROOT`, no processo do Hub: caminho absoluto do checkout do `conn2flow`. Presente e inválida é erro.
3. `conn2flow` ao lado, dois níveis acima ou dentro do diretório de trabalho.
4. `conn2flow` ao lado do workspace que contém o Hub. É o caso da execução local.
5. `/workspace/conn2flow`, no contêiner.

### Sessões do lote (`log_session_event`, REQ-115)

Cada evento é acrescentado a `memory/sessions/<batch>-stream.md`, e a resposta traz `sessionFile` relativo à raiz,
com barras `/` (ex.: `memory/sessions/batch-117-stream.md`). Antes da REQ-115 o caminho era `sdd/sessions/…`.
Uma sessão já existente ou migrada é continuada, sem reescrever o histórico nem repetir o cabeçalho.
O evento novo usa o fim de linha do arquivo (LF ou CRLF); em arquivo misto, vale a primeira quebra.

**Pré-condição:** a raiz precisa ter `memory/`. A tool cria no máximo `memory/sessions/`.

| Estado da raiz | Resultado |
|---|---|
| `memory/` | grava em `memory/sessions/` |
| `memory/` e `sdd/` | grava só em `memory/sessions/`; `sdd/` não é lida nem alterada |
| só `sdd/` | erro que pede a migração, sem escrita |
| nenhuma das duas | erro que pede a inicialização do MDD, sem escrita |

`memory/`, `sessions/` ou o arquivo da sessão que sejam link simbólico, junção ou hard link também são recusados.

Os gravadores da mesma sessão são serializados por `memory/sessions/<batch>-stream.lock`, criada e removida a cada
evento. Sem ela, gravações simultâneas em disco do Windows montado num contêiner (9p) se sobrescreviam.

- **Conteúdo:** `token`, `pid`, `host` e `at` do dono. Erros e stderr mostram só pid, host e horário em formato
  válido; qualquer outro conteúdo aparece apenas como tamanho.
- **Trava abandonada:** é recuperada pela própria chamada que espera, depois de vê-la inalterada por 3 s. O prazo é
  medido por quem espera, sem usar o relógio do arquivo. Um dono suspenso que acorda depois volta para a fila.
- **Recuperador que morre:** deixa uma permissão `<batch>-stream.lock.<chave>.<n>`. Se ela ficar inalterada por 3 s,
  outro processo cria a permissão seguinte e assume. Só a mais nova age.
- **Trava que não sai em 15 s de espera:** erro com a identificação do dono, sem gravar. Pode repetir a chamada.
- **Trava ou permissão que é link ou pasta:** recusada; nada é criado nem removido. O erro diz o que remover depois de
  conferir a origem.
- **Falha ao remover a trava:** a tool tenta por 2 s. O evento já está gravado, então a resposta é de sucesso, com o
  campo extra `warning`, e a mensagem sai também no stderr. Não repita o evento.
- **Sobras:** a morte de um recuperador pode deixar `<batch>-stream.lock.<uuid>.old` ou permissões de uma trava que já
  saiu. Elas não bloqueiam nem alteram gravações, exceto se alguém as trocar por link ou pasta enquanto a trava existe.
  Podem ser apagadas sem nenhum Hub em uso.

Nenhum `memory/sessions/*.lock*` deve ir para commit.

#### Raiz do workspace (`C2F_HUB_WORKSPACE_ROOT`, REQ-121)

A raiz não depende do diretório de trabalho do agente nem do satélite em que ele está, e não há parâmetro da tool para
escolhê-la. Precedência:

1. Raiz passada por código interno (testes).
2. `C2F_HUB_WORKSPACE_ROOT`, definida pelo operador no processo do Hub: caminho absoluto do workspace, não de `memory/`.
3. Sem a variável, o workspace que contém o Hub (o diretório acima de `mcp-hub/`). É o caso da execução local.

Uma variável presente e inválida é erro. Nada é gravado e o Hub não passa para a opção 3 nem para outro projeto.
A mensagem começa com `Invalid C2F_HUB_WORKSPACE_ROOT ("<valor>")`:

| Diagnóstico | Causa e ação |
|---|---|
| `it is empty` | variável vazia: informe a raiz ou remova a variável |
| `it must be an absolute path` | caminho relativo ou, no Windows, sem unidade (`/workspace`) |
| `it is the filesystem root` | `/` ou `C:\` |
| `the directory does not exist` | caminho errado ou montagem ausente |
| `it is not a directory` | aponta para um arquivo |
| `symbolic link or junction` | algum trecho do caminho é link: use o caminho real |
| `no memory/ directory` / `only the legacy sdd/ tree` | montagem vazia, projeto errado, sem MDD ou não migrado |

O Hub não tem como saber se um workspace válido é o projeto que você queria: confira o valor. A variável vale só para
`log_session_event`. `MDD_MATRIX` não é usada aqui: ela escolhe a matriz de skills do `mdd` e, herdada do ambiente,
desviaria as sessões de outro workspace.

### Fila isolada e correlacionada (REQ-105)

Com a variável de ambiente `C2F_HUB_QUEUE_DIR` (caminho absoluto) definida no processo do Hub, `dispatch_task` e
`report_completion` passam a usar somente esse diretório. Nada é lido nem gravado em `tasks/` ou `completions/` da
raiz. Sem a variável, o comportamento acima continua igual.

| Ferramenta | Descrição |
|---|---|
| `dispatch_task` | Campos opcionais `project` (padrão: `repo`), `batch_id` (obrigatório na fila isolada) e `attempt` (padrão 1). A chave `projeto + REQ + lote + tentativa` vira `tasks/<projeto>__<REQ>__<lote>__a<tentativa>.json`, com criação exclusiva: repetir o mesmo despacho devolve o registro existente (`idempotent: true`); conteúdo diferente na mesma chave é recusado. A tentativa N > 1 exige a N - 1 com falha. |
| `approve_task` | Registra a aprovação humana (`approved_by`, `note`). Só tarefas `dispatched`. |
| `claim_task` | Reivindicação atômica de uma tarefa `approved`; só um executor vence. Devolve `claim.token`. |
| `report_completion` | Na fila isolada exige `task_id`; o recibo do executor exige `claim_token` e fecha a tarefa (`completed`/`failed`). Recibos de `reviewer`/`architect` só depois disso. Recibos ficam em `receipts/<chave>/` e nunca são sobrescritos. |
| `query_tasks` | Consulta somente leitura (filtros `task_id`, `project`, `req_id`, `batch_id`, `attempt`, `status`; `include_logs`). O token de reivindicação aparece como `<redacted>`. |

Estados: `dispatched → approved → claimed → completed | failed`. A retomada é sempre uma nova tentativa explícita.
Um arquivo de trava em `locks/` deixado por um processo interrompido é reportado, nunca removido automaticamente.

### Sinais, desafio de uso único e hook (REQ-106 / BATCH-108)

Também só com `C2F_HUB_QUEUE_DIR`. Sinais e desafios nunca alteram o registro da tarefa e nunca aprovam,
reivindicam ou concluem nada.

| Ferramenta | Descrição |
|---|---|
| `emit_signal` | Sinal sem texto livre em `signals/<chave>/<nonce>.json` (schema `c2f-hub-signal/1`, TTL 1 a 300 s). A ferramenta pública só aceita `target: claude` (obrigatório, origem Codex) com `code: task_notice`. `reply_to` responde a um `mobile_reply` da mesma tarefa (`hop` 1); uma resposta não pode ser respondida e cada sinal é respondido uma vez. Repetir a mesma emissão devolve o registro gravado, sem renovar o prazo. Registros antigos sem `hop` valem como `hop` 0. |
| `ack_signal` | Confirma, como receptor `claude`, um `task_notice` emitido e não expirado. É o único `receiver` público. A confirmação não cria sinal. |
| `open_challenge` | Abre o único desafio pendente da fila (`task_id`, `ttl_seconds` de 30 a 900) em `challenges/<chave>/<id>.json`. Devolve uma única vez o código de 6 caracteres (alfabeto sem 0, O, 1, I, L) e o `nonce` do sinal futuro; em disco fica só o hash SHA-256 com sal. |

A resposta ao desafio não é ferramenta MCP: entra só pelo hook `UserPromptSubmit`, para o modelo ficar fora
do caminho de confiança.

#### Direitos reservados (REQ-107 / BATCH-109)

Dois direitos ficam fora das ferramentas públicas e só existem dentro de processos locais:

| Direito | Quem exerce | Como |
|---|---|---|
| Emitir `mobile_reply` (Claude -> Codex) | Hook `dist/challengeHook.js` | Ao consumir o desafio com `OK <CODIGO>` correto (função interna `emitSignal`) |
| Confirmar com `receiver: codex` | Ponte `dist/codexBridge.js` ou receptor `dist/signalListener.js` | Depois do turno do Codex aprovado nas verificações (função interna `ackSignal`) |

Conhecer um `nonce` válido ou declarar origem não confere esses direitos: o esquema público não tem campo de
origem ou papel, e campos extras são recusados. A recusa acontece em `src/tools/publicSignals.ts` antes de
resolver a fila, então não cria diretório, trava nem sinal e não ocupa o `nonce`. A emissão legítima pelo hook
continua possível com o mesmo `nonce`. Seguem públicos o `task_notice` e a confirmação do Claude (`ack_signal`
com `receiver: claude` e `channel_ack` no canal). Nenhum sinal aprova, reserva ou conclui tarefa.

O `nonce` de um desafio é a chave do futuro `mobile_reply` da mesma tarefa. Um `task_notice`, mesmo no formato
público permitido, não pode usar esse `nonce`: `emitSignal` recusa com `Reserved nonce` antes de criar qualquer
pasta e repete a checagem sob a trava do sinal, a mesma que o hook usa (`src/tools/challengeNonces.ts`). A regra
vale para qualquer status do desafio e também na emissão concorrente. Avisos com `nonce` próprio, a resposta
com `reply_to` e o mesmo valor de `nonce` em outra tarefa seguem aceitos. `open_challenge` nunca sorteia um
`nonce` já ocupado por sinal da tarefa. Um aviso gravado antes da correção na chave de um desafio continua
legível e confirmável pelo Claude, mas bloqueia a resposta móvel daquele desafio: deixe-o vencer e abra outro.

Limite conhecido: o hook e a ponte são processos locais com acesso à fila. Um processo local com o mesmo acesso
ainda pode chamar as funções internas. A fronteira protege o caminho MCP, que é o caminho do modelo.

#### Início manual e terminal

O uso diário não depende de evento espontâneo. O canal (`dist/channel.js`) e o monitor são opcionais.

1. O Master chama `dispatch_task` uma vez na fila isolada e confere com `query_tasks`.
2. Otávio cola o bloco de ativação na sessão do executor. Esse bloco é o início manual e o aceite humano.
3. O executor consulta `query_tasks` antes de agir e nunca redespacha. Se a tarefa ainda está `dispatched`, registra
   `approve_task` com o aceite. Depois chama `claim_task` uma vez e guarda o token só em arquivo temporário.
4. Ao concluir, o executor chama `report_completion` com `task_id`, `req_id`, `role: executor` e `claim_token`.
5. Sem as ferramentas do Hub na sessão, carregue `dist/server.js` pelo terminal na matriz, com `C2F_HUB_QUEUE_DIR`
   igual ao de `.mcp.json`, e chame `handleRequest` com `tools/call`. Não imprima o token: `query_tasks` já o
   oculta, mas o retorno de `claim_task` o traz em `claim.token`.
6. Tarefa ausente ou reservada por outro executor: pare e devolva o impedimento ao Master.

```bash
# stdin: JSON do hook (campo prompt); exige C2F_HUB_QUEUE_DIR
node dist/challengeHook.js
```

Só o texto `OK <CODIGO>` (sem diferenciar maiúsculas, com um ou mais espaços) é considerado; qualquer outro
texto é ignorado sem tocar no disco. Código certo emite o `mobile_reply` (Claude -> Codex, TTL 300 s) com o
`nonce` do desafio e depois marca `answered`; se o processo cair entre os dois passos, a próxima resposta
correta conclui sem segundo sinal. Três códigos errados bloqueiam o desafio; prazo vencido marca `expired`.
O hook sempre sai com código 0, nunca ecoa o prompt e escreve no máximo uma linha de contexto (frase fixa): para
`answered`, `mismatch`, `locked` e `expired`, e quando não conseguiu confirmar a resposta. O receptor temporário `dist/signalListener.js` continua
aceitando apenas o sentido Claude -> Codex.

##### Limite de espera e resposta não confirmada

O hook espera no máximo 20 s, somando travas, arquivos ocupados e a liberação das travas (`HOOK_WAIT_MS`). O Claude Code
o encerraria aos 30 s, sem aviso. As esperas param em 15 s; o resto fica para soltar as travas. As outras
operações do Hub mantêm os próprios prazos.

| Situação | Aviso | O que fazer |
|---|---|---|
| As esperas acabaram, em geral por trava de um processo ativo | não foi possível confirmar **a tempo** | envie o mesmo código de novo |
| Trava sem dono ativo identificado neste sistema (processo morto ou conteúdo desconhecido) | há uma **trava na pasta `locks`** | reenviar não basta: o operador confere a trava, decide removê-la e só então envia o mesmo código |
| O Windows recusou o acesso a um arquivo (`EPERM`, `EACCES`, `EBUSY`) | **o Windows recusou o acesso** | envie o mesmo código de novo; se repetir, confira permissões e antivírus |

- **Quanto o hook insiste numa recusa do Windows:** 2,5 s para gravar e para soltar a trava; para criar a trava, até
  500 tentativas na do desafio, o que já levou 11,5 s, e 200 na do sinal; nenhuma repetição na leitura. O teto de 20 s vale para tudo.
- **O aviso não diz que a resposta se perdeu.** Ela pode já estar gravada, quando só a liberação da trava falhou.
  Reenviar o código certo não cria um segundo sinal. Se o desafio já terminou, o reenvio não mostra nada.
  Reenviar um código **errado** pode gastar outra das três tentativas.
- **A trava nunca é removida pelo hook.** O hook só enxerga os processos do próprio sistema. Um dono ativo em outro que use a
  mesma fila (WSL, contêiner) parece ausente. Antes de apagar `challenge__queue.lock` ou `signal__*.lock`, confira todos
  esses sistemas. A decisão é do operador, não do agente que lê o aviso.
- **Trava vazia, ou com o PID já reutilizado por outro processo,** recebe o primeiro aviso, repetido a cada envio.
- **Outros erros** (registro corrompido, disco cheio) continuam só no stderr: `challengeHook: internal error; skipped`.

### Canal do Claude Code (`dist/channel.js`, prévia)

Servidor MCP stdio separado (o servidor de ferramentas não muda) que declara a capability experimental
`claude/channel`. Exige `C2F_HUB_QUEUE_DIR` e `C2F_HUB_PROJECT` (projeto da sessão); sem eles responde ao
handshake e não envia nada. Depois de `notifications/initialized` reconcilia a fila na hora e a cada 30 s:
cada sinal `task_notice` (Codex -> Claude) emitido, não expirado e do projeto da sessão vira UM evento
`notifications/claude/channel` em toda a fila, mesmo com várias sessões, porque o registro
`deliveries/<chave>/<nonce>.json` é criado de forma exclusiva antes do envio. O evento leva só uma frase fixa
e referências validadas (`task_id`, `req_id`, `batch_id`, `attempt`, `nonce`, `code`); o texto da tarefa não sai.
O Claude Code não confirma recebimento: a única ferramenta, `channel_ack`, confirma o sinal (receiver `claude`)
e só aceita sinais já entregues pelo canal.

A sessão precisa ser de terminal interativo iniciada com
`--dangerously-load-development-channels server:<nome-do-servidor>`. Sem essa opção o Claude Code descarta os
eventos em silêncio.

### Monitor temporário (`dist/hubMonitor.js`)

```bash
# exige C2F_HUB_QUEUE_DIR; termina sozinho em no máximo 15 minutos
node dist/hubMonitor.js --thread-id <uuid> --max-minutes 10 [--interval-seconds 30] [--max-turns 3] [--takeover-stale-lock]
```

Processo iniciado à mão. A cada ciclo lista os `mobile_reply` emitidos e, um por vez, entrega ao Codex pela
ponte do App Server, mas só quando há um desafio `answered` com o mesmo `nonce` e a mesma tarefa: um sinal
emitido direto por `emit_signal` nunca é entregue. Ciclo sem nada a entregar não chama modelo. O orçamento
(`--max-turns`, até 5) conta toda chamada que abriu o app server; resultados que não podem ser repetidos não se
repetem na execução, e só `busy_timeout` volta no ciclo seguinte. O monitor nunca emite sinal.
Instância única em `locks/monitor.lock`: trava de pid morto é reportada (`stale_lock`) e só é assumida com
`--takeover-stale-lock`. O arquivo `monitor.stop` na raiz da fila encerra no próximo ciclo. Estado em
`monitor/status.json` e log JSONL em `monitor/monitor.log`, sem nonce e sem texto livre. Saída 0 em
`deadline`/`stopped`, 1 em `already_running`/`stale_lock`/erro, 2 em erro de uso.

### Ponte para uma conversa existente do Codex (REQ-106 / 108C-C4)

```bash
# exige C2F_HUB_QUEUE_DIR; C2F_HUB_CODEX_BIN (opcional) = caminho absoluto do executável do Codex
node dist/codexBridge.js --task-id ID --nonce HEX --thread-id UUID --timeout-seconds N
```

Em vez de um processo efêmero, entrega um `mobile_reply` (Claude -> Codex) a uma conversa já existente:
abre `codex app-server` (stdio, JSON por linha), faz `initialize`/`initialized`, `thread/resume` e, só com a
conversa comprovadamente ociosa, envia **um** `turn/start` somente leitura (`sandboxPolicy` `readOnly`,
`approvalPolicy` `never`) com o prompt fixo do receptor. Conversa ocupada: espera `thread/status/changed`
até o prazo sem enviar nada (`busy_timeout`). Aceita só um `turn/completed` `completed` com exatamente uma
`agentMessage` igual a `ACK <batch> <task> NO_AUTHORIZATION`. Itens permitidos no turno: `reasoning`,
`agentMessage` e no máximo um `userMessage` (o eco da própria entrada, aceito só pela contagem); um segundo
`userMessage` indica entrada fundida de outro cliente (`foreign_input`). Outro item, pedido do servidor
(recusado com `decline`) ou prazo estourado rejeitam, com `turn/interrupt` quando o turno ainda está ativo.
Depois chama `ack_signal`. O filho é sempre encerrado e não recebe `C2F_HUB_QUEUE_DIR`.

Um turno por sinal, mesmo após queda, via `turns/<chave>/<nonce>.json` (criação exclusiva, sob trava):

| Registro encontrado | Próxima execução |
|---|---|
| ausente | cria `started` e entrega |
| `started` com o pid ainda vivo | `locked` (em andamento) |
| `started` com o pid encerrado | `needs_inspection` |
| `completed` | `duplicate` |
| `failed` antes do `turn/start` (handshake, resume, ocupada, prazo) | nova tentativa (histórico preservado) |
| `failed` depois do `turn/start` ou ilegível | `needs_inspection` |

Saída: uma linha JSON com códigos fechados, IDs validados e números (sem `nonce`); código 0 só em `acked`,
1 nos demais resultados, 2 em erro de uso. Travas e registros órfãos são reportados, nunca removidos.

### Feedback de skills (ARCH-018 Fase 2)

| Ferramenta | Descrição |
|---|---|
| `submit_skill_feedback` | Grava um `FB-XXX` em `memory/inbox/feedback/` da matriz via `mdd feedback submit --json`; `github: true` também abre Issue `skill-feedback`. |
| `list_skill_feedback` | Lista a inbox em JSON (filtros `status`, `verdict`, `skill`, `repo`, `severity`; `include_github`). |

As duas delegam ao CLI Python (regras ficam no `mdd-client`). O executável é resolvido por `MDD_CLI`
(caminho ou array JSON), depois `.venv-mdd` da matriz, depois `mdd` no `PATH`; a matriz, por `matrix`,
`MDD_MATRIX` ou a raiz deste workspace. Os argumentos viram argv explícito, sem shell.
As mesmas duas tools existem no MCP Python do `mdd-client` (`mdd mcp`), com o mesmo contrato (REQ-090).

### Consulta do quadro MDD (REQ-110 / BATCH-112, prévia desligada)

`query_mdd_board` devolve o Kanban MDD (contrato `mdd-board/v1` do `mdd board --json`, REQ-109) em modo
somente leitura. **Não aparece no servidor stdio**: só existe num `McpServer` criado com a opção
`boardQuery` (hoje, apenas nos testes). A ativação permanente no stdio e no cliente do operador é uma decisão futura separada.

```js
new McpServer({ boardQuery: {
  projects: { workspace: { root: 'C:/…/conn2flow-ai-workspace', organization: 'conn2flow' } },
  timeoutMs: 15000, defaultPageSize: 25, maxPageSize: 100, maxResponseBytes: 262144
  // transport: opcional; padrão = `mdd board --json --path <root>…` sem shell
} });
```

Chamada: `{ "organization": "conn2flow", "projects": ["workspace"], "columns": ["REVIEW_HOMOLOGATION"],
"kinds": ["batch"], "fields": ["title", "column", "alerts"], "limit": 25, "cursor": "…" }`.

- **Autorização.** O mapa `projects` pertence ao servidor. O cliente informa apenas a chave do projeto e a
  organização. Uma chave desconhecida e um projeto de outra organização recebem o mesmo erro,
  `project_not_authorized`, sem chamar o transporte. Argumentos fora do schema (`path`, `root`, `command`…) são recusados.
- **Resposta `mdd-board-query/v1`.** Inclui `source_schema`, `read_only`, `snapshot`, `projects[]` (chave,
  revisão, alertas e `root`, nunca o caminho absoluto), `read_status`, `warnings`, `warnings_total`, `warnings_truncated`, `totals` filtrados (com `PENDING`), `total_cards`, `page`
  (`offset`, `limit`, `returned`, `next_cursor`), `cards` e `privacy_redactions`. `card_id` sempre vem; os
  campos padrão são `card_id, project_id, kind, id, title, column, raw_status, alerts`.
- **Completude da leitura (REQ-167).** A tool repassa do `mdd board` os campos opcionais `read_status`
  (`complete` ou `partial`; `partial` quando há aviso com `severity: failure`), `warnings[]` (`project_id`,
  `severity` `failure`|`warning`, `code` `unreadable_document`|`unreadable_directory`|`frontmatter_errors`,
  `path` relativo a `memory/`, `detail` de até 160 caracteres) e `projects[].root` (`path_index`,
  `memory_dir`). `warnings[].project_id` é o `board_project_id`, e os avisos não são filtrados por `columns`
  ou `kinds`. Com um cliente antigo, voltam `read_status: null`, `warnings: []` e `root: null`: nunca
  presuma leitura completa. Detalhes no [contrato board-v1](../tools/mdd-client/contracts/board-v1/README.md).
- **Limite de avisos.** `warnings` se repete em todas as páginas e por isso é limitado: até 100 itens e até um
  quarto de `maxResponseBytes`. As falhas (`failure`) vêm primeiro e cada grupo mantém a ordem do cliente.
  `warnings_total` é a quantidade lida e `warnings_truncated` indica que a lista foi cortada; os dois existem só na
  resposta do Hub. O corte não altera `read_status`. A lista integral está em `mdd board --json`.
- **Paginação.** `next_cursor` é opaco e fica preso à consulta e ao `snapshot`. O `snapshot` cobre o conteúdo
  integral dos cards selecionados, em JSON com chaves ordenadas, além da revisão, documentos e alertas dos
  projetos e dos `warnings`. Assim, uma mudança de vínculo ou de alerta derivado de outro documento também
  invalida o cursor, mesmo sem mudança de HEAD, coluna ou documento principal. A lista de `warnings` entra
  inteira, inclusive o que o limite acima corta da resposta: um aviso novo entre duas páginas resulta em
  `stale_cursor`. `generated_at`, `excluded` e `orphans` ficam de fora:
  duas leituras que diferem apenas neles mantêm o cursor. Se o quadro mudar entre as páginas, a resposta é
  `stale_cursor`, e a leitura deve recomeçar sem cursor. Páginas acima de `maxResponseBytes` encolhem. Um único
  card acima do limite gera `response_too_large` (peça menos campos). Antes disso, a lista de avisos encolhe até
  zero. Se o excesso vier dos projetos e de seus alertas, a mensagem diz isso (consulte menos projetos).
- **Fora da resposta v1.** As listas `excluded` (status terminal) e `orphans` (vínculos sem destino) do
  `mdd board` não viram cards e não entram em `totals` nem em `total_cards`. São detalhes administrativos
  disponíveis só na CLI.
- **Comparação com a CLI real.** `C2F_BOARD_REAL_CLI=1 node --test test/boardQuery.realCli.test.cjs` copia as
  fixtures do cliente para uma pasta temporária, sobe um servidor descartável e compara cada card paginado com
  `mdd board --json` (instalação `.venv-mdd`, ou `MDD_CLI`). Sem a variável, o teste é pulado no `npm test`.
- **Erros** (`isError` com `[código]`): `invalid_arguments`, `incompatible_query_version`,
  `project_not_authorized`, `invalid_cursor`, `stale_cursor`, `timeout`, `transport_failed` (sem stderr),
  `incompatible_board_version`, `invalid_board_output`, `response_too_large`.
- **Privacidade e mutação.** As raízes do servidor e os caminhos absolutos (`C:\…`, UNC, `/home/…`) são
  trocados por `[path]` como segunda camada. A tool não grava arquivo, não toma trava e não lê nem escreve a fila.

### Presença e avisos antes de uma operação Git (REQ-131 / BATCH-133, protótipo desligado)

Canal local para avisar as outras sessões da mesma raiz Git antes de um commit, push ou merge e saber quem respondeu.
**Não aparece por padrão.** As ferramentas só existem quando o processo do Hub recebe `C2F_HUB_GIT_NOTICE_DIR`, caminho
absoluto de uma pasta exclusiva, em disco local (não de rede), fora do OneDrive e de repositórios. Todos os Hubs da máquina devem usar a
mesma pasta. Valor inválido, ou pasta que se sobrepõe a `C2F_HUB_QUEUE_DIR`, mantém tudo desligado e avisa no stderr.

O Hub não executa Git, não aprova tarefa e não abre rede. Toda resposta traz `authorizesGit: false`. A fila e os sinais
(`task_notice`, `mobile_reply`) não são usados nem alterados.

| Ferramenta | Descrição |
|---|---|
| `git_notice_join` | Registra a sessão na raiz e devolve, uma única vez, `sessionToken`. Em disco fica só o hash. A presença vale 900 s (60 a 3600) e é renovada a cada chamada da sessão. |
| `git_notice_list` | Lê os avisos da raiz. Só aqui ou no `join` um aviso conta como entregue. |
| `git_notice_open` | O autor anuncia a operação. Um aviso aberto por raiz, somando todas as worktrees. Repetir o mesmo `request_id` devolve o mesmo aviso. |
| `git_notice_respond` | A sessão responde por si: `received` (ciente), `ready` (não vai gravar até o fim) ou `busy`. |
| `git_notice_advance` | Só o autor: `begin`, `conclude` ou `cancel`. |
| `git_notice_leave` | Encerra a própria sessão ou dá baixa em outra já expirada, com `evidence_ref` (`REQ`, `BATCH`, `REP` ou `REV`). |

Estados: `announced → started → concluded | cancelled`.

Passo a passo, modelos de aviso e alternativa manual estão no guia, em [português](../docs/pt-br/GUIA-RAPIDO-CLI-E-MCP.md#aviso-antes-de-uma-operação-git) e
[inglês](../docs/en/QUICKSTART-CLI-AND-MCP.md#notice-before-a-git-operation). Exemplo de consumidores do contrato: `test/gitNoticeRehearsal/`.

- **`begin` é o único ponto de decisão.** Sob a trava, relê branch e HEAD e confere cada resposta. Sessão sem resposta,
  apenas ciente, ocupada ou expirada bloqueia, inclusive a que entrou depois da abertura. Se a base mudou, o aviso é
  cancelado (`base_changed`), e as respostas não passam para o próximo.
- **Repetir `begin`** não é nova liberação. Aja só com `newStart: true`: a repetição relê a árvore e devolve `idempotent: true` e `newStart: false`. Se a base mudou, o erro é
  `base_changed_after_begin`, e o aviso continua iniciado, à espera de `conclude` ou `cancel`.
- **`readiness.basis`** é `confirmed` só quando a prontidão vem inteira de respostas das sessões. Com baixa, saída sem estar pronta,
  sessão sem suporte ou ninguém para responder, é `manual`, e o retorno lista o motivo. As duas últimas situações exigem
  `manual_evidence_ref`.
- **Os fatos acompanham os avisos seguintes.** Baixa, saída sem estar pronta e sessão sem suporte continuam listadas, com base `manual`,
  em todo aviso novo da raiz, até ser concluído um cujo `begin` as listou. Cancelamento, `base_changed` e expiração não as retiram. `retired`
  traz a última resposta e `interruptedOperation`, quando a sessão era autora de uma operação iniciada e não concluída.
- **Saída (`leave`)** não bloqueia. Se a última resposta àquele aviso não era `ready`, ou se a sessão saiu depois de responder `busy` ao
  último aviso, ela aparece em `left` com `settled: false`.
- **`conclude`** grava o HEAD anterior e o novo. HEAD igual só é aceito em `push`; nos demais casos, use `cancel`.
- **Baixa** é ato declarado de quem pediu, nunca resposta da ausente. Sessão ativa, ou que respondeu `busy` ao aviso, não recebe baixa.
- **Autor ausente:** antes do `begin` o Hub cancela o aviso. Depois, a raiz continua ocupada até o autor voltar ou receber baixa.
- **Autoria:** `verified` traz o que o Hub conferiu (credencial, raiz, árvore, branch, HEAD). `declared` traz projeto, agente,
  papel, REQ e lote, que o Hub não tem como provar. O papel não dá direito algum.
- **Privacidade:** `worktree_path` é usado só na chamada. A raiz vira um HMAC com sal local. Não há campo de texto livre.
- **Registro ilegível ou apagado** bloqueia só aquela raiz (`state_corrupt`), e nada é reparado sozinho. A única recuperação hoje é
  restaurar o arquivo original. Não apague arquivos avulsos da pasta.
- **`write_uncertain`:** a trava foi perdida durante a gravação. Releia o aviso e não execute Git com base nessa chamada. Um `begin` nessa
  situação é cancelado (`lock_lost`).

Limitações:

- Não há notificação: cada sessão precisa consultar. Quem não fez `join` é invisível para o Hub e precisa de aviso manual. É o caso
  de cliente sem a variável, terminal, IDE, tarefa agendada, outro clone e outra máquina. Hub de outro sistema operacional
  (WSL, contêiner) na mesma pasta é recusado (`platform_mismatch`).
- O Hub não detém um Git em execução, não identifica quem moveu o HEAD e não confirma o hash remoto de um `push`.
- A credencial evita resposta trocada entre agentes, não um processo local mal-intencionado com acesso à pasta.
- Caminho de rede do Windows (UNC ou unidade mapeada) é recusado com `unsupported_path`: aberto pelos dois caminhos, o mesmo repositório pareceria
  duas raízes. `\\?\C:\…` local é aceito. Repositório com `reftable` ou sem commit recebe `head_unresolved`.
- Avisos encerrados ficam guardados, sem retenção automática, e são relidos a cada chamada. No Windows, `git_notice_list` levou 88 ms com 200 avisos,
  479 ms com 1.000 e 1.458 ms com 4.000. Perto de 3 s, a trava passa a parecer abandonada para outro processo.
- Se um processo congelar por mais de 3 s exatamente entre a conferência da trava e a gravação, ele ainda pode sobrescrever uma mudança do novo dono. O Hub
  detecta depois e devolve `write_uncertain`, mas não recupera o que foi coberto: um aviso `started` pode voltar a `announced`. `begin` recusa se houver mais de um aviso aberto na raiz.
- Worktree do autor removida depois do `begin`: `conclude` e `cancel` recebem `not_a_worktree`. A raiz só é liberada quando a presença do autor expira e
  outra sessão dá baixa nele. Cada chamada do autor renova a presença.
- Quem sai depois de um aviso cancelado, sem ter respondido `busy`, não conta no aviso seguinte.
- Ao recuperar uma trava órfã, o stderr mostra o PID e o nome da máquina que a criou.

### Ordem das requisições (stdio)

O transporte stdio processa as linhas em **fila serial**: cada requisição termina, e sua resposta é escrita,
antes de a próxima começar. Um `submit_skill_feedback` seguido de `list_skill_feedback` no mesmo stdin sempre
enxerga a gravação. Uma requisição que falha devolve erro JSON-RPC `-32603` sem travar a fila.

## 🚀 Como Executar

### 1. Local (Node.js)
```bash
npm install
npm run build
npm start
```

#### `dist/` versionado

Os clientes executam o `dist/` que está no Git. Ao mudar `src/`, gere-o do zero e versione as alterações, os arquivos
novos e as exclusões:

```bash
cd mcp-hub
npm ci
rm -rf dist
npm run build
```

A Node CI repete esses passos no Windows e no Ubuntu e reprova se o resultado for diferente do `dist/` versionado.
Um Hub já aberto só usa o código novo depois de reiniciar; o hook o usa já na mensagem seguinte.

### 2. Docker
```bash
docker compose up -d --build
```

O Hub da imagem fica em `/app/dist`, fora dos workspaces montados. Por isso o Compose define
`C2F_HUB_WORKSPACE_ROOT=/workspace/conn2flow-ai-workspace`, o ponto de montagem da matriz. Se mudar a montagem, mude a
variável. Com `docker run`, informe as duas. Sem a variável, `log_session_event` responde com erro que a indica.

### 3. Configuração no VS Code / Claude Desktop / Antigravity
Adicione ao seu arquivo de configuração MCP (`mcpSettings.json` ou `claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "conn2flow-hub": {
      "command": "node",
      "args": ["<caminho-ate-workspace>/mcp-hub/dist/index.js"]
    }
  }
}
```
