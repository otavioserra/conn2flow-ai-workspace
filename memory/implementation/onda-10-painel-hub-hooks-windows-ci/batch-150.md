---
id: "BATCH-150"
title: "Segurança de dependências, aviso completo de perda de OK CÓDIGO e README do mcp-hub"
status: "ready-for-review"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "npm audit do Hub de 10 para 0, avisos nos 2 casos restantes de perda de OK CÓDIGO, dist/ e README em dia. Revisão favorável e CIs verdes; falta a homologação."
request: "REQ-148"
---

# BATCH-150 · Segurança e confiabilidade do `mcp-hub`

[REQ-148](../../human-requests/onda-10-painel-hub-hooks-windows-ci/req-148.md) · [Guia da Onda 10](../../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md).

## Live Todo List

- [x] Confirmar base da Onda 10 após commit de abertura (Fase 0): `cbe64a6`.
- [x] Atualizar dependências do `mcp-hub/` zerando as 2 vulnerabilidades críticas (`cross-spawn`, `proxy-addr`) e registrar antes/depois do `npm audit`.
- [x] Implementar aviso explícito nos 2 casos restantes de perda de `"OK CÓDIGO"` (trava órfã e `EPERM > 2,5 s`) com testes em `mcp-hub/test/`.
- [x] Recompilar `mcp-hub/dist/` em paridade exata com `mcp-hub/src/`.
- [x] Versionar `mcp-hub/dist/`: `54f4055`.
- [x] Atualizar `mcp-hub/README.md` com o teto de 20 s e os avisos novos.
- [x] Revisão independente favorável na rodada 2 e na correção de testes.
- [x] Commits `54f4055` e `b90cb76`, com Node CI verde em Windows e Ubuntu: [Node CI 51673903459](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51673903459) e [Node CI 51683662405](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51683662405).
- [ ] Homologação humana (Otávio).

Executado em 24/12/2026 pelo Executor B, a partir de `cbe64a6`. Publicado em `54f4055`, com correção de testes em `b90cb76`.

## Dependências

| `npm audit` | Críticas | Altas | Moderadas | Total |
| --- | --- | --- | --- | --- |
| Antes | 2 | 4 | 4 | 10 |
| Depois | 0 | 0 | 0 | 0 |

- **Atualizados (10):** `cross-spawn` 7.1.2, `proxy-addr` 2.0.8, `@modelcontextprotocol/sdk` 1.32.3, `body-parser` 2.4.0, `fast-uri` 3.1.9, `zod` 4.6.7, `hono` 4.13.28, `ip-address` 10.7.8, `qs` 6.17.2 e `@hono/node-server` 2.1.13. Sem `--force` e sem mudança de versão principal.
- **`@hono/node-server` ficou em 2.1.13, não em 2.2.0.** A 2.2.0 passa a exigir Node 22.12; a 2.1.13 também está corrigida e aceita Node 20, usado no `Dockerfile`.
- **`package.json`:** o mínimo do SDK subiu de `^1.0.0` para `^1.32.3`, para não voltar a uma versão vulnerável.
- **O Hub não importa o SDK.** `src/` só usa módulos do Node. A dependência foi mantida; retirá-la fica para decisão.

## Avisos

Saem no `additionalContext`, com código 0. O texto fixo não repete o código nem cita caminhos.

| Condição | Aviso | stderr (`challengeHook: …; not confirmed`) |
| --- | --- | --- |
| Trava do desafio ou do sinal sem dono ativo identificado: PID inexistente ou conteúdo desconhecido | há uma trava na pasta `locks`; reenviar não resolve; o operador confere, neste e nos outros sistemas com a mesma fila, decide remover e envia o mesmo código | `lock without a known running owner` |
| `EPERM`, `EACCES` ou `EBUSY` no Windows, antes dos 15 s. O hook insiste por 2,5 s ao gravar e ao soltar a trava, e por até 500 tentativas ao criar a do desafio | o Windows recusou o acesso; enviar o mesmo código de novo | `file refused by Windows` |

- **Os dois dizem que a resposta pode já estar gravada.** Isso ocorre quando só a liberação da trava falha.
- **A trava não é removida.** O dono pode estar em outro sistema com a mesma fila, onde o PID não é visível.
- **Ordem:** trava órfã, limite de 20 s, recusa do Windows. O aviso da trava vem antes porque reenviar não adianta.
- **`challenges.ts` também mudou.** Ele escondia a recusa ao ler o desafio como "conteúdo divergente". A mensagem é a mesma, agora com a causa. Essa leitura não é repetida: uma única recusa já gera o aviso.

## Evidências da rodada 1

Os números do código final estão na rodada 2.

Clones limpos com os passos da Node CI. Node 24.21.0 no Windows e 22.24.0 no Ubuntu (WSL).

| Prova | Windows | Ubuntu |
| --- | --- | --- |
| `npm ci` e `npm audit` | 0 vulnerabilidades | 0 vulnerabilidades |
| Conferência do `dist/` gerado de pasta vazia | sem diferença | sem diferença |
| Suíte com `C2F_BOARD_REAL_CLI=1` (aprovados/falhas/pulados) | 278 / 0 / 0 | 276 / 0 / 2, exclusivos do Windows |
| `challengeHook.test.cjs`, 60 rodadas | 0 falhas | 0 falhas |
| Hook real, trava de processo morto | avisou em 8,0 e 10,6 s | avisou em 5,2 s |
| Hook real, desafio aberto por outro processo | avisou em 2,6 e 2,7 s | não se aplica |

- Nos dois casos reais, o reenvio foi aceito depois de resolvida a causa.
- **Instabilidade corrigida no teste:** a primeira versão falhou em 1 de 20 rodadas no Windows e 3 de 20 no Ubuntu, por arredondamento no relógio simulado. O relógio agora parte de um número inteiro.
- **Mutações:** 13 de 13 detectadas, em cópia temporária no Windows. Entre elas: retirar cada aviso, trocar a ordem, remover a trava, dar toda trava como órfã e afirmar que a resposta não foi gravada.
- **`node_modules` da árvore principal:** atualizado com `npm install`; 0 vulnerabilidades. O Hub que estava aberto continuou em execução.

## Limites

- O aviso vai para o contexto do agente, como os anteriores. O hook não o mostra direto na tela do operador.
- Trava vazia, ou com o PID já reutilizado por outro processo, recebe o aviso do limite de tempo, repetido a cada envio.
- Outros erros, como registro corrompido, disco cheio ou recusa de acesso no Linux, continuam só no stderr.
- Reenviar um código **errado** pode gastar mais uma tentativa, se a anterior já tinha sido contada.
- A imagem Docker não foi construída. O `Dockerfile` instala sem o `package-lock.json`. Com Node 20.20.2, o revisor obteve a 2.1.13 de `@hono/node-server`, e não a 2.2.0.
- "OK" seguido de 6 letras ou números conta como resposta. O aviso pode sair sem haver desafio pendente.
- O hook usa o código novo na próxima mensagem; o Hub aberto, só depois de reiniciar.

## Revisão independente · rodada 1 · 24/12/2026

**Parecer: favorável com ressalvas.**

| Achado | Situação |
| --- | --- |
| M1: com o dono da trava vivo no Windows e o hook no WSL, o aviso mandava remover a trava sem citar o outro sistema | Texto corrigido |
| M2: tratar como morto um dono de outro usuário não era detectado por nenhum teste | Teste criado |
| M3: o README dava 2,5 s também para criar a trava; com permissão negada, o revisor mediu 11,5 s | README corrigido |
| M4: "OK" e 6 letras contam como resposta, mesmo sem desafio | Registrado nos limites |
| M5: os testes comparavam o aviso com ele mesmo | Trechos fixados com texto literal |
| M6: reenviar um código errado pode gastar outra tentativa | Incluído no README |
| M7: o lote previa a 2.2.0 de `@hono/node-server` na imagem Docker | Lote corrigido |

## Rodada 2 · correções da revisão · 24/12/2026

- **Aviso da trava órfã:** "sem dono ativo identificado **neste sistema**. Só o operador decide removê-la, e só depois de conferir que nenhum processo do Hub a usa, neste sistema ou em outro com a mesma fila (WSL, contêiner)."
- A lógica não mudou. O `dist/` foi recompilado de pasta vazia e é igual nos dois sistemas.

| Prova com o código final | Windows | Ubuntu |
| --- | --- | --- |
| Suíte com `C2F_BOARD_REAL_CLI=1` (aprovados/falhas/pulados) | 280 / 0 / 0 | 278 / 0 / 2 |
| Conferência do `dist/` | sem diferença | sem diferença |

- **Mutações:** 5 de 5 detectadas, no Windows. Incluem as três que sobreviviam: dono de outro usuário dado como morto e a retirada de cada trecho obrigatório dos avisos.
- **Cenário do revisor refeito:** trava de um processo vivo do Windows e hook no WSL. O novo aviso saiu, e a trava ficou no lugar.

## Falha na Node CI do Windows em `bda1fc3` · 24/12/2026

O teste 118, de `gitNoticeRehearsal.test.cjs`, falhou na [execução 51679984956](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51679984956): o participante terminou com código 1, sem mensagem de erro.

- **Causa mais provável: outro arquivo de teste encerrou o participante.** A limpeza de `codexBridge.test.cjs` mandava encerrar, depois de cada teste, os PIDs de processos já terminados. O Windows reaproveita esses números. O defeito é anterior a esta requisição (`9775a54`).
- **Não é regressão da REQ-148.** O participante e os avisos Git não usam `atomicFile.ts` nem `challenges.ts`. `codexBridge.test.cjs` e `gitNotices.js` são iguais em `cbe64a6` e `bda1fc3`.
- **O que sustenta a causa:**
  - Encerrar o participante pelo PID, de outro processo, reproduz a mesma saída: código 1, sem sinal, só a linha do Hub.
  - Pelo registro da CI, as durações dos testes são compatíveis com ele ter morrido enquanto essa limpeza rodava.
  - Nesta máquina, com criação intensa de processos, 41,6% dos PIDs voltaram a ser usados em até 5 s.
- **O que falta:** a CI não registrou quem encerrou o processo, e a falha completa não foi reproduzida.

| Medição no Windows, Node 22.24.0 | `cbe64a6` | `bda1fc3` |
| --- | --- | --- |
| `codexBridge`, `gitNoticeRehearsal` e `gitNotices` juntos, 8 rodadas: falhas | 0 | 0 |
| Encerramentos por PID nessas rodadas: em processo alheio / total | 0 / 528 | 0 / 528 |
| `codexBridge` com criação intensa de processos, 4 rodadas: em processo alheio / total | 0 / 264 | 1 / 264 |

Um interceptador só registrou os encerramentos, para não derrubar processos do operador. Por isso as falhas dessas rodadas não medem a taxa da CI.

**Correção, só em `mcp-hub/test/`:**

- `codexBridge.test.cjs` encerra pelo objeto do processo, e só o que ainda está aberto. Um teste novo reprova a limpeza antiga.
- O erro do ensaio traz PID, último turno e se o consumidor saiu sozinho ou foi encerrado por outro. Um teste cobre os dois casos.
- Nenhum tempo limite mudou.

Suíte com a correção: 284 / 0 / 0 no Windows (Node 22.24.0) e 282 / 0 / 2 no Ubuntu.

Revisão independente desta correção: favorável, 284 / 0 / 0 no Windows e 282 / 0 / 2 no Ubuntu; a falha completa não foi reproduzida.

## CI publicada · 24/12/2026

[Node CI 51673903459](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51673903459) verde em `54f4055` (6 de 6 jobs) e [Node CI 51683662405](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51683662405) verde em `b90cb76` (11 de 11). Hub com 284 / 0 / 0 no Windows e 282 / 0 / 2 no Ubuntu na última. A MDD Python não dispara para estes arquivos. Retorno: [REP-041](../../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md).
