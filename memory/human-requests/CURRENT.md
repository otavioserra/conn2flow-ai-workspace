# Requisição Atual

## Onda 15 · Quadro Kanban Visual MDD na Extensão VS Code `v1.3.0` (`ARCH-020` / `ARCH-023`)

* **Status**: aprovada via [DEC-014](../decisions/DECISION-LOG.md) em 26/12/2026, pronta para acionamento do Arquiteto de Execução (base `7fe3709`).
* **Topologia de Agentes**: `dupla` (com Revisor Independente)
* **Nível de Autonomia**: `autonomo_monitorado`
* **Escopo**: `conn2flow-ai-workspace`, `main`, categoria B (somente matriz; Onda 16 reservada para `ARCH-021`). Regras no [guia da Onda 15](onda-15-kanban-visual-mdd-vscode/README.md).

| Etapa | Requisição | Lote | Frente |
| --- | --- | --- | --- |
| 1 | [REQ-166](onda-15-kanban-visual-mdd-vscode/req-166.md) | [BATCH-168](../implementation/onda-15-kanban-visual-mdd-vscode/batch-168.md) | Camada `board-v1`, política pura Kanban (`kanbanBoardPolicy.ts`) e prompt 1-clique |
| 1 | [REQ-167](onda-15-kanban-visual-mdd-vscode/req-167.md) | [BATCH-169](../implementation/onda-15-kanban-visual-mdd-vscode/batch-169.md) | Envelope comum de leitura `board-v1` no `mdd-client` e `mcp-hub` |
| 1 | [REQ-168](onda-15-kanban-visual-mdd-vscode/req-168.md) | [BATCH-170](../implementation/onda-15-kanban-visual-mdd-vscode/batch-170.md) | 3 micro-ajustes do `REP-045` §2 nas skills e em `req077-governance.py` |
| 2 | [REQ-169](onda-15-kanban-visual-mdd-vscode/req-169.md) | [BATCH-171](../implementation/onda-15-kanban-visual-mdd-vscode/batch-171.md) | Webview interativa do Quadro Kanban MDD e Release VSIX `v1.3.0` |

**Próxima ação:** disparar o Arquiteto de Execução da Onda 15 (Fase 0 + Etapa 1 + Etapa 2 + revisão independente + CIs verdes + `REP-046` + espelho em `por-tema/08` + aviso no celular).

## Onda 14 · encerrada tecnicamente em 26/12/2026

[REQ-163](onda-14-rollout-satelites-por-tema-e-fechamento/req-163.md) a [REQ-165](onda-14-rollout-satelites-por-tema-e-fechamento/req-165.md) / `BATCH-165` a `BATCH-167` publicadas em `7fe3709`, com Node CI 11/11, MDD Python 4/4 e [REP-045](../reports/REP-045-onda-14-rollout-satelites-por-tema-e-fechamento.md). Aguarda homologação de Otávio.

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

Ondas de 21/12 a 26/12 encerradas tecnicamente. Não reabrir: aguardam homologação na fila humana.

- [CURRENT.md integral até 24/12/2026](archive/original/CURRENT-f9a7e1505689.md)
- [Requisições](index.md) e [arquivo](archive/index.md)
- [Lotes](../implementation/BATCH-INDEX.md), [decisões](../decisions/DECISION-LOG.md) e [backlog](../backlog/BACKLOG-INDEX.md)
- Regras de handoff e autonomia: [02-policy.md](../02-policy.md)
