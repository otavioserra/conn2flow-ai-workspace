---
id: "BATCH-152"
title: "Consertar verificadores na Node CI, alinhar backlog/VALIDATION-CHECKLIST e blindar mdd req preflight"
status: "planned"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-150 (verificadores na CI, 01-WORKFLOW.md, 8 FEATs, checklist homologado e preflight Unicode)."
request: "REQ-150"
---

# BATCH-152 · Verificadores na Node CI, higiene de backlog/checklist e `mdd req preflight`

[REQ-150](../../human-requests/onda-10-painel-hub-hooks-windows-ci/req-150.md) · [Guia da Onda 10](../../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 10 após commit de abertura (Fase 0).
- [ ] Corrigir `scripts/docs/validate-public-docs.cjs` (50 skills) e `scripts/tests/check-installers-memory.cjs` (kit Claude) e plugá-los em `.github/workflows/node-ci.yml`.
- [ ] Atualizar `memory/process/01-WORKFLOW.md` (checagem de pacotes/tamanho na CI).
- [ ] Alinhar o frontmatter YAML (`status: "APPROVED"`) dos 8 arquivos `FEAT-*` no backlog.
- [ ] Arquivar em `memory/validation/archive/` apenas itens já homologados de `memory/validation/VALIDATION-CHECKLIST.md`.
- [ ] Blindar `mdd req preflight` contra símbolos incomuns no Windows com teste unitário em `tools/mdd-client/tests/`.
- [ ] Revisão independente favorável e Node CI + MDD Python CI verdes.
- [ ] Homologação humana (Otávio).
