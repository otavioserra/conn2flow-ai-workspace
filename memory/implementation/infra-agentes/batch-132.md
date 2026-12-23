---
id: "BATCH-132"
title: "MDD Python · Índice de recibos e ajuda do CLI em Linux"
status: "ready-for-review"
date: "2026-12-22"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Investigar duas falhas do MDD Python em Linux sem reduzir a cobertura de recibos ou da ajuda do CLI."
summary_medium: "Investigar duas falhas do MDD Python em Linux sem reduzir a cobertura de recibos ou da ajuda do CLI.\nReproduzir a CI de ca032aa em isolamento e conferir a matriz multiplataforma."
---

# BATCH-132 · Validação do MDD Python

[REQ-130](../../human-requests/infra-agentes/req-130.md) · Acionada por Otávio, publicada em `origin/main` e com a CI verde. Aguarda homologação de Otávio. Base inicial: ca032aa, [CI 51112657276](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51112657276).

- [x] Reproduzir e diagnosticar os dois casos.
- [x] Registrar correções, testes e cobertura.
- [x] Revisão independente. Rodada 1: favorável com ressalvas. Parecer final, após o ajuste B1: favorável, sem impeditivos.
- [x] Rodada 3: corrigir a falha do Windows com Python 3.11.
- [x] Revisão independente da rodada 3: favorável.
- [x] Conferir a matriz remota após a publicação: verde nos quatro ambientes.
- [ ] Homologação humana. Só Otávio homologa.

## Rodada 1 · Implementador B · 23/12/2026

### Base

- `main` em `1e70554ef63e1a3958ba033bf24a06b0404dc36e`, igual a `origin/main`.
- [CI 51284535149](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51284535149) nesse HEAD, Ubuntu 3.12: 862 aprovados, 2 pulados, cobertura 95,97% e as mesmas 2 falhas de ca032aa. Os outros três jobs foram cancelados e o smoke não rodou.
- As REQ-127 e REQ-128 não alteraram a causa das duas falhas.

### Causas

| Falha | Causa | Tipo |
| --- | --- | --- |
| `test_hostile_names_make_one_valid_entry_each` | Índice antigo com nomes crus. Nome com quebra de linha ou barra invertida não era reconhecido e encerrava ali a lista gerada. O resto virava anotação: entradas duplicadas e recibos sem link válido, como `[<script>](<script>.json)` | Defeito de renderização, no Client e no Hub. O teste estava certo |
| `test_target_option_and_help` | O Typer força cores no GitHub Actions, e os códigos ANSI partem o nome da opção (`-` e `-root`). A opção `--root` funciona | Defeito de leitura no teste. Também ocorre no Windows |
| `tools/verify_mdd.py` (smoke) | Criava 12 relatórios sem homologação e esperava 2 arquivados. Desde a REQ-128, só sai documento homologado | Regressão do roteiro, vinda da REQ-128. Estava escondida na CI, porque o pytest falha antes |

### Correções

- `receipts.py` do Client e do Hub, com a mesma regra:
  - `_upgrade` escapa a entrada crua de um recibo que ainda está na pasta, somente dentro da lista gerada. Também repara o índice que a versão anterior deixou duplicado.
  - `LISTED` deixa de aceitar destino iniciado por `<` sem fechamento, que não é link válido. O teste da nota com `<script>` falha sem essa mudança.
  - Quando a nota começa com uma entrada crua, a separação por linha em branco é mantida, para ela não entrar na lista na execução seguinte.
- `test_req_preflight.py`: a ajuda é lida sem ANSI e testada sem cor e com cor. As seis palavras continuam exigidas. O teste antigo foi dividido em `test_target_option` e `test_help_lists_the_options_and_examples`.
- `test_receipts_index.py` e `test_receipts.py` do Hub: um item por linha, retirada de recibos também em POSIX, notas intactas, repetição sem mudança e paridade com nomes crus. Os casos novos usam nomes sintéticos e rodam também no Windows.
- `verify_mdd.py`: confere que 12 relatórios sem homologação não retiram nada e que 12 homologados retiram exatamente 2. As demais verificações foram mantidas.

### Antes e depois

`CI` e `GITHUB_ACTIONS` ativos, em cópias isoladas. Ruff aprovado em todas.

| Execução | Antes | Depois |
| --- | --- | --- |
| Linux, Python 3.13, suíte completa | 862 aprovados, 2 falhas, 2 pulados; 95,97% | 968 aprovados, 0 falhas, 2 pulados; 96,01% |
| Windows, Python 3.12, suíte completa | 865 aprovados, 1 falha; 96,19% | 970 aprovados, 0 falhas; 96,23% |
| Linux, Python 3.12, os três arquivos de teste alterados | 2 falhas | 300 aprovados, 0 falhas, 2 pulados |
| Smoke, Linux e Windows | Falha | PASS, 11 verificações |
| Cobertura de `receipts.py` do Client | 97% | 97% |
| Cobertura de `receipts.py` do Hub | 97% | 98% |
| 40 mil índices sintéticos, regras POSIX | 21.263 com linhas a mais | 0 com sobra, link inválido, nota final perdida ou mudança ao repetir |

Os 2 pulados são exclusivos do Windows. Na árvore real rodaram somente Ruff e os três arquivos de teste alterados: 302 aprovados.

Mutações: 23 de 23 detectadas. Cada correção foi desfeita separadamente, inclusive no Client e no Hub em separado.

### Limitações

- Python 3.11 não foi executado nas rodadas 1 e 2. Coberto na rodada 3 e na CI.
- Uma entrada crua colada na lista gerada, sem comentário junto, é tratada como gerada, mesmo que uma pessoa a tenha digitado. Fora da lista, ou com comentário, o texto não muda.
- Se o recibo com quebra de linha no nome já saiu da pasta, o texto cru dele permanece como anotação, e entradas cruas que estavam abaixo podem ficar repetidas.
- Barra invertida antes de pontuação em nota de uma pessoa: a nota não muda, então o link escrito nela continua apontando para outro nome no Markdown. O recibo ganha entrada própria, com link válido.
- Nome com CRLF dentro: a entrada crua continua repetida abaixo da válida, como em 1e70554.
- `_upgrade` tem custo quadrático somente com nomes hostis: 1.000 levam de 0,2 a 0,5 s, e 4.000, de 2,5 a 7 s. Nomes comuns não mudam. Sem otimização agora.
- Lista vazia: com duas linhas em branco após o título, as entradas cruas abaixo contam como anotação, e o recibo pode aparecer com dois links. Igual a 1e70554.
- O Hub em execução precisa ser reiniciado para carregar a regra nova.

## Rodada 2 · Parecer do revisor D e ajuste · 23/12/2026

**Parecer sobre a rodada 1: favorável com ressalvas, nenhuma impeditiva.**

| Prova do revisor | Resultado |
| --- | --- |
| Mutações próprias | 30 de 30 detectadas |
| Índices sintéticos | 99.000, sem perda de texto humano |
| Linux 3.12, suíte completa | 968 aprovados, 0 falhas, 2 pulados; 96,01% |
| Windows, suíte completa | 970 aprovados, 0 falhas; 96,21% |
| Smoke, Linux e Windows | PASS |

Python 3.11 e a matriz remota foram cobertos na rodada 3.

**Ajuste B1, no Client e no Hub:** um destino com barra invertida antes de pontuação ASCII, como `p\!q.json`, não conta mais como recibo listado, porque o Markdown lê `p!q.json`. Antes, o recibo podia ficar sem link válido. A nota da pessoa não muda e repetir não altera o índice. Testes novos nos dois lados, inclusive no Windows.

**Ressalvas B2 a B4:** registradas nas limitações da rodada 1.

| Versão final, em cópias isoladas | Resultado |
| --- | --- |
| Ruff | Aprovado |
| Linux, Python 3.13, suíte completa | 980 aprovados, 0 falhas, 2 pulados; 96,02% |
| Windows, Python 3.12, suíte completa | 982 aprovados, 0 falhas; 96,24% |
| Smoke, Linux e Windows | PASS, 11 verificações |
| Roteiros do revisor, 80 mil índices | 0 recibos sem link, 0 textos humanos perdidos, 0 mudanças ao repetir, 0 diferenças entre Client e Hub |
| Roteiro próprio, 80 mil índices | 0 problemas |
| Mutações | 27 de 27 detectadas |

Na árvore real rodaram somente Ruff e os três arquivos de teste alterados: 314 aprovados. Os seis arquivos de `tools/` estão idênticos à cópia testada.

## Parecer final do revisor D · 23/12/2026

**Favorável, sem impeditivos.** Registro feito a partir do resumo transmitido pelo Arquiteto de Execução.

| Reconferência do ajuste B1 | Resultado |
| --- | --- |
| 60.000 índices sintéticos | 0 recibos sem link, 0 textos humanos perdidos, 0 regressões contra 1e70554 |
| Mutações | 9 de 9 detectadas |
| Regra `ESCAPE`, 5.832 combinações | 0 falsos positivos |
| Linux, Python 3.12, suíte completa | 980 aprovados, 0 falhas, 2 pulados; 96,02% |
| Windows, Python 3.12, suíte completa | 982 aprovados, 0 falhas; 96,21% |
| Smoke, Linux e Windows | PASS |

A reconferência acrescentou a limitação da lista vazia (rodada 1). Python 3.11 e a matriz remota foram cobertos na rodada 3.

## Rodada 3 · Junctions no Python 3.11 · 23/12/2026

### Base

- Rodadas 1 e 2 publicadas no commit `fdcd96b`; HEAD e `origin/main` em `9fefa82f59ba5cd5cf47b5f07b680fe4f54b6adf`.
- [CI 51302630474](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51302630474): Ubuntu 3.11 e 3.12 verdes (980 aprovados, 2 pulados, 96,02%, smoke PASS). Windows 3.12 com 982 aprovados, cancelado no smoke. Windows 3.11 com 981 aprovados e 1 falha.
- Falha: `test_junction_or_symlink_escape_is_not_followed`. O `mdd req preflight` achou um arquivo que só existe do outro lado de uma junction.

### Causa

`os.path.isjunction` só existe a partir do Python 3.12, e o projeto aceita 3.11. O código usava uma alternativa que respondia sempre "não é junction". O defeito é anterior a esta onda (commit `9775a54`) e apareceu agora porque nas duas CIs anteriores citadas neste lote o job do Windows 3.11 foi cancelado antes de terminar. Reproduzido com o Python 3.11.9 oficial, portátil: o mesmo teste falha no 3.11 e passa no 3.12.

### Correção

Uma regra única, `is_link`: link simbólico ou item cuja etiqueta de reparse é a de junction. Dá a mesma resposta em 3.11 e 3.12. O Hub tem uma cópia, porque os pacotes não dependem um do outro, e um teste compara as duas.

| Ponto | Efeito anterior com junction |
| --- | --- |
| `req_preflight.py`, varredura das raízes | No 3.11, entrava na junction. É a falha da CI |
| `core/indexer.py`, varredura e catálogo | No 3.11, `mdd index` parava com erro |
| `memory.py`, lista usada pelo `compact` | No 3.11, até a simulação parava com erro |
| `mdd_hub/storage.py`, gravação | No 3.11, gravava através de junction que apontasse para dentro da raiz |
| `bootstrap.py`, cópia de skills | Em 3.11 e 3.12, copiava o conteúdo da junction |
| `skill_eval.py`, subskills e traduções | Em 3.11 e 3.12, lia o conteúdo da junction |
| `storage.py` do Client, gravação | Já recusava; passou a usar a mesma regra |

**OneDrive:** só a etiqueta de junction conta; as 16 etiquetas de nuvem são tratadas como conteúdo comum, com teste para cada uma. Na árvore real, uma leitura sem gravação de 11.240 itens não encontrou nenhum ponto de reparse, e a regra coincidiu com `os.path.isjunction` em todos.

### Provas

| Versão final, em cópias isoladas, com `CI` e `GITHUB_ACTIONS` ativos | pytest | Cobertura | Smoke |
| --- | --- | --- | --- |
| Windows, Python 3.11.9 | 999 aprovados, 0 falhas, 1 pulado | 96,27% | PASS |
| Windows, Python 3.12.4 | 1000 aprovados, 0 falhas | 96,27% | PASS |
| Linux, Python 3.13 | 998 aprovados, 0 falhas, 2 pulados | 96,10% | PASS |

- Ruff aprovado nas três. A suíte completa no 3.11 não mostrou outra diferença entre as versões.
- O teste pulado no 3.11 compara a regra com `os.path.isjunction`, que não existe nele. Os 2 do Linux são exclusivos do Windows.
- Testes novos em `test_links.py` e em `test_failures.py` do Hub. Cada ponto é testado com link real e com junction simulada, que também roda no Linux, sempre sem `os.path.isjunction`.
- Mutações: 15 de 15 detectadas, também usando só os casos simulados. Retirar a regra de link simbólico, no Client ou no Hub, também faz os testes falharem no Linux.
- Na árvore real rodaram somente Ruff e os testes focados: 51 aprovados no Windows 3.12; 50 aprovados e 1 pulado no 3.11.

### Limitações

- Se a pasta que contém a junction precisar ter o índice refeito, `mdd index` e `compact --apply` continuam parando com erro, sem alterar nada do outro lado. Já era assim no 3.12.
- `db.py` e `feedback.py` ainda listam arquivos através de junction, em qualquer versão. O primeiro ignora o que sai do projeto. No segundo, a listagem recusa, mas a contagem de repetições pode ler registros do outro lado. Fora desta correção.
- `remote_sync.py` recusa cache em qualquer ponto de reparse, inclusive de nuvem. Mantido por ser mais restritivo.
- Arquivos do OneDrive que estão só na nuvem foram provados por simulação.

## Fechamento · 23/12/2026

**Parecer do revisor D sobre a rodada 3: favorável.** 16 de 16 mutações detectadas, sem perda de desempenho. Registro feito a partir do resumo transmitido pelo Arquiteto de Execução.

Commits em `origin/main`, sem push forçado: `fdcd96b44e2815be5b1d074dda829c5a2449f5d1` (rodadas 1 e 2) e `c36d615589bd1fea0c4d99dc89f149951f6f37f2` (rodada 3).

[CI 51312701100](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51312701100) em `c36d615`: verde. Ruff e smoke, com 11 verificações, aprovados nos quatro jobs.

| Job | Aprovados | Falhas | Pulados | Cobertura |
| --- | --- | --- | --- | --- |
| Ubuntu, Python 3.11 | 997 | 0 | 3 | 96,10% |
| Ubuntu, Python 3.12 | 998 | 0 | 2 | 96,10% |
| Windows, Python 3.11 | 999 | 0 | 1 | 96,27% |
| Windows, Python 3.12 | 1000 | 0 | 0 | 96,25% |

Achados de D anteriores à onda, encaminhados ao Master no [REP-034](../../reports/REP-034-onda-4-ci-python-e-avisos-git.md):

- `feedback.py:104` e `:111`: com junction na caixa de feedback, `mdd feedback submit` grava o registro e termina com erro; repetir duplica. Nada é gravado fora do projeto.
- `db.py:172`: arquivos vistos por junction interna são reindexados sem necessidade.
