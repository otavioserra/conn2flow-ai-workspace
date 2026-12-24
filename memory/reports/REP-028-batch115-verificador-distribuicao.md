---
id: "REP-028"
title: "BATCH-115 · Verificador sem falso sucesso, kits privados e preparação da distribuição"
status: "ready-for-review"
date: "2026-12-14"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "REQ-113 executada: verificador cobre raízes e erros, kits privados corrigidos, inventário e triagem prontos para decisão."
summary_medium: "Retorno único do Arquiteto de Execução ao Master. Revisão independente favorável com ressalvas.\nSem commit, push, deploy ou distribuição. Homologação de Otávio."
---

# REP-028 · Retorno do BATCH-115 ao Arquiteto Master

[REQ-113](../human-requests/infra-agentes/req-113.md) · [BATCH-115](../implementation/infra-agentes/batch-115.md) · evidências em [raw/active/batch-115](../raw/active/batch-115/).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-115/`, 28 de 61 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

Matriz conn2flow-ai-workspace, `main`, topologia dupla, autonomia supervisionada, categoria B. Aprovação expressa de Otávio em 14/12/2026, registrada por `mdd meta set`. Core e Site foram usados só para leitura. Não houve commit, push, deploy, worktree nem distribuição.

## Resultado

Recomendo aprovar o lote, com as ressalvas listadas abaixo. A revisão independente terminou em RECOMMEND-APPROVAL na rodada 2, e as duas ressalvas que sobraram foram corrigidas na rodada 4.

| Critério da REQ-113 | Situação |
| --- | --- |
| A · nenhum alvo vazio, ilegível ou inexistente gera sucesso, nem misturado com alvo válido | Atendido. Saídas: 0 conforme, 1 divergência ou arquivo esperado ausente, 2 erro de entrada, que prevalece. Sem stack trace. |
| A · raiz de projeto, pasta explícita, arquivo individual e modo padrão | Atendido. A leitura das pastas de regras é recursiva e ignora `node_modules`, `vendor`, `.git` e links para fora do alvo. Totais por alvo. |
| A · raiz comparada às pastas explícitas | Core: raiz com 16 examinados e 5 divergentes; pastas com 3. Site: raiz com 13 e 3; pastas com 1. Nada que as pastas acusam fica fora da raiz, e os divergentes a mais na raiz são verdadeiros. |
| B · kits privados auditados e corrigidos, com fixtures para A | Atendido. 4 regras dos kits privados e o `CLAUDE.md` do spec-claude, PT e EN. 7 fixtures integradas ao auto-teste. |
| B · instalação isolada nova e atualização com memória prévia | Atendido com execução real: 7 instaladores × sh/ps1, 72 execuções, memória preservada. |
| C · inventário de distribuição e triagem dos 7 FB | Atendido, somente leitura. Satélites inalterados. |

## Evidências principais

| Comando | Resultado |
| --- | --- |
| `node scripts/tests/check-agent-rules.cjs` (modo padrão) | exit 0, 47 casos OK |
| O mesmo contra a raiz do Core e a do Site | exit 1 / exit 1 |
| O mesmo contra um alvo inexistente | exit 2 |
| O mesmo contra a raiz do Core, versão anterior ao lote | exit 0 (o falso sucesso, provado em `a/00-antes.txt`) |
| `mdd eval` | EVAL-PASS |
| `generate-skills-index.cjs --check` | PASS, 50 skills |
| `mdd req preflight REQ-113` com as duas raízes | exit 0, antes e depois |

Regressão nas fontes reais feita pelo revisor:
- Lumix: 5 divergentes verdadeiros.
- Transformamp: 3 divergentes verdadeiros.
- App: o `CLAUDE.md` cita nomes `sdd-*`, mas o projeto só tem os `mdd-*`.
- Home: faltam `CLAUDE.md` e `copilot-instructions.md`, embora existam os kits.
- Nexus e Mkt: conformes.

## Achados que pedem decisão do Master

1. **Duas memórias por instalador.** Cinco de sete instaladores criam `sdd/` completo mesmo com `memory/` existente: private-claude, private-copilot, spec-codex, spec-cursor e spec-gemini. O spec-copilot cria `sdd/scripts/hooks`. Só o spec-claude tem a guarda MDD. Nenhum instalador cria `memory/`. Os kits agora documentam o caminho efetivo, mas o comportamento é mudança de contrato. Propostas, nenhuma executada:
   - guarda MDD em todos os instaladores, sh e ps1;
   - hooks do copilot fora de `sdd/`;
   - instalação nova a partir do `mdd-boilerplate`;
   - modo que atualiza só as regras do kit (hoje, sem `--force`, nada muda; com `--force`, a customização local se perde);
   - teste automatizado a partir de `raw/active/batch-115/b/scripts/`.
2. **Regra 01 customizada nos satélites.** Core, Site e Lumix têm uma versão idêntica entre si, e o Transformamp tem outra. Nenhuma corresponde a versão histórica da matriz, e elas ainda trazem a pendência do `css:rebuild`. Sobrescrever apaga a customização.
3. **Nomes legados.** Lumix e Nexus misturam nomes legados e novos, o que faz a auditoria do sync abortar. O Home usa só nomes legados. Isso precisa ser resolvido antes de qualquer sync nesses três.
4. **Kits privados PT.** Faltam 5 skills que o EN tem: infra-health-check, mdd-indexing-and-handoffs, persona-architect, persona-execution-architect e persona-executor. O sync não as cria em kit privado.

## Plano seletivo por satélite (sem execução)

Pré-condições comuns:
- origem com o BATCH-114 e o BATCH-115 homologados e commitados por caminhos explícitos;
- destino em `main`, com `git status` conferido;
- nenhum arquivo de destino com alteração local;
- edições concorrentes preservadas;
- DEC-136: nada é removido, e os `sdd-*` antigos continuam onde estão.

| Satélite | Situação em 14/12 | Recomendação |
| --- | --- | --- |
| Nexus, App, Transformamp | `main`, árvore limpa | Primeira leva, com as 7 skills e a execution-architect. No Nexus, resolver antes os nomes legados. No Transformamp, a regra 01 depende de decisão. No App, corrigir o `CLAUDE.md`. |
| Mkt | `main`, 5 sujos | Segunda leva, depois de conferir que os sujos não tocam os kits. |
| Core | `main`, 53 sujos | `.claude/skills`, `rules` e `agents` são ignorados pelo git, logo são cópias locais. Distribuir só depois de decidir a regra 01. |
| Lumix | `main`, 11 sujos | Depois de resolver os nomes legados e decidir a regra 01. |
| Home | `main`, 26 sujos | Depois da migração dos nomes legados e da decisão sobre `CLAUDE.md`/`copilot-instructions.md`. A onda Home está ativa, então não interferir. |
| Site | `feat/req-217-222-conversao-checkout`, 133 sujos | Adiar até voltar a `main` ou até haver decisão humana. |

Depois de cada distribuição:
- rodar `sync-skills.cjs` sem `--apply` restrito às 7 skills;
- rodar `check-agent-rules.cjs <raiz do satélite>`;
- conferir o `git diff` limitado aos caminhos alvo.

Detalhes em [inventario-distribuicao.md](../raw/active/batch-115/c/inventario-distribuicao.md). O `rollout-satellites.cjs` não foi usado, porque cria worktree e faz `git add`.

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/batch-115/c/inventario-distribuicao.md` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `90e9441c578a7a67e8fef036a6a2644183d89d991074b51900345f3ab0687098`. O que provava: comparação, só leitura, das skills da matriz com as cópias nos satélites: diferenças, conflitos com edição local e limitações, sem nenhuma escrita.

## Triagem dos feedbacks (status não alterado)

[triagem-feedbacks.md](../raw/active/batch-115/c/triagem-feedbacks.md).

> Nota de 24/12/2026 (REQ-143): `memory/raw/active/batch-115/c/triagem-feedbacks.md` saiu do versionamento público por confirmação de Otávio (DEC-008). O link acima não abre no GitHub: o arquivo permanece só na cópia local. SHA-256 do conteúdo guardado no Git (fim de linha LF): `4d1adc29ac631a77180b09a335bea17e135e3cee758dae6a73f2373f37cc9b86`. O que provava: triagem dos feedbacks FB-010, FB-012, FB-015, FB-016, FB-018, FB-019 e FB-020 pelos quatro filtros, com proposta de lote de evolução.

| Feedback | Recomendação |
| --- | --- |
| FB-010 | Aceitar a guarda 1 na persona do executor. A guarda 2 é local do Core. |
| FB-012 | Fundir com a FB-019 na parte do cURL nativo. |
| FB-015 | Aceitar em `cli-e-ssh`. |
| FB-016 | Aceitar como nota. A correção é no Core, em `CssAuditCommand.php:92` e `:160-163`. |
| FB-018 | Fechar como absorvida em `c2f-payment-gateways/SKILL.md:205`, com a prova do Site BATCH-199 R3/R4. O identificador citado no FB não aparece em nenhum artefato, então corrigir a evidência. |
| FB-019 | Aceitar. |
| FB-020 | Aceitar. A causa está em `gestor.php:702`. |

A quarentena foi preservada. A FB-012 e a FB-016 já tinham sido promovidas por outras frentes; se o Master aplicar a regra estrita, a FB-012 volta à quarentena. Nenhuma regra financeira foi tocada.

## Coordenação

| Papel | Modelo | Rodadas |
| --- | --- | --- |
| A · verificador | Opus 5.5 | 4 (a 3ª foi interrompida pelo limite de 5 horas e retomada às 10h30 sem perda) |
| B · kits e instalação | Opus 5.5 | 2 |
| C · distribuição | Sonnet 5.5 | 2 |
| D · revisor somente leitura | Opus 5.5 | 2 |

Todos via Agent nativo, sem recursão, um dono por arquivo. O esforço médio foi solicitado, mas não é observável no subagente.

Dificuldades:
- O verificador não é rastreado desde o BATCH-114, por isso o estado anterior foi reconstruído para provar o falso sucesso.
- O `sed` do Git Bash converteu CRLF em LF num template; o problema foi corrigido.
- Houve uma pausa pedida por Otávio.

## Limitações e pendências

- O verificador não cobre `GEMINI.md`, `.claude/CLAUDE.md` nem kit Codex sem `AGENTS.md`.
- O `CLAUDE.md` não é obrigado a citar `project:deploy`/DEC-136.
- As heurísticas por linha são restritas de propósito: algumas formas indiretas de recomendar `project:update-all` passam.
- Uma raiz com só `.github/prompts` seria acusada de não ter `copilot-instructions.md`.
- Ficam fora deste lote:
  - os hooks `pre-tool-guard` EN com mensagens em PT;
  - REQ-077/DEC-136 ausentes nos kits spec-driven EN do copilot;
  - `start-sdd-slice` ainda citado no spec-driven copilot PT.
- Commit seletivo: lista de caminhos no BATCH-115. O verificador e as fixtures vão junto com o BATCH-114, porque nenhum dos dois é rastreado. Não incluir `memory/backlog/FEAT-029-…` (outro agente) nem `completions/skills-audit.json` sem conferir.
- Divergências reais no Core e no Site (5 e 3 arquivos) continuam fora deste lote.

Homologação exclusiva de Otávio.
