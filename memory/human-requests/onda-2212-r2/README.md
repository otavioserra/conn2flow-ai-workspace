# Segunda onda de 22/12/2026 · painel, índices e instruções

conn2flow-ai-workspace em C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace, main, dupla supervisionada, categoria B local. [CURRENT](../CURRENT.md) · [REP-031](../../reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md) · [lotes](../../implementation/onda-2212-r2/README.md). Onda nova, sem reabrir a primeira. Somente o bloco explícito de Otávio aprova estas três REQs: aprovada por Otávio em 22/12/2026, executada no mesmo dia com revisão independente; aguarda testes manuais e homologação de Otávio ([REP-032](../../reports/REP-032-onda-2212-r2-painel-indices-e-regras.md)). Os testes manuais e a homologação humana ficam para o fim.

| Frente | Escopo | REQ e BATCH | Modelo |
| --- | --- | --- | --- |
| A | Painel VS Code | [REQ-123](req-123.md) / [BATCH-125](../../implementation/onda-2212-r2/batch-125.md) | Opus 5.6 Medium |
| B | Indexador MDD | [REQ-124](req-124.md) / [BATCH-126](../../implementation/onda-2212-r2/batch-126.md) | Opus 5.6 Medium |
| C | Regras da matriz | [REQ-125](req-125.md) / [BATCH-127](../../implementation/onda-2212-r2/batch-127.md) | Sonnet 5.6 Medium |
| D | Parecer independente por frente | Somente leitura | Opus 5.6 Medium |

## Coordenação

Arquiteto de Execução Opus 5.6 Medium conforme FEAT-030. Mostrar Live Todo e delegar operações. Até quatro subagentes diretos, sem recursão, reutilizados nas correções. Com três, A e B revisam mutuamente e B revisa C. Com dois, Opus assume A depois B e Sonnet assume C, revisão cruzada. Conferir capacidades, registrar modelo e esforço verificável. Se faltar delegação ou modelo, devolver blocos manuais apenas das frentes sem dono. Repasses por c2f-mdd-indexing-and-handoffs com persona, projeto, raiz absoluta, REQ/BATCH, branch, escopo, evidências, pendências, topologia e autonomia.

1. Delegar a um executor o registro das aprovações via mdd meta set em sequência e os três preflights. Conferir caminhos inclusive ocultos, branch, hashes, diff, stage e atribuições concorrentes. Preservar arquivos e exclusões preexistentes. Um dono por arquivo. Falha bloqueia somente a frente afetada. Não rodar mdd index global na matriz. Regenerar apenas índices temáticos necessários.
2. Paralelizar as três frentes após confirmar isolamento. Serializar builds e atualizações de índices. Nenhum teste pode disparar a interface de Otávio. Provar defeitos anteriores por inspeção ou dublês antes do efeito, inclusive na revisão. Bloquear transportes remotos antes dos testes, inclusive GIT_ALLOW_PROTOCOL=file para processos Git, desabilitar prompts e conferir o executável resolvido. Não confiar só em PATH. Sem rede, abertura de janelas, seleção de programas, clone remoto, shell interativo ou reinício de clientes. Se não houver isolamento, substituir por teste controlado ou registrar a lacuna.
3. Registrar evidências e versão testada por tentativa em destino próprio. Preservar os logs de falhas mesmo após repetição verde. Não atribuir causa sem prova. Revisar cada frente e repetir as verificações após mudanças. Entregar um único relatório com achados por lote, limitações e roteiro manual consolidado para Otávio ao fim.

Sem alteração no Core, Site, Home ou demais satélites. Sem executar comandos reais do painel, release, deploy, sync de projetos, fila, publicação, commit, push, worktree, instalação global, retirada, arquivamento, notificações, atualização de quadro ou hibernação. Sem mexer em skills, instaladores ou SPEC. O [encaminhamento ao Master do Core](core-release.md) é independente e não autoriza execução.
