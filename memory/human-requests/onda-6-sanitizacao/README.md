# Onda 6 · Sanitização de caminhos e retirada dos perfis `sdd-*`

Projeto `conn2flow-ai-workspace`, `main`, topologia dupla com Revisor Independente, autonomia `autonomo_monitorado`, categoria B. Decisões de Otávio em 23/12/2026: [DEC-006](../../decisions/DECISION-LOG.md).

## Pré-requisito de sequenciamento

Só parte **depois do fechamento da Onda 5** (REP-035 entregue, push feito, CI verde), porque a Onda 5 ainda mexe em `vscode-extension/`, `tools/mdd-client/`, `.gitignore`, `.github/workflows/mdd-python.yml` e nos lotes de `memory/implementation/`, que a sanitização também toca. Duas sessões na mesma árvore corrompem o índice Git e as trocas em massa.

## Escopo

| Bloco | O quê | Quem |
| --- | --- | --- |
| Git, abertura | Commit próprio e separado das 15 exclusões `sdd-*` (aprovadas, DEC-006), por `git rm` com caminhos explícitos. Conferir antes que os 15 perfis `mdd-*` equivalentes existem | Subagente Git |
| [REQ-135](req-135.md) / [BATCH-137](../../implementation/onda-6-sanitizacao/batch-137.md) | Neutralizar caminhos com nome de usuário em `memory/` vigente, auditar `mcp-hub`, skills e templates, criar o verificador contra reincidência | Executor A |
| Revisão | Seleção de arquivos, diff por palavra e testes | Revisor D |
| Git, fechamento | Commit, push, CI | Subagente Git |

Modelos: `Opus 5.6 Medium` (padrão) e `Sonnet 5.6 Medium` (tarefas simples), por escolha de Otávio. Até quatro subagentes diretos, sem redelegação.

## Regras preservadas

Sem `git add -A` ou `git add .`. `memory/raw/` fica fora (inclusive o desrastreamento dos 228 já públicos, que depende de confirmação nominal). Sem `git filter-repo`, rebase ou push forçado. Skills e templates não são editados nesta onda.
