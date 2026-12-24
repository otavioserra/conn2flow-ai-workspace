---
id: "BATCH-149"
title: "Painel VS Code v1.2.6: envio de --confirmar-remoto após aceite explícito (FEAT-046)"
status: "ready-for-review"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Painel envia --confirmar-remoto só após o aceite, e o comando aceito é de uso único; VSIX 1.2.6 gerado. Revisão favorável com ressalvas e CIs verdes; faltam instalação e homologação."
request: "REQ-147"
---

# BATCH-149 · Painel VS Code `v1.2.6` (`FEAT-046`)

[REQ-147](../../human-requests/onda-10-painel-hub-hooks-windows-ci/req-147.md) · [Guia da Onda 10](../../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md).

## Live Todo List

- [x] Confirmar base da Onda 10 após commit de abertura (Fase 0).
- [x] Atualizar `vscode-extension/src/providers/projectsManager.ts` para enviar `--confirmar-remoto` e ID explícito após aceite humano por execução.
- [x] Garantir compatibilidade com Core pré-REQ-437 e atualizar `core.cssRebuildRefused` (PT-BR e EN).
- [x] Cobrir todos os cenários com testes automatizados usando Core falso (sem deploy real).
- [x] Atualizar versão para `1.2.6`, atualizar `vscode-extension/CHANGELOG.md` e empacotar `conn2flow-tools-1.2.6.vsix`.
- [x] Revisão independente favorável, com ressalvas, na rodada 2.
- [x] Commit `38fc3f3`, com CIs verdes: [Node CI 51682295777](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682295777) e [MDD Python 51682295884](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682295884).
- [ ] Homologação humana (Otávio).

## Execução · Executor A · 24/12/2026 (base `cbe64a6`; publicado em `38fc3f3`)

### Decisões

| Ponto | Como ficou |
| --- | --- |
| Quando a flag entra | A conferência do destino devolve os argumentos `confirmedArgs`. O formulário mostra o comando com eles, e a execução só os recebe depois do aceite e da releitura do `environment.json`. Antes disso, o pedido não contém a flag. Nada é guardado entre execuções |
| O que é remoto | Todo projeto sem `local: true` booleano, inclusive o que usa pasta deste computador. O aviso traz ID e destino; o endereço do site aparece no formulário |
| Mudança com o formulário aberto | Se destino, endereço, marca `local` ou argumentos mudarem, nada começa. Trocar só o projeto alvo do painel não desvia o comando: ele segue com o ID aceito |
| `manager:update-all` | Sempre leva `--target=<id>`. O projeto alvo só é usado com `local: true`; senão o alvo é o `devEnvironment` (`__core__`). Sem a chave `local`, ele é local em Docker e remoto por SSH ou API, com aviso e flag. Com `local` presente e diferente de `true` booleano, não é usado. Sem alvo utilizável, vai `--build-only` |
| `css:rebuild` | Com a flag e sem o `.env` local, o Core roda dentro do servidor SSH; o aviso diz isso. Em projeto `local: true` a flag não vai: ela também dispensa a trava de banco remoto do Core. Nesse caso, `core.cssRebuildRefused` explica a recusa |
| `project:update-all` em VM local | Continua levando a flag, como na 1.2.5, agora só após o aceite |

`manager:sync-files`, `db:update` e `project:update-system` não existem no painel.

**Decisões da coordenação (24/12/2026):** aceito que, com o alvo escrito indisponível (por exemplo, Docker parado), o Core termine com erro em vez de passar ao destino seguinte. Recusado que um `devEnvironment` com `local: false` passasse a ser atualizável: ele continua ignorado, e a correção está nos números abaixo.

### Compatibilidade com o Core

O CLI dos dois Cores foi copiado para uma pasta temporária, com scripts de deploy e sincronização trocados por `echo` e servidores `.invalid`. Nada foi executado nos repositórios.

| Comando | Core anterior à REQ-437 | Core da REQ-437 |
| --- | --- | --- |
| `project:deploy`, `project:sync-core`, `project:sync-files` | Ignora a flag: script e argumentos idênticos com e sem ela | Recusa destino remoto sem a flag e aceita com ela |
| `css:rebuild` | Já exigia a flag | Exige a flag |
| `project:update-all` | Pela leitura do código, a flag libera as etapas de CSS e assets, que sem ela eram recusadas no meio | A guarda recusa SSH remoto sem a flag e aceita com ela |
| `manager:update-all` (só o resolvedor de destino) | Aceita `--target=__core__`. Com a flag e **sem** `--target`, escolheu o projeto padrão remoto; por isso o alvo vai sempre escrito | Recusa a flag sem `--target` |

### Testes

Clones limpos com o comando da Node CI, Node 22.24.0:

| Sistema | Total | Aprovados | Falhas | Pulados |
| --- | --- | --- | --- | --- |
| Windows | 433 | 429 | 0 | 4 |
| Ubuntu (WSL) | 433 | 427 | 0 | 6 |

Números finais, com os testes acrescentados após a rodada 2 da revisão. Pulados: três exigem o Core ou shells reais; além deles, um só roda em POSIX e três só no Windows. **Rodada 1: 13 de 13 mutações detectadas** em cópia temporária, com controle sem falhas (execução sem aceite, flag ausente ou com valor, aceite lembrado, releitura ignorada, texto `"true"` como local, projeto padrão remoto, `devEnvironment` não local, alvo ausente e outras).

### Extensão de escopo: `tools/devtools-catalog`

Autorizada pela coordenação, porque a CI confere a extensão pelo catálogo.

- Entre a 1.2.5 e a 1.2.6 nenhum comando entrou ou saiu. Foram revistas as 9 ações que gravam em ambiente (`manager.updateAll`, `manager.cssRebuild`, três de deploy, duas de sincronização e duas de `updateAll`). As notas antigas diziam que servidor remoto nunca recebia a flag. A classificação não mudou: seguem indisponíveis e com confirmação.
- `reviewedFor` 1.2.6, `rulesVersion` 1.3.0, testes, exemplo, documentos e catálogo gerado. O catálogo proíbe opções de linha de comando no texto, então as notas descrevem a flag por extenso.
- `npm test`: 30 testes, 29 aprovados, 0 falhas, 1 pulado (exige um repositório vizinho), em Windows e Ubuntu; na árvore principal, 30 aprovados. `npm run check`: saída 0 nos dois. Revisão feita por agente; aguarda a conferência de Otávio.

### Pacote

`conn2flow-tools-1.2.6.vsix`, regerado na rodada 2 com `npx @vscode/vsce@3.9.2 package --no-dependencies`: **301.050 bytes, 118 arquivos**, SHA-256 `520afaa8ae3fa703c07432f16cda8a37f024d9c90de2607c01e74decdfedc5fc`. Substitui o da rodada 1.

- Lista do 1.2.5 mais quatro arquivos: `resources/run-once.php`, `resources/run-once.ps1` e `out/providers/singleUse.js` com o mapa. Conteúdo igual ao do repositório.
- Sem `src/`, testes, logs, pasta pessoal ou segredo. Restam só o dono público do repositório no GitHub e nomes de repositórios que já estavam no 1.2.5.
- O `.gitignore` da extensão ignora `*.vsix`: o pacote existe só neste computador. Os pacotes 1.1.7 a 1.2.5 mantêm o mesmo SHA-256.
- Qualquer mudança em `src/`, `package.json`, README ou CHANGELOG exige gerar o pacote de novo.

### Revisão independente

**Rodada 1 · desfavorável.** Um achado alto, um médio e três baixos, mais um limite anterior a registrar.

| Achado | Correção na rodada 2 |
| --- | --- |
| **Alta** · a tarefa aceita podia ser repetida pelo VS Code ("Rerun Task", "Rerun Last Task") sem formulário nem releitura | Execução de uso único (abaixo) |
| Média · `ssh_public_path` fora do formulário e da releitura | Campo novo com o destino do `dist/`, também no aviso remoto. Vale para `project:update-all` e `manager:update-all`: por SSH, `ssh_public_path` ou, no Core, o `public_html` vizinho; fora do SSH, o `PUBLIC_PATH` do `gestor/.env` do Core |
| Baixa · `.env` da pasta local decide o banco do CSS em `update-all` por SSH | Aviso com a pasta, no alerta remoto ou no resumo |
| Baixa · `C2F_PROJECT_TRANSPORT` podia mudar entre a conferência e a execução | O valor conferido, ou a ausência, é fixado no processo e entra na releitura |
| Baixa · mutações de transporte (projeto, CSS, Core) e de alerta com dois destinos passavam | Testes novos; as quatro são detectadas |

**Execução de uso único.** A tarefa leva só o caminho de um bilhete temporário. O comando aceito fica nele, e `resources/run-once.php` o toma por renomeação atômica antes de executar. Repetição, reinício do terminal ou sessão restaurada não acham o bilhete: o terminal mostra a recusa (PT-BR ou EN) e sai com código 1. O bilhete vence em 60 segundos e é apagado se a tarefa terminar sem usá-lo. Vale para todo comando do Core com conferência, para as releases e para a distribuição de skills, que usa `run-once.ps1` e deixou de passar por shell.

- **Por que não `CustomExecution`:** ela trocaria o terminal real por um emulado. Seria preciso refazer entrada, Ctrl+C, UTF-8 e o encerramento da árvore em cada sistema, com risco de deploy órfão ao fechar a janela. Com o lançador, a tarefa continua sendo `ProcessExecution`.
- **Prova em terminal real, sem janela:** `node-pty` do VS Code 1.151.1 no Windows e `pty` no Ubuntu, com Core falso, Bash e um processo neto. Cancelar e Ctrl+C encerram os três processos, como na execução direta. Entrada, UTF-8 e código de saída passam. A segunda execução é recusada.
- **Na suíte:** cada comando com conferência é iniciado três vezes com PHP real e roda uma; três disparos simultâneos rodam uma; tarefa cancelada antes de começar e bilhete vencido não rodam. A trava da suíte aceita PHP e PowerShell só por esse lançador, com roteiro em pasta temporária.
- **Release:** numa cópia do CLI da REQ-437 com `release.sh` falso, argumentos e resultado são idênticos com e sem o lançador.
- **Mutações da rodada 2:** 16 de 16 detectadas, com controle sem falhas. A do bilhete não consumido no PowerShell só passou a ser detectada depois de um teste acrescentado.

**Rodada 2 · favorável com ressalvas.** Nada impede a publicação. O revisor contou 430 testes: 427 aprovados e 3 pulados no Windows, 424 e 6 no Ubuntu, sem falhas, com Node 22.24.0. Detectou 17 de 21 mutações. As quatro restantes ganharam teste, e cada uma agora é detectada:

- falha ao criar o bilhete: o comando é recusado e não cai na execução direta;
- prazo vencido no PowerShell;
- prazo de 60 segundos;
- bilhete com modo `0600` em POSIX.

Só testes e este lote mudaram depois da rodada 2. Código, `resources/`, `out/` e VSIX são os revisados.

### Pendências e limites

- ID de projeto com ponto é recusado pelo Core da REQ-437. O painel o aceita, e o comando falha no Core sem gravar nada. Limite anterior a este lote.
- Ações que ainda usam shell e não têm conferência de destino (esvaziar o log do PHP no Docker local e as ações personalizadas de `.c2f/actions.json`) podem ser repetidas pelo VS Code, como antes.
- No Windows, `taskkill /F` sem `/T` aplicado só ao lançador deixa o Core rodando até o host do terminal fechar. Cancelar pela tarefa, Ctrl+C e fechar o terminal encerram a árvore.
- Cada execução tende a abrir uma aba nova de terminal. Isso foi lido no código do VS Code, não visto em janela.
- "Rerun Task" não foi clicado numa janela real do VS Code. A prova repete o mesmo programa com os mesmos argumentos, que é o que ele faz.
- O pacote não foi instalado nem aberto numa janela real, e nenhum deploy real foi feito.
- `project:update-all` e `manager:update-all` não rodaram de ponta a ponta. Core sem `--target` (anterior à REQ-314 do Core) não foi testado.
- Entre a releitura e a leitura do `environment.json` pelo Core resta um intervalo curto que o painel não controla.

## CI publicada · 24/12/2026

[Node CI 51682295777](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682295777) (6 de 6 jobs) e [MDD Python 51682295884](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51682295884) (4 de 4 jobs) verdes em `38fc3f3`. Extensão com 429 / 0 / 4 no Windows e 427 / 0 / 6 no Ubuntu; catálogo com 29 / 0 / 1 nos dois. Os testes acrescentados depois da rodada 2 foram conferidos só pela coordenação. Retorno: [REP-041](../../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md).
