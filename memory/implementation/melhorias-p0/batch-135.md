---
id: "BATCH-135"
title: "Painel VS Code · Confirmação obrigatória para operações remotas"
status: "planned"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Exigir confirmação explícita no painel VS Code para project:update-all, project:sync-core e ações de impacto remoto SSH."
summary_medium: "Exigir confirmação explícita no painel VS Code para project:update-all, project:sync-core e ações de impacto remoto SSH.\nReserva de lote da Onda 5; executar após fechamento da Onda 4."
request: "REQ-133"
---

# BATCH-135 · Painel VS Code · Confirmação obrigatória para operações remotas

[REQ-133](../../human-requests/melhorias-p0/req-133.md) · [Guia da Onda 5](../../human-requests/melhorias-p0/README.md). Reserva de lote sem execução.

- [ ] Confirmar base publicada pós-Onda 4 e rodar preflight.
- [ ] Implementar confirmações de `project:update-all`, `project:sync-core` e alvos remotos SSH + compilar `out/`.
- [ ] Provar em suíte isolada com `processGuard.cjs`, atualizar guias PT/EN e obter revisão independente de D.
