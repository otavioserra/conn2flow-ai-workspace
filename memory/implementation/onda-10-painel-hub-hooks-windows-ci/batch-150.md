---
id: "BATCH-150"
title: "Segurança de dependências, aviso completo de perda de OK CÓDIGO e README do mcp-hub"
status: "planned"
date: "2026-12-24"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-148 (npm audit, aviso de perda de OK CÓDIGO, dist/ e README do mcp-hub)."
request: "REQ-148"
---

# BATCH-150 · Segurança e confiabilidade do `mcp-hub`

[REQ-148](../../human-requests/onda-10-painel-hub-hooks-windows-ci/req-148.md) · [Guia da Onda 10](../../human-requests/onda-10-painel-hub-hooks-windows-ci/README.md).

## Live Todo List

- [ ] Confirmar base da Onda 10 após commit de abertura (Fase 0).
- [ ] Atualizar dependências do `mcp-hub/` zerando as 2 vulnerabilidades críticas (`cross-spawn`, `proxy-addr`) e registrar antes/depois do `npm audit`.
- [ ] Implementar aviso explícito nos 2 casos restantes de perda de `"OK CÓDIGO"` (trava órfã e `EPERM > 2,5 s`) com testes em `mcp-hub/test/`.
- [ ] Recompilar e versionar `mcp-hub/dist/` em paridade exata com `mcp-hub/src/`.
- [ ] Atualizar `mcp-hub/README.md` com o teto de 20 s e os avisos novos.
- [ ] Revisão independente favorável e Node CI verde em Windows e Ubuntu.
- [ ] Homologação humana (Otávio).
