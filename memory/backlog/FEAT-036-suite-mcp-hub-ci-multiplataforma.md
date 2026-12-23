---
id: "FEAT-036"
title: "Suíte automatizada do mcp-hub na CI multiplataforma"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Executar a suíte de testes do mcp-hub (incluindo gitNotices e gitNoticeRehearsal) no GitHub Actions em Ubuntu e Windows."
summary_medium: "Executar a suíte de testes do mcp-hub (incluindo gitNotices e gitNoticeRehearsal) no GitHub Actions em Ubuntu e Windows.\nOrigem: REP-034 §2 (pedidos ao Master)."
---

# FEAT-036 · Suíte do `mcp-hub` na CI multiplataforma

Origem: [REP-034](../reports/REP-034-onda-4-ci-python-e-avisos-git.md) §2, [REP-035](../reports/REP-035-onda-5-melhorias-p0.md) §2.3 e [REP-036](../reports/REP-036-onda-6-sanitizacao.md) §2.1.

Hoje o GitHub Actions valida apenas o ecossistema Python (`.github/workflows/mdd-python.yml`). As suítes de `mcp-hub/`, `vscode-extension/` (414 testes com `processGuard.cjs`) e `scripts/tests/check-public-paths.test.cjs` (17 testes) têm apenas prova local. Adicionar workflow multiplataforma Node/TS (Ubuntu e Windows, com `fail-fast: false`) cobrindo as três frentes, atentando ao teste de hash congelado (`fixture is the frozen BATCH-111 example`) sob conversão de CRLF no Windows.
