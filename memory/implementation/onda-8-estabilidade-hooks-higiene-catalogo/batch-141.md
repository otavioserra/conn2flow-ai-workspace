---
id: "BATCH-141"
title: "Resiliência Windows (EPERM) no mcp-hub e limites de espera no ensaio gitNoticeRehearsal"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Hub sem falhas por arquivo em uso (EPERM) no Windows. Revisão favorável na rodada 2 e CI verde; falta a homologação."
summary_medium: "REQ-139 (Onda 8) implementada em mcp-hub/src/ e mcp-hub/test/.\nCinco rodadas completas sem falha no Windows e no Linux, parecer favorável na rodada 2 e Node CI verde em ad7da8e.\nO Hub em uso só muda após recompilar o dist/; falta a homologação."
request: "REQ-139"
---

# BATCH-141 · Resiliência Windows (`EPERM`) no `mcp-hub` e ensaio `gitNoticeRehearsal`

[REQ-139](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-139.md) · [Guia da Onda 8](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md).

## Live Todo List

- [x] Confirmar base da Onda 8 após commit de abertura (Fase 0): `81618d5`.
- [x] Implementar helper atômico com retry Windows (`EPERM`/`EACCES`/`EBUSY`) e aplicá-lo nos 6 pontos de `mcp-hub/src/` + `withTaskLock`.
- [x] Investigar/estabilizar `signalListener.test.cjs` ("limite total") e criar testes de concorrência e falha transitória.
- [x] Resolver achados `M1` e `B1` em `mcp-hub/test/gitNoticeRehearsal.test.cjs`.
- [x] Provar `npm run build` e 5 rodadas consecutivas da suíte completa no Windows + Linux/WSL.
- [x] Revisão independente favorável.
- [x] Node CI 6/6 verde em `ad7da8e`: [Node CI 51446290963](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51446290963).
- [ ] Homologação humana (Otávio).

## O que causava o `EPERM`

O próprio Hub provocava a maior parte das recusas. Para criar um registro, ele gravava um temporário, fechava, fazia um hard link com o nome final e apagava o temporário. Regravar esse registro logo depois podia falhar, por um tempo que passou de 25 s em alguns casos.

Medição em cópia, 800 arquivos por variante, sem injeção:

| Como o registro foi criado | Regravações recusadas |
| --- | --- |
| Fecha o temporário e depois o apaga (como era) | 14 |
| Apaga o temporário e só depois o fecha (como ficou) | 0 |
| Espera 30 ms antes de apagar | 0 |

Outras formas de criar, sem apagar um segundo nome, também deram 0. O agente que segura o arquivo não foi identificado: o Windows não apontou nenhum programa. A suspeita é o Windows Defender, que estava ativo.

Só a nova tentativa não bastava: antes dessa descoberta, um teste novo falhou em 4 de 25 execuções, com recusas além do limite de 2,5 s.

## O que mudou

- **`mcp-hub/src/tools/atomicFile.ts` (novo).** Criação, substituição e travas.
  - A substituição tenta de novo só no Windows e só para `EPERM`, `EACCES` e `EBUSY`, por até 2,5 s. No fim, apaga o `.tmp` e devolve o erro original.
  - A criação continua exclusiva e apaga o temporário antes de fechá-lo.
- **Seis pontos.** `taskQueue`, `challenges`, `signals`, `codexBridge` e os dois de `hubMonitor` usam o helper.
- **Travas.** Fila, desafios e sinais usam a mesma função. Se a criação é sempre recusada, o erro traz a causa; se existe trava alheia, a mensagem é a de antes. Dono vivo é esperado por mais tempo (rodada 2). Soltar a trava também tenta de novo.
- **Monitor.** Antes de cada tentativa de assumir uma trava abandonada, confere se ela ainda é a mesma. Sem isso, a espera permitiria dois donos. Trava ocupada deixou de ser lida como abandonada.
- **Ponte.** Se gravar o registro demorar mais de 50 ms, ela confere de novo o prazo e se a conversa está livre antes de enviar o turno.

## `signalListener`, "limite total"

**Causa.** No log da falha na Onda 7, o resultado foi `timeout` sem `reason`. Só um caminho do código produz isso: o prazo de 1 s acabou antes de o codex ser iniciado. Entre o início e esse ponto, a única operação real é criar a trava. Uma pausa de 1,1 s injetada ali reproduz o mesmo resultado no código antigo. O que pausou o processo naquele dia não está no log e não foi provado.

**Correções no código:**

- o timeout nesse caminho agora informa o motivo, como a ponte já fazia;
- o prazo do codex começava a contar só depois de o processo ser criado; agora a criação conta no total.

**No teste.** O limite de 1.600 ms e as asserções continuam, e o teste passou a exigir que o codex tenha sido iniciado. Duas mudanças para o revisor avaliar: o tempo em que o sistema retém chamadas síncronas de arquivo é descontado; e o cenário é refeito, até 5 vezes, se o prazo acabar antes de o codex iniciar. Dois testes novos cobrem as duas pausas de forma determinística.

## `M1` e `B1`

- **`M1`.** Fora do Windows, consumidor e Hub formam um grupo de processos e são encerrados juntos. No Windows, o Hub já termina com o consumidor. Os testes congelam o Hub durante um turno e entre turnos, e conferem que o processo sumiu.
- **`B1`.** Se o Hub morre no `join`, o ensaio para ali e mostra o código de saída do Hub.

## Evidências da rodada 1

Os números desta seção são do código anterior às correções da revisão. Os do código final estão na rodada 2.

Cópias fora do OneDrive, Node 22.24.0, 5 núcleos, comando da Node CI com `C2F_BOARD_REAL_CLI=1` e `npm run build` antes de cada rodada.

| Sistema | Rodadas finais | Aprovados / falhas / pulados |
| --- | --- | --- |
| Windows | 5 de 5 consecutivas | 256 / 0 / 0 em todas |
| Linux (WSL) | 5 de 5 consecutivas | 254 / 0 / 2 em todas |

Os dois pulados no Linux são os testes exclusivos do Windows, em `gitNotices.test.cjs`. Antes da versão final houve uma rodada completa no Windows (255/0/0) e duas no Linux (253/0/2). Nenhuma rodada completa falhou.

**Ensaio do `taskQueue`**, 6 processos disputando cada tarefa, sem injeção:

| Código | Rodadas pedidas | Tarefas não preparadas | Reivindicações com `EPERM` | Dois vencedores | `.tmp`/trava deixados |
| --- | --- | --- | --- | --- | --- |
| Novo, disco D: | 900 | 0 | 0 | 0 | 0 |
| Novo, `%TEMP%` | 600 | 0 | 0 | 0 | 0 |
| Antigo (`81618d5`), disco D: | 600 | 25 | 20 | 0 | 42 |

No código novo, 26 das 1.500 rodadas ainda precisaram de nova tentativa.

**Mutações em cópia:** 27 proteções retiradas ou alteradas, todas detectadas. A do grupo de processos (`M1`) só é detectada no Linux, onde ela atua. O receptor original reprova nos três testes novos que o cobrem.

## Limitações

- A espera da substituição é síncrona e bloqueia o Hub por até 2,5 s, ou até 5 s se apagar o `.tmp` também for recusado. Ficou assim para não abrir intervalo entre conferir e gravar. A espera das travas da fila não bloqueia.
- Recusa que passe de 2,5 s ainda falha, com o erro original. Se o `.tmp` também continuar preso, ele fica no disco.
- Na ponte, se uma gravação anterior ao envio do turno esgotar os 2,5 s, o registro fica em `started` e a próxima execução pede inspeção. Nada foi enviado ao codex.
- Trava deixada por um processo morto é avisada no mesmo prazo de antes. Se o número do processo foi reaproveitado, ou se a trava ficou vazia, o aviso demora até 15 s (35 s nos desafios).
- Abrir um desafio também marca os vencidos. Com vários vencidos e recusas em todos, a seção pode passar dos 35 s de espera.
- Se a operação foi gravada mas a trava não pôde ser solta, a chamada ainda devolve erro, como antes.
- No monitor, continua existindo o intervalo mínimo, já antigo, entre conferir a trava e substituí-la.
- `channel.ts` ainda cria registros da forma antiga. Eles nunca são regravados, então a recusa medida aqui não os atinge.
- `mcp-hub/dist/`, versionado, não foi recompilado neste lote. O Hub em uso só muda depois disso ([REP-039](../../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md), seção 5).
- **N1.** Com a trava dos desafios em nome de um processo vivo, o hook que processa "OK CÓDIGO" (`challengeHook`, teto de 35 s) passou de 35 s na medição, e o prazo padrão de um hook `UserPromptSubmit` no Claude Code é 30 s. Nesse caso raro a resposta não é processada e pode sobrar uma trava órfã. Sugestão ao Master: teto próprio de cerca de 20 s ou `timeout: 60` na configuração do hook.
- **N2.** Emitir sinal com `reply_to` pode segurar a primeira trava além dos 15 s, e o concorrente recebe o aviso de trava presa com o dono vivo.
- **N3.** Falta teste para trava vazia e para falta de permissão ao consultar o dono; o código foi conferido à parte.

## Revisão independente · rodada 1 · 23/12/2026

**Parecer: favorável com ressalvas; a `A1` bloqueava o commit.**

| Achado | Situação |
| --- | --- |
| **A1, bloqueia:** o teste "limite total" ficou mais fraco que o antigo. Aceitava três defeitos injetados que o antigo reprovava | Corrigido |
| **B1:** com duas recusas de 2 s na seção protegida, o concorrente desistia em 3,2 s e pedia inspeção da trava, com o dono vivo | Corrigido |
| **B2:** pedido do servidor durante a gravação lenta virava `busy_timeout` na ponte | Corrigido |
| **B3:** faltava teste para trava trocada durante a execução na ponte, no monitor e no receptor | Testes criados |
| **B4:** registro em `started` sem envio, quando a gravação esgota o prazo | Registrado nas limitações |

## Rodada 2 · correções da revisão · 23/12/2026

- **A1.** Cada execução do cenário precisa terminar em `timeout`, com motivo e dentro de 1.600 ms, mesmo quando ele é refeito. Só é descontada a chamada de arquivo que, sozinha, passar de 50 ms.
- **B1.** Esgotadas as tentativas, a espera continua só se o dono da trava puder estar vivo. O teto é 15 s na fila e nos sinais e 35 s nos desafios, acima do pior caso calculado (12,5 s, 10 s e 32,5 s).
- **B2.** A ponte devolve `server_request` antes de avaliar se a conversa está ocupada.
- **B3.** Um teste troca a trava durante a execução dos três e confere que ela é preservada.

**Mutações:** 17 de 17 detectadas em cópia, no Windows. São os três defeitos da `A1`, prazo do codex com 1 s a mais, prazo de 10 s, pausa de 1 s ao soltar a trava, prazo recontado depois da trava, seis da `B1`, uma da `B2` e três da `B3`.

**Aceite repetido com o código final**, no mesmo ambiente e comando:

| Sistema | Rodadas | Aprovados / falhas / pulados |
| --- | --- | --- |
| Windows | 5 de 5 consecutivas | 260 / 0 / 0 em todas |
| Linux (WSL) | 5 de 5 consecutivas | 258 / 0 / 2 em todas |

**Ensaio do `taskQueue`**, 6 processos: 600 rodadas no disco D: e 600 em `%TEMP%`, com um vencedor em todas, nenhum erro e nenhum arquivo deixado.

**Rodadas que falharam antes da contagem final.** Na primeira tentativa, o Windows passou nas 5, e o Linux falhou em 2 de 5 (rodadas 2 e 4, 257 / 1 / 2). O teste era "Hub congelado durante um turno", criado neste lote. O Hub congelava por um temporizador de 20 ms e às vezes respondia ao `join` antes. Agora congela também na gravação feita pelo `join`. Com o temporizador em 2 s, a versão antiga falha e a nova passa; 30 execuções seguidas no Linux ficaram sem falha. A contagem recomeçou nos dois sistemas. As mutações rodaram antes desse ajuste, que só tocou `fault.cjs`.

## Revisão independente · rodada 2 · 23/12/2026

**Revisor D3: parecer favorável, sem bloqueio.**

- Os sete defeitos injetados foram acusados pelo teste "limite total".
- Suíte: 260 / 0 / 0 em 2 rodadas no Windows; 258 / 0 / 2 em 3 no WSL.
- Ensaio do `taskQueue`: 300 rodadas em cada sistema, sem erro.
- Mutações: 16 de 18 acusadas.
- Não verificado: Node CI remota, dois hosts ou contêineres na mesma pasta, cancelamento do hook dentro do Claude Code, Codex real.

## CI publicada · 23/12/2026

[Node CI 51446290963](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51446290963), commit `ad7da8e`, tentativa 1: 6 de 6 jobs verdes. Hub com 260 / 0 / 0 no Windows e 258 / 0 / 2 no Ubuntu. A MDD Python não dispara para `mcp-hub/`. Retorno: [REP-039](../../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md).
