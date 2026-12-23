# Onda 5 · Melhorias P0 (Segurança do Painel, Concorrência do Client e Higiene Git)

Projeto `conn2flow-ai-workspace` em `~/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B.

## Pré-requisito de sequenciamento (OBRIGATÓRIO)

Esta onda **NÃO deve rodar em paralelo** com a [Onda 4](../coordenacao-mcp/README.md) (`REQ-130` a `REQ-132`) na mesma árvore de trabalho, porque:
1. A Onda 4 executa commits e push seletivos na branch `main` (Fase 0 e Fase 3);
2. `REQ-130` (Onda 4) e `REQ-134` (Onda 5) atuam ambos em `tools/mdd-client/src/mdd_client/core/receipts.py`, `indexer.py` e `tests/test_receipts_index.py`;
3. `REQ-133` (Onda 5) altera `vscode-extension/`, que depende da consolidação da Onda 3 (`REQ-126`) na Fase 0 da Onda 4.

**Disparar em conversa nova de Arquiteto de Execução somente após o fechamento e push da Onda 4.**

## Nota de 23/12/2026 (DEC-006)

A Onda 5 (REQ-133 e REQ-134) já estava em execução quando Otávio aprovou a sanitização. Para não colidir com a árvore em uso, a sanitização de caminhos (REQ-135) e o commit das 15 exclusões `sdd-*` formam a **Onda 6**, em [onda-6-sanitizacao](../onda-6-sanitizacao/README.md), que só parte depois do fechamento desta onda (REP-035).

## Escopo e distribuição

| Frente | REQ / BATCH | Escopo principal (arquivos disjuntos) | Responsável sugerido |
| --- | --- | --- | --- |
| Painel VS Code | [REQ-133](req-133.md) / [BATCH-135](../../implementation/melhorias-p0/batch-135.md) | `vscode-extension/` (`src/`, `out/`, `test/`, guias PT/EN) | Executor A (`Opus 5.6 Medium`) |
| Client Python + `.gitignore` | [REQ-134](req-134.md) / [BATCH-136](../../implementation/melhorias-p0/batch-136.md) | `tools/mdd-client/` + `.gitignore` | Executor B (`Opus 5.6 Medium`) |
| Revisão Independente | Ambos os blocos | Leitura + testes isolados + auditoria de diffs | Revisor D (`Opus 5.6 Medium`) |
| Git (abertura/fechamento) | Barreiras de Fase 0 e Fase 2 | Commit/push seletivos em `origin/main` e CI | Subagente operacional (`Sonnet 5.6 Medium` ou `Opus 5.6 Medium`) |

- **Modelos (escolha expressa de Otávio)**: `Opus 5.6 Medium` para coordenação, implementação e revisão independente; `Sonnet 5.6 Medium` permitido para tarefas operacionais simples. Até 4 subagentes diretos simultâneos, sem redelegação.
- **Blindagem de repositório público e DEC-136**: nunca commitar `memory/raw/active/`, `memory/raw/inbox/`, `watcher-state/`, arquivos com caminhos locais (`C:\Users\<usuario>`) ou as 15 exclusões pendentes (`sdd-*`) sem confirmação explícita de Otávio.
- **Homologação**: parecer técnico favorável libera consolidação e push; homologação humana segue pendente pelo uso.
