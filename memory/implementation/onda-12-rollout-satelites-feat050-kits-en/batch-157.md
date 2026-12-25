---
id: "BATCH-157"
title: "Auditar commits FEAT-050 (PayPal global e trava remota de deploy) e revisar scripts-e-caminhos-msys.md na matriz"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-155 (auditoria FEAT-050, scripts-e-caminhos-msys.md, SHA-256, OVER: 0 e mdd eval na matriz)."
request: "REQ-155"
---

# BATCH-157 · Auditoria `FEAT-050` e `scripts-e-caminhos-msys.md`

[REQ-155](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-155.md) · [Guia da Onda 12](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 12 após commit de abertura (Fase 0).
- [ ] Auditar `45e02b0` e `6df8390` em `c2f-environment-configuration`, `c2f-global-variables` e `c2f-project-pipeline-and-tasks` (PT-BR e EN).
- [ ] Conferir empiricamente `<<'EOF'` no Git Bash e alinhar `scripts-e-caminhos-msys.md` (PT-BR e EN).
- [ ] Validar `generate-skills-index.cjs`, `translated.json` (SHA-256), `OVER: 0`, `sync-skills.cjs` apenas na matriz e `mdd eval` 100% verde.
- [ ] Revisão independente favorável e CIs verdes na matriz.
- [ ] Homologação humana (Otávio).
