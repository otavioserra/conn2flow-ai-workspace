---
id: "BATCH-156"
title: "Sanitização de caminhos em skills, templates, mcp-hub, scripts e mdd doctor (FEAT-038)"
status: "planned"
date: "2026-12-25"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Aguardando execução da REQ-154 na Etapa 2 (sanitização de skills, templates, mcp-hub, scripts, mdd doctor e check-public-paths.cjs)."
request: "REQ-154"
---

# BATCH-156 · Sanitização de caminhos (`FEAT-038`)

[REQ-154](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/req-154.md) · [Guia da Onda 11](../../human-requests/onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

## Live Todo List

- [ ] Confirmar integração da Etapa 1 (`REQ-151`, `REQ-152` e `REQ-153`) antes de iniciar.
- [ ] Sanitizar as 5 skills canônicas PT-BR/EN, atualizar `scripts/skills/translated.json`, rodar `sync-skills.cjs` apenas na matriz e validar `OVER: 0` + `mdd eval`.
- [ ] Sanitizar `AGENTS.md`/`GEMINI.md` nos templates PT-BR/EN e validar `check-agent-rules.cjs`.
- [ ] Neutralizar caminhos fixos em `mcp-hub/src/` (recompilando `mcp-hub/dist/`) e corrigir `mdd doctor` em `tools/mdd-client/src/` + scripts remanescentes.
- [ ] Remover exceções legadas de `scripts/tests/check-public-paths.cjs`, atualizar testes e aprovar `check-public-paths.cjs --user $env:USERNAME`.
- [ ] Revisão independente favorável e Node CI + MDD Python CI verdes.
- [ ] Homologação humana (Otávio).
