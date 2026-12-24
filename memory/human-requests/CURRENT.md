# Requisição Atual

## Onda 9 · Higiene pública, Hub, hooks e memória enxuta

* **Status**: em execução desde 24/12/2026 ([DEC-008](../decisions/DECISION-LOG.md))
* **Topologia de Agentes**: `dupla`
* **Nível de Autonomia**: `autonomo_monitorado`
* **Escopo**: `conn2flow-ai-workspace`, `main`, categoria B, com Revisor Independente. Regras no [guia da onda](onda-9-higiene-publica-hub-hooks-memoria/README.md).

| Requisição | Lote | Frente |
| --- | --- | --- |
| [REQ-143](onda-9-higiene-publica-hub-hooks-memoria/req-143.md) | [BATCH-145](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-145.md) | Higiene pública (REP-038) |
| [REQ-144](onda-9-higiene-publica-hub-hooks-memoria/req-144.md) | [BATCH-146](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-146.md) | `mcp-hub/dist/`, catálogo e CIs |
| [REQ-145](onda-9-higiene-publica-hub-hooks-memoria/req-145.md) | [BATCH-147](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md) | Hooks do Antigravity e do Gemini CLI |
| [REQ-146](onda-9-higiene-publica-hub-hooks-memoria/req-146.md) | [BATCH-148](../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-148.md) | Memória enxuta e gate de fechamento |

**Próxima ação:** concluir revisões e commits, conferir as CIs verdes, publicar o REP-040 e incluir os quatro lotes na fila humana.

## Depende de Otávio

Fila única: [PENDENCIAS-HUMANAS.md](../PENDENCIAS-HUMANAS.md). Ela não bloqueia novas ondas. Ainda sem linha nela:

- [BATCH-076](../implementation/archive/batch-076.md) / REQ-074: homologação visual pendente ([REV-076](../human-reviews/rev-076.md)).
- `conn2flow-mkt`: criar um remoto, pois só há commits locais ([BATCH-119](../implementation/infra-agentes/batch-119.md)).

## Outros repositórios

- **Core**: [release no Windows](onda-2212-r2/core-release.md) e [índice de recibos](onda-2212-r3/core-indice.md) foram tratados lá na REQ-431, sem release e à espera de homologação. Até a publicação, não rodar `c2f memory:index` na matriz nem release direto com mensagem de várias linhas no Windows.
- **Home**: ondas e pendências ficam no `CURRENT.md` do `conn2flow-home`.

## Histórico

Ondas de 21/12 a 23/12 encerradas tecnicamente. Não reabrir: aguardam homologação na fila humana.

- [CURRENT.md integral até 24/12/2026](archive/original/CURRENT-f9a7e1505689.md)
- [Requisições](index.md) e [arquivo](archive/index.md)
- [Lotes](../implementation/BATCH-INDEX.md), [decisões](../decisions/DECISION-LOG.md) e [backlog](../backlog/BACKLOG-INDEX.md)
- Regras de handoff e autonomia: [02-policy.md](../02-policy.md)
