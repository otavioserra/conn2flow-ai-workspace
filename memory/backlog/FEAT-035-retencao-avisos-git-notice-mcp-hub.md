---
id: "FEAT-035"
title: "Retenção de avisos encerrados no canal git_notice do mcp-hub"
status: "ICEBOX"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Definir política de retenção/compactação dos avisos encerrados no canal git_notice do mcp-hub antes do uso contínuo."
summary_medium: "Definir política de retenção/compactação dos avisos encerrados no canal git_notice do mcp-hub antes do uso contínuo.\nOrigem: REP-034 §2 (pedidos ao Master)."
---

# FEAT-035 · Retenção de avisos encerrados no `mcp-hub`

Origem: [REP-034](../reports/REP-034-onda-4-ci-python-e-avisos-git.md) §2.

Os avisos encerrados do canal `git_notice_*` (`REQ-131`) nunca são removidos e são relidos a cada chamada, fazendo o custo crescer continuamente; removê-los manualmente bloqueia a raiz. Desenhar e implementar retenção segura (com preservação de auditoria) antes de adotar o canal em uso contínuo.
