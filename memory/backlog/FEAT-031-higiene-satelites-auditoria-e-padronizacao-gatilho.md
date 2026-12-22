---
id: "FEAT-031"
title: "Higiene pós-REQ-116: padronizar gatilho em multilingual-skills, alinhar audit/rollout, templates mdd-coordinator e referências legadas nos satélites"
status: "ICEBOX"
date: "2026-12-17"
author: "architect"
target_repo: "conn2flow-ai-workspace"
origin_batch: "BATCH-118"
summary_short: "Consolida as pendências residuais identificadas na REQ-116 / BATCH-118: padronização de gatilho, scripts de auditoria/rollout, templates do mdd-coordinator e referências legadas nos satélites."
summary_medium: "Item de backlog criado no fechamento homologado da REQ-116 / BATCH-118 (2026-12-17) para próxima varredura na matriz: (1) adotar '# ⚡ Gatilho Obrigatório' em c2f-multilingual-skills-governance eliminando a exceção do conn2flow; (2) alinhar audit-mdd-governance.cjs (customizações + 8 satélites) e rollout-satellites.cjs (CRLF/LF); (3) incluir c2f-persona-execution-architect nos mdd-coordinator.md dos templates; (4) atualizar referências legadas (nomes antigos e contagem '46 skills') em instruções de 6 satélites e revisar skills locais nos kits novos do mkt e diretriz do nexus."
---

# FEAT-031 — Higiene pós-REQ-116: Padronização de Gatilho, Auditoria/Rollout e Referências Legadas nos Satélites

* **Status**: `ICEBOX` (não executável sem promoção humana explícita para `memory/human-requests/req-XXX.md`)
* **Tipo**: Governança / Skills / Higiene de Satélites
* **Origem**: achados residuais do [`BATCH-118`](../implementation/infra-agentes/batch-118.md) (`REQ-116` + Adendo 1), aprovados para registro no backlog por Otávio em 2026-12-17.

## Escopo proposto para a próxima varredura

1. **Padronizar `# ⚡ Gatilho Obrigatório` em `c2f-multilingual-skills-governance`**:
   - Adotar o título canônico na matriz (PT-BR e EN com hash pairing SHA-256), alinhando as 50/50 skills e eliminando a exceção customizada no `conn2flow` (`memory/sync-customizations.json`).
2. **Alinhar `scripts/skills/audit-mdd-governance.cjs` e `scripts/skills/rollout-satellites.cjs`**:
   - Fazer `audit-mdd-governance.cjs` consultar customizações registradas (`skill-customizations.cjs`) e incluir os 8 satélites no default (`conn2flow-nexus`, `conn2flow-app`, `conn2flow-mkt`).
   - Corrigir `restoreCustomizations` em `rollout-satellites.cjs` para tolerar diferenças de fim de linha (CRLF/LF no Windows), evitando abortos espúrios.
3. **Alinhar `mdd-coordinator.md` nos `templates/`**:
   - Incluir `c2f-persona-execution-architect` na lista `skills:` de `templates/pt-br/templates/spec-driven-project-claude-kit/.claude/agents/mdd-coordinator.md` e `templates/en/templates/spec-driven-project-claude-kit/.claude/agents/mdd-coordinator.md`.
4. **Atualizar referências legadas em instruções dos satélites**:
   - Atualizar citações a nomes antigos de skills (`c2f-architect-master`, `c2f-executor-agent`, `c2f-reviewer-agent`, `sdd-workflow`, etc.) e contagem antiga ("46 skills" → 50) em `AGENTS.md`, `GEMINI.md`, regras e agentes `sdd-*` de `conn2flow`, `conn2flow-site`, `lumix`, `transformamp`, `conn2flow-nexus` e `conn2flow-app` (com atenção especial ao `lumix`, onde as pastas antigas já foram removidas).
5. **Ajustes finos nos kits novos de `conn2flow-mkt` e `conn2flow-nexus`**:
   - Avaliar espelhar as skills locais `mkt-*` e `home-*` de `conn2flow-mkt/.gemini/skills/` para os demais kits novos (`.claude`, `.cursor`, `.codex`, `.github`), caso esses clientes sejam usados no `mkt`.
   - Alinhar a instrução local do `conn2flow-nexus` à decisão de manter os 5 kits uniformizados.
6. **Atualizar validadores e docs legados de 49 → 50 skills** (achado do `BATCH-119`):
   - Atualizar `scripts/docs/validate-public-docs.cjs:92` e `scripts/skills/req103-final-gates.py:25` (hoje exigem 49 skills e falham com 50).
   - Alinhar eventuais menções residuais a "49 skills" em `AGENTS.md`, `GEMINI.md` e catálogos de documentação.
