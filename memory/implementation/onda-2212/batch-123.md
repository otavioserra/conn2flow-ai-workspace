---
id: "BATCH-123"
title: "Raiz das sessões do MCP Hub no Docker"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Resolver a raiz montada no Docker e preservar o comportamento local e o isolamento entre workspaces."
summary_medium: "Resolver a raiz montada no Docker e preservar o comportamento local e o isolamento entre workspaces.\nOnda conjunta de 22/12/2026 com revisão própria e relatório consolidado."
request: "REQ-121"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-123 · Raiz das sessões do MCP Hub no Docker

**Parecer do Master em 22/12.** Favorável ao comportamento testado. A imagem oficial e o Compose ativo seguem sem comprovação ponta a ponta. Manter abertos 121-9 a 121-11, caminhos de fila e recibos, EPERM e flow108c para lote do Hub. Recomendo ignorar somente travas temporárias identificadas após inventário de nomes, sem aplicar padrão amplo aos satélites. Preservar logs das tentativas. Homologação pendente.

[REQ-121](../../human-requests/onda-2212/req-121.md) · [Guia](../../human-requests/onda-2212/README.md). Aprovação: Otávio aprovou expressamente REQ-120, REQ-121 e REQ-122 no chat em 22/12/2026, com execução integral em onda única (implementação, testes, compilações locais, revisões e correções internas), sem commit, push, deploy, publicação, distribuição, instalação global ou escrita em satélites; homologação exclusivamente humana.

- [x] Registrar autorização, preflight, território, responsável e estado inicial.
- [x] Provar o comportamento anterior em ambiente isolado e cumprir os critérios da REQ.
- [x] Registrar comandos, resultados, limites e revisão independente.
- [x] Revalidar após correções e integrar o parecer no relatório ao Master.

## Onda 0 · registro inicial · 22/12/2026

- Responsável: B · Opus 5.6 Medium (solicitado). Território: `mcp-hub/` e este lote. Registro feito pelo executor C (Sonnet 5.6), sem delegação.
- Metadados: `mdd meta set` com REQ-121 em APPROVED e BATCH-123 em IN-PROGRESS, código 0.
- Preflight: `mdd req preflight memory/human-requests/onda-2212/req-121.md --path .`, código 0; found 9, erros 0, avisos 0, falhas de leitura 0.
- Conferência manual de caminhos: `Dockerfile`, `docker-compose.yml`, `logSessionEvent.ts`, `server.ts` e `test/flow108c.test.cjs` (citado sem caminho) existem.
- Estado inicial: `main`, HEAD `b33b93d`, stage vazio, 1047 entradas no `git status -uall` (311 M, 15 D, 721 não rastreadas), anteriores a esta onda. `logSessionEvent.ts` e `server.ts` já vinham modificados; `mcp-hub/` tinha 15 modificados e 49 não rastreados; `Dockerfile` e `docker-compose.yml` limpos.
- Fotografia anterior às escritas, fora do repositório: `C:\Users\otavi\AppData\Local\Temp\claude\s\512282548417\scratchpad\baseline` (referência do "antes"; o HEAD não serve).
- Concorrência: nenhum arquivo das três frentes com mtime nos 90 minutos anteriores a 05:03 de 22/12 e nenhuma atribuição duplicada em CURRENT ou BATCH-INDEX. Isso não exclui agente ocioso.

## Rodada 1 · implementação · 22/12/2026

**Comportamento**

| Situação | Antes | Depois |
| --- | --- | --- |
| Local, sem variável | grava no workspace que contém o Hub | igual |
| Imagem com o Compose | raiz `/`, erro de inicialização, nada gravado | grava em `/workspace/conn2flow-ai-workspace/memory/sessions/` |
| Imagem sem variável | erro que não indicava a causa | erro que indica `C2F_HUB_WORKSPACE_ROOT` |
| Variável vazia, relativa, inexistente, raiz do sistema, arquivo, link, sem `memory/` ou só com `sdd/` | variável não existia | erro com variável, valor e motivo; nada gravado, sem troca de raiz |
| Gravações simultâneas em disco Windows montado (9p) | eventos perdidos com resposta OK | todos gravados |

**Decisões**

- Variável nova `C2F_HUB_WORKSPACE_ROOT`, no padrão `C2F_HUB_*` das configurações do processo do Hub, definida no Compose. `MDD_MATRIX` não foi reutilizada: ela escolhe a matriz de skills do `mdd`, trata vazio como ausente, aceita caminho relativo e, herdada do ambiente, desviaria as sessões de outro workspace.
- Precedência: raiz interna (testes), variável, workspace que contém o Hub. O esquema público não mudou; raiz enviada pelo agente nos argumentos é ignorada.
- Link em qualquer trecho da raiz configurada é recusado. A raiz calculada e a interna continuam aceitando junção, como na REQ-115.
- Trava por sessão, `memory/sessions/<batch>-stream.lock`, criada e removida a cada evento. Segue a convenção da fila: trava abandonada é informada após 10 s, nunca removida. Foi acrescentada porque o Docker real mostrou perda de eventos. Vale também na execução local.

**Arquivos em `mcp-hub/`:** `src/tools/logSessionEvent.ts`, `src/server.ts` (só a descrição da tool), `docker-compose.yml`, `README.md`, `test/sessionTimeline.test.cjs` e, por `npm run build`, `dist/server.js`, `dist/tools/logSessionEvent.js` e `dist/tools/logSessionEvent.d.ts`. `Dockerfile` sem alteração.

**Verificações (Windows, Node 24.21.0; contêiner, Node 26.5.1)**

| Verificação | Resultado |
| --- | --- |
| Testes finais contra a baseline | 21 testes, 14 aprovados, 7 falhas |
| `node --test test/sessionTimeline.test.cjs` no compilado novo | 21/21 |
| O mesmo arquivo em Linux, no contêiner | 21/21, incluindo link simbólico real de arquivo |
| `npm test`, 3 execuções finais | 139 testes, 136 aprovados, 0 falhas, 3 pulados em cada |
| `dist` | idêntico à compilação do fonte |
| `docker compose config` | variável igual ao destino da montagem da matriz |

**Docker real descartável.** Imagem local `n8nio/n8n:2.37.10` só como ambiente Node, com `--pull never --network none --rm`, `dist` montado em `/app/dist` e dois workspaces temporários em `/workspace`. Contêineres, volumes, redes e imagens iguais antes e depois.

| Caso, por chamada MCP em stdio | Resultado |
| --- | --- |
| `dist` anterior, com a variável | erro de inicialização |
| Novo: sem variável, vazia, `/`, montagem ausente, montagem vazia | erro específico; sessão anterior intacta |
| Novo, com a variável | gravou na matriz; histórico CRLF preservado; `/workspace/conn2flow` intacto |

| Concorrência, eventos preservados | Antes | Depois |
| --- | --- | --- |
| Contêineres em `/mnt/c` (9p), 10 rodadas de 30 | 12 a 20 por rodada | 300/300 |
| Contêineres em ext4, 10 rodadas de 30 | 300/300 | 300/300 |
| Windows e contêiner juntos, rodadas de 48 | 32 a 39 por rodada, em 6 | 864/864, em 18 |

**Dados reais.** SHA-256 de `memory/sessions`, `tasks/`, `completions/` e da fila `batch-107-hub-queue`: 212 arquivos, só `completions/skills-audit.json` mudou. É o relatório da auditoria de skills, gravado às 05:08:45, fora das execuções da suíte; o código do Hub não o cita. Nenhuma `sdd/` nova.

**Pulos e intermitência.** Os 3 pulados são de `boardQuery.realCli` (dependem de `C2F_BOARD_REAL_CLI=1`), como antes. A falha intermitente de `flow108c` não apareceu em 4 suítes, o que não prova correção; o teste não foi alterado.

**Limites e pendências**

- A imagem do próprio `Dockerfile` não foi construída, porque o build usa rede, e o Compose real não foi iniciado. O teste usou outra imagem com a mesma disposição de pastas.
- `dispatch_task` e `report_completion` sem `C2F_HUB_QUEUE_DIR` usam a mesma raiz calculada: no contêiner, gravariam em `/tasks` e `/completions`, fora das montagens `/app/tasks` e `/app/completions`. Visto por leitura, não executado; fora desta REQ.
- Hubs abertos usam o código antigo até serem reiniciados e não respeitam a trava.
- O Hub não reconhece se um workspace válido é o projeto desejado. Troca maliciosa do caminho entre checagem e gravação continua sem cobertura.

**Aprendizados e sugestões para skills**

- `c2f-docker-environment` ou `c2f-shell-and-windows-traps`: em `/mnt/c` (9p), append simultâneo não é atômico e perde dados sem erro; criar arquivo que o Windows acaba de remover pode dar `ENOENT`. Usar criação exclusiva como trava e testar na montagem real, pois ext4 e NTFS não mostram o defeito.
- `c2f-shell-and-windows-traps`: `wsl comando sh -c '... $i ...'` expande `$i` antes do contêiner. Usar arquivo de script. No Git Bash, caminho `/mnt/c` para `wsl` exige `MSYS_NO_PATHCONV=1`.
- `project-validation`: resposta OK não prova gravação; em concorrência, contar os registros no destino.

Roteiros e saídas em `C:\Users\otavi\AppData\Local\Temp\claude\s\512282548417\scratchpad\frente-b` (temporário).

## Rodada 2 · trava da sessão · 22/12/2026

D aprovou a raiz e devolveu a trava com quatro achados. Esta rodada substitui a regra da rodada 1 de nunca remover trava abandonada.

| Achado | Rodada 1 | Rodada 2 |
| --- | --- | --- |
| 121-1 · trava órfã | bloqueava a sessão até remoção manual | recuperada em cerca de 3 s na própria chamada |
| 121-2 · troca da sessão ou da pasta por link durante a espera | gravava no arquivo alheio | checagem a cada tentativa e de novo com a trava obtida, antes de gravar; recusa |
| 121-3 · trava que é junção pendente | criava o alvo e removia o link | recusa sem criar nem remover; pasta também |
| 121-4 · liberação | removia qualquer trava e escondia falha | remove só a que tem seu token; falha vira `warning` na resposta e linha no stderr, com o evento gravado |

**Como a recuperação funciona** (`src/tools/sessionLock.ts`, novo)

- A trava guarda token, pid, host e horário, só para diagnóstico. Quem espera mede por quanto tempo viu a mesma trava inalterada (3 s), com relógio monotônico próprio. Horários do arquivo, do contêiner e do Windows não entram na decisão. Cada consulta soma no máximo 100 ms, para que um observador suspenso não conte o tempo parado.
- Só um processo recupera cada órfã: a permissão é um arquivo de criação exclusiva derivado da identidade dela. Ele confere a trava, renomeia, confere a peça renomeada e só então a apaga. Se for outra, devolve por hard link, sem sobrescrever.
- Se o recuperador morrer, outra permissão é tentada após mais 3 s. A espera total é de 15 s.
- O dono confere o token imediatamente antes de gravar. Se perdeu a trava enquanto estava suspenso, volta para a fila sem ter gravado.
- Alternativa sem trava: não adotada. O Node não oferece trava de arquivo do sistema, que seria liberada na morte do processo, e só o append perde eventos no 9p.

**Arquivos da rodada:** `src/tools/sessionLock.ts`, `src/tools/logSessionEvent.ts`, `test/sessionTimeline.test.cjs`, `README.md` e o `dist` correspondente (`sessionLock.js` e `sessionLock.d.ts` são novos).

**Verificações**

| Verificação | Rodada 1 | Rodada 2 |
| --- | --- | --- |
| Testes focados finais | 21/28; falham os 7 novos que cobrem os achados | 28/28 no Windows e no contêiner Linux |
| `npm test`, 3 execuções | 136 aprovados de 139 em cada | 146 testes, 3 pulados: uma execução com 143 aprovados e duas com 142 e 1 falha intermitente cada (abaixo) |
| Morte forçada no Windows, 60 rodadas | 50 sessões bloqueadas, 450 erros | 40 órfãs, todas recuperadas; 0 perdidos, 0 duplicados, 0 erros |
| Morte forçada em 9p, 60 rodadas | não medido | 57 órfãs, todas recuperadas; 0 perdidos, 0 duplicados, 0 erros |
| Morte forçada em ext4, 60 rodadas | não medido | 26 órfãs, todas recuperadas; 0 perdidos, 0 duplicados, 0 erros |
| Morte de 4 dos 5 recuperadores durante a tomada | não se aplica | 60 rodadas no Windows e 30 em 9p; 0 perdidos, 0 duplicados, nenhuma trava presa |
| Contêineres simultâneos, 9p e ext4 | 600/600 | 600/600 |
| Windows e contêiner na mesma sessão | 864/864 | 864/864 |
| Roteiros de D | 4 achados | `hub.cjs` com 0 falhas; `trava.cjs` sem reproduzir os achados; carga 400/400 |

- Perdidos e duplicados comparam os eventos confirmados na resposta com o arquivo. Um processo morto entre gravar e responder deixa o evento gravado sem confirmação (10 a 14 casos por série); repetir a chamada nesse caso duplicaria.
- A primeira versão desta rodada deixou 14 sobras `.old` em 9p: o nome novo pode responder `ENOENT` logo após o `rename`. Corrigido com nova leitura antes de concluir; a série final não deixou sobras.
- `dist` idêntico à compilação do fonte. Docker descartável repetido, sem mudança em contêineres, volumes, redes ou imagens.
- Dados reais: só `completions/skills-audit.json` mudou de novo; o Hub não grava esse arquivo.
- **Falhas intermitentes, fora de `log_session_event`.** `flow108c.test.cjs:81` e a reivindicação concorrente de `taskQueue.test.cjs` (`EPERM` do Windows ao renomear o registro; só um processo venceu). Os dois testes não carregam o código alterado e `taskQueue.js` é idêntico ao da baseline.

| Medição, com a máquina carregada por outros trabalhos | Baseline intacta | Atual |
| --- | --- | --- |
| Suítes com falha intermitente | 3 de 40 (2 `flow108c`, 1 `taskQueue`) | 3 de 15 (1 `flow108c`, 2 `taskQueue`) |
| Só o teste de `taskQueue` | 1 de 120 | 3 de 120 |

As falhas já existiam. A amostra não permite afirmar que a frequência é igual: os testes novos aumentam a carga da suíte. Nenhuma foi corrigida aqui.

**Limites**

- Se o dono for suspenso por mais de 3 s exatamente entre a última conferência e a gravação, ele grava sem a trava. Em NTFS e ext4 o append continua atômico; em 9p haveria risco se outro gravasse no mesmo instante. A mesma janela mínima vale para troca maliciosa por link.
- Morte durante uma recuperação pode deixar arquivos `<batch>-stream.lock.*` sem efeito (9 de 60 rodadas no Windows, 16 de 30 em 9p, com morte provocada nesse ponto).
- Chamadas simultâneas no mesmo processo podem gravar fora da ordem de chegada. O stdio atende uma por vez.
- Uma morte acrescenta cerca de 3 s à próxima chamada daquele lote.

**Fora do território, para decisão.** O `.gitignore` da raiz não cobre as travas. Sugestão: `memory/sessions/*.lock*`. Não alterado; satélites precisariam da mesma regra.

**Aprendizado.** No Windows, `rename` sobre arquivo que outro processo lê pode dar `EPERM`; a fila (`taskQueue.ts`) não repete a tentativa. Teste que espera uma condição precisa de limite: contra o código antigo, um laço sem limite travou a suíte. Prova de trava precisa de morte forçada, não só de concorrência.

## Rodada 3 · ressalvas de D sobre a trava · 22/12/2026

Parecer de D sobre a rodada 2, conforme repasse do Arquiteto de Execução: aprovada, com ressalvas baixas (121-5 a 121-8).

| Achado | Rodada 2 | Rodada 3 |
| --- | --- | --- |
| 121-5 · permissões de recuperação órfãs | cinco bloqueavam a sessão | a permissão inalterada por 3 s é sucedida pela de número seguinte; a chamada continua limitada a 15 s |
| 121-5 · permissão que é junção ou pasta | recusa sem orientação | recusa dizendo qual item remover |
| 121-6 · liberação com a trava presa | até 40 s | limite de 2 s, com `warning` |
| 121-7 · stderr após gravação que falhou | dizia que o evento foi gravado | diz que a tentativa não gravou |
| 121-8 · `sessions/` apagada durante a espera | `ENOENT` com caminho absoluto | erro claro, "Nothing was written", sem caminho da máquina |
| 121-8 · conteúdo da trava em erro e stderr | saía cru, até 1.024 caracteres | só pid, host e horário em formato válido; o resto vira contagem de caracteres |

**Sucessão sem corrida.** Cada número de permissão tem um só criador, por criação exclusiva. Só a permissão mais nova age, e o recuperador confere isso antes de renomear a trava. Um recuperador suspenso que acorda encontra o sucessor e desiste.

**Achados desta rodada, corrigidos**

- **Windows e contêiner não viam a mesma identidade.** O driver 9p soma 2 ao inode. A chave da permissão usava o inode, então os dois lados podiam recuperar a mesma trava em paralelo. A chave agora usa só data de modificação, tamanho e conteúdo, iguais nos dois lados. Não houve perda medida antes da correção.
- **Aviso falso.** Dono suspenso durante a liberação acordava com o prazo vencido e avisava de trava presa que outro já tinha recuperado. Apareceu no roteiro `passos.cjs` de D.
- **Falha passageira virando erro.** No 9p, listar a pasta pode devolver `ENOMEM` por instantes. A listagem nova transformou isso em 1 erro ao agente, sem perda. Agora a consulta é repetida dentro do prazo.

**Arquivos da rodada:** `src/tools/sessionLock.ts`, `src/tools/logSessionEvent.ts`, `test/sessionTimeline.test.cjs`, `README.md` e o `dist` correspondente.

| Verificação, com o `dist` final | Resultado |
| --- | --- |
| Testes focados contra a rodada 2 | 37 testes, 30 aprovados, 7 falhas, cobrindo os quatro achados e a falha passageira |
| Testes focados | 37/37 no Windows e no contêiner Linux |
| `npm test`, 3 execuções | 155 testes, 152 aprovados, 0 falhas, 3 pulados em cada |
| Morte forçada, 60 rodadas por ambiente | 51 órfãs no Windows, 48 em 9p e 29 em ext4; 0 perdidos, 0 duplicados, 0 erros, 0 sobras |
| `recup.cjs` | 60 rodadas no Windows e 30 em 9p; 0 perdidos, 0 duplicados, 0 erros, nenhuma trava presa |
| Windows e contêiner na mesma sessão | 1.152/1.152 em 24 rodadas; em 12 delas havia uma trava órfã no início, recuperada uma única vez |
| Contêineres simultâneos, 9p e ext4 | 600/600 |
| `dist` | idêntico à compilação do fonte |
| Dados reais | os 212 arquivos conferidos iguais antes e depois |

O teste do aviso falso falhou no código anterior à correção, dentro desta rodada; na rodada 2 ele passa.

**Roteiros de D, sem edição**

| Roteiro | Resultado |
| --- | --- |
| `hub.cjs` | 0 falhas |
| `trava.cjs` | achados anteriores não se reproduzem; carga 400/400 |
| `ataques.cjs` | permissões órfãs não bloqueiam; liberação presa em 2,0 a 2,4 s; texto hostil não aparece |
| `engano.cjs` | trava viva devolvida; 400 chamadas simultâneas gravadas |
| `avisofalso.cjs` | o stderr diz que a tentativa não gravou |
| `passos.cjs` e `passos-rec.cjs` | morte e suspensão de 5 s em cada passo: 506 casos, 0 perdidos, 0 duplicados, 0 erros, 0 avisos, nenhuma trava presa; 20 com sobras |

`ataques.cjs` calcula a chave das permissões com o inode, como na rodada 2. Com a chave nova, esses casos dele viram sobras comuns e não testam a sucessão. Rodei uma cópia em `frente-b/ataques-chave-nova.cjs` só com a chave ajustada: 1, 3, 4 e 5 permissões órfãs recuperadas em cerca de 3,4 s; junção e pasta recusadas em 0,3 s.

**Tempo da suíte.** Os testes de espera rodam até 8 ao mesmo tempo. Em 15 rodadas alternadas, a mediana foi 17,2 s na baseline e 19,3 s no atual, com a máquina carregada.

**Intermitência**

| Medição | Baseline | Atual | Atual sem `sessionTimeline` |
| --- | --- | --- | --- |
| D, código da rodada 2, 25 rodadas por braço | 4 falhas | 4 falhas | 4 falhas |
| B, código da rodada 3, 15 rodadas alternadas | 5 falhas de teste | 4 falhas de teste | não medido |

Sem indício de aumento. As amostras não bastam para afirmar que a frequência é igual. As falhas ficaram em `flow108c`, no receptor de sinais (`signalListener.test.cjs`) e em `taskQueue`, fora de `log_session_event`. Isso substitui a dúvida registrada na rodada 2.

**Limites**

- Continua a janela mínima de um processo suspenso por mais de 3 s exatamente entre a última conferência e a ação seguinte: gravar, renomear ou remover a trava.
- A morte de um recuperador ainda pode deixar sobras (25 de 60 rodadas no Windows e 9 de 30 em 9p, com morte provocada nesse ponto). Elas não bloqueiam nem alteram gravações.
- Um programa que mantenha a trava aberta com exclusividade por mais de 15 s ainda faz a chamada falhar, sem gravar.

## Parecer final de D · 22/12/2026

Transcrito a partir do repasse do coordenador. **Favorável**, após 3 rodadas. Integrado ao [REP-031](../../reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md).

- Morte e suspensão em cada passo da recuperação: 370 casos em Windows, 9p e ext4, 0 eventos perdidos ou duplicados.
- Windows e contêiner juntos: 939 eventos em 40 rodadas.
- Suíte sozinha, 3 vezes: 155 testes, 152 aprovados, 0 falhas, 3 pulados.

| Aberto | Gravidade | Descrição |
| --- | --- | --- |
| 121-9 | Baixo | Permissão com número de 15 dígitos, criada de propósito, bloqueia a sessão |
| 121-10 | Baixo | `EACCES` cru, com caminho absoluto, na conferência inicial de `memory/sessions` |
| 121-11 | Baixo | Sob carga alta, 394 de 400 chamadas gravaram e 6 deram erro ao agente. A mensagem não foi capturada; o prazo de 15 s é hipótese. Com a máquina livre, 400/400 em 3 séries |

Não verificado por D: intermitência e custo por evento com o código da rodada 3, e o Compose real.

Homologação pendente de Otávio.
