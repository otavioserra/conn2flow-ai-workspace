---
id: "BATCH-138"
title: "Blindagem da inbox (índice zerado e compact) e junctions residuais (Client + Hub)"
status: "ready-for-review"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Proteger Client e Hub Python contra índice zerado, alinhar mdd compact e corrigir junctions em feedback.py e db.py."
summary_medium: "Proteger Client e Hub Python contra índice zerado, alinhar mdd compact e corrigir junctions em feedback.py e db.py.\nParecer favorável na rodada 2, com 1.113 testes aprovados no Windows; a leitura do índice pela metade segue aberta para o Master."
request: "REQ-136"
---

# BATCH-138 · Blindagem da inbox e junctions residuais

[REQ-136](../../human-requests/onda-7-blindagem-ci-vsix/req-136.md) · [Guia da Onda 7](../../human-requests/onda-7-blindagem-ci-vsix/README.md). Implementado pelo Executor A, com parecer final favorável na rodada 2. Commit `17b2b75`. Aguarda homologação de Otávio.

- [x] Confirmar a base `46a2ec3`. O preflight é da coordenação.
- [x] Tratar índice zerado em Client e Hub juntos + alinhar `mdd compact` + corrigir junctions em `feedback.py` e `db.py`.
- [x] Ruff, Pytest (`>=95%`) e smoke.
- [x] Revisão independente (Revisor D2): favorável com ressalvas na rodada 1 e favorável na rodada 2.
- [x] Ajustes pedidos pela revisão e bloco de verificações repetido (rodada 2).
- [x] CI Python 4/4 verde em `17b2b75`: [run 51404880270](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51404880270).
- [ ] Homologação humana. Só Otávio homologa.

## Rodada 1 · Executor A · 23/12/2026

### Antes e depois

| Situação | Antes | Agora |
| --- | --- | --- |
| Outro programa esvazia `memory/raw/inbox/index.md` para regravar | O índice era refeito sem as notas, sem aviso | Client e Hub esperam o texto voltar e o preservam |
| O texto volta pela metade | A metade podia ser usada | Só vale depois de duas leituras iguais seguidas, com 0,05 s entre elas |
| O índice continua vazio | Refeito na hora, sem aviso | Refeito após 40 pausas (2 s), com aviso para recuperar as notas, se havia |
| O índice não para de ser esvaziado | Podia ser sobrescrito | Fica intocado: o Client avisa e termina com sucesso; o Hub dá erro |
| Nota chega enquanto `mdd compact` repara links da inbox | Podia ser perdida, ou o comando era desfeito | O link é reparado no texto daquele momento, e a nota fica |
| `mdd feedback submit` com link dentro da caixa | Gravava o registro, dava erro e duplicava ao repetir | Recusa antes de gravar |
| `mdd` sincroniza o banco com junction interna em `memory/` | O mesmo documento era reindexado a cada vez | Links não são seguidos: alvo dentro de `memory/` é lido só pelo próprio caminho; alvo fora dela deixa de ser indexado (rodada 2) |

### Decisões

- **O que é vazio:** 0 bytes, só espaços e quebras de linha, ou só o BOM. Nenhum deles contém nota.
- **Por que refazer depois de 2 s, e não recusar:** um índice legitimamente vazio nunca seria preenchido, e um teste existente do Hub exige que seja. O aviso cobre o caso em que o outro programa demorou mais.
- **Limite de tempo:** a espera usa as mesmas 100 tentativas da REQ-134. São cerca de 5 s de pausas, mais o tempo de ler a pasta.
- **Paridade:** a regra (`blank` e `Settling`) é idêntica nos dois `receipts.py`. Um teste compara o código-fonte e 400 sequências aleatórias de conteúdo: resultado, avisos, número de pausas e bytes finais.
- **`mdd compact` com link pendente:** se o índice não estabilizar e ainda houver link a reparar, o comando falha e desfaz tudo. Só avisar deixaria um link quebrado que nenhuma execução seguinte repararia. Sem link pendente, apenas avisa.
- **`meta set` no próprio índice** e **o desfazer do `compact`** também esperam o texto voltar.
- **Caixa de feedback:** qualquer link dentro de `memory/inbox/feedback/`, em qualquer nível, é recusado, assim como os diretos em `memory/inbox/`. Antes, links mais fundos (por exemplo, em `archive/`) eram aceitos e emprestavam registros e números de fora.

### Arquivos

| Arquivo | Mudança |
| --- | --- |
| `mdd-client/.../core/receipts.py`, `mdd-hub/.../receipts.py` | Regra comum; o Hub deixa de tratar ausente e vazio como iguais |
| `mdd-client/.../core/indexer.py` | Espera em `write_index` e em `meta set` do índice; reparo de links dentro do mesmo ciclo |
| `mdd-client/.../memory.py` | `compact` repara a inbox por esse ciclo |
| `mdd-client/.../feedback.py`, `db.py` | Junctions, com o `is_link` da REQ-130 |
| `test_receipts_index.py`, `test_links.py`, `test_receipts.py` (Hub) | 60 casos novos |

`retention.py` não precisou mudar: não grava, e o índice da inbox não influencia o que ele escolhe. Os testes do `compact` ficaram em `test_receipts_index.py`, e não em `test_compact.py`, porque usam os dublês de concorrência que já estão lá. Todos rodam em pasta temporária; a memória real não foi tocada por `compact`, `index`, `meta set` nem `feedback submit`.

### Verificações

| Execução | Resultado |
| --- | --- |
| Base, Windows, Python 3.12.4 | 1.048 aprovados, 96,29% |
| Ruff | Aprovado |
| Pytest completo, Windows, Python 3.12.4 | 1.108 aprovados, 0 falhas, 96,38% |
| Smoke (`verify_mdd.py`) | PASS, 11 verificações |
| Linux, Python 3.13, contêiner descartável, 9 arquivos de teste | 759 aprovados, 0 falhas, 5 pulados (3 só do Windows, 2 sem Node) |
| Testes novos no código antigo | 57 dos 60 falham; os outros 3 descrevem o que já era correto |
| Mutações, uma por proteção | 19 de 19 detectadas; cópia sem mutação: 81 de 81 aprovados |

A primeira rodada de mutações foi descartada: a cópia sem mutação já tinha 2 falhas, por um erro no teste novo. O controle mostrou que um mutante sobrevivia; ele ganhou teste, e tudo foi repetido.

**Estresse no Windows**, com processos reais: uma pessoa esvazia e regrava o índice 60 vezes por repetição, 10 repetições, 600 notas por linha.

| Quem regenera | Notas perdidas, base | Notas perdidas, agora |
| --- | --- | --- |
| Client | 0 | 0 |
| Hub | 247 | 0 |
| Client e Hub | 200 | 0 |

No Linux o ensaio não serve de prova: a base perdeu 92 de 300 (Hub) e 43 de 300 (Client e Hub) em rodadas curtas, mas 0 de 600 na rodada final. O código novo perdeu 0 em todas. Lá, a prova são os testes, que forçam a intercalação.

### Riscos residuais

- **Programa que deixa o arquivo vazio por mais de 2 s:** o índice é refeito, com aviso. No Linux, e no Windows com programas que permitem a troca do arquivo aberto, o que ele gravar depois se perde.
- **Escrita pela metade sem fase vazia:** se a primeira leitura já encontra parte do texto e ela não muda até a troca, a outra parte pode se perder sem aviso.
- **Janela da REQ-134:** entre a última conferência e a troca, uma gravação externa ainda se perde sem aviso. Perde-se essa gravação, não o texto anterior.
- **Índice apagado e recriado por outro programa:** ausência continua valendo como "não existe", sem espera.
- **`mdd compact` nos demais documentos:** a conferência antes de gravar é a de antes; só a inbox mudou.
- **Banco já indexado pelo caminho da junction:** o documento é reindexado uma última vez e depois estabiliza.
- Python 3.11 não foi executado aqui; os testes de junction simulam a ausência de `os.path.isjunction`, e a CI cobre a versão.

## Revisão independente · Revisor D2

Parecer: **favorável com ressalvas** na rodada 1 e **favorável** na rodada 2. Não houve mudança de comportamento do código depois da rodada 1.

- **A1 · Metade do texto sem leitura vazia.** Em `Settling.settled`, a exigência de duas leituras iguais só vale depois de uma leitura vazia. Se o índice é lido inteiro e a conferência antes da troca já encontra só a metade, o código aceita essa metade na leitura seguinte, sem aviso no Client. Não é regressão pela lógica do código: a regra nova só acrescenta espera, e a base aceitava a metade na hora. As medições do revisor não provam isso sozinhas (ver a linha de 10 ms). Os números são notas perdidas, de 40 gravadas por linha:

  | O outro programa segura a metade por | Base perdeu | Código novo perdeu |
  | --- | --- | --- |
  | 10 ms | 0 (1 rodada) | 0 e 11 (2 rodadas) |
  | 40 ms | 38 | 39 |
  | 120 ms | 40 | 40 |

  Medição só do Client, em Linux com Python 3.11 e um escritor propositalmente lento.

  Exigir sempre duas leituras iguais zera a perda em 40 ms, mas não em 120 ms, e quebra 19 testes. **Decisão da coordenação:** não mudar agora e propor requisição ao Master.
- **A2 · `compact` desfeito depois de chegar uma nota.** A nota fica, mas o índice pode manter o link para `archive/original/` de um documento que voltou ao lugar. O comando avisa: `not undone, check by hand`.
- **Mutações do revisor:** 18 de 23 detectadas antes dos ajustes da rodada 2.
- **Estresse do revisor:** na base, o Client sozinho também perdeu notas (9 notas e o texto inicial, em 1 de 6 repetições), o que o ensaio da rodada 1 não mostrou. No código novo, 0.

## Rodada 2 · Ajustes da revisão · 23/12/2026

**Banco (`db.py`).** A descrição de `_documents` dizia que o alvo de um link sempre tem caminho próprio. Isso é falso quando o alvo fica fora de `memory/` (por exemplo, `memory/guides` apontando para `docs/` do repositório). **Esse conteúdo deixa de ser indexado**, em coerência com `mdd index`, que também não segue links. Só o texto da descrição mudou. O que já estava no banco permanece lá, sem atualização.

**Cinco mutações sobreviventes.** Todas ganharam teste, e nenhum revelou defeito:

| Mutação | O que o teste exige |
| --- | --- |
| Desfazer o `compact` sem conferir o arquivo | Nota gravada nesse instante fica, e o comando manda conferir à mão |
| Segunda passada na inbox sem reparar links | Link antigo que chega entre as duas passadas é reparado |
| Sem o reparo antes da remoção | Se o link não puder ser reparado, nenhum documento chega a sair |
| Sem conferir se o índice existe | Índice ausente não é criado nessa etapa |
| `db.py` sem `normcase` | `.MD` maiúsculo é lido no Windows, como antes. No Linux a mutação é equivalente: `normcase` não altera o nome |

### Bloco repetido

| Execução | Resultado |
| --- | --- |
| Ruff | Aprovado |
| Pytest completo, Windows, Python 3.12.4 | 1.113 aprovados, 0 falhas, 96,45% |
| `test_receipts_index.py` do Client e `test_receipts.py` do Hub | 386 aprovados |
| Smoke (`verify_mdd.py`) | PASS, 11 verificações |
| Linux, Python 3.13, contêiner descartável, 9 arquivos de teste | 764 aprovados, 0 falhas, 5 pulados |
| Testes novos no código antigo | 60 dos 65 falham |
| Mutações, no Windows | 24 de 24 detectadas (as 19 da rodada 1 e as 5 do revisor); cópia sem mutação: 86 de 86 aprovados |

O ensaio de estresse não foi repetido, porque o comportamento do código não mudou.

Logs brutos em `memory/raw/active/onda-7/batch-138/`, fora do versionamento.
