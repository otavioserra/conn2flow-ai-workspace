---
id: "BATCH-167"
title: "Rollout oficial nos repositórios centrais elegíveis e registro de pendências em por-tema/ (FEAT-053 P3, bloco B)"
status: "planned"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-165 na Etapa 2 (rollout bloco B: conn2flow, conn2flow-site, conn2flow-home + registro em por-tema/08)."
request: "REQ-165"
---

# BATCH-167 · Rollout bloco B e espelho `por-tema/` (`FEAT-053` P3)

[REQ-165](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/req-165.md) · [Guia da Onda 14](../../human-requests/onda-14-rollout-satelites-por-tema-e-fechamento/README.md).

## Live Todo List

- [ ] Confirmar Etapa 1 (`REQ-163`) integrada e verde na `main` da matriz.
- [ ] Auditar elegibilidade de `conn2flow`, `conn2flow-site` e `conn2flow-home` (pulando intacto qualquer um fora da `main` ou com alterações locais).
- [ ] Aplicar rollout oficial (`ai:sync` no `conn2flow` se elegível) com commit e push seletivos nos centrais elegíveis.
- [ ] Registrar pendências humanas das Ondas 13 e 14 em `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md` com origem `REQ/BATCH`.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
