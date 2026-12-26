---
id: "BATCH-173"
title: "Proteger skills locais em sync-skills.cjs/rollout-satellites.cjs, descobrir nos clientes e corrigir --help de generate-skills-index.cjs"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-171 (proteção de skills locais no sync/rollout, descoberta multi-cliente e --help do indexador)."
request: "REQ-171"
---

# BATCH-173 · Proteção de skills locais no sync/rollout (`ARCH-021`)

[REQ-171](../../human-requests/onda-16-skills-locais-aprendizado-continuo/req-171.md) · [Guia da Onda 16](../../human-requests/onda-16-skills-locais-aprendizado-continuo/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 16 após commit de abertura (Fase 0).
- [ ] Proteger skills locais em `scripts/skills/sync-skills.cjs` e `scripts/skills/rollout-satellites.cjs` (preservar em 2+ syncs, bloquear colisão `c2f-*`).
- [ ] Implementar espelhamento multi-cliente restrito ao próprio projeto.
- [ ] Corrigir `scripts/skills/generate-skills-index.cjs --help` sem gravação em disco.
- [ ] Cobrir com testes em `scripts/tests/` (Windows e Ubuntu, Node CI verde).
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
