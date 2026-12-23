---
id: "BATCH-136"
title: "Concorrência na inbox do mdd-client e .gitignore de travas e estado local"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Proteger a escrita concorrente do índice da inbox no mdd-client e adicionar travas/estado operacional local ao .gitignore."
summary_medium: "Proteger a escrita concorrente do índice da inbox no mdd-client e adicionar travas/estado operacional local ao .gitignore.\nReserva de lote da Onda 5; executar após fechamento da Onda 4."
request: "REQ-134"
---

# BATCH-136 · Concorrência na inbox do `mdd-client` e `.gitignore` de travas

[REQ-134](../../human-requests/melhorias-p0/req-134.md) · [Guia da Onda 5](../../human-requests/melhorias-p0/README.md). Implementado, com parecer final favorável. Commit `20ab20a`. Aguarda homologação de Otávio.

- [x] Confirmar base publicada pós-Onda 4 (`REQ-130` concluída) e rodar preflight. Base `0c704cb`; preflight feito pela coordenação.
- [x] Implementar verificação de bytes/re-leitura no `mdd-client` + regras restritas no `.gitignore` + `fail-fast: false`.
- [x] Provar ensaio concorrente, Ruff, Pytest (`>=95%`) e smoke.
- [x] Revisão independente da rodada 1: favorável com ressalvas, sem impeditivos.
- [x] Reconferência do revisor sobre a rodada 2: parecer final favorável.
- [x] CI remota verde nos quatro ambientes, em `20ab20a`: [CI 51345381904](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51345381904).
- [ ] Homologação humana. Só Otávio homologa.

## Rodada 1 · Executor B · 23/12/2026

### Como funciona

Vale somente para `memory/raw/inbox/index.md`, em `indexer.write_index`:

1. Lê os bytes do índice e monta o texto novo a partir deles.
2. Grava ao lado e, logo antes da troca, lê o índice de novo. Se mudou, surgiu ou sumiu, descarta e recomeça.
3. Depois de gravar, confere outra vez, até o índice corresponder à pasta.

São até 100 tentativas, com pausa de 0,05 s após conflito ou acesso negado, como no Hub: cinco segundos só de pausas, mais o tempo de ler a pasta em cada tentativa. As regras de reconhecimento de linhas da REQ-130 não mudaram, e nada em `tools/mdd-hub` foi alterado.

| Situação | Client | Hub |
| --- | --- | --- |
| Índice não para de mudar | Aviso `[INDEX-WARNING]` e término com sucesso, sem sobrescrever a nota | Erro; tenta no ciclo seguinte |
| Arquivo em uso durante todas as tentativas | `PermissionError`, como antes, agora só depois de insistir | `ValueError` |
| Índice fora de UTF-8 | Erro, arquivo intacto | Igual |

A primeira linha é uma diferença deliberada, decidida pela coordenação: um erro faria `mdd meta set` desfazer a alteração do documento.

### Arquivos e motivo

| Arquivo | Motivo |
| --- | --- |
| `core/indexer.py` | Ciclo de gravação, usado por `mdd index`, `update_index` e `meta set`. No `meta set` de documento da inbox, a conferência também protege o próprio documento, inclusive ao desfazer |
| `core/receipts.py` | Só os limites (tentativas e pausa), iguais aos do Hub, com teste |
| `storage.py` | A conferência precisa acontecer entre gravar o temporário e trocar o arquivo, dentro de `write`. O parâmetro é opcional |
| `memory.py` | `update_index` montava o texto antes do ciclo e falhava no primeiro acesso negado. E `compact`, ao desfazer, apagava a nota que `update_index` tinha preservado |
| `tests/test_receipts_index.py` | Testes novos e adaptação de dois dublês ao parâmetro opcional |
| `.gitignore`, `.github/workflows/mdd-python.yml` | Itens 2 e 3 da REQ |

Quem mais usa essas funções não mudou: `write` sem o parâmetro faz o mesmo que antes, e só a inbox o informa. `test_indexer.py`, `test_retention.py` e os demais testes passam sem nenhuma alteração.

### Ensaio de estresse

Processos reais em pasta temporária: uma pessoa grava 300 notas, uma a cada 5 ms, enquanto o Client regenera sem parar. Cada célula soma 5 repetições (1.500 notas). "No lugar" acrescenta ao arquivo, "troca" substitui o arquivo e "trunca" zera e regrava.

Só o Client grava o índice; os recibos surgem e saem da pasta:

| Rota | Modo | Windows, base | Windows, novo | Linux, base | Linux, novo |
| --- | --- | --- | --- | --- | --- |
| `index` | no lugar | 228 | 0 | 1.145 | 0 |
| `index` | troca | 354 | 0 | 1.133 | 0 |
| `index` | trunca | 326 | 0 | 1.251 | 0 |
| `update_index` | no lugar | 259 | 0 | 1.137 | 0 |
| `update_index` | troca | 381 | 0 | 1.074 | 0 |
| `update_index` | trunca | 344 | 0 | 1.147 | 0 |
| `meta set` | no lugar | 225 | 0 | 1.100 | 0 |
| `meta set` | troca | 347 | 0 | 1.102 | 0 |
| `meta set` | trunca | 333 | 0 | 1.256 | 0 |

Com o Hub real gravando junto, código novo, Windows:

| Modo | Hub sozinho | Hub + `index` | Hub + `update_index` | Hub + `meta set` |
| --- | --- | --- | --- | --- |
| no lugar | 14 | 2 | 7 | 16 |
| troca | 0 | 0 | 0 | 1 |
| trunca | 0 | 1 | 84 | 0 |
| trunca, 25 repetições (7.500 notas) | 52 | 252 | 1 | não medido |

No Linux, Hub sozinho e Hub + `index`: 0 em 1.500 nos três modos. Numa versão anterior desta rodada, na base, `index` com o Hub perdeu 643 (no lugar) e 712 (troca) em 3.000; com a conferência, 40 e 0.

### Janela residual

Não é zero. Entre a última conferência e a troca, uma gravação externa se perde sem aviso. A troca leva, em geral, de 0,2 a 1,4 ms no Windows, com picos maiores. Nesse ensaio o Hub faz quase todas as trocas, e as perdas ocorrem também com ele sozinho.

**Caso mais grave, no Client e no Hub:** se um programa zera o arquivo antes de regravar e a conferência cai nesse instante, perde-se todo o texto da pessoa, e não só a última nota. Em 30 repetições de cada, ocorreu uma vez com o Hub sozinho (49 notas), uma com Hub + `update_index` (84) e uma com Hub + `index` (244). Com os dois gravando, não foi possível saber qual deles perdeu. A causa foi confirmada pelo revisor (rodada 2). Tratar arquivo zerado como "em gravação" exige mudar Client e Hub juntos: fica como encaminhamento ao Master.

### Verificações

| Execução | Ruff | pytest | Cobertura | Smoke |
| --- | --- | --- | --- | --- |
| Windows, Python 3.12.4, árvore real | Aprovado | 1.042 aprovados, 0 falhas | 96,29% | PASS |
| Windows, Python 3.11.9 portátil, cópia | Aprovado | 1.039 aprovados, 2 falhas do ambiente portátil, 1 pulado | 96% | PASS |
| Linux, Python 3.13, contêiner descartável | Aprovado | 1.039 aprovados, 0 falhas, 3 pulados | 96,14% | PASS |

As 2 falhas do 3.11 são de `test_mcp.py`: o servidor é aberto sem `PYTHONPATH`, de que o Python portátil dependia. Com os caminhos configurados no próprio Python, o arquivo inteiro passa.


- Os testes novos forçam a intercalação, sem depender de tempo. No código da base, 31 dos 42 casos novos falham (com os limites acrescentados, para o teste poder rodar); os demais descrevem comportamentos que já eram corretos.
- Doze mutações, uma por proteção: 12 detectadas.
- Paridade: o mesmo roteiro de interferências roda no Client e no Hub e compara todos os bytes da pasta.

### `.gitignore`

- `**/.mdd.lock` cobre também `memory/.mdd.lock`. Conferido com `git check-ignore -v`, junto com `watcher-state/` e `ai-watch/`.
- Nenhuma regra alcança `human-requests`, `implementation`, `reports`, `decisions`, `backlog`, `raw/inbox` nem o restante de `raw/active` e `raw/archive`.
- Nenhum arquivo rastreado nesses caminhos; nada foi removido do disco ou do índice. Deixam de aparecer como não rastreados 9 arquivos de `watcher-state/` e 12 de `ai-watch/`.
- **Ressalva para o Master:** a regra de `ai-watch/`, como a REQ pede, oculta também `sources.yml` e os 11 pareceres dessa pasta. Se algum deve ser versionado, precisa de exceção ou de `git add -f`.

### Limitações

- `mdd compact` pode reparar um link escrito no índice da inbox. Essa gravação confere o arquivo, mas antes de criar o temporário: a janela é maior que a das três rotas. O mesmo vale quando ele desfaz a operação. Não foi alterado porque está fora das três rotas.
- `mdd meta set` no próprio `index.md` da inbox recusa com erro se o arquivo mudar no meio, sem perda; basta repetir.
- Em disputa contínua, o Client segura `memory/.mdd.lock` até o fim das tentativas, e outro comando `mdd` responde que a trava está em uso. Cada tentativa relê a pasta: medi 0,03 s com 30 recibos, 0,19 s com 300 e 2,2 s com 3.000, só para ler e montar. Com 3.000 recibos, 100 tentativas podem levar minutos (cálculo, não medido até o fim).
- Python 3.12 no Linux não foi executado aqui; a CI cobre.

## Rodada 2 · Ressalvas do revisor · 23/12/2026

| Achado | Correção |
| --- | --- |
| B1: `meta set` na inbox lia o índice antes do ciclo de repetição e falhava no primeiro acesso negado | Na inbox, essa leitura saiu; `write_index` lê e insiste. A pasta deixa de ser percorrida uma vez a mais. As outras pastas seguem iguais. Se o índice não puder ser gravado, o documento volta aos bytes originais, com teste para índice fora de UTF-8 e para acesso sempre negado |
| B2: três mutações sobreviviam | Três leituras negadas nas três rotas, com relógio simulado: exige exatamente três pausas e o índice completo. Índice ausente tratado como vazio também ganhou teste: ao desfazer, `compact` deve remover o índice que criou, e não deixar um arquivo vazio |
| B3: "cerca de cinco segundos" só vale para pastas pequenas | Comentário em `core/receipts.py` e limitação acima corrigidos. O algoritmo não mudou |

Com o índice fora de UTF-8, `meta set` agora grava o documento e o restaura, em vez de recusar antes. O resultado final é o mesmo, salvo se o próprio documento estiver em uso ou for editado nesse instante.

**Arquivo zerado.** O revisor confirmou a causa de forma determinística no Client, no Hub e na base. O defeito já existia, e esta mudança o reduz. Rodadas com perda total, só com o Client:

| Sistema | Base | Agora |
| --- | --- | --- |
| Windows | 8 de 25 | 0 de 25 |
| Linux, Python 3.13 | 8 de 10 | 0 de 10 |

Segue como encaminhamento ao Master, para Client e Hub juntos.

### Bloco repetido

| Execução | Ruff | pytest | Cobertura | Smoke |
| --- | --- | --- | --- | --- |
| Windows, Python 3.12.4, árvore real | Aprovado | 1.048 aprovados, 0 falhas | 96,29% | PASS |
| Windows, Python 3.11.9 portátil, cópia | Aprovado | 1.047 aprovados, 0 falhas, 1 pulado | 96,29% | PASS |
| Linux, Python 3.13, contêiner descartável | Aprovado | 1.045 aprovados, 0 falhas, 3 pulados | 96,14% | PASS |

- Mutações: 17 de 17 detectadas (as 12 da rodada 1 e 5 novas, entre elas as três do revisor).
- Testes novos contra o código da base: 34 dos 48 falham.
- Estresse, só o Client grava o índice, três rotas e três modos, 3 repetições de 300 notas por célula: 1 perda em 8.100 notas no Windows (rota `index`, no lugar), dentro da janela residual declarada; 0 em 8.100 no Linux.
- Estresse com o Hub junto, modo no lugar, 900 notas por linha, no Windows: Hub sozinho 18 perdas, com `index` 24, com `update_index` 20, com `meta set` 18.
- A primeira tentativa deste bloco foi interrompida por uma pausa pedida pelo operador. Os números acima são da repetição completa.

## Reconferência do revisor sobre a rodada 2

- Parecer final: favorável.
- Mutações: 20 de 20 detectadas.
- Intercalação: 26 de 26 sem perda.
- Paridade: 0 divergências.
- Documento restaurado idêntico em 20 de 20 casos.
- A perda isolada do estresse é a janela residual: 19 de 19 perdas medidas caíram entre a última conferência e a troca, com mediana de 0,33 a 0,42 ms.
- **Ressalva:** a restauração do documento por `meta set` não insiste se o próprio documento estiver em uso. Não há perda de texto; o comando termina com erro e o documento pode ficar com o status novo.
- Na data do parecer, estavam abertas a CI remota e a homologação humana. A CI ficou verde depois, em `20ab20a`.
