---
id: "BATCH-145"
title: "Higiene pública autorizada (REP-038 / DEC-008), sanitização de B2b/batch-114/FB-018 e modo CI do verificador"
status: "ready-for-intake"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Lote reservado para a REQ-143: git rm --cached dos 384 arquivos confirmados do REP-038, notas SHA-256, B2b/batch-114/FB-018 e modo CI."
summary_medium: "Lote reservado para a REQ-143 (Onda 9, DEC-008 / FEAT-039 / FEAT-042).\nPreserva todas as cópias locais no disco; sem reescrita de histórico."
request: "REQ-143"
---

# BATCH-145 · Higiene pública autorizada (`REP-038` / `DEC-008`)

[REQ-143](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-143.md) · [Guia da Onda 9](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 9 após commit de abertura (Fase 0).
- [ ] Executar `git rm --cached` nos 384 arquivos dos blocos `A1, A2, A3, A4a, B1, B2a, B3a, B3c` do `REP-038`, atualizar `.gitignore` e registrar notas com SHA-256 nos links afetados.
- [ ] Sanitizar os 4 documentos do `B2b` (`%USERPROFILE%`) e neutralizar o prefixo parcial em `batch-114.md` e `FB-018`.
- [ ] Remover exceções legadas resolvidas e expor modo CI em `scripts/tests/check-public-paths.cjs` + testes em `scripts/tests/check-public-paths.test.cjs`.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
