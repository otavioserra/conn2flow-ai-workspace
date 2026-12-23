---
id: "BATCH-133"
title: "Hub local e avisos de operação Git"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Avisar sessões da mesma raiz antes de uma operação Git e acompanhar respostas por sessão."
summary_medium: "Avisar sessões da mesma raiz antes de uma operação Git e acompanhar respostas por sessão.\nProtótipo implementado e desligado por padrão. Parecer desfavorável na rodada 1, corrigido. Favorável com ressalvas na rodada 2."
request: "REQ-131"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "autonomo_monitorado"
---

# BATCH-133 · Hub local e avisos de operação Git

[REQ-131](../../human-requests/coordenacao-mcp/req-131.md). Implementação: C (Opus 5.6 Medium). Revisão independente: D, desfavorável na rodada 1, favorável com ressalvas na rodada 2.

- [x] Confirmar atribuição e base.
- [x] Registrar provas e limitações.
- [x] Revisão independente por D: rodada 1 desfavorável, rodada 2 favorável com ressalvas.
- [ ] Homologação humana pelo uso. Só Otávio homologa.

## Rodada 1 · C · 23/12/2026

### Base e método

Base: main em `1e70554ef63e1a3958ba033bf24a06b0404dc36e`, publicada na Fase 0. Desenho aprovado pelo Arquiteto de Execução antes do código.
Implementação e provas feitas primeiro em cópia isolada e depois aplicadas. `src`, `test` e `dist` ficaram idênticos à cópia testada.
Nenhuma configuração do operador foi alterada.

### O que mudou

- [gitRoot.ts](../../../mcp-hub/src/tools/gitRoot.ts) (novo): raiz compartilhada, árvore, branch e HEAD por leitura de arquivos, sem executar Git.
- [gitNotices.ts](../../../mcp-hub/src/tools/gitNotices.ts) (novo): presença, avisos, estados, armazenamento e as seis ferramentas `git_notice_*`.
- [server.ts](../../../mcp-hub/src/server.ts) e [index.ts](../../../mcp-hub/src/index.ts): opção desligada por padrão, ligada por `C2F_HUB_GIT_NOTICE_DIR`.
- [gitNotices.test.cjs](../../../mcp-hub/test/gitNotices.test.cjs) (novo, 33 testes), `mcp-hub/dist/` recompilado e seção no [README](../../../mcp-hub/README.md).

### Contrato usado

- O Hub não tinha registro de sessões. `log_session_event` é uma timeline por lote com autoria declarada, a fila e os sinais são presos a tarefas.
  Só a trava entre processos (`sessionLock.ts`) foi reaproveitada, sem alteração.
- `dispatch_task`, `task_notice`, `mobile_reply` e seus testes não foram tocados. A lista padrão continua com as 12 ferramentas, na mesma ordem.
- Contrato completo no README do Hub. Estados: `announced`, `started`, `concluded`, `cancelled`.

### Decisões do Arquiteto de Execução

1. Sessão expirada pode receber baixa com referência REQ, BATCH, REP ou REV, conferida só no formato e registrada como ato de quem pediu. Se a última
   resposta ao aviso foi `busy`, a baixa é recusada nele; no aviso seguinte a sessão aparece como expirada e antes ocupada. Sessão ativa nunca recebe baixa.
2. Um escritor por raiz inteira, incluindo todas as worktrees.
3. Referência manual aceita sem destinatário ou com sessão sem suporte. O retorno distingue `confirmed` de `manual` e lista baixas e sessões sem suporte.
4. Presença de 900 s por padrão e 3600 s no máximo.

### Provas por item do aceite

Pastas e repositórios descartáveis. Processos stdio reais onde indicado.

| Aceite | Prova |
|---|---|
| Dois clientes da raiz recebem o aviso; terceiro isolado | Quatro processos stdio, duas worktrees da mesma raiz e um projeto diferente, que não vê nem consulta o aviso |
| Consulta posterior | Hubs reiniciados leem `delivered`, respostas e desfecho com a mesma credencial |
| Deduplicação | Mesma abertura em três processos cria um evento; repetir abertura, resposta ou etapa não muda nada |
| Conflito entre dois autores | Dois processos, 12 rodadas, sempre um vencedor e um `operation_conflict` |
| Sessão expirada | Bloqueia mesmo se estava pronta; ao voltar precisa responder de novo; baixa só com referência |
| Sem entrega presumida | Abrir deixa `pending`; sem cliente, `begin` só inicia com referência manual e base `manual` |
| Sem resposta, ocupada ou base mudada impedem prontidão | Cada caso bloqueia o `begin`, com o caso positivo ao lado; HEAD ou branch mudados depois do `ready` cancelam por `base_changed` |
| Aviso não aprova tarefa nem executa Git | Toda resposta traz `authorizesGit` e `approvesTask` falsos; os módulos novos não importam processo nem rede |
| Canais reservados preservados | Suíte anterior inteira verde, sem editar teste existente |
| Build e testes sem serviços reais | `npm test` verde; `mcp-hub/tasks`, `mcp-hub/completions` e a fila isolada do operador com os mesmos arquivos, hashes e datas antes e depois |

Casos adversos também cobertos: entrada tardia em corrida com `begin`, primeiro uso simultâneo por seis processos, morte do processo com a trava,
trava perdida durante a gravação, `EPERM` passageiro e persistente, disco cheio, JSON corrompido, `hub.json` ausente, junção no lugar de pasta, relógio nos dois
sentidos, resposta com credencial de terceiro e campos com caminho, token ou texto, recusados sem repetir o valor.

### Números

| Suíte do mcp-hub | Testes | Aprovados | Falhas | Pulados |
|---|---|---|---|---|
| Antes | 155 | 152 | 0 | 3 |
| Depois | 188 | 185 | 0 | 3 |

Os três pulados são os de `boardQuery.realCli`, opcionais. Windows, Node 24.21.0.

Mutações: 52 regras alteradas, uma por vez. Na primeira rodada, 51 foram detectadas. A sobrevivente tratava como `confirmed` um início em que
ninguém respondeu; um teste novo cobriu o caso, e ela passou a ser detectada. As outras 51 não foram repetidas depois desse teste.

### Limitações

- Não testado em Linux, UNC, unidade mapeada nem com a pasta de avisos dentro do OneDrive. A CI atual cobre Python, não esta suíte.
- O Hub não detém um Git em execução, não identifica quem moveu o HEAD e não confirma o hash remoto.
- A credencial evita atribuição errada; não protege contra processo local com acesso à pasta, e aparece na transcrição do cliente que fez `join`.
- Avisos encerrados não têm retenção automática e são relidos a cada chamada.
- Se o processo morrer com a trava, `state.lock` guarda pid e nome da máquina até a próxima chamada recuperá-la.
- Se a trava não puder ser removida, a mensagem no stderr cita `memory/sessions/`, porque `sessionLock.ts` não foi alterado.

### Superfícies que ainda exigem aviso manual

Cliente sem o Hub ou sem a variável, sessão que não fez `join`, terminal humano, IDE, tarefa agendada, WSL ou contêiner, outro clone e outra máquina.
Não há notificação automática. O suporte de clientes reais será verificado na [REQ-132](../../human-requests/coordenacao-mcp/req-132.md).

### Decisões humanas fora do lote

1. Ativar `C2F_HUB_GIT_NOTICE_DIR` na configuração do operador.
2. Trocar a regra "até prova do MCP, coordenar manualmente" do [WORKFLOW](../../process/01-WORKFLOW.md). Até lá, o procedimento manual segue valendo.

O protótipo desligado não exigiu mudança normativa.

## Parecer independente da rodada 1 · D · 23/12/2026

**Desfavorável**, por A1. D também executou a suíte da rodada 1 em Linux (Node 26.5.1, contêiner sem rede): 188 testes, 185 aprovados, 3 pulados.

| Achado | Resumo |
|---|---|
| A1, alta, impede | A baixa só valia no aviso em que foi dada. No seguinte, o `begin` saía `confirmed` sem citá-la |
| A2 | Destinatário com registro apagado não era percebido, mesmo tendo respondido `busy` |
| A3 | `begin` repetido devolvia `started: true` sem reler a árvore |
| A4 | Processo congelado entre a conferência da trava e o rename podia cobrir a mudança do novo dono ou deixar dois avisos abertos |
| A5 | O mesmo repositório aberto por caminho local e por UNC virava duas raízes |
| M1 | `leave` do autor com o aviso iniciado ilegível travava a raiz |
| M2 | O custo cresce com os avisos encerrados |
| M3 | Sessão ocupada que saía por `leave` sumia, com base `confirmed` |
| M4 | O stderr mostra PID e nome da máquina ao recuperar trava órfã |
| M5 | Suíte da rodada 1 executada em Linux |

## Rodada 2 · C · 23/12/2026

### Correções

Código em [gitNotices.ts](../../../mcp-hub/src/tools/gitNotices.ts) e [gitRoot.ts](../../../mcp-hub/src/tools/gitRoot.ts).

| Achado | Correção | Prova |
|---|---|---|
| A1 | Baixas ainda não absorvidas são calculadas a partir dos registros e entram em todo aviso seguinte, com a última resposta e `interruptedOperation`. Só um aviso concluído cujo `begin` as listou as absorve | Baixa de ocupada seguida de `cancel` antes e depois do `begin`, `base_changed` e expiração do autor; baixa de autora de operação iniciada; conclusão que absorve |
| A2 | Todo ID citado em destinatários, entregas, respostas e baixas precisa ter registro. Falta na sequência de avisos também é `state_corrupt` | Apagados, um a um: sessão que respondeu, só consultou ou nunca consultou, aviso aberto e aviso antigo |
| A3 | `begin` repetido relê a árvore. Base igual: `idempotent: true` e `newStart: false`. Base movida: `base_changed_after_begin`. O aviso continua iniciado | HEAD movido, branch trocada, outra raiz, outra worktree e caminho inválido |
| A4 | A posse é reconferida após o rename (`write_uncertain`), e um `begin` incerto é cancelado (`lock_lost`). `begin` recusa com mais de um aviso aberto | Trava tomada no meio da gravação de `begin`, resposta e consulta; dois avisos abertos |
| A5 | Rede do Windows recusada com `unsupported_path`, também em `.git`, `commondir`, unidade mapeada e pasta de avisos | UNC em cinco grafias; unidade mapeada por dublê |
| M1 | `leave` exige registros íntegros | Aviso iniciado vazio e truncado; depois de restaurado, o autor conclui |
| M3 | Decisão do Arquiteto: quem sai sem estar pronto não bloqueia, mas a base passa a `manual` e a última resposta aparece | Saída sem resposta, só ciente e ocupada |
| M2, M4 | Documentados no README do Hub | Medições de D |

### Outros fatos que se perdiam entre avisos

Encontrados por C ao procurar sequências parecidas com A1 e corrigidos com a mesma regra:

1. Sessão que saiu sem estar pronta sumia no aviso seguinte, inclusive a que respondeu `busy`, teve o aviso cancelado e só depois saiu.
2. Sessão sem suporte citada num aviso sumia se o autor o cancelasse e reabrisse sem citá-la.
3. A "última resposta" era escolhida pelo horário, e errava com relógio parado ou atrasado. Agora segue o número de ordem do aviso.
4. Um aviso aberto apagado da pasta liberava a raiz. Agora cada sessão guarda o maior número que viu.

### Mudanças de contrato

- Novos erros: `unsupported_path`, `base_changed_after_begin`, `write_uncertain`. Novo motivo de cancelamento: `lock_lost`.
- `begin` traz `newStart`. `readiness.left` passou de lista de IDs a `{ sessionId, lastResponse, settled }`. `readiness.retired` ganhou `eventId`, `lastResponse`
  e `interruptedOperation`. O aviso mostra `left`.
- Os registros ganharam `seq`, `seenSeq` e `leftDuring`. Não há migração: o protótipo nunca foi ativado.

### Números

| Suíte do mcp-hub | Testes | Aprovados | Falhas | Pulados |
|---|---|---|---|---|
| Antes do lote | 155 | 152 | 0 | 3 |
| Rodada 1 | 188 | 185 | 0 | 3 |
| Rodada 2, Windows (Node 24.21.0) | 202 | 199 | 0 | 3 |
| Rodada 2, Linux (Node 26.5.1, contêiner sem rede) | 202 | 197 | 0 | 5 |

Os dois pulados a mais no Linux são os testes de caminho de rede do Windows.

Mutações: 86, todas detectadas e todas repetidas com os testes finais. Numa passada anterior, com 84, duas sobreviveram: destinatário que nunca consultou o aviso e
pasta de avisos em rede. Os testes que faltavam foram acrescentados.

Os roteiros de D foram repetidos na versão nova. As sequências de A1 saem com base `manual` e a baixa listada, e os demais achados bloqueiam. Resta uma falha em
`aceite.cjs`, igual na versão da rodada 1: o roteiro procura o nome do operador e o encontra num exemplo antigo da descrição de `approve_task`, fora deste lote.

### Limitações que mudaram

- Linux deixou de ser pendência no contêiner testado. WSL com a pasta de avisos no disco do Windows não foi testado. Unidade mapeada só foi provada com dublê.
- Permanece uma janela em A4: um processo congelado por mais de 3 s entre a conferência e o rename ainda pode cobrir uma mudança do novo dono. Ele recebe
  `write_uncertain`, mas o conteúdo coberto não volta.
- Se o último aviso for apagado da pasta antes de qualquer outra chamada na raiz, a falta não é percebida. O mesmo vale para uma sessão que nenhum aviso cita.
- Apagar avisos encerrados avulsos bloqueia a raiz. Uma retenção futura precisa ser desenhada junto com a absorção dos fatos.
- O autor que cancela a própria operação depois do `begin` não deixa marca no aviso seguinte. O cancelamento e o HEAD observado ficam no aviso encerrado.

## Parecer independente da rodada 2 · D · 23/12/2026

**Favorável com ressalvas.** Registro feito por E na [REQ-132](../../human-requests/coordenacao-mcp/req-132.md), a partir do resumo transmitido pelo Arquiteto de Execução. O Hub não mudou depois do parecer.

| Ressalva | Resumo | Tratamento |
|---|---|---|
| N1 | Quem sai após o cancelamento, sem ter respondido `busy`, não conta no aviso seguinte | Aceita pelo Arquiteto de Execução e documentada |
| N2 | Worktree do autor removida depois do `begin`: sem saída imediata, só com a presença expirada e a baixa por outra sessão | Documentada e reencenada no [BATCH-134](batch-134.md) |
| N3 | `state_corrupt` só se resolve restaurando o arquivo. O Hub não oferece saída | Documentada |
| N4 | Se o processo morre entre o `write_uncertain` e a reversão do início, o aviso fica `started`, e repetir `begin` devolve `started: true` com `newStart: false`. Por isso, agir só com `newStart: true`. Deduzido do código por D, não reproduzido | Documentada e aplicada no consumidor do [BATCH-134](batch-134.md) |
| A4, residual | Um aviso `started` pode voltar a `announced` se um processo congelar mais de 3 s ao gravar | Documentada |

## Fechamento · 23/12/2026

Publicado em `origin/main` no commit `302baec6c290a7dc83e9e0b7b66c98246c13c714`, sem push forçado. O README do Hub nesse commit também traz texto da [REQ-132](../../human-requests/coordenacao-mcp/req-132.md).
A CI do repositório não roda a suíte do `mcp-hub`: a prova é local, em Windows e Linux. Homologação humana pendente pelo uso.
