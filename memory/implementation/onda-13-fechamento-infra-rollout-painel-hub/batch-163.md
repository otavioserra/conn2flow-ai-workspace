---
id: "BATCH-163"
title: "Uso único também nas ações por shell do painel VS Code (FEAT-048)"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-161 (FEAT-048: singleUse.ts em ações remote/destructive por shell e docker direto no truncatePhpLog)."
request: "REQ-161"
---

# BATCH-163 · Uso único nas ações por shell do painel (`FEAT-048`)

[REQ-161](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/req-161.md) · [Guia da Onda 13](../../human-requests/onda-13-fechamento-infra-rollout-painel-hub/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 13 após commit de abertura (Fase 0).
- [ ] Aplicar `vscode-extension/src/providers/singleUse.ts` às ações `remote`/`destructive` de `.c2f/actions.json` preservando o shell do operador e mantendo `read` repetível.
- [ ] Trocar `conn2flow.docker.truncatePhpLog` para execução direta do `docker` sob uso único.
- [ ] Cobrir todos os cenários com testes em Windows e Ubuntu (Node CI verde).
- [ ] Revisão independente favorável.
- [ ] Homologação humana (Otávio).
