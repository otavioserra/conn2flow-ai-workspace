---
id: "BATCH-170"
title: "Micro-ajustes do REP-045 §2 nas skills (tailwind, fallback local por-tema) e trava de segurança em req077-governance.py"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-168 (c2f-tailwind-module-migration, fallback local por-tema e trava em req077-governance.py)."
request: "REQ-168"
---

# BATCH-170 · Micro-ajustes do `REP-045` §2

[REQ-168](../../human-requests/onda-15-kanban-visual-mdd-vscode/req-168.md) · [Guia da Onda 15](../../human-requests/onda-15-kanban-visual-mdd-vscode/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 15 após commit de abertura (Fase 0).
- [ ] Atualizar `c2f-tailwind-module-migration`, `c2f-persona-architect` e `c2f-persona-execution-architect` (PT-BR/EN, `OVER: 0`, SHA-256, `sync-skills.cjs` na matriz, `mdd eval` PASS).
- [ ] Proteger `scripts/skills/req077-governance.py` com aviso e trava contra reexecução acidental (sem remover o arquivo).
- [ ] Revisão independente favorável e CIs verdes.
- [ ] Homologação humana (Otávio).
