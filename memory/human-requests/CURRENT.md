# Requisição Atual

## Onda 11 · encerrada tecnicamente em 25/12/2026

Trava em PowerShell, fonte única dos guias, índice da inbox e sanitização de caminhos, só na matriz. Aprovada na [DEC-010](../decisions/DECISION-LOG.md). Último commit de código: `f54fa3b`. Resultado, CIs, decisões e roteiro manual: [REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md). Aguarda homologação de Otávio.

| Requisição | Lote | Frente |
| --- | --- | --- |
| [REQ-151](onda-11-trava-fonte-unica-inbox-sanitizacao/req-151.md) | [BATCH-153](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md) | Trava em PowerShell e instaladores no PowerShell 7 (`FEAT-047`) |
| [REQ-152](onda-11-trava-fonte-unica-inbox-sanitizacao/req-152.md) | [BATCH-154](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md) | Fonte única de skills e versões (`FEAT-044`) |
| [REQ-153](onda-11-trava-fonte-unica-inbox-sanitizacao/req-153.md) | [BATCH-155](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md) | Índice da inbox contra leitura cortada (`FEAT-045`) |
| [REQ-154](onda-11-trava-fonte-unica-inbox-sanitizacao/req-154.md) | [BATCH-156](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md) | Sanitização de caminhos (`FEAT-038`) |

**Próxima ação (Master):** responder às decisões do REP-042, seção 2, e abrir a Onda 12, já reservada na DEC-010 para levar aos satélites o `FEAT-050`, o `FEAT-040`, o `FEAT-026` e os kits e skills atualizados. Nenhuma requisição está aberta para execução.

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
