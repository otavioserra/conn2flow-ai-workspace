---
id: "BATCH-154"
title: "Fonte única para contagens, versões e kits privados PT-BR na matriz (FEAT-044)"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-152 (kits privados PT-BR com 50 skills, fonte única em scripts/docs/ e docs/READMEs alinhados)."
request: "REQ-152"
---

# BATCH-154 · Fonte única na matriz (`FEAT-044`)

[REQ-152](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-152.md) · [Guia da Onda 11](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 11 após commit de abertura (Fase 0).
- [ ] Completar as 9 skills faltantes nos kits privados PT-BR (`private-project-claude-kit` e `private-project-copilot-kit`).
- [ ] Implementar fonte única/checagem determinística em `scripts/docs/` para contagem de skills, versão da extensão (`1.2.6`) e paridade dos kits.
- [ ] Alinhar `README.md`, `README-PT-BR.md`, `CHANGELOG.md`, `docs/pt-br/` e `docs/en/`.
- [ ] Revisão independente favorável e Node CI verde.
- [ ] Homologação humana (Otávio).
