---
id: "BATCH-142"
title: "Bloqueio real na trava PreToolUse (git add -A, git commit -a e cópia manual) nos hooks e kits"
status: "ready-for-intake"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Lote reservado para a REQ-140: exit 2, JSON UTF-8 e novos padrões Git em pre-tool-guard (.ps1/.sh) na matriz e templates PT/EN."
summary_medium: "Lote reservado para a REQ-140 (Onda 8, FEAT-040).\nEscopo exclusivo nos hooks/configs da matriz e templates PT/EN + scripts/tests/check-pre-tool-guard.test.cjs."
request: "REQ-140"
---

# BATCH-142 · Bloqueio real na trava `PreToolUse` (`FEAT-040`)

[REQ-140](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/req-140.md) · [Guia da Onda 8](../../human-requests/onda-8-estabilidade-hooks-higiene-catalogo/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 8 após commit de abertura (Fase 0).
- [ ] Corrigir `.claude/hooks/pre-tool-guard.ps1` e `.claude/hooks/pre-tool-guard.sh` (`exit 2`, UTF-8 íntegro, envelope `hookSpecificOutput`, `git -C ... add -A`, `git commit -a/-am` e cópia manual).
- [ ] Alinhar configs e scripts de hooks na matriz (`.claude/`, `.gemini/`, `.codex/`) e nos kits `templates/{pt-br,en}/`.
- [ ] Criar e validar `scripts/tests/check-pre-tool-guard.test.cjs` + `node scripts/tests/check-agent-rules.cjs`.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
