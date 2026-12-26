# Requisição Atual

## Onda 14 · Alinhamento Final da Matriz (`por-tema/`, VSIX `1.2.7`, poda `04`) e Rollout dos Satélites (`FEAT-053` P3)

* **Status**: aprovada via [DEC-013](../decisions/DECISION-LOG.md) em 26/12/2026, pronta para acionamento do Arquiteto de Execução (base `cb099ad`).
* **Topologia de Agentes**: `dupla` (com Revisor Independente)
* **Nível de Autonomia**: `autonomo_monitorado`
* **Escopo**: `conn2flow-ai-workspace` (Etapa 1) + satélites limpos na `main` (Etapa 2, commit e push seletivos autorizados em `DEC-013`). Regras no [guia da Onda 14](onda-14-rollout-satelites-por-tema-e-fechamento/README.md).

| Etapa | Requisição | Lote | Frente |
| --- | --- | --- | --- |
| 1 | [REQ-163](onda-14-rollout-satelites-por-tema-e-fechamento/req-163.md) | [BATCH-165](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-165.md) | Regra `project:update-all` na raiz, `por-tema/` nas skills, poda `04` e VSIX `v1.2.7` |
| 2 | [REQ-164](onda-14-rollout-satelites-por-tema-e-fechamento/req-164.md) | [BATCH-166](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-166.md) | Rollout oficial nos satélites privados + `conn2flow-app`/`conn2flow-nexus` (`FEAT-053` P3, bloco A) |
| 2 | [REQ-165](onda-14-rollout-satelites-por-tema-e-fechamento/req-165.md) | [BATCH-167](../implementation/onda-14-rollout-satelites-por-tema-e-fechamento/batch-167.md) | Rollout nos centrais elegíveis (`conn2flow`, `site`, `home`) + registro em `por-tema/08` (`FEAT-053` P3, bloco B) |

**Próxima ação:** disparar o Arquiteto de Execução da Onda 14 (Fase 0 + Etapa 1 + Etapa 2 + revisão independente + CIs verdes + `REP-045` + aviso no celular).

## Onda 13 · encerrada tecnicamente em 25/12/2026

[REQ-159](onda-13-fechamento-infra-rollout-painel-hub/req-159.md) a [REQ-162](onda-13-fechamento-infra-rollout-painel-hub/req-162.md) / `BATCH-161` a `BATCH-164` publicadas em `cb099ad`, com Node CI 11/11, MDD Python 4/4 e [REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md). Aguarda homologação de Otávio.

## Onda 12 · encerrada tecnicamente em 25/12/2026

[REQ-155](onda-12-rollout-satelites-feat050-kits-en/req-155.md) a [REQ-158](onda-12-rollout-satelites-feat050-kits-en/req-158.md) / `BATCH-157` a `BATCH-160` publicadas em `559bcc4`, com Node CI 11/11, MDD Python 4/4 e [REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md). Aguarda homologação de Otávio.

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
