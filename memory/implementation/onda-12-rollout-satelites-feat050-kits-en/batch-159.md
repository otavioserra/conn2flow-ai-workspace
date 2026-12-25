---
id: "BATCH-159"
title: "Rollout oficial consolidado de skills (FEAT-050 + FEAT-044) aos repositórios satélites elegíveis"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-157 na Etapa 2 (rollout oficial de skills aos satélites limpos na main com commit e push autorizados)."
request: "REQ-157"
---

# BATCH-159 · Rollout oficial de skills aos satélites

[REQ-157](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-157.md) · [Guia da Onda 12](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md).

## Live Todo List

- [ ] Confirmar Etapa 1 (`REQ-155` e `REQ-156`) integrada e verde na `main` da matriz.
- [ ] Auditar branch, `git status --short` e `origin` de todos os satélites (registrando elegíveis e pulados pela `DEC-136`).
- [ ] Propagar oficialmente as 50 skills via `rollout-satellites.cjs` / `sync-skills.cjs` e validar `php cli/c2f.php ai:sync` nos alvos aplicáveis.
- [ ] Realizar commit e push seletivos nos satélites elegíveis (`DEC-011`) e registrar hashes/resumo.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
