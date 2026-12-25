---
id: "BATCH-164"
title: "Retirar @modelcontextprotocol/sdk do Hub (FEAT-049), sanitizar setup-mcp-connectors e corrigir link raw/inbox no mdd index (FEAT-051)"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-162 (FEAT-049 + FEAT-051: Hub sem SDK, setup-mcp-connectors portáteis e mdd index sem link quebrado)."
request: "REQ-162"
---

# BATCH-164 · Hub sem SDK, `setup-mcp-connectors` e `mdd index` (`FEAT-049`, `FEAT-051`)

[REQ-162](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-162.md) · [Guia da Onda 13](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 13 após commit de abertura (Fase 0).
- [ ] Remover `@modelcontextprotocol/sdk` de `mcp-hub/package.json` e `package-lock.json`, recompilar `dist/`, validar `npm audit` 0, suíte Windows/Ubuntu e build Docker.
- [ ] Sanitizar `scripts/setup-mcp-connectors.ps1`, `scripts/setup-mcp-connectors.sh` e `scripts/inject-mcp-connector.cjs` com teste automatizado.
- [ ] Ajustar `mdd index` em `tools/mdd-client/` para não emitir link quebrado para `memory/raw/inbox/index.md`, com teste unitário (`pytest >= 95%`, `ruff` 0).
- [ ] Revisão independente favorável e Node CI + MDD Python CI verdes.
- [ ] Homologação humana (Otávio).
