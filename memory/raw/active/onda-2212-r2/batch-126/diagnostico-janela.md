# Diagnóstico da janela MDD · BATCH-126 · 22/12/2026

Somente leitura na matriz. Nenhum documento foi movido, arquivado ou teve o status alterado. As simulações rodaram numa cópia de `memory/` em temp. Os números são uma fotografia: a onda está em andamento.

Fontes: [mdd status](r1-t1-mdd-status.json) · [simulação](r1-t1-simulacao-compact.log) · [complemento](r1-t1-diagnostico-complementar.log).

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/onda-2212-r2/batch-126/r1-t1-mdd-status.json`, SHA-256 `6f4efdee9c150df10633cd1b36f000a9dae82957352e1b21ef0b43c5b2f43cbd`. O que provava: saída do `mdd status`: 330 arquivos ativos, 15 requisições, 15 lotes e 19 relatórios nas pastas, 3 arquivos acima do limite.
> - `memory/raw/active/onda-2212-r2/batch-126/r1-t1-simulacao-compact.log`, SHA-256 `e111eed8f3863c01bf10f609de257f95e0c27ddd0d2ab53f44e363d7e0d9fda4`. O que provava: simulação da compactação, sem gravação: documentos que sairiam e links que passariam a quebrar.

## Resultado do `mdd status`

`healthy: false`, código 1. O comando só lê (`memory.status`, sem lock e sem escrita).

| Alerta | Medido | Limite |
| --- | --- | --- |
| human-requests (raiz) | 15 | 10 |
| implementation (raiz) | 15 | 10 |
| reports (raiz) | 19 | 10 |
| decisions (raiz) | 0 | 10 |
| VALIDATION-CHECKLIST | 14 seções `## BATCH-` | 10 |
| JSON acima de 50 KiB em raw/active/batch-115/c | 3 (127, 54 e 54 KB) | 50 KiB |

O comando mede só a raiz dessas quatro pastas. Backlog, validation e inbox/feedback também passam de dez e não geram alerta.

## Por pasta e status

"Elegível" exige homologação registrada. Idade não conta.

| Pasta | Ativos | Excesso | Elegíveis | Não elegíveis |
| --- | --- | --- | --- | --- |
| human-requests | 15 | 5 | 12 `HOMOLOGATED`: req-097 a 108 | 3 `APPROVED`: req-077, 078, 079, na fila de homologação do CURRENT |
| implementation | 15 | 5 | 10 `HOMOLOGATED`: batch-101 a 110 | 5 aguardando Otávio: batch-077 a 081 |
| reports | 19 | 9 | 2 `HOMOLOGATED`: REP-021 e REP-022 | 17: 13 `ready-for-review`, 3 `READY_FOR_ARCHITECT`, 1 `IN-DISCUSSION` |
| validation | 30 | 20 | nenhum comprovado | 30 pareceres (review-039 a 072) sem homologação registrada; os lotes 039 a 072 já estão em archive, quase todos ainda com `ready-for-review` |
| backlog | 36 | 26 | 7 `COMPLETED`, a conferir | 6 `PROMOTED`, 22 `ICEBOX`, 1 índice (BACKLOG-INDEX) |
| inbox/feedback | 23 | 13 | 7 `TRIAGED` com veredito `ACCEPT`, a conferir | 4 `TRIAGED` em `QUARANTINE`, 8 `READY`, 4 `QUARANTINE` |
| human-reviews | 7 | 0 | 1 `HOMOLOGATED`: rev-074 | 6 `RECOMMEND-APPROVAL`: rev-075 a 080 |
| subpastas temáticas de requisições | 1 a 8 cada | 0 | req-116, req-117 | as demais, inclusive as duas ondas de 22/12 |
| subpastas temáticas de lotes | 1 a 8 cada | 0 | batch-118, batch-119 | as demais |

## Checklist

18 seções reais: 14 `## BATCH-` e 4 de ondas, que o contador não vê.

- **Lote homologado e sem caixa aberta (7):** BATCH-102, 103, 104, 107, 108, 109 e 110. Bastam 4 para voltar a dez.
- **Com caixa aberta (7):** BATCH-076 a 081 e BATCH-105.
- `mdd compact --approved-only` só reconhece a seção que contém a palavra `HOMOLOGATED`. Na cópia ele retirou 102, 103 e 104 e parou em 11.

## Pendências humanas, que não podem ser arquivadas

1. Homologação dos lotes 076 a 081. O 076 já está em archive, mas a seção do checklist segue aberta.
2. Homologação de BATCH-111, 112 e 113.
3. BATCH-105: consta como `HOMOLOGATED`, mas tem abertas a revisão do Macro-Arquiteto e a integração do Core REQ-341.
4. Lotes 114 a 117, 120 a 124 e os três desta onda.
5. REP-011 a REP-018 seguem abertos, embora as REQ-089 a 096 estejam `HOMOLOGATED`. Falta alguém confirmar que os relatórios acompanham a homologação.
6. REP-026 em discussão. Oito feedbacks `READY` sem triagem e quatro em quarentena.
7. Os três JSON grandes são evidência do BATCH-115, que aguarda homologação.

Há caixas abertas em sete REQs da raiz já homologadas (097 a 102 e 104), em req-116 e req-117. Podem ser só critérios não marcados. Conferir antes de arquivar.

## O que a simulação mostrou

| Medida na cópia | Resultado |
| --- | --- |
| `mdd compact` padrão (dry-run) | Escolheria por data de modificação, sem olhar o status: REP-011 a REP-018, ainda abertos, e os três JSON do BATCH-115. **Não usar.** |
| `mdd compact --approved-only` (dry-run) | req-097 a 101, batch-101 a 105, REP-021, REP-022 e o checklist |
| Depois de aplicar | requisições 10, lotes 10, relatórios 17, checklist 11: ainda `healthy: false` |
| Índice da inbox | mesmo SHA-256 antes e depois |
| Links relativos quebrados | 72 antes (69 em archive), 185 depois |
| Onde estão os 113 novos | todos em `archive/original/`; nenhum em documento ativo ou em `compacted/` |

Os 113 são efeito do desenho atual: o original é guardado byte a byte e seus links valem para o endereço antigo, que a síntese registra. Um verificador comum vai acusá-los.

Links quebrados hoje fora de archive: `req-083.md` em REP-012. Os outros dois acusados são o texto `{currentPath}`, não links.

## Plano proposto, sem execução

Cada lote pede aprovação própria de Otávio e termina antes do seguinte.

**Antes de tudo.** Fechar esta onda e homologar a REQ-124. Fotografar hashes de `memory/` e guardar a lista de links quebrados. Rodar em cópia primeiro.

| Lote | Conteúdo | Condição | Resultado esperado |
| --- | --- | --- | --- |
| 1 | req-097 a 101; batch-101 a 104 e batch-106 no lugar do 105 | Conferir as caixas abertas das cinco REQs | requisições 10, lotes 10 |
| 2 | Checklist: BATCH-102, 103, 104 e 107 | Lotes homologados, sem caixa aberta | 10 seções `BATCH-` |
| 3 | REP-021, REP-022 e, se confirmados, REP-011 a REP-018 | Otávio ou o Master confirma o status de cada um | relatórios 9; sem a confirmação, 17 |
| 4 | Backlog `COMPLETED` e feedback `ACCEPT` | Prova de que cada item foi incorporado | backlog 29, feedback 16, ainda acima de dez |
| 5 | Pareceres review-039 a 072 | Decidir se parecer de lote antigo sem homologação registrada pode ir para archive | validation até 10 |

O lote 1 exige seleção por arquivo, porque a ferramenta atual escolheria o batch-105. Isso pede uma opção nova no `mdd compact` (lista explícita) ou, no Core, `ai:archive-memory` após conferir o `--help`. Não mover à mão.

**Verificação de cada lote.**

1. SHA-256 do arquivo em `archive/original/` igual ao da fotografia.
2. Síntese em `archive/compacted/` com hash, endereço antigo e link que abre o original.
3. Nenhum link quebrado novo fora de `archive/original/`. Links dos originais conferidos a partir do endereço antigo.
4. CURRENT, BATCH-INDEX e checklist ainda apontam para cada item movido.
5. Nenhuma caixa aberta some da área ativa: contagem antes e depois.
6. Hashes da inbox iguais, salvo recibo novo do Hub, conferido arquivo a arquivo.

**Decisões para Otávio.** Backlog com 22 itens `ICEBOX` não cabe em dez sem esconder trabalho futuro: a janela vale para ele? O feedback por triar conta na janela? Os alertas devem continuar visíveis até essas respostas.
