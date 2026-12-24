# Requisição Atual

## Onda 10 · encerrada tecnicamente em 24/12/2026

Painel `1.2.6` (`FEAT-046`), segurança do Hub, trava no Windows e verificadores na CI. Aprovada na [DEC-009](../decisions/DECISION-LOG.md). Resultado, CIs, decisões e roteiro manual: [REP-041](../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md). Aguarda homologação de Otávio.

| Requisição | Lote | Frente |
| --- | --- | --- |
| [REQ-147](onda-10-painel-hub-hooks-windows-ci/req-147.md) | [BATCH-149](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md) | Painel VS Code `v1.2.6` |
| [REQ-148](onda-10-painel-hub-hooks-windows-ci/req-148.md) | [BATCH-150](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-150.md) | Segurança e avisos do `mcp-hub` |
| [REQ-149](onda-10-painel-hub-hooks-windows-ci/req-149.md) | [BATCH-151](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-151.md) | Trava em PowerShell e `.agents/` nos instaladores |
| [REQ-150](onda-10-painel-hub-hooks-windows-ci/req-150.md) | [BATCH-152](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-152.md) | Verificadores na CI e higiene de memória |

**Próxima ação (Master):** responder às decisões do REP-041, seção 2, e definir a Onda 11, já prevista na DEC-009 para os satélites, `FEAT-044`, `FEAT-038` e `FEAT-045`. Nenhuma requisição está aberta para execução.

## Onda 9 · encerrada tecnicamente em 24/12/2026

[REQ-143](onda-9-higiene-publica-hub-hooks-memoria/req-143.md) a [REQ-146](onda-9-higiene-publica-hub-hooks-memoria/req-146.md), com [REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md). Aguarda homologação de Otávio.

## Depende de Otávio

Fila única: [PENDENCIAS-HUMANAS.md](../PENDENCIAS-HUMANAS.md). Ela não bloqueia novas ondas. O primeiro item a fazer é guardar uma cópia das 384 evidências retiradas do Git.

## Outros repositórios

- **Core**: [release no Windows](onda-2212-r2/core-release.md) e [índice de recibos](onda-2212-r3/core-indice.md) foram tratados lá na REQ-431, sem release e à espera de homologação. Até a publicação, não rodar `c2f memory:index` na matriz nem release direto com mensagem de várias linhas no Windows.
- **Home**: ondas e pendências ficam no `CURRENT.md` do `conn2flow-home`.

## Histórico

Ondas de 21/12 a 24/12 encerradas tecnicamente. Não reabrir: aguardam homologação na fila humana.

- [CURRENT.md integral até 24/12/2026](archive/original/CURRENT-f9a7e1505689.md)
- [Requisições](index.md) e [arquivo](archive/index.md)
- [Lotes](../implementation/BATCH-INDEX.md), [decisões](../decisions/DECISION-LOG.md) e [backlog](../backlog/BACKLOG-INDEX.md)
- Regras de handoff e autonomia: [02-policy.md](../02-policy.md)
