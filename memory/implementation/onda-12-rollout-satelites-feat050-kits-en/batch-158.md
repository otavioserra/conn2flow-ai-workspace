---
id: "BATCH-158"
title: "Completar os kits privados EN (50/50 skills), traduzir AGENTS.md/GEMINI.md EN e remover exceção de public-facts.cjs"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-156 (kits privados EN 50/50, AGENTS.md/GEMINI.md EN e remoção da exceção 46/50 em public-facts.cjs)."
request: "REQ-156"
---

# BATCH-158 · Kits privados EN 50/50 e `public-facts.cjs`

[REQ-156](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-156.md) · [Guia da Onda 12](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 12 após commit de abertura (Fase 0).
- [ ] Incluir as 4 skills EN faltantes em `private-project-claude-kit` e `private-project-copilot-kit` (50/50 skills).
- [ ] Traduzir `AGENTS.md` e `GEMINI.md` dos kits EN para inglês e validar `check-agent-rules.cjs` e `check-installers-memory.cjs`.
- [ ] Remover a exceção 46/50 de `scripts/docs/public-facts.cjs` e validar `0 failure(s)` nos 14 kits.
- [ ] Revisão independente favorável e Node CI 11/11 verde.
- [ ] Homologação humana (Otávio).
