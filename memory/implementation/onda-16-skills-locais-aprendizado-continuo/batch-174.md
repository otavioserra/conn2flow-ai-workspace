---
id: "BATCH-174"
title: "Estender mdd eval para skills locais e implementar prova de valor ponta a ponta do ARCH-021"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-172 na Etapa 2 (mdd eval local e test_arch021_local_skills_e2e.py)."
request: "REQ-172"
---

# BATCH-174 · `mdd eval` local e prova E2E (`ARCH-021`)

[REQ-172](../../human-requests/onda-16-skills-locais-aprendizado-continuo/req-172.md) · [Guia da Onda 16](../../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md).

## Live Todo List

- [ ] Confirmar Etapa 1 (`REQ-170`, `REQ-171` e `REQ-173`) integrada e verde na `main`.
- [ ] Estender `tools/mdd-client/src/mdd_client/skill_eval.py` para skills locais com métricas determinísticas.
- [ ] Criar `tools/mdd-client/tests/test_arch021_local_skills_e2e.py` provando todos os 5 passos do `ARCH-021` (incluindo 2 syncs reais).
- [ ] Validar MDD Python CI 4/4 (`pytest >= 95%`, `ruff` 0) e Node CI 11/11 verdes.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
