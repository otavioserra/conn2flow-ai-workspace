# Requisição Atual

## Onda 10 · Painel `1.2.6` (`FEAT-046`), Segurança do Hub, Trava Windows/Instaladores e CI

* **Status**: aprovada via [DEC-009](../decisions/DECISION-LOG.md) em 24/12/2026, pronta para acionamento do Arquiteto de Execução (base `215c279`).
* **Topologia de Agentes**: `dupla` (com Revisor Independente)
* **Nível de Autonomia**: `autonomo_monitorado`
* **Escopo**: `conn2flow-ai-workspace`, `main`, categoria B. Regras no [guia da Onda 10](onda-10-painel-hub-hooks-windows-ci/README.md).

| Requisição | Lote | Frente |
| --- | --- | --- |
| [REQ-147](onda-10-painel-hub-hooks-windows-ci/req-147.md) | [BATCH-149](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-149.md) | Painel VS Code `v1.2.6` (`--confirmar-remoto` / `FEAT-046`) |
| [REQ-148](onda-10-painel-hub-hooks-windows-ci/req-148.md) | [BATCH-150](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-150.md) | Segurança (`npm audit`), aviso de `OK CÓDIGO`, `dist/` e README do `mcp-hub` |
| [REQ-149](onda-10-painel-hub-hooks-windows-ci/req-149.md) | [BATCH-151](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-151.md) | Trava PowerShell no Gemini CLI, `.agents/` nos instaladores e textos |
| [REQ-150](onda-10-painel-hub-hooks-windows-ci/req-150.md) | [BATCH-152](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-152.md) | Verificadores na Node CI, higiene de backlog/checklist e `mdd req preflight` |

**Próxima ação:** disparar o Arquiteto de Execução da Onda 10 (Fase 0 + 4 frentes + revisão independente + CIs verdes + `REP-041`).

## Onda 9 · encerrada tecnicamente em 24/12/2026

[REQ-143](onda-9-higiene-publica-hub-hooks-memoria/req-143.md) a [REQ-146](onda-9-higiene-publica-hub-hooks-memoria/req-146.md) / `BATCH-145` a `BATCH-148` publicadas em `215c279`, com CIs verdes e [REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md). Aguarda homologação de Otávio.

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
