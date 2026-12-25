# Requisição Atual

## Onda 13 · Fechamento Final da Infraestrutura (`FEAT-052`, `FEAT-053` P1–2, `FEAT-048`, `FEAT-049`, `FEAT-051`)

* **Status**: aprovada via [DEC-012](../decisions/DECISION-LOG.md) em 25/12/2026, pronta para acionamento do Arquiteto de Execução (base `559bcc4`).
* **Topologia de Agentes**: `dupla` (com Revisor Independente)
* **Nível de Autonomia**: `autonomo_monitorado`
* **Escopo**: `conn2flow-ai-workspace` + `conn2flow-app`/`conn2flow-nexus` (se limpos na `main`, commit e push autorizados em `DEC-012`; não tocar nos outros 7 satélites pulados). Regras no [guia da Onda 13](onda-13-fechamento-infra-rollout-painel-hub/README.md).

| Requisição | Lote | Frente |
| --- | --- | --- |
| [REQ-159](onda-13-fechamento-infra-rollout-painel-hub/req-159.md) | [BATCH-161](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-161.md) | Trava em subpasta e ferramentas de rollout (`FEAT-052`) |
| [REQ-160](onda-13-fechamento-infra-rollout-painel-hub/req-160.md) | [BATCH-162](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-162.md) | Kits na matriz + Opção A em `conn2flow-app` e `conn2flow-nexus` (`FEAT-053` P1–2) |
| [REQ-161](onda-13-fechamento-infra-rollout-painel-hub/req-161.md) | [BATCH-163](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-163.md) | Uso único nas ações por shell do painel VS Code (`FEAT-048`) |
| [REQ-162](onda-13-fechamento-infra-rollout-painel-hub/req-162.md) | [BATCH-164](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-164.md) | Hub sem SDK (`FEAT-049`), `setup-mcp-connectors` e `mdd index` (`FEAT-051`) |

**Próxima ação:** disparar o Arquiteto de Execução da Onda 13 (Fase 0 + 4 frentes + revisão independente + CIs verdes + `REP-044` + aviso no celular).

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
