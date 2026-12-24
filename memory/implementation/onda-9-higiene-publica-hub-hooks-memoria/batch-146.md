---
id: "BATCH-146"
title: "Sincronização de mcp-hub/dist/, teto de 20 s no challengeHook, .gitattributes LF, catálogo remote e CIs"
status: "ready-for-intake"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Lote reservado para a REQ-144: challengeHook 20 s, mcp-hub/dist/ com checagem na CI, .gitattributes LF, catálogo remote e CIs atualizadas."
summary_medium: "Lote reservado para a REQ-144 (Onda 9, DEC-008 / REP-039 decisões Master 4–9)."
request: "REQ-144"
---

# BATCH-146 · `mcp-hub/dist/`, `challengeHook` 20 s, `.gitattributes` LF, catálogo e CIs

[REQ-144](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-144.md) · [Guia da Onda 9](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 9 após commit de abertura (Fase 0).
- [ ] Limitar espera do `challengeHook` a ~20 s com teste, recompilar e versionar `mcp-hub/dist/`.
- [ ] Criar `.gitattributes` na raiz fixando `*.sh text eol=lf`.
- [ ] Classificar `release.manager` e `release.installer` como `remote` em `tools/devtools-catalog/` e validar `npm test` + `npm run check`.
- [ ] Atualizar `.github/workflows/node-ci.yml` (checagem `mcp-hub/dist/` + guarda pública da `REQ-143`) e `.github/workflows/mdd-python.yml` (actions atualizadas).
- [ ] Revisão independente favorável e CIs verdes.
- [ ] Homologação humana (Otávio).
