---
id: "REP-022"
title: "REQ-103: infraestrutura persistente, curadoria e Optimizer"
status: "HOMOLOGATED"
date: "2026-12-10"
author: "executor"
target_repo: "conn2flow-ai-workspace"
request: "REQ-103"
batch: "BATCH-105"
summary_short: "Relatório FEAT-017 sobre doctor, governança temática, aprendizados distribuídos e budgets."
summary_medium: "Preserva evidências e limites de infraestrutura local e rollout seletivo.\nA integração recursiva dual do Core depende da REQ-341, ausente na main inspecionada."
---

# REP-022 — REQ-103 / BATCH-105

## Contexto da rodada

Projeto `conn2flow-ai-workspace`, raiz `C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`. Dupla, supervisionado, Categoria B. [Lote](../implementation/batch-105.md). Execução autorizada no chat em 2026-12-10. Sem commit, push, deploy ou worktree nova.

## Dificuldades e atritos enfrentados

- Core `e5a736bd6d9958559e0c1eb8251462ca28946f2f`: `cli/src/Commands/AiArchiveMemoryCommand.php` ainda implementa retenção das raízes, sem a REQ-341 recursiva dual. Não foi alterado código do Core neste lote. O doctor mantém `archive_memory_v2: false`, com `status: needs_setup` nos dois satélites.
- A retenção Python protegia qualquer ID citado no CURRENT, incluindo histórico homologado. O modo optativo `mdd compact --approved-only` limita a proteção aos ponteiros ativos e a seleção aos status `HOMOLOGATED`/`REVIEWED`, preservando bytes originais e reparando links ativos. Não substitui nem comprova o arquivador recursivo do Core.
- Contadores fixos do sincronizador, cliente, gates e fixtures precisaram acompanhar 48 → 49. A primeira suíte registrou 213 PASS / 2 FAIL nas expectativas fixas das fixtures; foram corrigidas e a rodada focada passou 73/73. O registro inicial de tradução precisou de SHA válido antes do reconhecimento pelo comando oficial.
- O rollout local recusou Site após as alterações da própria skill privada. Após conferir que a árvore inicial era limpa e que os únicos caminhos modificados eram dessa skill, o sincronizador oficial aplicou somente as dez skills selecionadas nos cinco kits. As divergências de skills fora da seleção foram preservadas; não foram chamadas de regressão sem comparação com HEAD.

## Lacunas ou defasagens nas skills

Consultadas: Executor, skill-creator, start-mdd-slice, mdd-workflow, indexação/handoffs, governança multilíngue, documentação/governança, shell Windows, Curador, Optimizer, validação e review-current-batch. A nova skill reduz a necessidade de rediagnosticar infraestrutura já conferida. Governança temática e separação de evidências agora têm regras PT-BR/EN explícitas. As cinco lacunas distribuídas permanecem na skill privada do Site; somente roteamento AJAX e `ai_modes` foram generalizados na matriz.

## Triagem LRN-001..003 — Tribunal de 4 Filtros

Fontes preservadas em `conn2flow-site/memory/learnings/`; conteúdo não reescrito.

| Origem | Evidência e autoridade | Recorrência / severidade | Budget e revisão cética | Destino |
| --- | --- | --- | --- | --- |
| LRN-001-provisionamento-distribuido.md | Rotinas Host Manager e configuração de tenant são locais; a orientação de entrega do overlay foi superada pela LRN-002 | Um lote BATCH-163; sem promoção automática | Não duplicar regras já existentes de variáveis/ambiente; não universalizar detalhes de host | `LOCAL_ONLY`; preservada com ressalva explícita na skill privada |
| LRN-002-versao-e-entrega-do-overlay.md | `orchestrator-distributed-runner.php:139` registra `register_shutdown_function`; entrega atual em `devops/distributed/overlay.py` | Uma origem BATCH-164, medium | Receita de rollback de banco e destinos permanece local; candidato universal de cleanup não é acrescentado sem recorrência | [FB-013](../inbox/feedback/FB-013-cleanup-must-also-survive-fatal-or-exit-in-async.md), `QUARANTINE`; restante `LOCAL_ONLY` |
| LRN-003-delegacao-e-painel-premium.md | Catálogo `operations.json`, CSRF anterior ao dispatcher e inicialização em `ai-fields.js:594` | Uma origem BATCH-165, medium | Não ensinar falsa prova de autorização por 403 de CSRF; detalhes de perfil e módulo ficam locais | [FB-014](../inbox/feedback/FB-014-authorization-negative-tests-require-a-valid-csr.md), `QUARANTINE`; restante `LOCAL_ONLY` |

FB-013/014 foram enviados pelo CLI à inbox da matriz e triados pelo comando oficial; sem GitHub Issue porque há acesso local à matriz. FB-010..012 preexistentes preservados.

## Solução validada / armadilhas medidas

`mdd doctor` possui cache de leitura única, diagnóstico limitado, reparo idempotente, preservação de MCP existente, lock e gravação atômica. O estado não comprova handshake MCP: confirma configuração/executável/artefato; feedback usa CLI quando não houver tool na sessão. PATH Windows foi acrescentado no registro do usuário preservando entradas; terminais já abertos precisam recarregar o PATH. Sem exposição de credenciais.

As extrações mantêm integralmente receitas PT-BR/EN em dez novas subskills. Entradas mantêm regras críticas e gatilhos de leitura. Validação final: 218/218 testes, 95,91% de cobertura geral e 100% no doctor; 25/25 EVAL-PASS; 49 skills, OVER: 0, NEAR: 0 e zero mojibake; hashes e 19 alvos sem drift. [Gates consolidados](../../completions/BATCH-105-final-gates.json).

Retenção: dez requisições, dez lotes e dez relatórios, healthy: true; quatro originais SHA-256 preservados. Auditoria de 1.822 links: zero órfãos no contexto documentado de origem dos snapshots; 59 links imutáveis precisam desse contexto. O gate físico do Core anterior à REQ-341 continua incompatível com a preservação byte a byte desses originais. Duas narrativas arquivadas tiveram seus links reparados; o teste novo cobre esse caminho. Nenhum original foi reescrito para obter PASS.

Rollout seletivo final: 115 arquivos por satélite, iguais à matriz; 245 arquivos fora da seleção no Core e 251 no Site preservados. As auditorias integrais registram FAIL por 41/70 divergências fora do escopo; não são apresentadas como PASS. Zero worktrees criadas. Memória de execução saudável (37 linhas, abaixo de 50 KB), sem poda; raw/active só continha index.md. Git diff --check passou.

## Comandos dos satélites

Executados no ambiente Python da matriz, sequencialmente:

```powershell
.\.venv-mdd\Scripts\python.exe -m mdd_client.cli doctor --fix --refresh --path ../conn2flow --matrix . --core ../conn2flow --json
.\.venv-mdd\Scripts\python.exe -m mdd_client.cli doctor --fix --refresh --path ../conn2flow-site --matrix . --core ../conn2flow --json
```

Para Home e Mkt, comandos exatos a executar da raiz da matriz após revisão da árvore e migração dos aliases pelo sincronizador oficial (sem inventar origin):

```powershell
node scripts/skills/sync-skills.cjs --apply c2f-persona-architect c2f-persona-executor c2f-persona-reviewer c2f-persona-curator c2f-persona-optimizer c2f-infra-health-check --target ../conn2flow-home --existing-kits
.\.venv-mdd\Scripts\python.exe -m mdd_client.cli doctor --fix --refresh --path ../conn2flow-home --matrix . --core ../conn2flow --json
node scripts/skills/sync-skills.cjs --apply c2f-persona-architect c2f-persona-executor c2f-persona-reviewer c2f-persona-curator c2f-persona-optimizer c2f-infra-health-check --target ../conn2flow-mkt --existing-kits
.\.venv-mdd\Scripts\python.exe -m mdd_client.cli doctor --fix --refresh --path ../conn2flow-mkt --matrix . --core ../conn2flow --json
```

Sem autorização de remoção dos aliases, preserve e reporte choque. Estes comandos não foram executados em Home/Mkt. O rollout automático os pulou por ausência de origin.

## Sugestões de melhoria para o AI Workspace

Integrar Core REQ-341 / BATCH-350 e executar novamente o doctor com `--refresh`; validar capacidades reais antes de registrar `ok`. Manter o estado degradado até lá. Reavaliar FB-013/014 somente com recorrência ou evidência que justifique outra severidade. Um catálogo textual verde não substitui teste de comportamento: EVAL-024/025 são determinísticos; os testes do doctor exercitam os caminhos reais em fixtures.

## O que não foi exercitado

Arquivamento recursivo real no Core ainda ausente; handshake MCP nesta sessão; GitHub-only em conta externa; deploy, UI do Central/tenant e pagamento real (fora da Categoria B). Nenhuma homologação humana foi atribuída. Texto herdado não alterado das skills e guias foi mantido, não conferido integralmente contra código nesta rodada.
