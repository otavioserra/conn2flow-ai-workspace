---
id: "BATCH-175"
title: "Formalizar ciclo de skills locais (ARCH-021) nas personas canônicas e cobrir req077-governance.py na Node CI"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-173 (personas PT/EN com mdd learn e req077-governance.py na Node CI)."
request: "REQ-173"
---

# BATCH-175 · Governança `ARCH-021` nas personas e gatilho CI

[REQ-173](../../human-requests/onda-16-skills-locais-aprendizado-continuo/req-173.md) · [Guia da Onda 16](../../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 16 após commit de abertura (Fase 0).
- [ ] Atualizar `c2f-persona-curator`, `c2f-persona-executor` e `c2f-persona-architect` (PT-BR/EN, `OVER: 0`, SHA-256, `sync-skills.cjs` na matriz, `mdd eval` PASS).
- [ ] Adicionar `scripts/skills/req077-governance.py` aos filtros `paths` em `.github/workflows/node-ci.yml`.
- [ ] Revisão independente favorável e CIs verdes.
- [ ] Homologação humana (Otávio).
