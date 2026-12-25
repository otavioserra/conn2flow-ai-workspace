---
id: "BATCH-153"
title: "Fechar 3 fugas PowerShell da trava PreToolUse e entregar FEAT-047 (instaladores pwsh 7 e presença da trava)"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-151 (3 fugas PowerShell na trava, instaladores .ps1 no pwsh 7 e checagem de presença da trava)."
request: "REQ-151"
---

# BATCH-153 · Trava PowerShell (3 fugas) e `FEAT-047`

[REQ-151](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-151.md) · [Guia da Onda 11](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 11 após commit de abertura (Fase 0).
- [ ] Cobrir `$x=git add -A`, `git add ., b` e `git add @(".")` em `.claude/hooks/pre-tool-guard.{ps1,sh}` e réplicas nos kits PT-BR/EN.
- [ ] Corrigir `scripts/lib/mdd-memory.ps1` / instaladores `.ps1` para execução nativa a partir do PowerShell 7 (`pwsh`).
- [ ] Fazer `scripts/tests/check-installers-memory.cjs` exigir presença do registro da trava nos kits protegidos.
- [ ] Validar testes (`check-pre-tool-guard.test.cjs` + `check-installers-memory.cjs` sob `pwsh 7` + mutação).
- [ ] Revisão independente favorável e Node CI verde.
- [ ] Homologação humana (Otávio).
