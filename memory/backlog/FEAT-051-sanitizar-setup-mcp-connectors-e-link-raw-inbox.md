---
id: "FEAT-051"
title: "Sanitizar scripts setup-mcp-connectors e omitir link de raw/inbox no mdd index"
status: "APPROVED"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Corrigir setup-mcp-connectors.{ps1,sh}/inject-mcp-connector.cjs (que gravam caminho pessoal) e evitar link quebrado de memory/index.md para memory/raw/inbox/index.md."
---

# FEAT-051 · Sanitizar `setup-mcp-connectors` e link de `memory/raw/inbox/` no `mdd index`

Origem: Onda 11, [REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md) §2 (decisões 5 e 7). Baixa prioridade; não bloqueia a Onda 12.

## Problemas

1. `scripts/setup-mcp-connectors.ps1`, `scripts/setup-mcp-connectors.sh` e `scripts/inject-mcp-connector.cjs` ainda escrevem caminho pessoal da máquina em `.cursor/mcp.json` e `.vscode/mcp.json` (não executar esses scripts até corrigir; `check-public-paths.cjs` barra o commit).
2. `mdd index` inclui em `memory/index.md` link para `memory/raw/inbox/index.md`, que fica fora do Git (`DEC-005`), gerando link quebrado no repositório público.

## Aceite

- [ ] `scripts/setup-mcp-connectors.ps1`, `scripts/setup-mcp-connectors.sh` e `scripts/inject-mcp-connector.cjs` geram caminhos portáteis sem nome de usuário.
- [ ] `mdd index` não gera link quebrado em `memory/index.md` para diretórios ignorados/fora do Git em `memory/raw/`.

## Situação após a Onda 13 (25/12/2026)

- **Feito:** os conectores gravam caminhos portáteis, e `mdd index` só cria link em `memory/raw/` para o que está no Git (`REQ-162` / [BATCH-164](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-164.md)). Os scripts de conectores podem voltar a ser usados.
- **Aberto:** conferir as configurações nos clientes reais. O Claude Desktop continua com caminho absoluto, fora do Git.

Aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)).
