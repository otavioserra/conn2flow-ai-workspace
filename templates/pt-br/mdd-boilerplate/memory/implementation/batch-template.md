---
id: "BATCH-TEMPLATE"
title: "Gabarito de lote"
status: "template"
date: ""
author: "architect"
target_repo: "PROJECT-ID"
summary_short: "Gabarito para novos lotes; copie como batch-YYY.md e não o registre como lote executado."
summary_medium: "Composição por repositório, preflight, checkpoint por bloco e aceite financeiro.\nSubstitua id, status, data e campos antes de usar."
request: "REQ-XXX"
category: ""
topology: ""
autonomy: ""
branch: ""
---

# BATCH-YYY: Gabarito do lote

Gabarito, não um lote executado. Copie para `batch-YYY.md` e preencha. O `BATCH-000` do `BATCH-INDEX.md` é o bootstrap real.

Requisição: REQ-XXX. Projeto, raiz absoluta, branch, topologia e autonomia: preencher.

## Composição e preflight

| Repositório | Itens | Acima de 8? | Bloco | Dono por arquivo |
| --- | --- | --- | --- | --- |
| | | | | |

- Referência de 6 a 8 itens por repositório, sem mínimo; acima de oito, aviso e quebra ou justificativa do Arquiteto Master.
- Quebras aplicadas: arquivo disputado, contrato, dependência cruzada, risco financeiro (bloco próprio mesmo abaixo do limite).
- Preflight `mdd req preflight <req> --path <raiz>` (um `--root NOME=CAMINHO` por repositório citado; repetir nos itens de backlog promovidos): comando, código de saída e achados. Código 2 bloqueia mesmo com `--warn-only`.

## Checkpoint por bloco

| Bloco | Verificações | Resultado | Correções | Verificações repetidas |
| --- | --- | --- | --- | --- |
| | | | | |

## Aceite financeiro (se o bloco toca dinheiro)

- Testes comportamentais (entrada simulada → esperado → observado) cobrindo os casos aplicáveis de `c2f-payment-gateways` §9.
- Revisão financeira independente antes do commit: revisor, parecer e link da ficha.

## Evidências e pendências

- Comandos e resultados:
- Pendências:
