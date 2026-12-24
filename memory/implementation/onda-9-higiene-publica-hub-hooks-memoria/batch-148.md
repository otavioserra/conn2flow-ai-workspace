---
id: "BATCH-148"
title: "Memória enxuta (CURRENT.md e BACKLOG-INDEX.md, FEAT-043) e gate anti-PENDENTE com CI verde (FEAT-041)"
status: "ready-for-intake"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Lote reservado para a REQ-146: gate FEAT-041 no mdd-client e skills PT/EN + enxugamento de CURRENT.md e BACKLOG-INDEX.md (FEAT-043)."
summary_medium: "Lote reservado para a REQ-146 (Onda 9, DEC-008 / FEAT-041 / FEAT-043).\nArquiva somente os 7 itens COMPLETED homologados; preserva todos os pendentes."
request: "REQ-146"
---

# BATCH-148 · Memória enxuta (`FEAT-043`) e gate `FEAT-041`

[REQ-146](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-146.md) · [Guia da Onda 9](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 9 após commit de abertura (Fase 0).
- [ ] Implementar verificação anti-`[[PENDENTE` em relatórios fechados no `tools/mdd-client/` com testes (`pytest` >= 95%, `ruff` 0).
- [ ] Atualizar skills `c2f-persona-execution-architect` e `c2f-persona-reviewer` PT-BR/EN (`OVER: 0`, `sync-skills.cjs` matriz, `mdd eval` PASS).
- [ ] Enxugar `memory/human-requests/CURRENT.md` (`<= 4 KB`) e sanear `memory/backlog/BACKLOG-INDEX.md` arquivando apenas os 7 itens `COMPLETED` homologados com reparo de links.
- [ ] Revisão independente favorável e CIs verdes.
- [ ] Homologação humana (Otávio).
