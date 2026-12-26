---
id: "FEAT-053"
title: "Alinhar documentos dos kits, regras dos satélites e rollout dos sete satélites pulados"
status: "APPROVED"
date: "2026-12-25"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Unificar a regra de project:update-all, terminar a tradução dos kits EN, acertar regras e memórias e levar skills e trava a sete satélites."
---

# FEAT-053 · Alinhar kits, regras e o rollout dos satélites pulados

Origem: Onda 12, [REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md). Rascunho para o Arquiteto Master; não autoriza execução. Relacionados: [FEAT-026](FEAT-026-alinhar-regras-claude-rules-com-memory-e-project-deploy.md), [FEAT-031](FEAT-031-higiene-satelites-auditoria-e-padronizacao-gatilho.md) e [FEAT-052](FEAT-052-robustecer-trava-e-ferramental-de-rollout.md).

## Parte 1 · Matriz

1. **`project:update-all`:** os guias da raiz e a skill `c2f-persona-executor` o permitem em lote só de Core; os kits, não. Escolher uma regra e aplicá-la em todos.
2. **Kits EN ainda em português:** no Gemini, `.gemini/rules/` (3 arquivos), `.gemini/agents/c2f_executor.json` e `.gemini/config.json`; no Claude, `CLAUDE.md` em `cli/`, `resources/` e `gestor/modulos/`.
3. **`AGENTS.md` do kit Codex, PT-BR e EN:** catálogo de skills antigo e link para `memory/process/STARTER-PROMPTS.md`, que o kit não entrega.

## Parte 2 · `conn2flow-app` e `conn2flow-nexus`

1. **Regras `.claude/rules`:** depende da decisão de Otávio no REP-043 (renomear as memórias e trocar as regras, acrescentar só `project:deploy` ou dispensar).
2. **`CLAUDE.md`:** cita `/start-sdd-slice` e `/continue-sdd-batch`, já aposentadas.
3. **Nome de usuário** em arquivos antigos.

## Parte 3 · Satélites pulados

Levar skills, trava e regras a `conn2flow`, `conn2flow-site`, `lumix`, `transformamp`, `conn2flow-home`, `website-conn2flow` e `conn2flow-mkt`, cada um só quando estiver limpo na `main`. No `conn2flow`, validar também `php cli/c2f.php ai:sync`.

## Aceite

- [ ] Uma só regra de `project:update-all` na raiz, nos kits e nas skills.
- [ ] Kits EN sem arquivos em português, catálogo atual e nenhum link para arquivo ausente.
- [ ] Regras e `CLAUDE.md` dos dois satélites sem contradição nem comando aposentado.
- [ ] Sete satélites atualizados pelo fluxo oficial, com commit e push autorizados.

## Situação após a Onda 13 (25/12/2026)

- **Feito, Parte 1:** regra única de `project:update-all` nos kits e nas skills, tradução EN e `AGENTS.md` do Codex (`REQ-160` / [BATCH-162](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-162.md)).
- **Feito, Parte 2:** Opção A da [DEC-012](../decisions/DECISION-LOG.md) em `conn2flow-app` (`0afc9ad`) e `conn2flow-nexus` (`0ef0d76`).
- **Aberto na Parte 1:** a redação antiga continua em arquivos da raiz, à espera da decisão de Otávio.
- **Aberta, Parte 3:** os sete satélites. Antes dela, decidir qual `.claude/rules/sdd.md` é a canônica. As seis skills corrigidas e a linha nova da trava faltam também em `conn2flow-app` e `conn2flow-nexus`.

Aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)).

## Situação após a Onda 14 (26/12/2026)

- **Feito, Parte 1:** regra única também nos arquivos da raiz (`REQ-163` / [BATCH-165](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-165.md)).
- **Feito:** skills e trava atuais em `conn2flow-app` (`1e9a363`) e `conn2flow-nexus` (`68ad22e`) (`REQ-164` / [BATCH-166](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-166.md)).
- **Aberta, Parte 3:** os sete satélites foram pulados de novo, por estarem fora da `main` ou com alterações locais. A versão canônica de `.claude/rules/sdd.md` foi decidida na [DEC-013](../decisions/DECISION-LOG.md): a completa.

Aguarda homologação de Otávio ([REP-045](../reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md)).
