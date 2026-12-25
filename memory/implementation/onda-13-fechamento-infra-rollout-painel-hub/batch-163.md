---
id: "BATCH-163"
title: "Uso único também nas ações por shell do painel VS Code (FEAT-048)"
status: "ready-for-review"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Uso único nas ações personalizadas e na limpeza do log do PHP, com revisão favorável; sem pacote novo da extensão. Falta a homologação."
request: "REQ-161"
---

# BATCH-163 · Uso único nas ações por shell do painel (`FEAT-048`)

[REQ-161](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-161.md) · [Guia da Onda 13](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md).

## Live Todo List

- [x] Confirmar base da Onda 13 após commit de abertura (Fase 0): `77233ce`.
- [x] Aplicar `vscode-extension/src/providers/singleUse.ts` às ações `remote`/`destructive` de `.c2f/actions.json` preservando o shell do operador e mantendo `read` repetível.
- [x] Trocar `conn2flow.docker.truncatePhpLog` para execução direta do `docker` sob uso único.
- [x] Cobrir todos os cenários com testes, verdes no Windows e no Ubuntu (WSL) com Node 22.
- [x] Publicação na matriz e CIs verdes: commit `8aea203`; [Node CI 51841481371](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481371) (11 de 11 jobs) e [MDD Python 51841481381](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51841481381) (4 de 4), sobre `f731bb5`.
- [x] Revisão independente favorável com ressalvas; correções reconferidas.
- [ ] Homologação humana (Otávio).

## O que mudou

- **Ações por shell.** O VS Code continua escolhendo o shell, com o perfil e os argumentos do operador. Só a linha muda: antes do comando aceito, ela marca um bilhete temporário como usado. Se não conseguir, mostra a recusa padrão (`command.alreadyUsed`) e sai com código 1. O bilhete não usado vence em 60 segundos enquanto o VS Code estiver aberto (limite 1, abaixo).
- **Shells atendidos:** bash, sh, dash, zsh, ksh, ash, fish, PowerShell, pwsh e cmd. Em outro shell (`nu`, `wsl.exe`, o `bash.exe` do WSL), a ação `remote` ou `destructive` não começa e o painel explica o motivo.
- **Classificação.** O manifesto não tinha esse campo, e toda ação valia como `destructive`. Agora aceita `"impact"`: `read` (ou `read-only`), `remote` e `destructive`. Ausente ou desconhecido continua `destructive`. Toda ação, inclusive `read`, ainda mostra o comando no formulário antes da primeira execução.
- **Log do PHP.** A tarefa executa `docker exec conn2flow-app truncate -s 0 /var/log/php_errors.log`, com caminho absoluto do `docker` e argumentos separados, sem shell no computador nem `bash -c` no container. O lançador `run-once` roda em PHP ou, na falta dele, em PowerShell.
- A versão segue `1.2.6`, sem `.vsix` novo. O `CHANGELOG.md` da extensão ganhou a seção `Unreleased`, e `out/` foi recompilado.

## Evidências · Rodada 1 (25/12/2026)

| Verificação | Resultado |
| --- | --- |
| Suíte no Windows, Node 22.24.0, comando da CI | 450 testes, 447 aprovados, 0 falhas, 3 pulados |
| Suíte no Ubuntu 22.04 (WSL), Node 22.21.1, cópia da árvore | 447 testes, 439 aprovados, 0 falhas, 8 pulados |
| Repetição da mesma tarefa em cmd, PowerShell 5.1, Git Bash, sh e bash | roda uma vez; as repetições saem com 1 e a mensagem padrão |
| Seis disparos simultâneos, 20 rodadas por shell no Windows | uma execução por aceite |
| fish 4 no Ubuntu, à mão | roda uma vez; repetição e bilhete descartado recusados |
| `docker` de mentira (Node renomeado), com lançador PHP e PowerShell | argumentos exatos, uma execução |
| 8 mutações em `out/` (sem guarda, recusa sem saída em cada sintaxe, classificação trocada, leitura de uso único, prazo dobrado) | 8 detectadas |

No Ubuntu, um dos pulados exige o `mdd` local, que pede Python 3.11 ou mais novo; o WSL tem 3.10.

**Defeitos achados e corrigidos antes da entrega:** a primeira versão tomava o bilhete com `mv`, e no Git Bash dois disparos simultâneos rodaram os dois. A marca passou a ser uma criação exclusiva (`mkdir`, `New-Item`, `md`). No Ubuntu, o teste do log encontrou o `docker` real em `/usr/bin`; a trava da suíte recusou a chamada, e a ordem do PATH foi corrigida.

## Não verificado e limites

- "Rerun Task" não foi clicado numa janela real do VS Code. A prova repete a mesma linha, no mesmo shell, com as opções que o VS Code acrescenta (conferidas no código instalado).
- zsh, ksh e pwsh 7 não foram executados; só a escolha da sintaxe foi testada para zsh e pwsh. macOS não foi testado.
- O `docker` real não foi executado. Que o container `conn2flow-app` tenha `truncate` vem do comando anterior.
- O shell é deduzido de `terminal.integrated.automationProfile` e `vscode.env.shell`.
- Se o VS Code fechar com a ação aberta, a pasta temporária do bilhete fica para trás. Se já tinha sido usado, ele continua recusando.

### Limites conhecidos

1. **Prazo.** Nas ações por shell, quem encerra o bilhete é um temporizador da extensão. Se o VS Code fechar antes dos 60 segundos, um bilhete nunca usado continua valendo para **uma** execução.
2. **Aspas no cmd.** A forma com um par extra de aspas (`""C:\...\node.exe" -p "1+1""`) deixa de funcionar. A forma natural (`"C:\...\node.exe" -p "1+1"`) passa a funcionar.
3. **Shell trocado.** Se a guarda for de um shell e a linha rodar em outro, algumas combinações não impedem a repetição: a do cmd no Git Bash, e a de bash ou fish no cmd quando o comando tem `&` ou `||`. Não se conhece um caminho real até esse erro.
4. **Pasta temporária.** Com `%VAR%` no caminho (cmd) ou dois espaços seguidos (PowerShell), a ação é recusada já na primeira vez.
5. **Ações antigas.** Sem `impact`, a ação vale como `destructive` e perde o "Rerun Task" até declarar `"impact": "read"`. Em shell desconhecido (`nu`, `wsl.exe`), ações `remote` e `destructive` são recusadas.

**A confirmar pelo Arquiteto Master e por Otávio:** o limite 5, que muda o comportamento de ações já existentes.

## Rodada 2 · correções da revisão independente (25/12/2026)

Parecer da rodada 1: favorável com ressalvas, 7 de 7 mutações detectadas.

- **Aspas curvas no PowerShell.** O PowerShell trata U+2018 a U+201B como aspa simples; a guarda agora também as dobra. O teste usa uma pasta temporária com aspas retas e curvas, em todos os shells da suíte. Sem a correção, ele falha no PowerShell.
- **Trava da suíte.** A regra `shell` confere a guarda inteira. Comando extra antes, no meio ou depois dela é recusado.
- **Manifesto de exemplo.** Mostra `impact`: uma ação `read` e duas `destructive`.
- **Mensagem do log do PHP.** Sem lançador, cita PHP e PowerShell, em PT-BR e EN.
- **Catálogo DevTools.** Regenerado; só números de linha mudaram.

| Verificação | Resultado |
| --- | --- |
| Suíte no Windows, Node 22.24.0 | 454 testes, 451 aprovados, 0 falhas, 3 pulados |
| Suíte no Ubuntu 22.04 (WSL), Node 22.21.1 | 450 testes, 442 aprovados, 0 falhas, 8 pulados |
| Recompilação de `out/` | sem diferença |
| `tools/devtools-catalog`: `--check --strict` e testes | saída 0; 30 de 30 |
| Limites 2 e 4 | reproduzidos em cmd e PowerShell 5.1 |

**Pacote:** o `.vsix` 1.2.6 já gerado é anterior a este lote e não contém o uso único novo. Para testar, abrir a extensão pelo código (passo 3 do roteiro no REP-044).

Retorno: [REP-044](../../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md).
