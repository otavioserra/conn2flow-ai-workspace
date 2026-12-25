# Requisição Atual

## Onda 12 · Auditoria `FEAT-050`, Kits EN 50/50 e Rollout Oficial Consolidado aos Satélites

* **Status**: aprovada via [DEC-011](../decisions/DECISION-LOG.md) em 25/12/2026, pronta para acionamento do Arquiteto de Execução (base `aeab0c7`).
* **Topologia de Agentes**: `dupla` (com Revisor Independente)
* **Nível de Autonomia**: `autonomo_monitorado`
* **Escopo**: `conn2flow-ai-workspace` (Etapa 1 na matriz) + satélites elegíveis com árvore limpa na `main` (Etapa 2, commit e push seletivos autorizados em `DEC-011`). Regras no [guia da Onda 12](onda-12-rollout-satelites-feat050-kits-en/README.md).

| Etapa | Requisição | Lote | Frente |
| --- | --- | --- | --- |
| 1 | [REQ-155](onda-12-rollout-satelites-feat050-kits-en/req-155.md) | [BATCH-157](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-157.md) | Auditoria `FEAT-050` (PayPal/trava deploy) e `scripts-e-caminhos-msys.md` na matriz |
| 1 | [REQ-156](onda-12-rollout-satelites-feat050-kits-en/req-156.md) | [BATCH-158](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-158.md) | Kits privados EN 50/50, `AGENTS.md`/`GEMINI.md` EN e `public-facts.cjs` |
| 2 | [REQ-157](onda-12-rollout-satelites-feat050-kits-en/req-157.md) | [BATCH-159](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-159.md) | Rollout oficial consolidado de skills (`FEAT-050` + `FEAT-044`) aos satélites |
| 2 | [REQ-158](onda-12-rollout-satelites-feat050-kits-en/req-158.md) | [BATCH-160](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-160.md) | Rollout oficial da trava (`FEAT-040`) e regras `.claude/rules` (`FEAT-026`) aos satélites |

**Próxima ação:** disparar o Arquiteto de Execução da Onda 12 (Fase 0 + Etapa 1 + Etapa 2 + revisão independente + CIs verdes + `REP-043` + aviso no celular).

## Onda 11 · encerrada tecnicamente em 25/12/2026

[REQ-151](onda-11-trava-fonte-unica-inbox-sanitizacao/req-151.md) a [REQ-154](onda-11-trava-fonte-unica-inbox-sanitizacao/req-154.md) / `BATCH-153` a `BATCH-156` publicadas em `aeab0c7`, com Node CI 11/11, MDD Python 4/4 e [REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md). Aguarda homologação de Otávio.

## Onda 10 · encerrada tecnicamente em 24/12/2026

[REQ-147](onda-10-painel-hub-hooks-windows-ci/req-147.md) a [REQ-150](onda-10-painel-hub-hooks-windows-ci/req-150.md), com [REP-041](../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md). Aguarda homologação de Otávio.

## Onda 9 · encerrada tecnicamente em 24/12/2026

[REQ-143](onda-9-higiene-publica-hub-hooks-memoria/req-143.md) a [REQ-146](onda-9-higiene-publica-hub-hooks-memoria/req-146.md), com [REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md). Aguarda homologação de Otávio.

## Depende de Otávio

Fila única: [PENDENCIAS-HUMANAS.md](../PENDENCIAS-HUMANAS.md). Ela não bloqueia novas ondas. O primeiro item a fazer é guardar uma cópia das 384 evidências retiradas do Git.

## Outros repositórios

- **Core**: [release no Windows](onda-2212-r2/core-release.md) e [índice de recibos](onda-2212-r3/core-indice.md) foram tratados lá na REQ-431, sem release e à espera de homologação. Até a publicação, não rodar `c2f memory:index` na matriz nem release direto com mensagem de várias linhas no Windows.
- **Home**: ondas e pendências ficam no `CURRENT.md` do `conn2flow-home`.

## Histórico

Ondas de 21/12 a 25/12 encerradas tecnicamente. Não reabrir: aguardam homologação na fila humana.

- [CURRENT.md integral até 24/12/2026](archive/original/CURRENT-f9a7e1505689.md)
- [Requisições](index.md) e [arquivo](archive/index.md)
- [Lotes](../implementation/BATCH-INDEX.md), [decisões](../decisions/DECISION-LOG.md) e [backlog](../backlog/BACKLOG-INDEX.md)
- Regras de handoff e autonomia: [02-policy.md](../02-policy.md)
