---
id: "BATCH-126"
title: "Índice dos recibos e diagnóstico da janela MDD"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Preservar o índice JSON de raw/inbox e medir excessos de memória sem arquivar nem ocultar pendências."
summary_medium: "Preservar o índice JSON de raw/inbox e medir excessos de memória sem arquivar nem ocultar pendências.\nSegunda onda de 22/12, revisão individual e retorno único ao Master."
request: "REQ-124"
branch: "main"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-126 · Índice dos recibos e diagnóstico da janela MDD

**Parecer do Master em 22/12.** Favorável ao Client. Seis testes focados repetidos com sucesso. A inbox tinha 35 JSON e 35 links. [REQ-127](../../human-requests/onda-2212-r3/req-127.md) cobre o produtor Python que ainda sobrescreve notas. [REQ-128](../../human-requests/onda-2212-r3/req-128.md) trata a seleção por antiguidade. Compact sem aplicação é simulação. Exigir ensaio e decisão posterior antes de arquivar. Manter alertas sem ocultar pendências. [Core](../../human-requests/onda-2212-r3/core-indice.md) depende de lote próprio. Homologação humana pendente.

[REQ-124](../../human-requests/onda-2212-r2/req-124.md) · [Guia da onda](../../human-requests/onda-2212-r2/README.md). Aprovada por Otávio em 22/12/2026, em execução.

- [x] Registrar autorização, responsável, preflight, estado inicial e isolamento. Otávio aprovou a REQ-124 em 22/12/2026. Responsável: B (Opus 5.6 Medium); revisão: D (Opus 5.6 Medium). Preflight r1-t1 com código 0, sem erros nem avisos ([log](../../raw/active/onda-2212-r2/coordenacao/preflight-req-124-r1-t1.log)). Estado inicial: main em b33b93d2edf2c16366c0f880afcc45d2bed1dbc4, stage e stash vazios, 521 entradas em git status (1102 com -uall), 15 exclusões preservadas ([fotografia](../../raw/active/onda-2212-r2/coordenacao/manifest-sha256.txt)). Isolamento: escrita restrita a tools/mdd-client/ e este lote; há um observador concorrente gravando em memory/raw/.
- [x] Apresentar evidências antes/depois e resultados por critério.
- [x] Revisar o diff, preservar logs de falhas e repetir verificações após ajustes.
- [x] Registrar parecer, limitações e roteiro manual para o fim da sequência.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/onda-2212-r2/coordenacao/preflight-req-124-r1-t1.log`, SHA-256 `8d817fbe9d43090ecb3c9648bd46b0074587a6219937b3ed3cc86ee48f055398`. O que provava: preflight da REQ-124 com código 0, sem erros nem avisos.
> - `memory/raw/active/onda-2212-r2/coordenacao/manifest-sha256.txt`, SHA-256 `7da5ce020e3eda7ac92e488553e492aeed5f6d8ecf8cbcb53affc77bf9b270f4`. O que provava: fotografia inicial da árvore, com o SHA-256 de 3.530 arquivos.

## Rodada 1 · B · 22/12/2026

Devolvida por D com correções; ver rodada 2 e parecer final.

### O defeito

O Hub (`tools/mdd-hub/src/mdd_hub/evolution.py:64-73`) grava recibos JSON em `memory/raw/inbox` e lista cada um em `index.md`. O Client tinha dois caminhos que desfaziam isso:

- `core/indexer.py`, `render()`: só lista `.md`, então trocava a lista por uma tabela vazia. Atingia `mdd index` global e explícito, a ferramenta MCP e `meta set` em `.md` da pasta.
- `memory.py`, `update_index()`: `mdd init` e `mdd compact --apply` acrescentavam uma tabela genérica depois da lista.

### A correção

Módulo novo `core/receipts.py`, chamado pelos dois caminhos. Vale só para `memory/raw/inbox` do repositório; `memory/inbox`, `memory/inbox/feedback` e as demais pastas seguem com a tabela.

| Caso | Decisão | Motivo |
| --- | --- | --- |
| Pasta igual | Mesmos bytes do produtor | Senão os dois se alternariam |
| Recibo novo | Entra em ordem | É o inventário da pasta |
| Recibo ausente | Sai só da lista gerada do topo (regra da rodada 2) | O produtor também retira; o que é da pessoa não se apaga |
| Pasta vazia | Título e nada mais, sem tabela | É o que o produtor escreve |
| `.md` na pasta | Não entra sozinho; link escrito à mão fica | O produtor não lista `.md` |
| Texto, seções e links externos | Ficam como estão, com BOM e fim de linha | Só a seção do título é mantida |
| Índice já estragado pelo Client | A tabela sai e a lista volta | Reparo na próxima regeneração |
| Nome que quebraria o Markdown | Rótulo escapado e link codificado | O produtor não gera esses nomes; os comuns seguem iguais |

O conteúdo dos JSON não é aberto. A trava `memory/.mdd.lock` e a recusa de links e junctions continuam. Como o Hub usa outra trava, o Client confere a pasta de novo depois de gravar e refaz o índice se chegou recibo no meio.

### Evidências

| Prova | Antes | Depois |
| --- | --- | --- |
| Testes novos (`tests/test_receipts_index.py`) | 31 falhas, 5 aprovados | 36 aprovados |
| Suíte do Client | 401 aprovados, 1 falha da montagem da prova | 438 aprovados |
| Renderização da inbox real, em memória | 0 links JSON | igual ao arquivo, 35 recibos |
| Mutações do código novo | | 22 de 22 detectadas pelos testes |
| Fuzz, 6000 índices aleatórios | | 0 problemas |

- Os 5 testes que já passavam no código antigo garantem que as outras pastas não mudaram.
- A falha da baseline é `test_cli_unhealthy_and_sync`: a cópia antiga ficou em temp e não achou a matriz. Com `MDD_MATRIX`, passou.
- O teste de concorrência usa o produtor real do Hub, com 40 recibos gravados enquanto o Client regenera em repositório temporário.
- `ruff`: limpo nos arquivos deste lote. Há 1 aviso antigo, `UP012` em `tests/test_memory_single_req122.py:112`, de outro lote.

Logs: [pasta do lote](../../raw/active/onda-2212-r2/batch-126/).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/onda-2212-r2/batch-126/`, 26 de 60 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

### Execução do CLI real do Core: nenhuma

`tests/test_indexer.py` chama `php ../conn2flow/cli/c2f.php` quando o Core está ao lado. Todas as execuções deste lote usaram `MDD_TEST_NO_PHP=1`, então nenhum comando do CLI rodou e nada foi gravado por ele ([prova](../../raw/active/onda-2212-r2/batch-126/r1-t1-prova-sem-php.log)). As demais travas: `GIT_ALLOW_PROTOCOL=file`, sem prompts e proxy HTTP apontado para porta morta. `mdd eval` usa provedor determinístico, sem rede.

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/onda-2212-r2/batch-126/r1-t1-prova-sem-php.log` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `9ffc559e7936497d54d40b4361680c056790fd09be3d3a0d045bce83dc0f5d15`. O que provava: as execuções tinham `MDD_TEST_NO_PHP=1`, a variável que impede a suíte de chamar o CLI em PHP.

### Paridade com o Core, por leitura

O Core tem o mesmo defeito em `cli/src/Support/Memory/Indexer.php:288-314`: `render()` só lista `.md`. Ele é chamado por `index()` (linha 365) e `set()` (linha 431). **`c2f memory:index` na matriz ainda apaga a lista.** Precisa de REQ própria no Core. A paridade em execução não foi testada, por regra da onda.

### Falhas ocorridas, com logs preservados

1. `r1-t1` dos testes novos: 2 falhas, ambas do próprio teste (nome de função e nome de arquivo inválido no Windows).
2. Fuzz `r1-t1` parou por nome inválido no Windows. O `r1-t2` achou um defeito real: índice sem nenhum título mudava na segunda regeneração. Corrigido, com teste.
3. Fuzz `r1-t3` acusou perdas falsas, por erro do meu critério. O `r1-t4` achou outro defeito: nome com `&` em linha anotada contava como listado. Corrigido, com teste.
4. Mutações `r1-t1`: 5 de 22 sobreviveram; casos acrescentados aos testes. O `r1-t2` nem começou, por pasta temporária não limpa; `r1-t3` é a válida.
5. Primeira suíte da baseline cortada pelo meu limite de 590 s; repetida.

### Limitações

- O produtor reescreve o índice do zero. Anotação feita à mão sobrevive ao Client, mas some quando o Hub grava o próximo recibo. Corrigir exige mexer no Hub, fora do escopo.
- Índice que não esteja em UTF-8 faz o comando parar com erro, sem gravar nele. Na regeneração global, os índices já processados ficam atualizados.
- Um documento `.md` dentro da inbox não aparece no índice.
- No Windows, Hub e Client gravando no mesmo instante podem receber erro de arquivo em uso. O teste repete a operação; o código não.
- Linux e macOS não foram testados.

### Diagnóstico da janela

[Levantamento completo e plano](../../raw/active/onda-2212-r2/batch-126/diagnostico-janela.md). Nada foi arquivado.

| Pasta | Ativos | Elegíveis por homologação |
| --- | --- | --- |
| human-requests | 15 | 12 |
| implementation | 15 | 10 |
| reports | 19 | 2 |
| Checklist, seções de lote | 14 | 7 |

Requisições, lotes e checklist cabem em dez só com itens homologados. Relatórios não: 17 aguardam decisão. Backlog (36), validation (30) e feedback (23) também passam de dez, mas `mdd status` não os mede. O `mdd compact` padrão escolheria relatórios ainda abertos, por data; não usar.

### Aprendizados e sugestões para skills

- Global, `c2f-mdd-indexing-and-handoffs`: `raw/inbox` tem índice próprio do Hub; não rodar `c2f memory:index` na matriz até o Core ser corrigido.
- Global, `mdd-memory-gardening` e `mdd-workflow`: usar `mdd compact --approved-only` em cópia antes de aplicar; o modo padrão ignora status.
- Global, `project-validation`: conferir se a suíte chama CLI real de repositório vizinho. Fuzz e mutação acharam o que os testes escritos à mão não pegaram.
- Local, Client: `MDD_TEST_NO_PHP=1` deveria ser o padrão, com a paridade ligada por escolha.

### Roteiro manual para Otávio

1. Em `memory/raw/inbox/index.md`, conferir que há uma linha para cada JSON da pasta.
2. No terminal, na raiz: `mdd index memory/raw/inbox`. Esperado: o caminho do índice e nenhuma mudança na lista.
3. Abrir dois links da lista e conferir que levam ao JSON.
4. Ler o plano de arquivamento e decidir os itens do fim do documento.

## Rodada 2 · B · 22/12/2026

Resposta à devolução de D (124-1 a 124-4). Paridade com o Hub, junctions, concorrência, diagnóstico e plano já estavam confirmados por ele.

### A regra ficou mais simples

O Client só reescreve a lista gerada que vem logo abaixo do título. Depois da primeira linha de qualquer outro tipo, nada sai, mesmo que aponte para um recibo que já não existe. Esta regra substitui a da rodada 1 para recibo ausente.

| Achado | Correção |
| --- | --- |
| 124-1, item humano apagado | Recibo ausente só sai da lista gerada do topo. Linha após texto, item livre ou linha em branco fica. Título sublinhado (setext) encerra a seção. |
| 124-2, reparo apagava texto humano | O reparo ignora cercas, comentários e marcadores citados em prosa. Tabela solta só é tratada na seção do título, e só saem linhas com formato gerado. |
| 124-3, testes que faltavam | Nota só aninhada, BOM colado ao título e linha de abertura de cerca e de comentário. |
| 124-4, desistência em silêncio | Aviso `[INDEX-WARNING]` em stderr. O comando não falha e o stdout do MCP fica limpo. |

Dois pontos para D conferir:

- **Região entre marcadores fora da seção do título.** O Client antigo a acrescentava no fim do arquivo, às vezes sob outra seção. Ela sai se o conteúdo for todo gerado. Se houver uma linha humana dentro, os marcadores e essa linha ficam.
- **Nota na célula de resumo.** Preservada nas linhas geradas pelo `update_index`. Em linha de documento `.md` do gerador antigo não dá para distinguir nota de resumo, e ela sai.

### Evidências

| Prova | Código da rodada 1 | Rodada 2 |
| --- | --- | --- |
| Testes do lote | 65 falhas, 45 aprovados | 110 aprovados |
| Suíte do Client, em duas partes | 438 aprovados | 512 aprovados |
| Mutações | 22 de 22, antes da devolução | 43 de 43 detectadas |
| Fuzz de preservação | 3350 problemas em 20 mil | 1 em 160 mil, falso |

- O oráculo novo exige que toda linha não gerada da entrada apareça na saída, em ordem, e que entradas de recibo abaixo de texto humano também fiquem. Confere ainda BOM, fim de linha, paridade e repetição.
- O caso restante é do oráculo: ele tomou por título um texto dentro de comentário.
- `ruff` limpo nos arquivos do lote. Toda execução usou `MDD_TEST_NO_PHP=1`.

### Falhas ocorridas na rodada, com logs preservados

1. `r2-t1` dos testes: 5 falhas. Quatro mostraram que um recibo saía da lista ao ser citado abaixo, corrigido. Uma era do teste.
2. Fuzz `r2-t1`: reparo que precisava de duas passadas, corrigido. Fuzz `r2-t3`: com a pasta vazia, uma linha protegida subia ao topo e sairia na passada seguinte, corrigido com teste.
3. `r2-t3` dos testes: 1 falha, por montagem que nenhum gerador produz. Teste ajustado.
4. Mutações: `r2-t1` com 5 sobreviventes, interrompida para corrigir o código, e `r2-t2` com 6. Viraram testes ou eram condições redundantes, removidas. A válida é `r2-t3`.

### Limitações novas

- Uma linha gerada que ficou abaixo de anotação vira link morto quando o recibo sai. É a escolha pedida: na dúvida, manter.
- Depois de uma anotação no meio da lista, recibos novos entram no topo, fora da ordem alfabética.

## Parecer independente · D · 22/12/2026

**Favorável à rodada 2**, comunicado pelo coordenador. Não é homologação, que cabe só a Otávio.

- Fuzz próprio de D: 0 problemas em 38.966 casos.
- Suíte do Client: 512 aprovados, 0 falhas. Mutações: 17 de 17 detectadas.
- `[INDEX-WARNING]` conferido no MCP por stdio real.
- Confirmados os dois pontos levados à revisão: região fora da seção do título e nota na célula de resumo.
- Confirmado que o caso restante do meu fuzz era do oráculo.

Logs: `r2-*-r124-*` na [pasta da revisão](../../raw/active/onda-2212-r2/revisao/).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/onda-2212-r2/revisao/`, 41 de 81 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.
