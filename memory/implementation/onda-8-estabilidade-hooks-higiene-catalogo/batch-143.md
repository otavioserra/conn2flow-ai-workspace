---
id: "BATCH-143"
title: "Inventário DEC-136 de completions/ e memory/raw/ e guarda de tamanho/pacotes no verificador público"
status: "ready-for-intake"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Lote reservado para a REQ-141: inventário REP-038 (completions/ e memory/raw/) sem remoção, nota em batch-078/rev-078 e guarda B2/tamanho."
summary_medium: "Lote reservado para a REQ-141 (Onda 8, FEAT-042 + FEAT-039 fase 1 + B2).\nZero git rm --cached nesta onda (DEC-136)."
request: "REQ-141"
---

# BATCH-143 · Inventário `DEC-136` e guarda pública de arquivos pesados

[REQ-141](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-141.md) · [Guia da Onda 8](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 8 após commit de abertura (Fase 0).
- [ ] Gerar `memory/reports/REP-038-inventario-completions-e-memory-raw.md` (179 arquivos de `completions/` e 626 de `memory/raw/`) sem expor caminhos locais nem remover arquivos (`DEC-136`).
- [ ] Registrar nota factual sobre `BATCH-078-site-css-preimage.zip` (`030299b`) em `memory/implementation/batch-078.md` e `memory/human-reviews/rev-078.md`.
- [ ] Corrigir achado `B2` e adicionar bloqueio de pacotes compactados e arquivos `> 256 KB` em `scripts/tests/check-public-paths.cjs` + testes em `scripts/tests/check-public-paths.test.cjs`.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
