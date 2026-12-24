---
id: "BATCH-149"
title: "Painel VS Code v1.2.6: envio de --confirmar-remoto após aceite explícito (FEAT-046)"
status: "planned"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-147 (FEAT-046 e empacotamento do VSIX v1.2.6)."
request: "REQ-147"
---

# BATCH-149 · Painel VS Code `v1.2.6` (`FEAT-046`)

[REQ-147](../../human-requests/onda-10-painel-hub-hooks-windows-ci/req-147.md) · [Guia da Onda 10](../../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 10 após commit de abertura (Fase 0).
- [ ] Atualizar `vscode-extension/src/providers/projectsManager.ts` para enviar `--confirmar-remoto` e ID explícito após aceite humano por execução.
- [ ] Garantir compatibilidade com Core pré-REQ-437 e atualizar `core.cssRebuildRefused` (PT-BR e EN).
- [ ] Cobrir todos os cenários com testes automatizados usando Core falso (sem deploy real).
- [ ] Atualizar versão para `1.2.6`, atualizar `vscode-extension/CHANGELOG.md` e empacotar `conn2flow-tools-1.2.6.vsix`.
- [ ] Revisão independente favorável e Node CI verde.
- [ ] Homologação humana (Otávio).
