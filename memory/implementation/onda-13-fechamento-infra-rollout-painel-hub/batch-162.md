---
id: "BATCH-162"
title: "Alinhar documentos/regras dos kits na matriz e concluir memórias/regras em conn2flow-app e conn2flow-nexus (FEAT-053 P1–2)"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-160 (FEAT-053 P1–2: project:update-all, tradução EN restante, Codex AGENTS.md e Opção A em conn2flow-app/conn2flow-nexus)."
request: "REQ-160"
---

# BATCH-162 · Kits na matriz e `conn2flow-app`/`conn2flow-nexus` (`FEAT-053` P1–2)

[REQ-160](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-160.md) · [Guia da Onda 13](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 13 após commit de abertura (Fase 0).
- [ ] Unificar regra `project:update-all` em todos os kits PT-BR/EN com a regra canônica da raiz.
- [ ] Traduzir arquivos EN restantes em `templates/en/templates/` (Gemini e Claude) e corrigir `AGENTS.md` dos kits Codex PT-BR/EN.
- [ ] Em `conn2flow-app` e `conn2flow-nexus` (se limpos na `main`): renomear memórias `03`/`04`, trocar `.claude/rules/`, limpar `CLAUDE.md`, sanitizar caminhos antigos e fazer commit + push seletivos (`DEC-012`).
- [ ] Revisão independente favorável e Node CI verde.
- [ ] Homologação humana (Otávio).
