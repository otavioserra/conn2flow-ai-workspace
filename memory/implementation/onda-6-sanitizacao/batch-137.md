---
id: "BATCH-137"
title: "Sanitização dos caminhos com nome de usuário nos documentos vigentes"
status: "planned"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Neutralizar caminhos com nome de usuário nos documentos vigentes e criar a barreira contra reincidência."
summary_medium: "Neutralizar caminhos com nome de usuário nos documentos vigentes e criar a barreira contra reincidência.\nReserva de lote da Onda 6, após o fechamento da Onda 5."
request: "REQ-135"
---

# BATCH-137 · Sanitização de caminhos com nome de usuário

[REQ-135](../../human-requests/onda-6-sanitizacao/req-135.md) · [Guia da Onda 6](../../human-requests/onda-6-sanitizacao/README.md). Reserva de lote sem execução.

- [ ] Registrar base (`0c704cb`), contagem inicial e commit próprio das 15 exclusões `sdd-*` (DEC-006).
- [ ] Item 1: dry-run, substituição determinística em `memory/` e artefatos, diff por palavra, `mdd index`.
- [ ] Item 2: auditar e classificar `mcp-hub`, skills e templates; entregar lista ao Master.
- [ ] Item 3: `check-public-paths.cjs` com fixtures e convenção no workflow.
- [ ] Revisão independente, commit, push, CI e relatório único (REP-036) ao Master.
