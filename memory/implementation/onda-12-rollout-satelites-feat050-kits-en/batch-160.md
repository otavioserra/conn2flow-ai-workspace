---
id: "BATCH-160"
title: "Rollout oficial da trava PreToolUse (FEAT-040) e regras .claude/rules (FEAT-026) aos satélites elegíveis"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-158 na Etapa 2 (rollout oficial da trava e regras .claude/rules aos satélites limpos na main)."
request: "REQ-158"
---

# BATCH-160 · Rollout oficial da trava e regras aos satélites

[REQ-158](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/req-158.md) · [Guia da Onda 12](../../human-requests/onda-12-rollout-satelites-feat050-kits-en/README.md).

## Live Todo List

- [ ] Confirmar conclusão da `REQ-157` em cada satélite elegível antes de escrever nele.
- [ ] Propagar oficialmente `pre-tool-guard.*`, registros de hooks e regras `.claude/rules/` aos satélites elegíveis (sem tocar `.gemini/mcp_config.json`).
- [ ] Validar JSONs, LF nos `.sh`, ausência de nome de usuário e bloqueio de `git add -A` em cada satélite atualizado.
- [ ] Realizar commit e push seletivos nos satélites elegíveis (`DEC-011`) e registrar hashes/resumo.
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
