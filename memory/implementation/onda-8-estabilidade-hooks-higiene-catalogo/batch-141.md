---
id: "BATCH-141"
title: "Resiliência Windows (EPERM) no mcp-hub e limites de espera no ensaio gitNoticeRehearsal"
status: "ready-for-intake"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Lote reservado para a REQ-139: retry Windows EPERM/EBUSY nos 6 pontos de mcp-hub/src, signalListener e achados M1/B1 do ensaio Git."
summary_medium: "Lote reservado para a REQ-139 (Onda 8).\nEscopo exclusivo em mcp-hub/src/ e mcp-hub/test/."
request: "REQ-139"
---

# BATCH-141 · Resiliência Windows (`EPERM`) no `mcp-hub` e ensaio `gitNoticeRehearsal`

[REQ-139](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-139.md) · [Guia da Onda 8](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 8 após commit de abertura (Fase 0).
- [ ] Implementar helper atômico com retry Windows (`EPERM`/`EACCES`/`EBUSY`) e aplicá-lo nos 6 pontos de `mcp-hub/src/` + `withTaskLock`.
- [ ] Investigar/estabilizar `signalListener.test.cjs` ("limite total") e criar testes de concorrência e falha transitória.
- [ ] Resolver achados `M1` e `B1` em `mcp-hub/test/gitNoticeRehearsal.test.cjs`.
- [ ] Provar `npm run build` e 5 rodadas consecutivas da suíte completa no Windows + Linux/WSL.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
