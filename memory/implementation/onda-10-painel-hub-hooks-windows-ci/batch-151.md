---
id: "BATCH-151"
title: "Trava de Git no Gemini CLI (PowerShell), .agents/ nos instaladores e textos sobre .agents/"
status: "planned"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-149 (modo PowerShell na trava, textos sobre .agents/ e instaladores Gemini/sync-all-repos)."
request: "REQ-149"
---

# BATCH-151 · Trava PowerShell no Gemini CLI, `.agents/` nos instaladores e textos contraditórios

[REQ-149](../../human-requests/onda-10-painel-hub-hooks-windows-ci/req-149.md) · [Guia da Onda 10](../../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 10 após commit de abertura (Fase 0).
- [ ] Corrigir `.claude/hooks/pre-tool-guard.{ps1,sh}` (e réplicas nos kits PT-BR/EN) para comandos PowerShell no Gemini CLI e falso positivo de `@'…'@`.
- [ ] Corrigir os textos sobre `.agents/` em `GEMINI.md`, `AGENTS.md` e `AGENTS.md` dos kits Codex PT-BR/EN.
- [ ] Atualizar `scripts/install-spec-driven-gemini-kit.{ps1,sh}` e `scripts/sync-all-repos.ps1` para incluir `.agents/`.
- [ ] Ampliar `scripts/tests/check-pre-tool-guard.test.cjs` e validar `check-agent-rules.cjs`.
- [ ] Revisão independente favorável e Node CI verde em Windows e Ubuntu.
- [ ] Homologação humana (Otávio).
