---
id: "BATCH-155"
title: "Blindagem contra leitura truncada (pela metade) do índice da inbox em mdd-client e mdd-hub (FEAT-045)"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-153 (escrita atômica e validação estrutural do índice da inbox em mdd-client e mdd-hub)."
request: "REQ-153"
---

# BATCH-155 · Blindagem contra leitura truncada da inbox (`FEAT-045`)

[REQ-153](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-153.md) · [Guia da Onda 11](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 11 após commit de abertura (Fase 0).
- [ ] Garantir escrita atômica (`temp + os.replace` sob lock) nos escritores Python da inbox em `tools/mdd-client/src/` e `tools/mdd-hub/src/`.
- [ ] Implementar validação estrutural contra leitura parcial/truncada de `memory/raw/inbox/index.md` sem quebrar testes de retry existentes.
- [ ] Cobrir truncamento parcial e concorrência em `tools/mdd-client/tests/` e `tools/mdd-hub/tests/` (`pytest >= 95%`, `ruff` 0 erros).
- [ ] Revisão independente favorável e MDD Python CI 4/4 verde.
- [ ] Homologação humana (Otávio).
