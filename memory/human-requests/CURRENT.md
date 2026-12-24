# Requisição Atual

## Onda 9 · Higiene pública, Hub, hooks e memória enxuta

* **Status**: encerrada tecnicamente em 24/12/2026, aguardando homologação de Otávio. Resultado no [REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)
* **Topologia de Agentes**: `dupla`
* **Nível de Autonomia**: `supervisionado`
* **Escopo**: `conn2flow-ai-workspace`, `main`, categoria B. Aprovada na [DEC-008](../decisions/DECISION-LOG.md). Regras no [guia da onda](onda-9-higiene-publica-hub-hooks-memoria/README.md).

| Requisição | Lote | Frente |
| --- | --- | --- |
| [REQ-143](onda-9-higiene-publica-hub-hooks-memoria/req-143.md) | [BATCH-145](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-145.md) | Higiene pública (REP-038) |
| [REQ-144](onda-9-higiene-publica-hub-hooks-memoria/req-144.md) | [BATCH-146](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-146.md) | `mcp-hub/dist/`, catálogo e CIs |
| [REQ-145](onda-9-higiene-publica-hub-hooks-memoria/req-145.md) | [BATCH-147](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md) | Hooks do Antigravity e do Gemini CLI |
| [REQ-146](onda-9-higiene-publica-hub-hooks-memoria/req-146.md) | [BATCH-148](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-148.md) | Memória enxuta e gate de fechamento |

A autonomia voltou ao padrão da [política](../02-policy.md). A Onda 9 rodou em `autonomo_monitorado`; a próxima onda define a sua.

**Próxima ação:** o Arquiteto Master define a próxima onda. As decisões pedidas a ele estão no [REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md), seção 2.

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
