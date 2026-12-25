---
id: "FEAT-044"
title: "Fonte única para kits, satélites, contagens e versões"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Gerar o que hoje é mantido à mão e verificar na CI."
summary_medium: "Fonte única para kits, satélites, contagens e versões.\nGerar o que hoje é mantido à mão e verificar na CI.\nOrigem: parecer de segunda opinião pedido por Otávio em 23/12/2026."
---

# FEAT-044 · Fonte única para kits, satélites, contagens e versões

Origem: parecer de segunda opinião pedido por Otávio em 23/12/2026. Rascunho para o Arquiteto Master; não autoriza execução.

## Problema

Cópias e números mantidos à mão divergem da matriz.

## Evidência (23/12/2026)

- `c2f-persona-architect`, `c2f-persona-executor` e `c2f-mdd-indexing-and-handoffs` diferem da matriz no Core, site, nexus e home; os outros quatro satélites também têm três skills divergentes. No Core, difere ainda `c2f-multilingual-skills-governance`.
- Os kits privados PT-BR (Claude e Copilot) não têm 9 skills presentes na matriz: as 6 personas, exceto a do Revisor, mais `c2f-ai-features`, `c2f-infra-health-check`, `c2f-mdd-indexing-and-handoffs` e `c2f-multilingual-skills-governance`. Os equivalentes EN têm 50 pastas de skills ou mais.
- `README.md` cita 48 e 50 skills; `README-PT-BR.md` e `docs/en/README.md` também trazem o número 48.
- Os README mandam instalar o pacote 1.2.4, mas o `.vsix` não está no Git. O `CHANGELOG.md` da raiz para na 1.2.4.

## Escopo sugerido

1. Completar os kits privados PT-BR e propagar as skills divergentes, preservando customizações.
2. Gerar contagem de skills e versão da extensão a partir da fonte e falhar a CI quando divergirem.
3. Informar onde obter o `.vsix`, por exemplo em uma release do GitHub.

Relacionados: [FEAT-031](FEAT-031-higiene-satelites-auditoria-e-padronizacao-gatilho.md), [FEAT-038](FEAT-038-sanitizacao-skills-templates-ferramentas-e-doctor.md) e decisão 4 do Master no [REP-037](../reports/REP-037-onda-7-blindagem-ci-vsix.md).

## Situação após a Onda 8 (23/12/2026)

README, `README-PT-BR.md` e `CHANGELOG.md` da raiz corrigidos para a 1.2.5 e 50 skills, com a forma de obter o `.vsix` (`REQ-142` / `BATCH-144`). Continuam abertos o gerador, os kits e os satélites; `docs/` ainda cita 48 skills, e os guias do Marketplace, a 1.2.0.

## Situação após a Onda 11 (25/12/2026)

Parte da matriz entregue (`REQ-152` / [BATCH-154](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md), commit `3139df7`): kits privados PT-BR com as 50 skills, números dos guias conferidos contra a fonte na CI e guias na 1.2.6. Aguarda homologação de Otávio ([REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)).

Continuam abertos:

- **Satélites:** Onda 12 (`DEC-010`).
- **Kits privados EN:** têm 46 das 50 skills. Faltam `c2f-ai-features`, `c2f-multilingual-skills-governance`, `c2f-persona-curator` e `c2f-persona-optimizer`. Isto corrige a evidência acima: as "50 pastas ou mais" incluíam skills próprias do kit.

## Situação após a Onda 12 (25/12/2026)

Kits privados EN completos, com 50 skills (`REQ-156`, commit `5226a43`), e skills da matriz em `conn2flow-app` e `conn2flow-nexus` (`REQ-157`). Continuam abertos os sete satélites pulados ([FEAT-053](FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md)). Aguarda homologação de Otávio ([REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)).
