---
id: "BATCH-147"
title: "Registro real da trava PreToolUse para Antigravity (.agents/hooks.json) e Gemini CLI (.gemini/settings.json)"
status: "ready-for-intake"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Lote reservado para a REQ-145: criar .agents/hooks.json e .gemini/settings.json (BeforeTool), espelhar nos kits Gemini e testar."
summary_medium: "Lote reservado para a REQ-145 (Onda 9, DEC-008 / REP-039 decisão Master 2 / FEAT-040)."
request: "REQ-145"
---

# BATCH-147 · Registro real da trava `PreToolUse` (Antigravity e Gemini CLI)

[REQ-145](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/req-145.md) · [Guia da Onda 9](../../human-requests/onda-9-higiene-publica-hub-hooks-memoria/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 9 após commit de abertura (Fase 0).
- [ ] Criar `.agents/hooks.json` (Antigravity) e `.gemini/settings.json` (Gemini CLI `BeforeTool`) na matriz, mantendo `.gemini/hooks.json` compatível.
- [ ] Espelhar nos kits Gemini PT-BR e EN em `templates/`.
- [ ] Ampliar `scripts/tests/check-pre-tool-guard.test.cjs` e validar `check-agent-rules.cjs`.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
