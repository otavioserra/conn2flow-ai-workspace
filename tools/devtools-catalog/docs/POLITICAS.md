# Políticas independentes de `vscode` — análise REQ-111

Leitura estática da extensão `vscode-extension` 1.3.0. Os 21 módulos `src/*Policy.ts` não importam `vscode` em tempo de execução. O catálogo lista cada um em `policies[]` com as importações e os exports. As seis políticas abaixo receberam revisão manual.

| Política | Imports em runtime | Reuso | O que reaproveitar | Cuidados |
| --- | --- | --- | --- | --- |
| `releasePolicy` | nenhum | portable | `evaluateReleaseGate`, `createReleaseDraftSuggestion`, `bumpSemver`, `classifyViewerPermission`, `githubRepositoryUrl`, inspeção de documentos | `canPrepare` é sempre `true`; só `canExecute` depende dos bloqueios. `quoteShellArg` monta linha de shell e não deve chegar ao consumidor do catálogo. |
| `projectConflictsPolicy` | `fs`, `path` | adaptable | Parsers `parseConflictList`/`parseConflictDetails`/`parseMemorySyncReport` e montagem de argumentos | `resolveMddExecutable` toca o disco. Montar argumentos não autoriza executá-los; resolver choque continua exigindo confirmação e respeito à DEC-136. |
| `agentPromptPolicy` | `path`, `memoryScopePolicy` | portable | `buildAgentPromptIdentity`, `resolvePromptModeKeys`, `findOrphanPlaceholders` | Importa o tipo `TranslationKey` e, desde a 1.2.5, o nome da pasta de memória de `memoryScopePolicy`: leve os dois módulos juntos. Os textos traduzidos ficam no catálogo de localização da extensão. |
| `memoryScopePolicy` | `fs`, `path`, `url` | adaptable | `inspectMemoryState`, `resolveActiveRequest`, `listMarkdownFiles` | Lê o disco e não grava. A raiz do projeto precisa chegar por parâmetro. |
| `hubTaskWatcherPolicy` | nenhum | portable | `evaluateTaskEvent`, `evaluateCompletionEvent`, `parseHubPayload` | Avalia a **observação de arquivos**, não o contrato do Hub. Ver abaixo. |
| `kanbanBoardPolicy` | nenhum | portable | `parseBoard`, `projectBoard`, `filterCards`, `cardSearchText`, `buildCardPrompt`, `isSafeArtifactPath`, `describeBoardError` | Projeção pura do `mdd-board/v1` para o Kanban somente leitura: não lê disco nem executa processo. `isSafeArtifactPath` confere só o texto do caminho; o host ainda precisa conferir o caminho real no disco. `buildCardPrompt` só monta texto e não autoriza execução. |

## Observação de arquivos × contrato real do Hub

O `HubTaskWatcher` da extensão observa os globs `**/tasks/*.json` e `**/completions/*.json`. Ele só mostra um aviso na barra de status. Nunca consulta o Hub.

O contrato real tem **dois layouts**, escolhidos pelo processo do Hub.

**Diretório histórico** (sem `C2F_HUB_QUEUE_DIR`): `mcp-hub/src/tools/dispatchTask.ts` e `reportCompletion.ts` gravam na raiz do workspace.

- `tasks/<REQ>.json`: `TaskRecord`, com `status` entre `dispatched`, `running`, `completed` e `failed`. Na conclusão, o registro ganha `completedAt`. O arquivo também pode estar em `tasks/archive/`.
- `completions/<BATCH>-receipt.json`: recibo canônico, gravado **sempre**.
- `completions/<BATCH>-<role>-receipt.json`: gravado **além** do canônico quando há `role` (`executor`, `reviewer` ou `architect`).

**Fila isolada** (com `C2F_HUB_QUEUE_DIR`, caminho absoluto): `mcp-hub/src/tools/taskQueue.ts` não toca `<workspace>/tasks` nem `<workspace>/completions`, mas grava **dentro do diretório da fila**:

- `tasks/<taskKey>.json`: registro `c2f-hub-task/1`, com `taskKey = <projeto>__<REQ>__<BATCH>__a<tentativa>`. O `status` passa por `dispatched → approved` (aprovação humana registrada) `→ claimed` (um único executor) `→ completed | failed`. Nova tentativa só com despacho explícito de `attempt + 1` depois de `failed`, apontando `previousTaskId`. O registro é regravado a cada transição por arquivo temporário `.tmp` e troca de nome.
- `receipts/<taskKey>/<receiptId>.json`: recibo imutável `c2f-hub-receipt/1`, com `receiptId = rec_<ms>_<hex>`. O recibo do executor exige tarefa `claimed` e o token da reivindicação. Recibos de revisor e arquiteto só entram depois do fechamento e não mudam o status.
- `locks/<taskKey>.lock`: trava curta de mutação.

O módulo [`src/hubContract.js`](../src/hubContract.js) separa as duas coisas. `contractMeaning(caminho, conteúdo, layout)` diz o que o arquivo significa para o Hub, inclusive a correlação projeto, REQ, lote e tentativa da fila isolada. `watcherObservation` reproduz a extensão em quatro etapas independentes:

1. **Dentro ou fora da raiz observada** (`insideObservedRoot`). A opção `root` diz onde fica a raiz de gravação em relação à pasta aberta no editor (`null` = fora dela).
2. **Correspondência do padrão** (`globMatched`): `**/tasks/*.json` ou `**/completions/*.json`.
3. **Aceitação da política** (`policyAccepted`): `evaluateTaskEvent` só aceita `dispatched`; `evaluateCompletionEvent` só aceita `executor` + `success`.
4. **Evento realmente exibido** (`displayed`): observador ligado e as três etapas anteriores. O que se exibe é uma mensagem de barra de status por 4 s com o rótulo `reqId` ou `batchId`. Não é entrega a agente nem confirmação de recebimento.

`compareObservation(arquivos, { layout, root, enabled })` aponta a etapa em que cada evento relevante se perde. Exemplos sintéticos: [`examples/hub/synthetic-events.json`](../examples/hub/synthetic-events.json) (diretório histórico) e [`examples/hub/synthetic-isolated-queue.json`](../examples/hub/synthetic-isolated-queue.json) (fila isolada, 13 fotografias). O teste de paridade compara `policyAccepted` com o `out/hubTaskWatcherPolicy.js` compilado da extensão, inclusive para `approved` e `claimed`, depois de conferir que o módulo não importa `vscode`. Nenhuma fila real foi lida.

Divergências encontradas (não corrigidas: a extensão e o Hub estão fora do escopo da Frente D):

1. **Notificação duplicada** (histórico). A conclusão do executor gera dois arquivos, o de papel e o canônico, e os dois disparam o aviso.
2. **Conclusão sem papel ignorada** (histórico). Um recibo com `role: null` conclui a tarefa no Hub, mas o observador não o notifica.
3. **Falha do executor ignorada** (histórico). Recibos com `status: failed` não geram aviso.
4. **Arquivo fora do contrato notificado** (os dois layouts). Qualquer `completions/*.json` com `role: executor` e `status: success`, ou qualquer `tasks/*.json` com `status: dispatched`, gera aviso, inclusive `tasks/notas.json`.
5. **Arquivados fora do glob** (histórico). `tasks/archive/*.json` não casa com `**/tasks/*.json`.
6. **Fila isolada dentro da raiz observada: visibilidade parcial.** O despacho aparece, porque `tasks/<taskKey>.json` casa com o glob e o status é `dispatched`. O rótulo, porém, é só o `reqId`: a mesma REQ despachada em outro projeto ou lote gera aviso idêntico (`rotulo-ambiguo`). `approved` e `claimed` casam com o glob, mas a política os descarta (`aprovacao-nao-exibida` e `reivindicacao-nao-exibida`). Os recibos em `receipts/<taskKey>/` não casam com `**/completions/*.json` (`padrao-nao-alcanca`): nem o sucesso nem a falha do executor são exibidos. Trava e temporário nunca casam.
7. **Fila isolada fora da raiz observada: invisível.** Nenhum evento é exibido (`fora-da-raiz-observada`). O mesmo vale para o diretório histórico quando a raiz do workspace do Hub não está aberta no editor.

Limites desta análise: a reprodução do glob assume que `**` aceita zero pastas e pastas comuns. Não foi verificado em execução no editor o comportamento com pastas iniciadas por ponto, `files.watcherExclude` ou a fusão de eventos de criação e troca de nome. Os exemplos usam a pasta `hub-queue` sem ponto. Nada aqui prova entrega real no editor: é uma reprodução estática da política e do padrão.

## Achados no catálogo de comandos (somente registro)

- Rodada 2: `bridge.notifyArchitect` deixou de ser candidata. O comando abre `CURRENT-HANDOFF.md`, executa `workbench.view.scm` e mostra `agents.reviewReady` na barra de status. Não envia mensagem ao Master. Ler o handoff fora do editor não equivale ao comando, por isso ele ficou `editor-ui` e indisponível. Pelo mesmo critério, as aberturas e navegações por escopo (`sdd.openCurrent`, `openSpec`, `openChecklist` e os quatro `browse*`) e `release.openActions` ficaram `future-adapter`: o escopo vem do `workspaceState` do editor, e o endereço de Actions depende do remoto do Git e do navegador externo. O critério está no [README](../README.md#critério-de-reuso-rodada-2).

- Há 104 registros para 102 declarações. Os dois a mais são internos e não declarados: `conn2flow.custom.runTerminal` executa a linha do manifesto com impacto `destructive`, e `conn2flow.custom.openFile` abre arquivos.
- Três comandos têm destino divergente do rótulo: `docs.openTailwindGuide`, `docs.openDockerGuide` e `docs.openResourcesGuide`. Ficam com `certainty: low` e indisponíveis.
- `ai.sync`, `ai.syncSkills` e `ai.validateSkills` executam o mesmo `ai:sync` do Core. No Core conferido em 23/12/2026 ele só lê as skills, valida os contratos e mostra uma tabela: quem diverge do comportamento é o rótulo de sincronizar, não o de validar.
- `sdd.runGardening` executa `ai:prune-memories`, que no mesmo Core só mede a memória e avisa. O rótulo fala em executar a poda, mas nada é podado.
- Esses quatro comandos continuam `local` e indisponíveis: o Core é outro repositório e pode mudar sem que este catálogo perceba.
- Vários comandos são aliases do mesmo handler: `ai.sync`/`ai.syncSkills`, `projects.addNew`/`registerExisting`, `scaffoldProject`/`scaffoldNew`, `cloneRepository`/`cloneMissing`, `deployWithSelect`/`deployOther` e `openPanelGuide`/`openDevToolsGuide`.
- `docker.status` só lê, mas a extensão o executa com o impacto padrão `mutating`.
- 12 ações exigem confirmação no consumidor, embora a extensão não peça confirmação ou só peça em parte: elevação de autonomia (quatro), medição da memória (`sdd.runGardening`), requisição de poda, início de agente, choques de entrega, mescla de template, preparo de release (duas) e inicialização do MDD. Desde a 1.2.5, os pipelines do Core e de projeto, a distribuição de skills e a sincronização manual de skills remotas confirmam na própria extensão.
- Um teste trava a lista completa das ações que exigem confirmação no consumidor e a forma como a extensão confirma cada uma. Ele confere a **regra curada** em `rules/classification.v1.json`, não o código da extensão: se o comando mudar e a regra não, o teste continua passando. Quem pega essa diferença é a releitura exigida a cada `reviewedFor`.
- `projects.listConflicts` só abre modal na mesclagem. Sobrescrever e manter seguem direto após a escolha na lista.
- `release.manager` e `release.installer` são classificados como `remote` desde a REQ-144, porque o formulário também oferece salvar e executar, que publica depois do gate e do modal final. O contrato mínimo da REQ-111 fixava `local`. As duas seguem indisponíveis para execução automática. O formulário não tem caixa de confirmação e o rascunho é salvo no estado do workspace antes de ele abrir; por isso `extensionConfirms` é `none` e a confirmação fica com o consumidor.
- O rótulo PT-BR de `sdd.runGardening` traz a linha do CLI entre parênteses. O gerador remove esse trecho e registra a remoção em `diagnostics.sanitizedLabels`.
