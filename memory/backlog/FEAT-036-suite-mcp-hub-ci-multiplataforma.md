---
id: "FEAT-036"
title: "Suíte automatizada do mcp-hub na CI multiplataforma"
status: "ICEBOX"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Executar a suíte de testes do mcp-hub (incluindo gitNotices e gitNoticeRehearsal) no GitHub Actions em Ubuntu e Windows."
summary_medium: "Executar a suíte de testes do mcp-hub (incluindo gitNotices e gitNoticeRehearsal) no GitHub Actions em Ubuntu e Windows.\nOrigem: REP-034 §2 (pedidos ao Master)."
---

# FEAT-036 · Suíte do `mcp-hub` na CI multiplataforma

Origem: [REP-034](../reports/REP-034-onda-4-ci-python-e-avisos-git.md) §2.

Hoje o GitHub Actions valida apenas o ecossistema Python (`.github/workflows/mdd-python.yml`). As `REQ-131` e `REQ-132` no `mcp-hub/` têm apenas prova local em Windows e Linux. Adicionar workflow multiplataforma (Ubuntu e Windows, com `fail-fast: false`) para `mcp-hub/`, atentando ao teste de hash congelado (`fixture is the frozen BATCH-111 example`) sob conversão de CRLF no Windows.
