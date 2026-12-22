---
id: "BATCH-109"
title: "Comunicação supervisionada e confirmação de leitura pelo Hub"
status: "HOMOLOGATED"
req: "REQ-107"
date: "2026-12-13"
author: "architect"
target_repo: "conn2flow-ai-workspace"
topology: "dupla"
autonomy: "supervisionado"
category: "B"
summary_short: "Sinais reservados fora da API pública e chave do desafio móvel protegida contra task_notice; suíte 99/99 e recibo MCP preservado."
summary_medium: "O piloto anterior foi homologado por Otávio. A entrega em repouso foi observada no terminal.\nRodada 2 corrigiu a colisão entre aviso e desafio móvel e recebeu parecer favorável do Master. Homologado por Otávio em 13/12/2026."
---

# BATCH-109 — [REQ-107](../human-requests/req-107.md)

Plano aprovado para execução supervisionada. Seguir a Live Todo da requisição. A fila isolada estava vazia para esta chave antes do despacho. Rodada 1 concluída. Correção solicitada pelo Master ao final deste registro.

## Despacho supervisionado em 13/12/2026

O Master registrou a tarefa task-1797162065632-b4bc889561bc via dispatch_task. A leitura por query_tasks confirmou uma única entrada em dispatched na tentativa 1. O início pelo Opus depende do aceite de Otávio. Não repetir o despacho.

## Início manual e aceite — 13/12/2026 (Executor Opus 5.5)

- **Modo de início**: manual. Otávio colou o bloco de ativação na sessão Claude Code com o aceite explícito "Autorizo a execução deste lote". O Hub não estava carregado como ferramenta nesta sessão; a retomada foi pelo terminal na matriz, carregando `mcp-hub/dist/server.js` com `C2F_HUB_QUEUE_DIR` apontando para a fila isolada `memory/raw/active/batch-107-hub-queue`.
- **Consulta manual** (`query_tasks`, projeto/REQ/lote): uma única entrada, `task-1797162065632-b4bc889561bc`, chave `conn2flow-ai-workspace__REQ-107__BATCH-109__a1`, `dispatched`, sem recibos. Nenhum redespacho.
- **Aceite humano registrado**: `approve_task` às 11:46:20.721Z (`approved_by: otavio`, nota de início manual). **Reserva**: `claim_task` uma vez às 11:46:20.783Z (`claude-code-opus-5.5-executor`). O token de reserva não foi exibido; ficou apenas em arquivo temporário da sessão.
- **Evento espontâneo**: nenhum. Nenhum sinal `task_notice` nem evento de canal iniciou esta execução. O recibo sai por `report_completion` com a mesma correlação ao final.

## Implementação — Rodada 1 (Executor Opus 5.5, categoria B, sem deploy)

**Diagnóstico.** As funções internas `emitSignal`/`ackSignal` (`mcp-hub/src/tools/signals.ts`) atendem os dois sentidos. O `server.ts` as expunha sem filtro: `emit_signal` com `code: mobile_reply` (alvo `codex`, padrão) e `ack_signal` com `receiver: codex` eram públicos. Quem soubesse o `nonce` de um desafio aberto (devolvido por `open_challenge`) podia emitir o `mobile_reply` sem o código do humano ou confirmar no lugar da ponte. O canal (`channel.ts`) só expõe `channel_ack` como `claude`, e `tools/mdd-client/.../mcp_server.py` não expõe sinais: nenhum dos dois foi tocado.

**Alterações.**
- `mcp-hub/src/tools/publicSignals.ts` (novo): guarda puro, sem E/S. `assertPublicEmit` aceita só `target: claude` + `code: task_notice`. `assertPublicAck` aceita só `receiver: claude`. Ambos recusam campos fora do esquema, como `origin`, `role` ou `hook`. `publicEmitSignal`/`publicAckSignal` validam antes de resolver a fila e só então delegam às funções internas.
- `mcp-hub/src/server.ts`: esquema público de `emit_signal` com `code` `['task_notice']` e `target` `['claude']` obrigatório. `ack_signal` aceita `receiver` `['claude']`. As descrições citam a reserva, e o roteamento passa pelo guarda. Hook (`answerChallenge` → `emitSignal`), ponte e receptor (`ackSignal` com `codex`) continuam nas funções internas, sem mudança.
- `mcp-hub/test/publicSignals.test.cjs` (novo, 7 testes, fila descartável em `os.tmpdir()` e App Server falso). `signals.test.cjs` e `signalsBidirectional.test.cjs` ajustados ao esquema público restrito. Os casos internos dos dois sentidos continuam cobertos.
- `mcp-hub/README.md`: tabela de direitos reservados, limite conhecido e o fluxo de início manual com o terminal. O canal está documentado como opcional.
- `mcp-hub/dist/`: recompilado por `npm run build`.

**Provas (`publicSignals.test.cjs`).**
1. O esquema público não tem campo de origem ou papel. `answer_challenge` e `read_signal` continuam fora da lista.
2. Sem `C2F_HUB_QUEUE_DIR`, a chamada reservada devolve "Reserved signal/acknowledgement", e não erro de fila. Isso prova que a recusa vem antes de resolver o diretório.
3. Sete variantes públicas com o `nonce` válido de um desafio aberto foram recusadas: `mobile_reply` sem alvo ou com alvo `codex` ou `claude`, `task_notice` para `codex`, `origin: hook` e `role: hook`. O instantâneo SHA-256 de toda a fila ficou idêntico, sem `signals/` nem trava. Em seguida o hook com `OK <código>` emitiu com o MESMO `nonce`, porque a chave não foi ocupada.
4. O ACK público `receiver: codex` foi recusado com o `nonce` real do sinal, inclusive com `origin: bridge`. O sinal continuou `emitted`, byte a byte. Depois a ponte real (`runBridge` com App Server falso) chegou a `acked` com um `turn/start`. A segunda execução deu `duplicate`. A segunda resposta ao desafio não gerou outro sinal.
5. `task_notice` e confirmação do Claude seguem públicos e idempotentes. O `task_notice` com `reply_to` do `mobile_reply` do hook gerou `hop` 1, e uma segunda resposta foi recusada.
6. Expiração: o `task_notice` de 1 s vencido foi recusado no ACK e gravado como `expired`. O `mobile_reply` vencido levou a ponte a `expired`, sem `turn/start`. A repetição da emissão não renovou o prazo.
7. Recuperação: o hook caiu depois de emitir, com o desafio ainda `pending`. Enquanto isso as vias públicas seguiram recusadas. A resposta certa seguinte concluiu com o mesmo `createdAt`/`expiresAt`, um único arquivo de sinal.
- Em todos os casos a tarefa ficou `dispatched`, sem aprovação, reserva ou recibo, e o hash do registro não mudou.

**Build e suíte (Node v24.21.0, `mcp-hub`).** `npm run build` sem erros. `npm test` três vezes seguidas: 94/94 em cada rodada (6,90 s, 6,90 s e 6,85 s), 0 falhas e 0 intermitências. A suíte do 108C tinha 87 testes; os 7 novos fecham a conta. Nenhum diretório temporário `c2f-hub-109-*` restou. Na fila do piloto só mudou `tasks/conn2flow-ai-workspace__REQ-107__BATCH-109__a1.json`, pelas transições deste lote.

**Limitações observadas em uso.**
- O Hub não aparece como ferramenta nesta sessão do Claude Code aberta pela extensão. Retomada pelo terminal, conforme a REQ.
- O retorno de `claim_task` traz o token em `claim.token`, e não em `claim_token`. O primeiro script de terminal o ocultou sem gravá-lo. O token foi relido do registro local da tarefa direto para um arquivo temporário, sem exibição. O README agora avisa onde ele vem.
- A reserva protege o caminho MCP, que é o caminho do modelo. Um processo local com acesso à fila ainda pode chamar as funções internas. Esse limite vem do BATCH-108 e continua.
- A verificação de que existe desafio `answered` para o `nonce` fica no monitor (`hubMonitor.ts`), e não na ponte avulsa (`codexBridge.ts`). Com a reserva, um `mobile_reply` só nasce do hook, então isso não abre via pública.

**Recibo MCP.** `report_completion` (executor, `success`) gravou `rec_1797162627544_83046821cfbf` às 11:50:27.544Z, com a mesma correlação: tarefa `task-1797162065632-b4bc889561bc`, tentativa 1. A tarefa passou a `completed`, e o token temporário foi apagado.

**Parecer técnico ao Master (topologia dupla).** `ready-for-review`. O critério de restrição está atendido no esquema público e no tratamento efetivo, com prova de não mutação. O hook, a ponte, o `task_notice` e a confirmação do Claude seguem funcionando. Recomendo revisar se a ponte avulsa deve exigir desafio `answered`, como o monitor já faz, para ter defesa em profundidade. Isso fica como sugestão, fora do escopo. A homologação cabe a Otávio.

Fora do escopo e não feito: commit, push, deploy, serviço, aviso móvel, alteração de clientes ou da configuração do piloto, prova no painel do VS Code e emissão espontânea.

Relatório de fechamento: [REP-023](../reports/REP-023-batch109-hub-reserved-signals.md).

## Parecer do Arquiteto Master — 13/12/2026 — RECOMMEND-REVISION

Consulta nativa por query_tasks confirmou uma tarefa completed na tentativa 1 e um recibo success, rec_1797162627544_83046821cfbf. O início foi manual. O executor reportou build e 94/94 em três rodadas. Revisão estática do Master, sem nova execução de testes.

**Bloqueio de entrega móvel.** A restrição de tipo e destinatário funciona, porém a identidade do sinal ainda é compartilhada. Em mcp-hub/src/tools/publicSignals.ts, publicEmitSignal delega o aviso aceito sem verificar reserva de desafio. Em signals.ts (312–328), a chave combina tarefa e nonce e recusa conteúdo divergente. Em challenges.ts (365), o hook precisa da mesma chave para registrar a resposta. Um aviso comum que ocupe essa chave impede o retorno móvel. Isso não concede aprovação. A matriz de publicSignals.test.cjs (126–151) cobre formatos proibidos, sem cobrir a colisão com um aviso permitido.

**Decisões.** Corrigir no mesmo lote conforme o adendo da REQ-107. Preservar claim.token como saída e claim_token como entrada, sem duplicar o segredo. Avaliar a exigência de desafio respondido na ponte avulsa em etapa posterior, preservando a recuperação após interrupção. Sem homologação, redespacho ou alteração da fila pelo Master.

## Rodada 2 — correção da colisão aviso x desafio móvel (Executor Opus 5.5, 13/12/2026, categoria B, sem deploy)

**Escopo.** Adendo de revisão da REQ-107. Início manual por bloco colado de Otávio com autorização de continuação. A tarefa `completed` e o recibo `success` `rec_1797162627544_83046821cfbf` foram consultados por `query_tasks` (somente leitura, fila real) e preservados. Nada foi redisparado, aprovado, reservado ou concluído de novo.

**Causa.** O `mobile_reply` do hook usa a chave `signals/<taskKey>/<nonce do desafio>.json`. `emitSignal` aceitava um `task_notice` (formato público permitido) com esse mesmo `nonce`, e a emissão posterior do hook falhava por conteúdo divergente. O desafio ficava sem resposta móvel possível.

**Alterações.**
- `mcp-hub/src/tools/challengeNonces.ts` (novo): `isChallengeNonce(queueDir, taskKey, nonce)`, só leitura, sem dependência de `signals.ts`/`challenges.ts`. Qualquer status de desafio reserva o `nonce`.
- `mcp-hub/src/tools/signals.ts`: `emitSignal` recusa `task_notice` (alvo `claude`) com `nonce` reservado, com a mensagem `Reserved nonce`. A checagem roda antes de criar pastas, para que a recusa não deixe alteração persistente. Ela se repete sob a trava do sinal, a mesma que o hook usa. A regra vale para a via pública e para a interna.
- `mcp-hub/src/tools/challenges.ts`: `open_challenge` sorteia outro `nonce` se o valor já tiver sinal na tarefa (ordem inversa).
- `mcp-hub/src/tools/publicSignals.ts`: só o comentário da fronteira. `mcp-hub/README.md`: regra, compatibilidade e limite do registro anterior. `mcp-hub/dist/`: recompilado.
- `mcp-hub/test/noticeChallengeCollision.test.cjs` (novo, 5 testes, filas em `os.tmpdir()`, App Server falso).

**Provas.**
1. Regressão: `task_notice` permitido com o `nonce` do desafio (TTL 120, 300 e 1), pelo MCP e pela função interna, recusado. O instantâneo SHA-256 da fila ficou idêntico, sem `signals/`, e o desafio continuou `pending`. Depois o hook entregou o `mobile_reply` naquela chave e o desafio passou a `answered`. O segundo `OK` não gerou entrega. O aviso foi recusado de novo sem alteração. A ponte deu `acked`, depois `duplicate`, com um único `turn/start`.
2. Concorrência no processo: 6 rodadas com 8 emissores (MCP e interno) contra o hook, alternando quem parte primeiro. Todos foram recusados, e só o `mobile_reply` foi gravado, sem trava restante.
3. Concorrência entre processos: 4 processos Node com `publicEmitSignal` e o hook ao mesmo tempo, com o mesmo resultado.
4. Controle positivo: aviso com `nonce` próprio aceito durante o desafio pendente, com repetição idempotente e ACK `claude`. O hook não foi afetado. `reply_to` do `mobile_reply` resultou em `hop` 1. O mesmo valor de `nonce` em outra tarefa foi aceito.
5. Registros existentes: um aviso gravado antes da correção na chave do desafio continua listado e confirmável pelo Claude. A reemissão foi recusada sem alteração. O hook não sobrescreve o registro: o desafio fica `pending` (DEC-136).
6. Sem a correção (checagem desativada só no `dist/`, depois recompilado), 4 de 5 testes falham e o controle positivo passa.
- Em todos os casos a tarefa de teste ficou `dispatched`, sem aprovação, reserva ou recibo.

**Build e suíte (Node v24.21.0).** `npm run build` sem erros. `npm test` três vezes: 99/99 em cada rodada (6,88 s, 6,96 s e 6,85 s), 0 falhas e 0 intermitências (94 anteriores + 5 novos). Nenhum diretório temporário restou. Os hashes dos 13 arquivos da fila real ficaram idênticos antes e depois.

**Limitações.** Um aviso gravado antes da correção na chave de um desafio continua bloqueando a resposta móvel daquele desafio. Basta deixá-lo vencer e abrir outro. Não há registro assim na fila real. A exigência de desafio `answered` na ponte avulsa segue para etapa posterior, conforme o parecer.

**Parecer técnico ao Master.** `ready-for-review`. Os três itens do adendo foram atendidos. Fora do escopo e não feito: commit, push, deploy, alteração da fila real, dos clientes ou da configuração do piloto e aviso móvel pelo Hub. A homologação cabe a Otávio.

## Parecer final do Master — 13/12/2026 — RECOMMEND-APPROVAL

O adendo foi atendido. Este parecer substitui a recomendação de revisão da rodada 1. O lote permanece em ready-for-review até decisão de Otávio.

- Na revisão estática, confirmei em signals.ts a verificação da reserva antes de criar diretórios e dentro da trava do sinal. challengeNonces.ts delimita a reserva por tarefa. challenges.ts evita chaves de sinais já gravados ao abrir um desafio.
- Conferi os cenários de noticeChallengeCollision.test.cjs e as evidências do Executor. A regressão detectou o problema sem a correção, e a suíte passou 99/99 em três rodadas segundo o Executor. Não repeti testes.
- Consulta nativa do Master via query_tasks confirmou uma tarefa completed e um recibo success, rec_1797162627544_83046821cfbf, da rodada 1. A rodada 2 tem evidência documental separada. Sem redespacho.
- Limites de operação. Preservar colisões anteriores e aguardar expiração para abrir outro desafio. A reserva depende de registros legíveis. Em caso de erro de leitura, challengeNonces.ts pode ignorar a reserva. Recomendo avaliar recusa preventiva do aviso quando a leitura for inconclusiva.
- Governança. O Executor relatou ter solicitado notificação pelo app Claude apesar da restrição de aviso móvel da REQ-107. Entrega não confirmada. Não repetir sem autorização de Otávio. Esse pedido não comprova entrega pelo Hub.

## Decisão humana — 13/12/2026

Otávio autorizou avançar em 13/12/2026 após o parecer favorável. O Master registrou “Vamos avançar” como homologação do BATCH-109 e autorização para acionar o Opus no lote seguinte.
