---
id: "FEAT-043"
title: "Enxugar CURRENT.md, índice do backlog e itens concluídos"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Reduzir o contexto inicial sem esconder pendências."
summary_medium: "Enxugar CURRENT.md, índice do backlog e itens concluídos.\nReduzir o contexto inicial sem esconder pendências.\nOrigem: parecer de segunda opinião pedido por Otávio em 23/12/2026."
---

# FEAT-043 · Enxugar CURRENT.md, índice do backlog e itens concluídos

Origem: parecer de segunda opinião pedido por Otávio em 23/12/2026. Rascunho para o Arquiteto Master; não autoriza execução.

## Problema

Os arquivos lidos no início de cada sessão cresceram além das próprias regras.

## Evidência (23/12/2026)

- `memory/human-requests/CURRENT.md` tem 24 KB e acumula histórico, em vez de apontar o trabalho vigente.
- `BACKLOG-INDEX.md` declara teto de 10 itens ativos e lista cerca de 40, com itens `COMPLETED` entre eles.
- Fora de `archive/` há 14 requisições e 12 lotes já homologados.
- Desde 01/12, `memory/` recebeu cerca de metade das linhas adicionadas ao repositório.

## Escopo sugerido

1. Limitar `CURRENT.md` a uma tela: onda vigente, próxima ação e links.
2. Arquivar somente itens homologados ou concluídos, com reparo de links, conforme CR-003 e DEC-136.
3. Não arquivar lotes à espera de homologação: a fila de janeiro está em [PENDENCIAS-HUMANAS.md](../PENDENCIAS-HUMANAS.md).

## Situação após a Onda 9 (24/12/2026)

`CURRENT.md` caiu de 26,7 KB para menos de 4 KB, o índice do backlog ficou separado por situação e 7 itens homologados foram arquivados (`REQ-146` / `BATCH-148`, commit `ecf8343`). Aguarda homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)).
