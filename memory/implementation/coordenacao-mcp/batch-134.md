---
id: "BATCH-134"
title: "Clientes e ensaio de coordenação Git"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Comprovar o aviso entre clientes, testar mudanças de base e documentar a alternativa manual."
summary_medium: "Comprovar o aviso entre clientes, testar mudanças de base e documentar a alternativa manual.\nEnsaio com programas de teste e guias PT e EN prontos. Nenhum cliente real usou o canal. Parecer favorável, com os cinco achados corrigidos e reconferidos."
request: "REQ-132"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "autonomo_monitorado"
---

# BATCH-134 · Clientes e ensaio de coordenação Git

[REQ-132](../../human-requests/coordenacao-mcp/req-132.md). Implementação: E (Opus 5.6 Medium). Revisão independente: D, favorável com ressalvas na rodada 1 e favorável na reconferência da rodada 2.

- [x] Confirmar atribuição e base.
- [x] Registrar provas e limitações.
- [x] Revisão independente por D: favorável com ressalvas. Reconferência da rodada 2 favorável, com E1 a E5 fechados.
- [ ] Homologação humana pelo uso. Só Otávio homologa.

## Rodada 1 · E · 23/12/2026

### Base

main em `1e70554ef63e1a3958ba033bf24a06b0404dc36e`, com a REQ-131 aplicada na árvore, então sem commit ([BATCH-133](batch-133.md), parecer favorável com ressalvas na
rodada 2). O contrato, `mcp-hub/src` e `mcp-hub/dist` não foram alterados. `dist` é igual a uma compilação nova feita em pasta temporária.

### O que mudou

- [gitNoticeRehearsal.test.cjs](../../../mcp-hub/test/gitNoticeRehearsal.test.cjs): 13 cenários do ensaio.
- [participant.cjs](../../../mcp-hub/test/gitNoticeRehearsal/participant.cjs): consumidor que consulta e responde. A resposta sai do estado do arquivo que é dele e do HEAD da pasta.
- [coordinator.cjs](../../../mcp-hub/test/gitNoticeRehearsal/coordinator.cjs): consumidor que anuncia, inicia, faz o commit e encerra. Só ele executa Git de escrita.
- [support.cjs](../../../mcp-hub/test/gitNoticeRehearsal/support.cjs) e [clock.cjs](../../../mcp-hub/test/gitNoticeRehearsal/clock.cjs): cliente MCP por stdio e relógio do ensaio.
- Guias equivalentes em [português](../../../docs/pt-br/GUIA-RAPIDO-CLI-E-MCP.md#aviso-antes-de-uma-operação-git) e
  [inglês](../../../docs/en/QUICKSTART-CLI-AND-MCP.md#notice-before-a-git-operation), numa seção do guia rápido. Referências nos dois playbooks e nos índices de idioma.
- [README do Hub](../../../mcp-hub/README.md): link para os guias e ressalvas da revisão.

### Simulado

Cada consumidor é um programa separado, com o próprio processo do Hub em stdio, sessão e credencial. Não chamam funções internas. Repositórios, worktree, fila e pasta de avisos
são descartáveis. São dublês: os consumidores no lugar de agentes, os turnos comandados pelo teste e o relógio, adiantado por arquivo para a presença expirar sem espera.

| Aceite | Prova no ensaio |
|---|---|
| A prepara, B em curso, C em outro projeto | B tem arquivo pela metade e responde `busy`; o commit só acontece depois do `ready`. C não vê o aviso e o HEAD dele não muda |
| B ausente | Nunca entrou: `no_connected_recipient`. Processo morto e presença vencida: `recipient_expired`, mesmo tendo dito `ready` e com referência manual |
| B sem resposta | Só consultou: `no_response`. Voltou a trabalhar depois do `ready`: `busy` |
| Evento repetido não duplica | Anúncio, início e operação repetidos, com o coordenador morto antes e depois do commit: um aviso e um commit |
| HEAD muda e exige nova leitura | Antes do `begin`: aviso cancelado, novo aviso e novo `ready`. Entre o `begin` e o commit: o coordenador relê, cancela e não faz o commit |
| Retorno com HEAD anterior e posterior | Os dois HEADs batem com o Git, e B lê o desfecho e o próprio HEAD |
| Cancelamento | Antes e depois do `begin`: B recebe o motivo, HEAD igual |
| Conflito e liberação | Segundo autor em outra worktree recebe `operation_conflict` antes e depois do `begin`, e opera depois da conclusão do primeiro |
| Sessão sem suporte não é avisada | O programa sem a variável não encontra as ferramentas. Fica como `unsupported` do início ao fim, e a base é `manual` |
| Autoria do Master e escopo | B recebe separados o que o Hub conferiu (sessão, raiz, branch, HEAD) e o que o autor declarou (papel, projeto, REQ, lote) |
| Decisão por `basis` e `newStart` | `confirmed` segue. `manual` sem referência cancela sem tocar no Git. `idempotent` não libera |
| Worktree do autor removida (N2) | `conclude` e `cancel` falham; após a expiração, a baixa por outra sessão libera a raiz |
| Sem alterar a árvore real | HEAD, refs, reflog, stage, worktrees, `mcp-hub/tasks`, `mcp-hub/completions` e a fila isolada do operador iguais antes e depois. No status, só entraram os arquivos deste lote |

### Observado em clientes reais

Observação de processos e arquivos em 23/12/2026, sem mudar configuração. **Nenhum cliente real usou as ferramentas `git_notice_*`:** nenhuma configuração lida define
`C2F_HUB_GIT_NOTICE_DIR`.

| Cliente | Observado | Consulta por ferramenta | Inscrição ou notificação | Hoje |
|---|---|---|---|---|
| Codex, extensão do VS Code | Mantém um processo do Hub. Chamou `query_tasks` em 12/12 ([BATCH-107](../batch-107.md)) | Comprovada com outra ferramenta do Hub | Não oferecida pelo Hub | Aviso manual |
| Claude Code, extensão do VS Code | Chamou `query_tasks` em 13/12 ([BATCH-107](../batch-107.md)). Sem processo do Hub na observação; a sessão deste lote não recebeu as ferramentas do Hub | Comprovada com outra ferramenta do Hub, em sessão aberta na matriz | Não oferecida pelo Hub | Aviso manual |
| Antigravity | Mantém um processo do Hub, iniciado em 18/12, antes deste código | Não verificada: há conexão, não uma chamada observada | Não oferecida pelo Hub | Aviso manual |
| VS Code com Copilot | Configuração no repositório. Nenhum processo do Hub iniciado por ele | Não verificada | Não oferecida pelo Hub | Aviso manual |
| Cursor | Configuração no repositório. Aplicativo não encontrado na pasta de programas do usuário | Não verificada | Não oferecida pelo Hub | Aviso manual |
| Terminal, IDE sem agente, tarefa agendada | Não falam MCP | Não se aplica | Não se aplica | Aviso manual |

"Não oferecida pelo Hub" foi provado no ensaio: o servidor declara só ferramentas, recusa inscrição (`-32601`) e não envia nada a quem está parado. O canal experimental
do Claude Code (`dist/channel.js`) transporta apenas `task_notice` e não foi alterado.

### Números

| Suíte do mcp-hub | Testes | Aprovados | Falhas | Pulados |
|---|---|---|---|---|
| Antes, Windows / Linux | 202 | 199 / 197 | 0 | 3 / 5 |
| Depois, Windows (Node 24.21.0) | 215 | 212 | 0 | 3 |
| Depois, Linux (Node 26.5.1, contêiner sem rede) | 215 | 210 | 0 | 5 |

Mutações nos consumidores: 19, todas detectadas com os testes finais. Incluem ignorar `basis`, agir com `idempotent`, pular a releitura do HEAD, responder `ready` com trabalho
em curso e gravar durante a operação. Na primeira passada, duas sobreviveram: commit sem caminho explícito e permissão mantida após reinício. Os testes foram reforçados.

Guias: `validate-public-docs.cjs` confirma links, âncoras e estrutura igual entre PT e EN. Ele termina em `FAIL` por três itens que já existiam antes destas edições
(50 skills no disco, 49 esperadas, e os dois catálogos).

### O que o ensaio ensinou

1. Quem espera a vez, ou acabou de operar e continua na raiz, também precisa responder `ready` ao aviso do outro autor.
2. Sair com um aviso aberto, sem `ready`, torna a base `manual`. Para ceder a vez, responder é melhor que sair.
3. Cada chamada do autor renova a presença, até as que falham. No caso N2, ele precisa parar de chamar para a presença expirar.

Os três pontos estão nos guias. Nenhum defeito novo foi encontrado no Hub.

### Limitações

- O ensaio não prova que um agente real seguirá o procedimento. Isso depende de ativação pelo operador e de uso.
- N3 (`state_corrupt`) e A4 (processo congelado) estão documentados, mas não foram reencenados aqui. Os dois são cobertos pela suíte da REQ-131, A4 só em parte.
- Sem prova de rede, de WSL com pasta no disco do Windows nem de cliente real com a variável ligada.
- O coordenador do ensaio guarda a credencial em arquivo da pasta descartável para simular reinício. Isso não é recomendação para clientes.
- `verified_at` dos guias não mudou: só a seção nova foi conferida.
- A regra "até prova do MCP, coordenar manualmente" do [WORKFLOW](../../process/01-WORKFLOW.md) segue valendo.

## Parecer independente · D · 23/12/2026

**Favorável com ressalvas**, nada impede. Registro feito por E a partir do resumo transmitido pelo Arquiteto de Execução.

D fez 30 mutações próprias: 25 detectadas pelo ensaio, 2 pela suíte da REQ-131, 1 equivalente e 2 sobreviventes (E1 e E2), fechadas na rodada 2.

## Rodada 2 · E · 23/12/2026

| Ressalva | Ajuste |
|---|---|
| E1. A releitura do HEAD por B não era provada | Novo cenário: o HEAD muda depois da conclusão e antes da consulta de B, e outra sessão consulta de outra worktree. Copiar o HEAD do aviso agora falha |
| E2. Troca de branch entre `begin` e commit não era ensaiada | Novo cenário, com o mesmo HEAD nas duas branches. Retirar a comparação de branch agora falha |
| E3. Faltavam os campos nos guias | Tabela de campos em PT e EN |
| E4. Baixa de sessão que respondeu `busy` | Explicada em PT e EN e provada num novo cenário: `target_busy`, cancelar, abrir outro aviso e dar baixa |
| E5. N4 incompleto | Texto completo no [BATCH-133](batch-133.md) |

O ensaio passou de 13 para 16 cenários. `src` e `dist` do Hub não mudaram.

| Suíte do mcp-hub, rodada 2 | Testes | Aprovados | Falhas | Pulados |
|---|---|---|---|---|
| Windows (Node 24.21.0) | 218 | 215 | 0 | 3 |
| Linux (Node 26.5.1, contêiner sem rede) | 218 | 213 | 0 | 5 |

Mutações nos consumidores: 22 (as 19 da rodada 1 e 3 novas), todas detectadas com os testes finais. Links, âncoras e estrutura PT/EN conferidos de novo. O validador
mantém somente as três falhas anteriores a este lote.

## Fechamento · 23/12/2026

**Reconferência do revisor D: favorável.** E1 a E5 fechados. Registro feito a partir do resumo transmitido pelo Arquiteto de Execução.

Publicado em `origin/main` no commit `9fefa82f59ba5cd5cf47b5f07b680fe4f54b6adf`, sem push forçado. O README do Hub entrou no commit da REQ-131, `302baec`.
A CI do repositório não roda a suíte do `mcp-hub`: a prova é local, em Windows e Linux. Homologação humana pendente pelo uso.
