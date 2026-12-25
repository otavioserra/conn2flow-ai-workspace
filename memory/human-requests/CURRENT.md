# Requisição Atual

## Onda 11 · Trava PowerShell & `FEAT-047`, Fonte Única (`FEAT-044`), Inbox Atômica (`FEAT-045`) e Sanitização (`FEAT-038`)

* **Status**: aprovada via [DEC-010](../decisions/DECISION-LOG.md) em 25/12/2026, pronta para acionamento do Arquiteto de Execução (base `4e4ecd6`).
* **Topologia de Agentes**: `dupla` (com Revisor Independente)
* **Nível de Autonomia**: `autonomo_monitorado`
* **Escopo**: `conn2flow-ai-workspace`, `main`, categoria B (apenas matriz; rollout aos satélites + `FEAT-050` reservados para a Onda 12). Regras no [guia da Onda 11](onda-11-trava-fonte-unica-inbox-sanitizacao/README.md).

| Etapa | Requisição | Lote | Frente |
| --- | --- | --- | --- |
| 1 | [REQ-151](onda-11-trava-fonte-unica-inbox-sanitizacao/req-151.md) | [BATCH-153](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md) | Trava PowerShell (3 fugas) e `FEAT-047` (`pwsh 7` + presença da trava) |
| 1 | [REQ-152](onda-11-trava-fonte-unica-inbox-sanitizacao/req-152.md) | [BATCH-154](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-154.md) | Fonte única para kits, contagens e versões na matriz (`FEAT-044`) |
| 1 | [REQ-153](onda-11-trava-fonte-unica-inbox-sanitizacao/req-153.md) | [BATCH-155](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-155.md) | Blindagem contra leitura truncada da inbox (`FEAT-045`) |
| 2 | [REQ-154](onda-11-trava-fonte-unica-inbox-sanitizacao/req-154.md) | [BATCH-156](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-156.md) | Sanitização de skills, templates, `mcp-hub`, scripts e `mdd doctor` (`FEAT-038`) |

**Próxima ação:** disparar o Arquiteto de Execução da Onda 11 (Fase 0 + Etapa 1 + Etapa 2 + revisão independente + CIs verdes + `REP-042`).

## Onda 10 · encerrada tecnicamente em 24/12/2026

[REQ-147](onda-10-painel-hub-hooks-windows-ci/req-147.md) a [REQ-150](onda-10-painel-hub-hooks-windows-ci/req-150.md) / `BATCH-149` a `BATCH-152` publicadas em `4e4ecd6`, com Node CI 11/11, MDD Python 4/4 e [REP-041](../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md). Aguarda homologação de Otávio.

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
