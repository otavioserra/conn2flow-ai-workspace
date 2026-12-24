---
id: "FEAT-022"
title: "Preflight automático de REQ: validar caminhos e rotas citados antes da execução"
status: "APPROVED"
date: "2026-12-14"
author: "architect-execution"
target_repo: "conn2flow-ai-workspace"
summary_short: "Script/skill que confere se arquivos e rotas citados numa REQ existem no repositório alvo antes de despachar o lote."
summary_medium: "REQs do Bloco 1 citaram arquivos e rotas inexistentes no repositório alvo (itens do Core atribuídos ao Site, rota /distribuido/stripe-products/, /editar/ x /edit/). Propõe preflight automático."
---

# FEAT-022 — Preflight automático de REQ

* **Status**: `ICEBOX` (rascunho; não executável sem promoção humana)
* **Tipo**: Ferramental / CLI / Skills
* **Origem**: Observação do Arquiteto de Execução, Bloco 1 (conn2flow REQ-354 / conn2flow-site REQ-244), 2026-12-14
* **Repositórios alvo**: `conn2flow-ai-workspace` (`mdd-client` e skills) com propagação aos satélites

## Contexto observado

REQs citavam elementos que não existem no repositório indicado:

1. `modulo-distribuido-protocolo.php` e o lado Site do BL-071 pertencem ao Core, não ao Site.
2. A rota `/distribuido/stripe-products/` não existe.
3. Divergência de rota `/editar/` x `/edit/`.

Cada divergência foi descoberta só durante a execução, consumindo tempo do implementador e do Arquiteto de Execução.

## Problema

Não há verificação mecânica entre o que a REQ afirma (caminhos, rotas, repositório de cada item) e o estado real do repositório.

## Proposta

1. Comando `mdd req preflight <req>` (e equivalente PHP `memory:preflight` por paridade, se aplicável) que extrai caminhos de arquivo e rotas da REQ e verifica existência no repositório alvo declarado, apontando também arquivo que existe em outro repositório satélite.
2. Relatório curto: encontrado, ausente, existente em outro repositório, rota sem correspondência em `resources/` ou módulos.
3. Passo obrigatório na skill `start-mdd-slice` e no gabarito do Arquiteto Master antes do despacho.

## Critérios de aceite sugeridos

1. Executado sobre as REQs do Bloco 1, o preflight acusa os três casos acima.
2. Saída com código não zero quando há caminho ausente, com opção `--warn-only`.
3. Skills (PT-BR, EN, kits) documentam o passo.

## Onde se aplica

Ferramenta no workspace (`mdd-client`); skills propagadas a `conn2flow` e `conn2flow-site`.
