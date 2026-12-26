---
id: "BATCH-172"
title: "Implementar CLI mdd learn (record, propose-skill, approve/rollback, promote-check) para skills locais (ARCH-021)"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-170 (local_skills.py e subcomandos mdd learn no mdd-client)."
request: "REQ-170"
---

# BATCH-172 · CLI `mdd learn` e skills locais (`ARCH-021`)

[REQ-170](../../human-requests/onda-16-skills-locais-aprendizado-continuo/req-170.md) · [Guia da Onda 16](../../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 16 após commit de abertura (Fase 0).
- [ ] Criar `tools/mdd-client/src/mdd_client/local_skills.py` com `record`, `list`, `propose-skill`, `approve`, `rollback` e `promote-check`.
- [ ] Integrar grupo `mdd learn` (com `--json`) em `tools/mdd-client/src/mdd_client/cli.py` e compatibilidade com `feedback.py`.
- [ ] Cobrir todo o ciclo em `tools/mdd-client/tests/` (`pytest >= 95%`, `ruff` 0).
- [ ] Revisão independente favorável e MDD Python CI 4/4 verde.
- [ ] Homologação humana (Otávio).
