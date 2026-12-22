# Infraestrutura dos agentes · requisições

## Onda de 21/12/2026 · memória única

conn2flow-ai-workspace em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace, main, dupla supervisionada, categoria B. [CURRENT](../CURRENT.md). Um único bloco humano aprova [REQ-115](req-115.md) / BATCH-117, [REQ-118](req-118.md) / BATCH-120 e [REQ-119](req-119.md) / BATCH-121. Sem esse bloco, aguardar. As REQs 116 e 117 estão homologadas e fora da onda.

Arquiteto de Execução Opus 5.6 Medium. Aplicar c2f-persona-execution-architect e c2f-mdd-indexing-and-handoffs. Delegar a operação a dois a quatro subagentes diretos no total, sem recursão, reutilizados em correções. Preferência por quatro.

| Responsável | Modelo | Escrita exclusiva |
| --- | --- | --- |
| A | Opus 5.6 Medium | Hub, seus testes e lote 117 |
| B | Opus 5.6 Medium | Extensão VS Code, seus testes e lote 120 |
| C | Sonnet 5.6 Medium | Sync reverso, seus testes e lote 121 |
| D | Opus 5.6 Medium | Revisão independente em leitura, um parecer por lote |

Com três, A e B revisam a entrega um do outro e A revisa C. Com dois, um Opus assume A e depois B, o Sonnet assume C e a revisão cruzada, com revisão de C pelo Opus. Sem substituição silenciosa de modelo. Registrar modelo efetivo, esforço solicitado e o que for verificável. Se a delegação faltar, fornecer blocos manuais apenas das frentes sem dono.

Delegar a um executor o registro das aprovações por mdd meta set, a conferência de main, diffs, atribuições e os três preflights em sequência. Erro bloqueia a frente afetada e volta ao Master. Serializar atualizações de índices e builds. Preservar alterações anteriores, em especial no Hub, na extensão e nos dois scripts de sync. Cada repasse inclui persona, projeto, raiz absoluta, REQ/BATCH, arquivos, evidências, pendências, topologia e autonomia.

Exibir Live Todo. Rodar frentes independentes em paralelo. Revisar cada bloco e repetir as verificações após correções. Registrar aprendizados e limitações. Um relatório final ao Master sem novas aprovações intermediárias dentro do escopo. Homologação exclusiva de Otávio.

Sem commit, push, deploy, publicação, migração real, worktree, instalação global, alterações fora da matriz, alteração de skills, remoção de arquivos existentes ou mudanças em SPEC e instaladores. Usar destinos de teste descartáveis isolados. Não disparar tarefas reais, alterar templates reais por sync ou tocar a onda Home.

## Histórico

[REQ-112](req-112.md) reúne o plano de 14/12 e o recorte da matriz. Acionamento exclusivo pelo bloco humano correspondente.
