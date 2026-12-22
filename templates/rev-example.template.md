---
id: "REV-XXX"
title: "Revisão técnica do BATCH-YYY"
status: "awaiting-review"
date: "YYYY-MM-DD"
author: "reviewer"
target_repo: "PROJECT-ID"
summary_short: "Parecer técnico e evidências da entrega, aguardando homologação humana."
summary_medium: "Resumo executivo do escopo e das verificações realizadas.\nRegistrar limitações e findings sem simular aprovação."
---

# REV-XXX — Revisão do BATCH-YYY / REQ-XXX

Projeto: PROJECT-ID. Raiz absoluta: ABSOLUTE-ROOT. Topologia: triade. Autonomia: AUTONOMY.

## 1. Resumo Executivo da Entrega

Descrever problema, comportamento resultante, escopo e arquivos alterados.

## 2. Auditoria de Segurança, Variáveis e Regressão

Findings por gravidade, com arquivo/linha e evidência. Verificar CSRF e variables.json quando aplicável; registrar justificativa quando não se aplicarem.

## 3. Evidências Técnicas e Testes Executados

Comandos, ambiente, resultados reais e links ao lote, checklist e recibo. Nomear verificações não executadas.

### 3.1 Revisão financeira independente (lote que toca dinheiro)

Preencher antes de qualquer commit; senão, escrever "não se aplica" com o motivo. Revisor: _____ (diferente de quem implementou).

| Caso | Entrada simulada | Esperado | Observado | Teste executado |
| --- | --- | --- | --- | --- |
| Repetição de webhook | | | | |
| Isolamento por instalação | | | | |
| Renovação × upgrade | | | | |
| Cancelamento | | | | |
| Cupom: consumo e estorno | | | | |
| Moeda e arredondamento | | | | |

Teste apenas textual, renovação que troca o plano ou cupom cancelado ainda aplicado exigem RECOMMEND-REVISION. Nenhum pagamento real.

## 4. Parecer Técnico do Revisor

Selecionar RECOMMEND-APPROVAL ou RECOMMEND-REVISION com justificativa e pendências.

## 5. Assinatura de Homologação Humana

- [ ] Homologado por: _____
- Data: _____
- Observações: _____
