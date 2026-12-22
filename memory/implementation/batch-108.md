---
id: "BATCH-108"
title: "Prova de entrega do Hub e retorno móvel"
status: "HOMOLOGATED"
req: "REQ-106"
date: "2026-12-13"
author: "architect"
target_repo: "conn2flow-ai-workspace"
topology: "dupla"
autonomy: "supervisionado"
category: "B"
summary_short: "Teste supervisionado de entrega em repouso, consulta assistida e aviso móvel."
---

# BATCH-108 — [REQ-106](../human-requests/req-106.md)

- O Master confirmou via `query_tasks` a ausência de registros para a chave `conn2flow-ai-workspace__REQ-106__BATCH-108__a1` antes do envio.
- O servidor em `mcp-hub/src/server.ts` anuncia `tools` no handshake. A consulta nativa validada no lote anterior não comprova que uma sessão em repouso recebe eventos.

## Primeira prova — 13/12/2026

1. Às 09h33min40s UTC, o Master enviou um sinal supervisionado via `dispatch_task`. A consulta posterior encontrou uma única tarefa `task-1797154420462-74c21840401e` na fila isolada, tentativa 1.
2. O Master acionou uma sessão independente do binário Claude Code da extensão em modo de impressão, sem persistência de sessão, com o Hub isolado e permissão apenas para consulta. O pedido incluiu o ID e omitiu o valor do desafio. O modelo `claude-fable-5-2` chamou `mcp__conn2flow-hub__query_tasks` uma única vez e devolveu o ID, BATCH-108, `dispatched` e o valor correto `MDD-XS65DFS`. A saída voltou ao Codex pelo processo local.
3. A reconferência MCP do Master encontrou uma tarefa em `dispatched` e zero recibos. Nenhuma aprovação, reserva ou conclusão de tarefa foi realizada. Não repetir o despacho.

**Limite da prova.** O lançamento da CLI pelo Codex comprova consulta assistida. A sessão já aberta no VS Code não foi retomada. A sessão de controle recebeu instrução de não emitir aviso. A falta de recibo não informa se houve leitura pela sessão em repouso.

**Próximo teste.** Antes de enviar outro prompt ao Claude, colher observação de Otávio sobre chegada espontânea à conversa ou ao celular. Depois, com [Claude Remote Control](https://code.claude.com/docs/en/remote-control) ativo na sessão da matriz, pedir uma consulta nativa única à mesma tarefa e uma notificação curta. Confirmar o recebimento móvel e a resposta do humano. Só contar como retorno ao Master se a resposta for observada por este cliente. Para [acesso remoto pelo ChatGPT](https://learn.chatgpt.com/docs/remote-connections), o pareamento no app Windows depende do humano. Não incluir credenciais nem QR na memória.

## Segunda prova — 13/12/2026 (Arquiteto de Execução, Claude Code no VS Code)

**Resultado: consulta nativa não realizada e aviso móvel não enviado. Nenhum retorno pelo celular a registrar.**

- **Canal de recebimento: manual.** O ID `task-1797154420462-74c21840401e` chegou por bloco colado pelo humano no chat da extensão. Não houve mensagem espontânea na sessão, aviso do VS Code nem leitura por agendamento antes desse prompt. A sessão é a mesma conversa da segunda tentativa do BATCH-107, em repouso entre os dois blocos, modelo `claude-fable-5-2`.
- **Consulta ao Hub: ferramenta indisponível.** Duas buscas no catálogo da sessão (nome exato `mcp__conn2flow-hub__query_tasks` e palavras `conn2flow-hub query_tasks`) devolveram "No matching deferred tools found". Mesma causa já registrada no BATCH-107: a pasta principal desta conversa é `conn2flow`, cujo `.mcp.json` só declara `chrome-devtools`; a matriz entrou como diretório adicional e não carrega o Hub. Tarefa, estado e desafio de leitura **não consultados** por esta via. Sem erro de chamada, porque não há ferramenta para chamar.
- **Aviso móvel: não enviado.** A ferramenta `PushNotification` existe na sessão e foi chamada uma vez, com pedido de resposta "OK 108", sem ID, token ou caminho. Retorno literal: `Push not sent — mobile push is disabled in /config.` O estado do Remote Control não é observável por esta sessão além desse retorno; ele indica que o envio ao celular está desligado na configuração do cliente, independentemente de o Remote Control estar conectado.
- Conforme o contrato: nenhum terminal, subprocesso ou leitura da fila como substituto; nenhum despacho, aprovação, reserva ou conclusão; nenhuma configuração alterada; nenhuma implementação.

Situação dos itens abertos da REQ-106 após esta prova:

| Item | Situação |
| --- | --- |
| Sessão em repouso recebe o ID sem prompt | não observado nesta sessão; aqui o Hub nem está carregado, então a prova não distingue falta de entrega de falta de conexão |
| Aviso pelo Claude Remote Control e resposta pelo celular | não testado de fato: push desligado no cliente |
| Pareamento do ChatGPT no Windows | fora desta sessão; depende do humano |
| Retorno conferido no Master | nada a conferir por esta via |

Condições para repetir, todas a cargo do humano: (1) abrir a conversa em janela cuja pasta principal seja `conn2flow-ai-workspace`, com o `conn2flow-hub` conectado no painel MCP; (2) ligar o push móvel no `/config` do Claude Code e conectar o Remote Control nessa sessão; (3) colar o bloco de novo. Habilitar o push é alteração de configuração do cliente e a REQ-106 veda alterações de configuração pelo agente.

### Revisão do Master — 13/12/2026

A tentativa foi inconclusiva quanto à entrega espontânea. O bloqueio do push foi explícito e não determina o estado do Remote Control. O Master confirmou via MCP uma única tarefa em `dispatched` com zero recibos. A CLI na matriz retornou `Connected`. Inicialmente só a janela do Core estava aberta. O Master abriu a matriz e confirmou via `code --status` a janela `batch-108.md - conn2flow-ai-workspace` ao lado da original. Nenhum ajuste de configuração ou novo despacho.

Retomar na conversa da matriz que passou na prova nativa do BATCH-107 ou em uma conversa nova nessa janela. Verificar a disponibilidade da ferramenta antes de solicitar o aviso. Só o humano habilita o push e conecta o celular. A consulta acionada por bloco é prova assistida. Não contabilizá-la como entrega espontânea.

## Terceira prova — terminal interativo da matriz em 13/12/2026

O Master abriu uma sessão separada do Claude Code 2.1.346 (Fable 5.2) pelo binário da extensão. O menu `/config` mostrou `Push when actions required` e `Push when Claude decides` em `on`. O terminal indicou `/rc active`. A consulta MCP nativa sob demanda encontrou a tarefa do BATCH-108 em `dispatched`. O Master reconferiu uma tarefa e zero recibos. Nenhum novo despacho.

O cliente suprimiu o primeiro push por atividade no terminal. O ambiente recusou a espera em primeiro plano, sem chamada adicional de push nessa etapa. Após 95 segundos de espera única em segundo plano, a sessão solicitou o aviso com pedido de resposta `OK 108`. Retorno informado pelo Claude Code às 06h50 de São Paulo em 13/12/2026: `Terminal notification sent. Mobile push requested.` A solicitação de envio não comprova recebimento pelo telefone. Este teste foi iniciado por prompt do Master e não comprova entrega espontânea do Hub. Nenhum agendamento recorrente ou ajuste de configuração.

Observação separada: o cliente alertou que `crossSessionInbound` em `.claude/settings.json` contém `allow`, valor inválido nessa versão. Mensagens entre sessões ficam retidas para aprovação. Preservar a supervisão humana. O alerta não impediu a solicitação do push.

### Confirmação no Android e retorno — 13/12/2026

Otávio confirmou na barra de notificações do Android o aviso do Claude que mencionava o BATCH-108 e pedia a resposta `OK 108`. Às 06h51 de São Paulo o Master observou a entrada `Ok` na mesma sessão interativa do Claude Code, que solicitou o código completo. A entrega do push e o retorno de texto foram observados. A primeira resposta não incluiu o número do lote. O Master leu a saída do terminal sob demanda, sem recibo MCP ou notificação automática ao Codex. O texto não autoriza execução nem homologa o lote.

Às 06h52min18s de São Paulo a sessão recebeu `Ok 108`. Às 06h52min19s o Claude respondeu `CONFIRMADO 108`. O Master verificou os dois registros. A correlação do aviso e da resposta pelo Claude Remote Control está comprovada para a sessão assistida. Seguem independentes a entrega espontânea do Hub, o retorno automático ao Master e o pareamento do ChatGPT.

## Quarta prova — controle entre processos em 13/12/2026

Em paralelo à análise técnica pelo Claude Code, um processo temporário iniciou outra sessão Fable 5.2, com acesso somente a `query_tasks` no Hub. Ela consultou uma vez a tarefa já existente. Após validar o ID, o lote, o estado e o desafio, o processo construiu dados de diagnóstico com campos fixos e iniciou `codex exec --ephemeral --ignore-user-config --sandbox read-only`. O Codex retornou `ACK BATCH-108 task-1797154420462-74c21840401e NO_AUTHORIZATION` com código de saída zero. Nenhum outro despacho ou push nessa prova.

O acionador foi a saída do processo Claude iniciado pelo Master. Não houve mensagem nova do Android nem retomada desta conversa do VS Code. O processo temporário encerrou após a confirmação. Por escolha de Otávio, seguir com Claude Remote Control e adiar o ChatGPT Desktop.

## Revisão de arquitetura pelo Claude Code — 13/12/2026

Fable 5.2 atuou como Arquiteto de Execução em sessão separada, limitada a leitura, busca e listagem. A primeira captura falhou ao imprimir a análise em CP1252. A repetição em UTF-8 concluiu a revisão. O Master conferiu os pontos de integração na árvore local.

- O Hub oferece ferramentas de consulta em `mcp-hub/src/server.ts`. A fila exige aprovação e reserva antes de emitir recibo de executor em `mcp-hub/src/tools/taskQueue.ts`. Uma resposta móvel não deve passar por essa transição.
- O observador em `vscode-extension/src/providers/hubTaskWatcher.ts` acompanha `tasks/*.json` e `completions/*.json`. A fila isolada grava os recibos em `receipts/<chave>/`. Uma mudança na barra de status da extensão não inicia um turno do Codex. Corrigir essa diferença fica fora do teste de retorno.
- A ferramenta `log_session_event` grava em uma árvore legada fora da fila isolada. Descartada como canal de resposta.

### Proposta 108B, sujeita a autorização

Uma resposta correlacionada no Claude gera um evento de comunicação em `signals/` com projeto, REQ, lote, tentativa, tarefa, identificador único do desafio, origem, destino, expiração e estado. Definir `emit_signal` e `ack_signal` separados da fila de execução. O evento carrega um código fechado, sem instruções livres. Um processo local com duração máxima de cinco minutos aguarda o evento, valida a correlação, aciona uma sessão efêmera de leitura do Codex e registra confirmação de recebimento. Não conceder ao receptor ferramentas de aprovação ou execução.

Testar duplicata, divergência, expiração, concorrência, retomada após interrupção, registro de confirmação por um único receptor e preservação byte a byte da tarefa. Não alterar configurações persistentes nem responder a texto ambíguo. Manter separadas três evidências: resposta móvel, consumo por outro processo e eventual retomada da conversa original. A última continua fora do alcance desta prova.


### 108B aprovado e testado em 13/12/2026

O Claude recebeu AUTORIZO 108B às 07h05 de Brasília. Otávio confirmou o envio aqui. O Master recuperou a resposta após intervenção humana. Dois implementadores Claude Opus 5.5 Medium entregaram os sinais e o receptor. Na integração, corrigimos o teste de espera para criar a tarefa antes de esperar o sinal. Tarefa inexistente continua sendo rejeitada.

- Build com npm run build e 33/33 testes com node --test "test/*.test.cjs" no mcp-hub. Cobertura de concorrência, expiração, adulteração e interrupção. Em fila temporária adicional, falha simulada do processo seguida de nova escuta sobre o mesmo sinal produziu codex_rejected e depois acked. Trava órfã exige inspeção.
- Reprodução assistida da resposta anterior, sem novo contato móvel. Claude Fable 5.2 chamou emit_signal uma vez em processo MCP novo na fila isolada. signalListener com limite de 180 s detectou em 143 ms e o Codex efêmero em leitura respondeu em 4.294 ms. Tempo total de escuta de 17.534 ms incluindo espera. A segunda leitura retornou duplicate em 2 ms. Receptor encerrado.
- query_tasks confirmou task-1797154420462-74c21840401e na tentativa 1 em dispatched, sem recibos. SHA-256 do arquivo idêntico ao anterior. O ACK confirma apenas comunicação.
- Continuam pendentes uma resposta Android nova convertida automaticamente em sinal, a entrega espontânea ao cliente ocioso e a retomada da mesma conversa. Nenhum serviço persistente ativado. Lote in-progress, sem homologação.

## Plano 108C — Arquiteto de Execução, 13/12/2026 (autorizado)

Entrada manual, por bloco do Master colado pelo humano no Claude Code (Fable 5.2). Aceite manual de Otávio no chat em 13/12/2026: "Sim, eu autorizo", com D1 a D4 conforme recomendadas e conta Max (D5, sem habilitação de organização). O adendo foi registrado na REQ-106 pelo Arquiteto de Execução, sujeito à revisão do Master.

### Estado recebido e conferido

- `emit_signal` e `ack_signal` existem em `mcp-hub/src/server.ts` (11 ferramentas). Não estão expostas na sessão que fez este plano, aberta com `conn2flow` como pasta principal; a conferência foi por leitura do código, não por chamada nativa.
- `node --test "test/*.test.cjs"` em `mcp-hub/`, sem recompilar: 33 aprovações, 0 falhas.
- Tarefa `task-1797154420462-74c21840401e` não consultada nem alterada. Nenhum despacho.

### Fatos apurados na documentação (13/12/2026)

[Claude Code Channels](https://code.claude.com/docs/en/channels) e referência:

- Prévia de pesquisa. Canal é um servidor MCP stdio que declara `capabilities.experimental['claude/channel']: {}` e envia `notifications/claude/channel` com `content` e `meta` (chaves só com letras, dígitos e sublinhado).
- Canal próprio só carrega com `claude --dangerously-load-development-channels server:<nome>`. Em `-p` e no Agent SDK a opção é ignorada. Suporte no painel da extensão do VS Code: não documentado.
- Sem confirmação de entrega: a notificação é descartada em silêncio se o servidor não foi carregado como canal. Eventos só chegam com a sessão aberta; com a sessão ocupada, acumulam e entram juntos no turno seguinte.
- Planos Team e Enterprise exigem `channelsEnabled` habilitado pelo dono da organização. Canal sem filtro de remetente é vetor de injeção de prompt.
- Alerta da página: o canal pode não registrar conforme a revisão de protocolo negociada. O Hub hoje é JSON-RPC artesanal em `2024-11-05`, só com `tools`.

[Codex App Server](https://learn.chatgpt.com/docs/app-server):

- `codex app-server` em stdio (JSONL, JSON-RPC sem o campo `jsonrpc`). Handshake `initialize` e depois `initialized`.
- `thread/list`, `thread/read`, `thread/resume` (`threadId` vindo de `thread.id`), `turn/start`, `turn/interrupt`. Fim do turno em `turn/completed` com `status`; mensagem final em `item/completed` do tipo `agentMessage`.
- Sandbox por turno em `sandboxPolicy` (`readOnly` disponível); `approvalPolicy` por thread ou turno.
- Não documentado: se a thread retomada é a mesma conversa visível no VS Code, se o turno externo aparece ao vivo e o que acontece com `turn/start` numa thread ocupada. A página recomenda o SDK para automação.

### Consequências para o desenho

1. A entrega ao Claude ocioso só é viável, pelo que está documentado, numa sessão de **terminal interativo** iniciada com a opção de canal de desenvolvimento. A conversa do painel do VS Code fica como medição, não como critério.
2. O canal entra como **entrypoint separado** (`mcp-hub/src/channel.ts`), ao lado do servidor de ferramentas, que não muda de comportamento.
3. Os sinais atuais só cobrem Claude → Codex, código `mobile_reply`, TTL de até 300 s. O sentido inverso entra como acréscimo, mantendo `c2f-hub-signal/1` válido.
4. Resposta móvel: o telefone não é autenticado pelo modelo. Proposta: desafio pendente único, com código de uso único mostrado só no aviso; a resposta só vira sinal se casar exatamente com esse desafio, dentro do prazo, uma vez.
5. No Codex, usar uma **conversa de teste dedicada**, nunca a conversa de trabalho do Master. Consultar o estado da thread antes de `turn/start` e esperar se ocupada.
6. Prevenção de ciclos: um turno por sinal; confirmação nunca gera sinal novo; contador de saltos com teto 1; orçamento de turnos por janela; arquivo de parada manual; expiração.
7. O adendo 108C amplia o escopo da REQ-106, que hoje veda alteração de configuração e serviço permanente. A redação é do Master, com aprovação do humano.

### Etapas

| # | Etapa | Arquivos | Dependência | Responsável | Teste de aceite |
| --- | --- | --- | --- | --- | --- |
| C0 | Adendo 108C na REQ-106 e decisões D1 a D5 | `memory/human-requests/req-106.md` | — | Master e humano | Adendo aprovado com limites explícitos |
| C1 | Sondagens descartáveis: canal mínimo de mão única no terminal; handshake do App Server, `thread/list` e retomada de conversa de teste | somente scratchpad | C0 | Arquiteto de Execução | Registro do que carregou, versão, visibilidade no VS Code e comportamento com thread ocupada. Portão: se o canal não registrar, C3 vira consulta periódica declarada como tal |
| C2 | Sinais bidirecionais e desafio pendente | `mcp-hub/src/tools/signals.ts`, novo `challenges.ts`, `server.ts`, testes | C0 | Implementador A | Suíte anterior intacta; novos testes de sentido, código fechado, desafio único, expiração, repetição, divergência e concorrência |
| C3 | Canal do Claude | novo `mcp-hub/src/channel.ts`, testes, README | C1, C2 | Implementador A | Notificação bem formada, filtro por projeto e raiz, referência em vez de texto livre, nenhum envio sem sinal válido; teste com cliente falso |
| C4 | Ponte do Codex pelo App Server | novo `mcp-hub/src/codexBridge.ts`, testes | C1, C2 | Implementador B | Servidor falso: um turno por sinal, espera se ocupada, somente leitura, interrupção e prazo; nenhuma chamada real ao Codex nos testes |
| C5 | Monitor temporário e recuperação | novo `mcp-hub/src/hubMonitor.ts`, testes | C2, C3, C4 | Implementador A | Reconciliação a cada 30 s sem invocar modelo em repouso; instância única; retomada após queda sem duplicar; trava órfã reportada, nunca removida; teto de duração e arquivo de parada |
| C6 | Prova real Android → Claude → Hub → Codex | fila isolada | C3 a C5 | Arquiteto de Execução com o humano | Desafio novo, sem repasse manual; tempos medidos; segunda resposta recusada; tarefa do BATCH-108 com hash inalterado |
| C7 | Documentação, validação e retorno ao Master | este lote, `VALIDATION-CHECKLIST.md`, `mcp-hub/README.md` | C6 | Arquiteto de Execução | Evidências por via, limites e o que ficou só medido |

Implementadores: perfil `mdd-implementer`, Opus 5.5, esforço `medium` solicitado a cada repasse. C3 e C4 podem correr em paralelo depois de C2 (arquivos disjuntos); a integração em `server.ts`, o build e a suíte são sequenciais, pelo Arquiteto de Execução.

Preservar: fila isolada, tarefas dos lotes 107 e 108, alterações locais não commitadas da matriz e a fila histórica `tasks/`. Sem commit, push, deploy ou serviço instalado.

### Decisões pedidas ao Master e ao humano

- **D1.** Autorizar o adendo 108C com: novo servidor de canal declarado no `.mcp.json` da matriz e sessão de terminal iniciada com a opção de canal de desenvolvimento.
- **D2.** Conversão da resposta móvel em sinal: (a) hook `UserPromptSubmit` determinístico, fora do modelo, que casa o código do desafio; ou (b) o modelo chama a ferramenta. Recomendação: (a), porque tira o modelo do caminho de confiança; exige alteração em `.claude/settings.json`.
- **D3.** Aceitar que o critério de "Claude ocioso" seja cumprido no terminal, com o painel do VS Code apenas medido.
- **D4.** Teto de duração do monitor nesta fase. Recomendação: 15 minutos por execução, iniciado à mão, sem serviço.
- **D5.** Informar o plano da conta do Claude (Pro ou Max dispensa habilitação; Team ou Enterprise exige `channelsEnabled`).

## Execução do 108C — 13/12/2026

### C1 — Sondagem do Codex App Server (Arquiteto de Execução, terminal)

Binário da extensão `openai.chatgpt` 26.1209.41427, `codex-cli 0.177.4`, em stdio. Script descartável fora do repositório.

- Handshake `initialize` e `initialized` aceitos. `thread/list` filtrado pela raiz da matriz devolveu zero conversas.
- `thread/start` em somente leitura criou a conversa de teste dedicada `01a26eef-10f7-7ad1-a838-ef1d622468d5` (modelo informado pelo servidor: `gpt-6.3-astra`). Um turno de diagnóstico respondeu `PONG` em 2.777 ms.
- Em outro processo, `thread/resume` devolveu a mesma conversa em `idle` com um turno anterior. A retomada entre processos funciona.
- **Conversa ocupada:** dois `turn/start` com 300 ms de intervalo devolveram o **mesmo** identificador de turno; houve um único `turn/started` e um único `turn/completed`, e a resposta foi só a do segundo pedido (`PONG-3`). O segundo pedido não é recusado nem enfileirado: funde-se ao turno ativo. A ponte precisa comprovar a conversa ociosa antes de iniciar e nunca enviar dois.
- Não medido: visibilidade da conversa de teste e do turno externo no painel do VS Code. A ausência no `thread/list` sugere que não aparece; depende de conferência visual do humano.
- Três turnos reais de diagnóstico foram gastos nesta sondagem, todos somente leitura e sem ferramentas.

### C1 — Sondagem de Channels (em curso)

Canal mínimo descartável fora do repositório, com `experimental['claude/channel']`, dois eventos programados (25 s e 70 s) e uma ferramenta de confirmação. Janela de terminal do Claude Code 2.1.346 aberta pelo Arquiteto de Execução em pasta descartável com `--dangerously-load-development-channels`. Aguardando o humano aceitar as perguntas de início.

### C2 — Sinais nos dois sentidos, desafio e hook (Implementador A)

Via: delegação nativa, perfil `mdd-implementer`. Modelo declarado pelo implementador: Opus 5.5; esforço `medium` solicitado, não observável.

- `signals.ts`: `target` opcional (`codex` padrão ou `claude`), códigos fechados por sentido (`mobile_reply` Claude → Codex, `task_notice` Codex → Claude), `reply_to` com `hop` 0 ou 1, resposta única por sinal, resposta a resposta recusada. Registros antigos sem `hop` seguem válidos. `ack_signal` exige `receiver` igual ao destino.
- `challenges.ts` (novo): um único desafio pendente na fila; código de 6 caracteres devolvido uma vez e gravado só como hash com sal; resposta aceita só no formato `OK <CÓDIGO>`; três erros bloqueiam; resposta certa emite um sinal e nunca dois. O texto da resposta não é gravado.
- `challengeHook.ts` (novo): CLI para hook `UserPromptSubmit`; sai sempre com 0, não ecoa o prompt.
- Ferramenta nova `open_challenge` (12 ferramentas). A resposta ao desafio não é ferramenta.
- Correções laterais relatadas: a trava de sinais passou a aguardar funções assíncronas; `EPERM`/`EACCES` no Windows tratados como trava ocupada.
- Testes: 54 aprovações, 0 falhas, reexecutados pelo Arquiteto de Execução (antes 33). Teste de mutação do implementador: quatro mutações, todas detectadas. Alterações restritas a `mcp-hub/`.

Limites da C2:

1. `emit_signal` continua exposto ao modelo, que pode emitir `mobile_reply` sem passar pelo desafio. Tratamento previsto na C5: o monitor só encaminha sinal cujo nonce pertença a um desafio respondido.
2. O hook não foi exercitado com o formato real de entrada do Claude Code; fica para a C6.
3. O implementador relatou instabilidade pré-existente no teste de concorrência do `taskQueue` (`EPERM` em `renameSync` no Windows, 1 em 3 rodadas da linha de base). Fora do escopo; não corrigida.

### C4 — Ponte do Codex (Implementador B, em execução)

Repasse único por delegação nativa, Opus 5.5 e esforço `medium` solicitados, com o contrato medido na C1.

Resultado da C4 (Implementador B, Opus 5.5 declarado; esforço `medium` solicitado):

- Novo `mcp-hub/src/codexBridge.ts`: retoma uma conversa existente pelo App Server e inicia um único turno somente leitura com prompt fixo. Registro `turns/<chave>/<nonce>.json` criado antes do envio garante um turno por sinal: `completed` dá `duplicate`; falha antes do envio permite nova tentativa; falha depois do envio ou queda dão `needs_inspection`, sem reexecução automática. Só inicia com a conversa ociosa; turno fundido é rejeitado sem interromper o turno alheio.
- Suíte após a C4: 70 aprovações, 0 falhas, reexecutada pelo Arquiteto de Execução. Mutações do implementador detectadas.
- **Integração real** (Arquiteto de Execução, terminal, fila temporária fora do repositório, tarefa sintética `REQ-900`/`BATCH-900`, conversa de teste dedicada): a primeira versão foi rejeitada com `forbidden_item`. Causa medida: o servidor real emite o eco da entrada como item `userMessage` do turno, que o servidor falso não emitia. Devolvido ao mesmo implementador, que passou a aceitar um único `userMessage` por turno e a rejeitar o segundo como `foreign_input`. Repetição real: `acked` em 3.780 ms (retomada 405 ms, turno 3.340 ms); segunda execução `duplicate` em 2 ms; nenhuma trava restante.
- Turnos reais gastos na conversa de teste: dois da ponte e mais um de medição dos tipos de item, todos somente leitura.
- Não medido: se a entrada fundida de outro cliente aparece mesmo como segundo `userMessage`; tamanho do histórico em conversas longas frente ao limite de 1 MiB por linha.

### C3 e C5 — Canal do Claude e monitor temporário (Implementador A, em execução)

Repasse por delegação nativa, continuação do mesmo implementador da C2. Decisão do Arquiteto de Execução: a C3 foi iniciada antes do resultado da sondagem de Channels, porque a janela de sondagem ficou mais de 30 minutos sem resposta do humano. Risco assumido: se o canal não registrar no cliente, a C3 fica como código testado só contra cliente falso e a entrega ao Claude passa a ser consulta periódica, declarada como tal.

Resultado da C3 e da C5 (Implementador A, Opus 5.5 declarado; esforço `medium` solicitado):

- `channel.ts` (novo, entrada separada): declara `experimental['claude/channel']`, reconcilia a fila a cada 30 s e envia um evento por sinal `task_notice` do projeto da sessão, só com referência (IDs em `meta`, frase fixa). Registro `deliveries/<chave>/<nonce>.json` criado antes do envio: no máximo um envio por sinal, mesmo com dois processos. Ferramenta `channel_ack` confirma o sinal como `claude` e serve de prova de entrega.
- `hubMonitor.ts` (novo): processo temporário, instância única, teto de 15 minutos, até 5 turnos por execução (padrão 3), arquivo `monitor.stop` para parada manual. Só entrega ao Codex sinal cujo nonce pertença a um desafio respondido; nunca emite sinal. Trava de processo morto é reportada e só assumida com opção explícita do operador.
- Apoios somente leitura: `listSignals` e `findChallengeByNonce`.
- Suíte: 87 aprovações, 0 falhas, reexecutada pelo Arquiteto de Execução. Mutações do implementador aplicadas em conjunto e detectadas.

**Integração real do retorno** (Arquiteto de Execução, terminal, fila temporária, tarefa sintética `REQ-901`/`BATCH-901`, conversa de teste dedicada do Codex):

- Hook com texto comum: saída 0 e nada impresso. Com `ok <código>`: um sinal emitido e contexto fixo devolvido. Repetição: nada impresso, nenhum sinal novo.
- Monitor de 1 minuto, ciclo de 5 s: sinal emitido direto, sem desafio, registrado como `skipped_no_challenge` e mantido sem confirmação; sinal do desafio entregue e confirmado 3,8 s após a partida; 12 ciclos; um turno do orçamento usado; saída `deadline`.
- Registro da tarefa com hash igual antes e depois; nenhuma trava restante; código do desafio ausente do disco.
- Não coberto por esta integração: resposta vinda do telefone, hook disparado pelo próprio Claude Code e o canal num cliente real.

### Configuração aplicada para a C6 (Arquiteto de Execução, autorizada em D1 e D2)

- `.mcp.json` da matriz: servidor `conn2flow-channel` (`mcp-hub/dist/channel.js`) com a fila isolada e o projeto `conn2flow-ai-workspace`.
- Hook `UserPromptSubmit` e a variável da fila gravados em `.claude/settings.local.json`, e não em `.claude/settings.json` como dizia o adendo. Motivo: o arquivo local é ignorado pelo git e não se propaga aos satélites; o versionado levaria um caminho pessoal e um hook de piloto. O servidor do canal não foi pré-aprovado: a pergunta de consentimento fica com o humano.
- Sondagem isolada de Channels encerrada sem resultado: a janela descartável ficou cerca de 50 minutos nas perguntas de início e foi fechada pelo Arquiteto de Execução. O canal será medido direto na C6, na sessão de terminal da matriz.

### C6 — Roteiro da prova real (aguardando o humano)

1. Janela de terminal do Claude Code 2.1.346 aberta na matriz com `--dangerously-load-development-channels server:conn2flow-channel`. O humano aceita as perguntas de início e ativa o Remote Control.
2. Nessa sessão, por bloco colado: `open_challenge` para a tarefa `task-1797154420462-74c21840401e` e aviso móvel pedindo `OK <código>`.
3. O Arquiteto de Execução inicia o monitor (15 minutos, conversa de teste do Codex).
4. O humano responde pelo Android. Esperado: hook → sinal → monitor → um turno no Codex → confirmação, sem repasse manual.
5. Sentido inverso: um `task_notice` para a mesma tarefa; esperado um evento no terminal ocioso e `channel_ack`.
6. Conferir: segunda resposta recusada, hash da tarefa inalterado, tempos, e o que apareceu no painel do VS Code.

### C6 — Prova real em 13/12/2026 (fila isolada, tarefa `task-1797154420462-74c21840401e`)

Participantes: Otávio (terminal e Android), sessão de terminal do Claude Code 2.1.346 em Fable 5.2 aberta na matriz com `--dangerously-load-development-channels server:conn2flow-channel`, e o Arquiteto de Execução na sessão do VS Code (monitor e emissão do aviso inverso, pelo terminal).

**Canal registrado.** Depois do consentimento do servidor e do aviso de configuração, o terminal mostrou `/rc active` e a linha de Channels experimental informando que mensagens de `server:conn2flow-channel` entram direto na sessão. Relato do humano, lido da tela.

**Retorno Android → Claude → Hub → Codex, sem repasse manual:**

| Horário UTC | Evento | Evidência |
| --- | --- | --- |
| 11:10:07.699 | Desafio aberto por `open_challenge` na sessão de terminal, por bloco colado pelo humano | registro do desafio |
| 11:10:22.123 | Monitor iniciado pelo Arquiteto de Execução (9 minutos, ciclo de 10 s) | `monitor/monitor.log` |
| — | Aviso móvel **não enviado**: o cliente respondeu "Not sent because you're active in this terminal". O código foi lido na tela do terminal | saída colada pelo humano |
| 11:13:53.834 | Humano enviou `OK <código>` pelo aplicativo no Android, via Remote Control. O hook `UserPromptSubmit` casou a resposta e o Hub emitiu o sinal `mobile_reply` | sinal `emitted`; desafio `answered` às 11:13:53.848, zero tentativas erradas |
| 11:14:02.271 | Monitor iniciou um turno somente leitura na conversa de teste do Codex | registro de turno, 3.551 ms |
| 11:14:06.228 | Sinal confirmado (`acked`) | sinal e `bridge_result: acked`, um turno do orçamento |

Da resposta no telefone à confirmação: 12,4 s, dos quais até 10 s são o ciclo do monitor.

**Entrega Codex → Claude ocioso pelo canal:**

| Horário UTC | Evento |
| --- | --- |
| 11:15:17.914 | Sinal `task_notice` (origem `codex`, destino `claude`) emitido pelo Arquiteto de Execução no terminal, no lugar do Master |
| 11:15:21.934 | Canal registrou a entrega e enviou o evento à sessão de terminal em repouso |
| 11:15:27.553 | A sessão chamou `channel_ack` e o sinal ficou `acked` |

Nenhum prompt foi digitado entre a emissão e a confirmação. É a primeira evidência de entrega espontânea do Hub a uma sessão ociosa do Claude Code: 4,0 s até o envio e 9,6 s até a confirmação.

**Preservação.** SHA-256 do registro da tarefa igual antes, depois do retorno e depois do aviso inverso (`7c2b5aeb…51ebb8`). Estado `dispatched`, sem aprovação, reserva, recibo ou novo despacho.

**Limites desta prova:**

1. Entrega espontânea comprovada só no terminal interativo com a opção de canal de desenvolvimento. O painel da extensão do VS Code não foi testado.
2. O aviso móvel foi suprimido por terminal ativo; a chegada do aviso ao Android permanece provada só pela terceira prova deste lote.
3. O `task_notice` foi emitido pelo terminal, não pelo Codex nativo: a sessão do Master ainda enxerga a lista antiga de ferramentas e precisa de sessão nova.
4. A entrega ao Codex foi numa conversa de teste dedicada. A conversa de trabalho do Master não foi retomada, e não foi conferido se o turno externo aparece no painel do VS Code.
5. Segunda resposta com o mesmo código e sinal sem desafio foram exercitados na integração em fila temporária e na suíte, não na fila do piloto.
6. A identidade do humano vem da sessão autenticada do Remote Control. O hook tira o modelo do caminho de confiança do texto, mas um processo local com acesso à fila ainda consegue responder ao desafio.
7. Monitor e canal são processos temporários, iniciados à mão. Nenhum serviço foi instalado.

### Situação do 108C

| Objetivo do Master | Situação |
| --- | --- |
| 1. Monitoramento proativo do Hub | atendido como processo temporário (teto de 15 minutos) |
| 2. Comunicação bidirecional entre agentes | atendido, com códigos fechados por sentido |
| 3. Integração Claude Code Channels | atendido no terminal; painel do VS Code não testado |
| 4. Retomada de conversas pelo Codex App Server | atendido em conversa de teste; visibilidade no VS Code não conferida |
| 5. Prova real Android → Claude → Hub → Codex | atendido, com a ressalva do aviso suprimido |
| 6. Recuperação de falhas e prevenção de ciclos | atendido na suíte e nas integrações; trava órfã exige inspeção ou opção explícita |

Suíte final do Hub: 87 aprovações, 0 falhas. Arquivos do 108C, todos sem commit: em `mcp-hub/`, `src/tools/signals.ts`, `src/tools/challenges.ts`, `src/challengeHook.ts`, `src/channel.ts`, `src/codexBridge.ts`, `src/hubMonitor.ts`, `src/server.ts`, `dist/`, seis arquivos de teste novos, `test/fakeAppServer.cjs`, `test/skillFeedback.test.cjs` e `README.md`; fora dele, `.mcp.json`, `.claude/settings.local.json` (ignorado pelo git), `memory/human-requests/req-106.md`, este lote e `memory/validation/VALIDATION-CHECKLIST.md`. Na fila isolada surgiram `challenges/`, `deliveries/`, `turns/` e `monitor/`.

Pendências para o Master e o humano:

- Revisar a redação do adendo 108C e o desvio do hook para `settings.local.json`.
- Decidir se `emit_signal` com `mobile_reply` deve deixar de ser ferramenta do modelo, já que o monitor só aceita sinal de desafio respondido.
- Decidir o destino do hook e do servidor de canal depois do piloto (hoje ficam ativos em toda sessão do Claude Code aberta na matriz).
- Sessão nova do Codex para carregar as 12 ferramentas e emitir `task_notice` de forma nativa.
- Conferência visual, pelo humano, da conversa de teste no painel do Codex.
- `crossSessionInbound` inválido em `.claude/settings.json`: aviso pré-existente, não alterado.
- Instabilidade pré-existente do teste de concorrência do `taskQueue` no Windows.
- Homologação: somente o Engenheiro Chefe. Lote em `in-progress`.

## Parecer do Arquiteto Master — 13/12/2026

Recomendo homologar com ressalvas o piloto supervisionado em terminal e conversa dedicada. Esta revisão substitui a lista de decisões pendentes acima. Somente Otávio homologa.

Conferi o desafio respondido, os dois sinais confirmados na fila isolada, o SHA-256 original da tarefa e a consulta MCP da tentativa 1 (dispatched, zero recibos). TypeScript sem emissão e 87/87 testes passaram. Servidor novo com 12 ferramentas, sessão atual com 9. A origem Android vem do relato da prova. O hook recebe o texto e não autentica dispositivo ou pessoa. O aviso de volta partiu do terminal do operacional. O tempo de cerca de 4 s mede o envio pelo canal e o de 9,6 s a confirmação. O push foi observado em rodada anterior. Não há comprovação de emissão nativa pelo Master, painel do VS Code ou serviço contínuo.

### Decisões

1. Aceito o adendo e o uso local de settings.local.json em D2. Manter somente durante o piloto. Ao encerrar, o operacional deve desativar apenas o hook e o registro do canal do piloto, preservando o Hub, demais configurações e evidências. Confirmar com Otávio antes de retirar entradas. Nenhuma configuração alterada nesta revisão.
2. Antes de uso recorrente, reservar mobile_reply ao hook e a confirmação com receiver codex à ponte. Restringir o contrato público e o tratamento da chamada no servidor. Hoje open_challenge devolve o nonce, emit_signal permite ocupar essa chave e ack_signal aceita o destinatário declarado. Isso pode bloquear ou antecipar confirmações. O monitor exige desafio respondido. Testar recusa pela API pública, sucesso pelo hook e preservação de task_notice. ACK nunca autoriza execução.
3. Se for desejada a prova nativa, usar sessão nova com 12 ferramentas, canal temporário ativo e um único task_notice com nonce novo para a tarefa existente. Medir o envio e a confirmação sem redisparar a tarefa. Painéis do VS Code ficam como observação separada. Não usar a conversa de trabalho do Master como destino.
4. Tratar o aviso crossSessionInbound e a intermitência de concorrência em acompanhamento separado. A rodada desta revisão passou. Preservar as mudanças alheias em mcp_server.py. Sem novo despacho, alteração de runtime, commit, push ou deploy.

## Prova complementar de disparo nativo — tentativa de 13/12/2026 (Arquiteto de Execução, Claude Code no VS Code)

**Resultado: não executada. Nenhum `task_notice` emitido, nenhum nonce novo criado.** Entrada manual, por bloco colado pelo humano, às 11h33 UTC.

- **12 ferramentas: confirmadas no build, ausentes nesta sessão.** Um processo novo de `mcp-hub/dist/index.js` (build de 13/12 às 07h55min47s de Brasília), em fila temporária vazia, respondeu a `tools/list` com 12 nomes: `c2f_run_command`, `dispatch_task`, `report_completion`, `log_session_event`, `submit_skill_feedback`, `list_skill_feedback`, `approve_task`, `claim_task`, `query_tasks`, `emit_signal`, `ack_signal`, `open_challenge`. Três buscas no catálogo da sessão devolveram "No matching deferred tools found": a conversa foi aberta com `conn2flow` como pasta principal, cujo `.mcp.json` só declara `chrome-devtools`. Mesma causa da segunda prova.
- **Canal temporário: inativo.** `conn2flow-channel` segue declarado no `.mcp.json` da matriz, mas às 11h35 UTC não havia processo de `channel.js` nem sessão do Claude Code com a opção de canal de desenvolvimento. Sem receptor, um sinal ficaria `emitted` até expirar.
- **Emissão: não feita.** Emitir pelo terminal repetiria o limite 3 da C6 e não é disparo nativo.
- **Preservação.** Tarefa `task-1797154420462-74c21840401e` com SHA-256 `7c2b5aeb…51ebb8`, igual ao da C6. Fila com os mesmos três sinais, todos `acked`. Sem despacho, aprovação, reserva, conclusão, alteração de configuração ou serviço.

Condições para repetir, a cargo do humano: (1) terminal do Claude Code na matriz com `--dangerously-load-development-channels server:conn2flow-channel`, deixado em repouso; (2) emissor em sessão nova cuja pasta principal seja a matriz, com as 12 ferramentas carregadas, de preferência o Codex, já que `task_notice` é o código do sentido Codex → Claude.

## Homologação humana

Otávio homologou a REQ-106 / BATCH-108 em 13/12/2026 e acompanhará falhas no uso cotidiano. A entrega espontânea foi demonstrada no terminal. A emissão nativa pelo Master e a entrega no painel da extensão continuam sem comprovação.
