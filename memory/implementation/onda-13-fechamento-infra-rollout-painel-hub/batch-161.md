---
id: "BATCH-161"
title: "Robustecer a trava de Git (subpasta) e as ferramentas de rollout (FEAT-052)"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-159 (FEAT-052: trava em subpasta, -Force seguro, rollout --apply/--repos/LF, sync-skills --help e update de trava)."
request: "REQ-159"
---

# BATCH-161 · Trava em subpasta e ferramentas de rollout (`FEAT-052`)

[REQ-159](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-159.md) · [Guia da Onda 13](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 13 após commit de abertura (Fase 0).
- [ ] Fazer `.agents/hooks.json` e `.gemini/settings.json` (matriz + kits Gemini) funcionarem na raiz e em subpasta.
- [ ] Proteger `permissions.deny` e hooks próprios no `-Force` de `scripts/install-spec-driven-claude-kit.{ps1,sh}`.
- [ ] Blindar `scripts/skills/rollout-satellites.cjs --apply` (`--repos` obrigatório, recusa sujo, LF) e adicionar `--help` em `scripts/skills/sync-skills.cjs`.
- [ ] Adicionar fluxo oficial de atualização de trava antiga em `scripts/install-pre-tool-guard.ps1` com testes.
- [ ] Revisão independente favorável e Node CI verde.
- [ ] Homologação humana (Otávio).
