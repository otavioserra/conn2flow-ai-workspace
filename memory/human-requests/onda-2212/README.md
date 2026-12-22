# Infraestrutura dos agentes · onda de 22/12/2026

Projeto conn2flow-ai-workspace em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace, main, dupla supervisionada, categoria B local. [CURRENT](../CURRENT.md) · [REP-030](../../reports/REP-030-onda-2112-memoria-unica.md) · [lotes](../../implementation/onda-2212/README.md).

O envio do bloco de Otávio aprovando as três REQs autoriza a onda inteira, inclusive correções internas e repetição de testes. Até lá são rascunhos. Não reabrir a onda anterior. A aprovação não homologa lotes.

| Frente | Requisição | Lote | Responsável |
| --- | --- | --- | --- |
| A · extensão | [REQ-120](req-120.md) | [BATCH-122](../../implementation/onda-2212/batch-122.md) | Opus 5.6 Medium |
| B · Hub | [REQ-121](req-121.md) | [BATCH-123](../../implementation/onda-2212/batch-123.md) | Opus 5.6 Medium |
| C · instruções | [REQ-122](req-122.md) | [BATCH-124](../../implementation/onda-2212/batch-124.md) | Sonnet 5.6 Medium |
| D · revisão | Três pareceres separados | Somente leitura | Opus 5.6 Medium |

O Arquiteto de Execução Opus 5.6 Medium coordena conforme c2f-persona-execution-architect e FEAT-030. Dois a quatro subagentes diretos no total, sem recursão. Preferir quatro. Com três, A e B revisam mutuamente as entregas e B revisa C. Com dois, Opus assume A e depois B, Sonnet assume C, revisão cruzada. Confirmar modelos e registrar esforço solicitado e observável. Se indisponível, devolver bloco manual da frente sem dono, sem substituição silenciosa.

1. Exibir Live Todo consolidada. Delegar a um único executor o registro sequencial das três aprovações via mdd meta set e dos preflights. Conferir também os caminhos de código manualmente. Falha bloqueia a frente afetada. Fotografar branch, status, stage, diffs mistos, arquivos sem rastreamento e exclusões prévias. Preservar alterações de terceiros. Evitar duplicar atribuições.
2. Distribuir usando c2f-mdd-indexing-and-handoffs, c2f-persona-executor e c2f-persona-reviewer. Incluir projeto, raiz absoluta, REQ/BATCH, branch, escopo, topologia, autonomia, evidências e pendências em cada repasse. Um dono por arquivo. Frentes independentes em paralelo. Compilações, sincronizações e alterações de índices em sequência e foreground.
3. Cada executor registra antes/depois e comandos no próprio lote. D revisa os deltas, comprova as correções e devolve cada achado ao autor. Repetir verificações completas da frente após correções. Um retorno ao Master com parecer individual, dificuldades, aprendizados e limites. Somente Otávio homologa.

Sem commit, push, distribuição, deploy, release, publicação, VSIX, worktree, exclusão de arquivos existentes, escrita em satélites ou operações contra sessões, filas, remotos ou serviços reais. Sem alteração de SPEC, instaladores, sync reverso ou CURRENT de terceiros. Usar apenas ambientes de teste isolados, sem credenciais. Não reiniciar clientes, alterar quadro externo, enviar avisos nem hibernar a máquina.
