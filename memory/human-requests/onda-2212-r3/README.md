# Terceira onda de 22/12 · preservação da memória e operação do painel

Projeto conn2flow-ai-workspace em ~/OneDrive/Documentos/GIT/conn2flow-ai-workspace, main, dupla supervisionada, categoria B. [CURRENT](../CURRENT.md) · [REP-032](../../reports/REP-032-onda-2212-r2-painel-indices-e-regras.md) · [lotes](../../implementation/onda-2212-r3/README.md). Onda aprovada por Otávio em 22/12/2026 e executada, com revisão independente: REQ-126 e REQ-127 favoráveis, REQ-128 e REQ-129 favoráveis com ressalvas. Aguarda testes manuais e homologação de Otávio; nada homologado. Retorno: [REP-033](../../reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md). As aprovações da onda anterior não autorizam esta. Testes manuais e homologação humana ao fim da sequência.

| Frente | Escopo | REQ e BATCH |
| --- | --- | --- |
| A · Opus 5.6 Medium | Painel e isolamento dos testes | [REQ-126](req-126.md) / [BATCH-128](../../implementation/onda-2212-r3/batch-128.md) |
| B · Opus 5.6 Medium | Recibos do Hub Python | [REQ-127](req-127.md) / [BATCH-129](../../implementation/onda-2212-r3/batch-129.md) |
| B · mesmo agente após a 127 | Seleção segura no compact | [REQ-128](req-128.md) / [BATCH-130](../../implementation/onda-2212-r3/batch-130.md) |
| C · Sonnet 5.6 Medium | Kits e regras PT/EN | [REQ-129](req-129.md) / [BATCH-131](../../implementation/onda-2212-r3/batch-131.md) |
| D · Opus 5.6 Medium | Revisão independente em leitura | Parecer por REQ |

## Coordenação e autorização

Arquiteto de Execução Opus 5.6 Medium coordena sem implementar. Aplicar FEAT-030 e c2f-mdd-indexing-and-handoffs. Até quatro agentes diretos no total, sem recursão. Reutilizar autores nas correções. Preferir quatro. Com três, A e B revisam mutuamente e B revisa C. Com dois, Opus assume A e B em sequência e Sonnet assume C, com revisão cruzada. Registrar modelos e esforço observáveis, sem substituição silenciosa. Devolver bloco manual de tarefas sem dono se necessário.

Após o bloco humano aprovando as quatro REQs e a [CR-003](../../change-requests/CR-003-retencao-segura.md), exibir Live Todo. Um executor registra aprovações com mdd meta set, executa os cinco preflights, confere referências e fotografia inicial de main, stage, alterações mistas e arquivos novos. Serializar gravações de índice e builds em foreground. Falha ou colisão bloqueia só a frente afetada. Repasses com persona, projeto e raiz absoluta, REQ/BATCH, arquivos, evidências, pendências, branch, topologia e autonomia. Cada autor mantém o próprio lote. Revisão por bloco com repetição após correções e retorno único ao Master. Sem iniciar os encaminhamentos do Core.

## Antes de qualquer suíte

- Auditoria prévia dos testes e dependências transitivas. Trabalhar em ambiente descartável sem Core vizinho. Definir MDD_TEST_NO_PHP=1, GIT_ALLOW_PROTOCOL=file, GIT_TERMINAL_PROMPT=0 e GCM_INTERACTIVE=never, conferindo propagação. Essas variáveis não isolam todos os processos. Interceptar ou substituir executáveis antes da chamada. Se não puder comprovar isolamento, não executar a prova afetada e registrar a limitação.
- Proibido rodar CLI do Core, inclusive em cópia, ou release real ou simulado por script de produção. Sem rede externa, janelas, prompts interativos, processos de publicação, deploy, sync real, instalação, dados privados, recibos reais ou chamadas a serviços ativos. Usar entradas sintéticas e dublês inofensivos. D segue as mesmas restrições. Reter roteiros reproduzíveis sanitizados, comandos e logs por tentativa, inclusive falhas, em testes ou raw/active. Não apagar evidências ao finalizar.
- Sem commit, push, worktree, retirada, migração ou arquivamento real. Não executar compact na matriz, c2f memory:index, indexação global, dispatch, alteração de satélites, SPEC, documentos numerados, notificações, quadro ou hibernação. Nenhuma edição na inbox real. Apenas índices temáticos da onda. Preservar pendências anteriores. Relatório final com roteiro manual consolidado em ordem segura, sem pedir ao operador provas intermediárias.
