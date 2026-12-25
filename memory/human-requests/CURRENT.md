# Requisição Atual

## Onda 12 · encerrada tecnicamente em 25/12/2026

[REQ-155](onda-12-rollout-satelites-feat050-kits-en/req-155.md) a [REQ-158](onda-12-rollout-satelites-feat050-kits-en/req-158.md) / `BATCH-157` a `BATCH-160`, com CIs verdes na matriz e [REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md). Regras no [guia da Onda 12](onda-12-rollout-satelites-feat050-kits-en/README.md).

- **Feito:** skills da `FEAT-050` corrigidas, 14 kits com 50 skills, e skills e trava de Git publicadas em `conn2flow-app` e `conn2flow-nexus`.
- **Parcial:** as regras `.claude/rules` dos dois satélites não foram trocadas; a decisão é de Otávio.
- **Pulados por trabalho em andamento:** os outros sete satélites, que precisam de nova rodada ([FEAT-053](../backlog/FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md)).

**Próxima ação:** o Master confirma as decisões do REP-043 e escolhe a próxima onda. Aguarda homologação de Otávio.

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
