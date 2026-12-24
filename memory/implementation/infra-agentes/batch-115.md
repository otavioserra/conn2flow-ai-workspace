---
id: "BATCH-115"
title: "Cobertura do verificador e preparação da distribuição aos satélites"
status: "ready-for-review"
date: "2026-12-14"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Impedir sucesso sem regras verificadas, cobrir kits privados e preparar distribuição seletiva sem tocar nos satélites."
summary_medium: "Continuação do BATCH-114 com testes de cobertura e instalação isolada.\nInventário de distribuição e curadoria de feedbacks para decisão do Master."
request: "REQ-113"
category: "B"
branch: "main"
topology: "dupla"
autonomy: "supervisionado"
---

# BATCH-115 · Registro de execução

[REQ-113](../../human-requests/infra-agentes/req-113.md).

## Autorização registrada · 14/12/2026

Otávio aprovou expressamente a REQ-113 e autorizou a execução integral em lote único, com dois a quatro subagentes diretos, sem recursão e sem novas aprovações entre etapas. Core e Site só em leitura. Sem commit, push ou deploy. REQ-113 → `APPROVED` e BATCH-115 → `in-progress` por `mdd meta set`. Coordenação: Arquiteto de Execução, Opus 5.5 Medium (Claude Code, VS Code), sem implementar.

**Preflight:** `mdd req preflight REQ-113 --path . --root conn2flow=… --root conn2flow-site=…` → exit 0 (3 encontrados, 0 erros, 0 avisos, 0 falhas de leitura, 342 ms). A REQ não promove itens de backlog.

**Estado inicial:** workspace `main` HEAD `0360015`, 339 entradas locais de outros lotes (BATCH-114, Kanban, Hub, personas, kits). Core `main` HEAD `a809ab3b`, 53 entradas. Site `feat/req-217-222-conversao-checkout` HEAD `f253d8d2`, 133 entradas. Retrato em [estado-inicial-git-status.txt](../../raw/active/batch-115/estado-inicial-git-status.txt) e md5 dos arquivos em disputa em [estado-inicial-md5.txt](../../raw/active/batch-115/estado-inicial-md5.txt). Diffs mistos preservados; edição por acréscimo.

**Distribuição (um dono por arquivo):**

| Frente | Responsável e modelo solicitado | Arquivos próprios |
| --- | --- | --- |
| A · verificador | Subagente A, Opus 5.5 Medium | `scripts/tests/check-agent-rules.cjs`, `scripts/tests/fixtures/agent-rules/` (exceto `private-kits/`) |
| B · kits privados e instalação | Subagente B, Opus 5.5 Medium | `templates/*/templates/private-project-*`, `scripts/tests/fixtures/agent-rules/private-kits/`, `memory/raw/active/batch-115/b/` |
| C · distribuição e feedbacks | Subagente C, Sonnet 5.5 Medium, somente leitura fora de `memory/raw/active/batch-115/c/` | relatório entregue ao coordenador |
| D · revisão independente | Subagente D, Opus 5.5 Medium, somente leitura | `memory/raw/active/batch-115/d/` |

- [x] Registrar autorização, preflight, responsáveis, modelos e estado inicial.

## Frente A · verificador (Opus 5.5, Agent nativo, 2 fases)

`scripts/tests/check-agent-rules.cjs` (não rastreado desde o BATCH-114) e as fixtures `project-root-ok/` e `empty-root/`.

- Modos: raiz de projeto (fontes conhecidas: `.gemini/.claude/.cursor/.codex/rules`, `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, `AGENTS.md`, `CLAUDE.md`), pasta explícita (todo `.md`/`.mdc`), arquivo individual e modo padrão.
- A varredura não é recursiva e ignora links para fora do alvo. Cada alvo mostra `TOTAL` e a saída termina em `RESULTADO`.
- Saídas: 0 conforme, 1 divergência ou arquivo esperado ausente (`AUSENTE` quando há kit Claude/Copilot sem `CLAUDE.md` ou `copilot-instructions.md`), 2 erro de entrada ou leitura, que prevalece no misto. Sem stack trace.
- Auto-teste: 32 casos, incluindo as 7 fixtures `private-kits/` de B e um misto.
- Prova do falso sucesso anterior: a raiz do Core dava exit 0 ([a/00-antes.txt](../../raw/active/batch-115/a/README.md)).

| Alvo | Fase 1 (examinados / divergentes) | Fase 2 | Pastas explícitas `.gemini`+`.claude` |
| --- | --- | --- | --- |
| Core raiz | 10 / 5 | 16 / 5 (16 achados) | 8 / 3 |
| Site raiz | 7 / 3 | 13 / 3 (6 achados) | 4 / 1 |

Nada acusado nas pastas fica fora do resultado da raiz. Os divergentes a mais na raiz (`.cursor/rules/sdd.mdc` e `copilot-instructions.md`) são verdadeiros. Duas rodadas idênticas.

Limitações: `GEMINI.md` e `.claude/CLAUDE.md` não são verificados; `CLAUDE.md` não exige `project:deploy` nem DEC-136; o modo padrão não inclui os kits `private-project-*`.

## Validação integrada do coordenador · 14/12/2026

Evidência em [coordenador/](../../raw/active/batch-115/coordenador/).

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-115/coordenador/`, 8 de 16 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

| Verificação | Resultado |
| --- | --- |
| `check-agent-rules.cjs` padrão | exit 0 |
| Raiz do Core / raiz do Site | exit 1 / exit 1 (5 e 3 divergentes) |
| 4 kits privados PT/EN | exit 0 |
| `mdd eval` | EVAL-PASS |
| `generate-skills-index.cjs --check` | PASS, 50 skills |
| `mdd req preflight REQ-113` com as duas raízes | exit 0 |

Contagem de entradas sujas dos 8 satélites inalterada.

## Revisão independente D · rodada 1 (Opus 5.5, somente leitura)

Veredito: RECOMMEND-REVISION restrito à Frente A; B e C aprovadas.

- **I-1:** regras em subpasta de `.claude/rules` e `.cursor/rules` não eram lidas, e a raiz saía com exit 0.
- **M-1:** uma fonte que é link para fora do alvo era descartada e a saída continuava 0.
- **M-2:** um arquivo vazio ou `.json` contava como examinado.
- **M-3:** `SKILL_REF` casava agentes `mdd-*` e `mdd-boilerplate` (falso positivo latente).
- **M-4:** `kitInventory` subia até `~/.claude/skills`, fora do alvo.
- **M-5:** o `CLAUDE.md` do spec-claude PT/EN dava 12 achados e ficava fora do modo padrão.
- **R-1/R-2:** citações da Frente C, corrigidas.
- **R-3:** `memory/backlog/FEAT-029-…` surgiu de agente concorrente; não pertence a este lote.
- **R-4:** robustez do modo padrão e heurísticas de linha.

Correções: A (I-1, M-1 a M-4, R-4 e inclusão dos kits no modo padrão), B (`CLAUDE.md` do spec-claude) e C (R-1/R-2), com os mesmos responsáveis.

**Ponto de retomada (pausa pedida por Otávio às 9h50 de 14/12, retomada prevista às 10h30):**
- **C · R-1/R-2:** concluída. O literal aparece 0 vezes nos relatórios.
- **B · M-5:** concluída e conferida. O `CLAUDE.md` do spec-claude PT/EN sai com exit 0, com CRLF e diff do outro lote preservados (+24/−12 no PT, +30/−13 no EN).
- **A · rodada 3:** em andamento.
- Na retomada: conferir o retorno de A, reexecutar os checks do coordenador, fazer a revisão D rodada 2, atualizar `04-memory-engineering-execution.md` e o lote, e preparar o relatório ao Master.

## Revisão independente D · rodada 2

Veredito: RECOMMEND-APPROVAL com ressalvas. I-1, M-1 a M-5, R-1, R-2 e R-4 foram reconferidos e estão corrigidos. M-1 foi refeito com junction real e dá exit 2. A justificativa de M-4 foi aceita: na raiz o inventário para no alvo; em pasta ou arquivo explícito, para no repositório (`.git`).

Regressão contra fontes reais, sem falso positivo novo:

| Alvo | Resultado |
| --- | --- |
| Core | exit 1, 16 examinados / 5 divergentes / 16 achados (idêntico à rodada 1) |
| Site | exit 1, 13 / 3 / 6 (idêntico) |
| Lumix | exit 1, 5 divergentes verdadeiros |
| Transformamp | exit 1, 3 divergentes verdadeiros |
| App | exit 1: o `CLAUDE.md` cita nomes `sdd-*`, mas só os `mdd-*` estão instalados |
| Home | exit 1 por AUSENTE de `CLAUDE.md` e `copilot-instructions.md` |
| Nexus e Mkt | exit 0 |
| 6 kits da matriz | PASS |

Ressalvas:
- **R-a:** a exceção "já executa/already" escondia recomendação real de `project:update-all`. Enviada à rodada 4 de A.
- **R-b:** uma pasta de regras vazia com outra fonte presente passa. Vira aviso não bloqueante.
- **R-c:** a FEAT-029 é de outro agente e fica fora do commit deste lote.

## Frente B · kits privados e instalação (Opus 5.5, Agent nativo, 1 rodada)

Corrigidos `CLAUDE.md` e `.github/copilot-instructions.md` dos kits `private-project-*` PT/EN (`memory/` principal, `sdd/` só legado com marca, proibição de duas memórias, `project:deploy` no nível 2; EN recebeu a seção REQ-077/DEC-136 que só o PT tinha) e os 4 `README.md` dos kits com o caminho efetivo da memória. Verificador nas 4 regras: antes exit 1, depois 0. `translated.json` não registra kits privados; md5 antes/depois em [b/](../../raw/active/batch-115/b/README.md).

Fixtures em `scripts/tests/fixtures/agent-rules/private-kits/` (7: 3 controles PASS, 2 regras antigas FAIL, 2 arquivos ausentes nunca PASS).

Instalação isolada no scratchpad, real e não simulada: 7 instaladores × sh/ps1, 56 execuções + 16 com `--force`/EN, todas exit 0, sentinelas de memória intactas. **Achado:** 5 de 7 instaladores (private-claude, private-copilot, spec-codex, spec-cursor, spec-gemini) criam `sdd/` completo mesmo com `memory/` prévio, o que deixa o projeto com duas memórias. O spec-copilot cria só `sdd/scripts/hooks`, e o spec-claude tem guarda MDD. Nenhum instalador cria `memory/`. Sem `--force`, a reinstalação não atualiza nada; com `--force`, sobrescreve as regras e preserva a memória. Propostas de contrato ao Master (não executadas): guarda MDD em todos, hooks do copilot fora de `sdd/`, instalação nova a partir do `mdd-boilerplate`, modo de atualização só das regras e teste automatizado a partir de `b/scripts/`.

Pendências fora do escopo: os kits privados PT não têm 5 skills que o EN tem (infra-health-check, mdd-indexing-and-handoffs, persona-architect, persona-execution-architect, persona-executor); os hooks `pre-tool-guard` EN estão com mensagens em PT; os kits spec-driven EN claude/copilot não têm REQ-077/DEC-136; o spec-driven copilot PT ainda cita `start-sdd-slice`.

## Frente C · distribuição e feedbacks (Sonnet 5.5, Agent nativo, 1 rodada, somente leitura)

Relatórios: [inventario-distribuicao.md](../../raw/active/batch-115/c/inventario-distribuicao.md) e [triagem-feedbacks.md](../../raw/active/batch-115/c/triagem-feedbacks.md), mais 6 `sync-audit-*.json` gerados por `sync-skills.cjs` sem `--apply`. O coordenador conferiu que nenhum satélite mudou: as contagens de entradas sujas são iguais às do início.

> Nota de 24/12/2026 (REQ-143): 2 arquivos citados acima saíram do versionamento público por confirmação de Otávio (DEC-008). Os links não abrem no GitHub: os arquivos permanecem só na cópia local. Abaixo, o SHA-256 do conteúdo guardado no Git (fim de linha LF) e o que cada um provava.
>
> - `memory/raw/active/batch-115/c/inventario-distribuicao.md`, SHA-256 `90e9441c578a7a67e8fef036a6a2644183d89d991074b51900345f3ab0687098`. O que provava: comparação, só leitura, das skills da matriz com as cópias nos satélites: diferenças, conflitos com edição local e limitações, sem nenhuma escrita.
> - `memory/raw/active/batch-115/c/triagem-feedbacks.md`, SHA-256 `4d1adc29ac631a77180b09a335bea17e135e3cee758dae6a73f2373f37cc9b86`. O que provava: triagem dos feedbacks FB-010, FB-012, FB-015, FB-016, FB-018, FB-019 e FB-020 pelos quatro filtros, com proposta de lote de evolução.

- Origem: 7 skills e `.gemini/rules/01`. Nenhum destino está modificado no working tree, logo não há conflito estrito. 53 das 57 células divergentes batem com versões históricas da matriz. As outras 4 são customização real da regra 01 (Core, Site, Lumix e Transformamp) e exigem decisão humana. A execution-architect está ausente em todos os satélites. Agentes `mdd-*` e gabaritos ausentes em todos, e `sdd-*` ainda presentes (DEC-136 impede apagar).
- Bloqueios do sync: coexistência de nome legado e novo no Lumix e no Nexus (a auditoria aborta), Home com nomes legados, Site fora de `main`.
- No Core, `.claude/skills` é ignorado pelo git (`.gitignore:25`, exceto architect e executor), assim como `.claude/rules` e `.claude/agents`.
- Triagem, sem alteração de status: FB-010 aceitar a guarda 1 (a guarda 2 é local do Core); FB-012 fundir com a FB-019 (parte cURL); FB-015 aceitar; FB-016 aceitar como nota e corrigir o Core (`CssAuditCommand.php:92` e `:160-163`); FB-018 fechar como absorvida (`c2f-payment-gateways/SKILL.md:205`), com a prova do Site BATCH-199 R3/R4; o identificador citado no FB não aparece em nenhum artefato do Site; FB-019 aceitar; FB-020 aceitar (`gestor.php:702`). Quarentena preservada.
- `rollout-satellites.cjs` não foi usado: o fluxo dele cria worktree e faz `git add`.
## Fechamento do coordenador · 14/12/2026

Rodada 4 de A: R-a corrigido. A exceção "já executa/already" agora vale só para `css:rebuild`, com 2 casos negativos e 1 positivo descritivo no auto-teste. R-b virou aviso não bloqueante. A justificativa de M-4 foi aceita.

Reconferência final, com evidência em [coordenador/final/](../../raw/active/batch-115/coordenador/final/):

| Verificação | Resultado |
| --- | --- |
| Verificador, modo padrão | exit 0, 47 casos OK, inclui as 6 raízes de kit |
| Raiz do Core | exit 1, 16 examinados / 5 divergentes / 16 achados |
| Raiz do Site | exit 1, 13 / 3 / 6 |
| Pastas explícitas Core / Site | exit 1 / exit 1, com 3 e 1 divergentes |
| Alvo inexistente | exit 2 |
| Caso `rev115/fn` | exit 1 |
| `mdd eval` | EVAL-PASS |
| Índice de skills | PASS, 50 skills |
| Preflight | exit 0 |

> Nota de 24/12/2026 (REQ-143): na pasta `memory/raw/active/batch-115/coordenador/final/`, 3 de 6 arquivos saíram do versionamento público por confirmação de Otávio (DEC-008); os demais continuam no GitHub.

Escopo, em relação ao retrato inicial: entraram só os 8 arquivos de B nos kits privados e a `memory/backlog/FEAT-029-…`, que é de outro agente e fica fora deste lote. O `CLAUDE.md` do spec-claude já tinha diff antes do lote. Os md5 de instaladores, `translated.json`, `skills-audit.json` e `batch-114.md` estão iguais aos do retrato, e só o verificador mudou. Os 8 satélites seguem com as mesmas contagens de entradas sujas.

Arquivos deste lote, para um commit seletivo futuro, sem `git add -A`:
- `scripts/tests/check-agent-rules.cjs`
- `scripts/tests/fixtures/agent-rules/{project-root-ok,empty-root,nested-rules-root,agents-root-ok,private-kits}/`
- `templates/{pt-br,en}/templates/private-project-claude-kit/{CLAUDE.md,README.md}`
- `templates/{pt-br,en}/templates/private-project-copilot-kit/{.github/copilot-instructions.md,README.md}`
- `templates/{pt-br,en}/templates/spec-driven-project-claude-kit/CLAUDE.md` (diff misto)
- `memory/raw/active/batch-115/`
- este lote e a REQ-113

O verificador e as fixtures já vinham do BATCH-114 e não são rastreados: commitar junto com aquele lote.

Relatório ao Master: [REP-028](../../reports/REP-028-batch115-verificador-distribuicao.md).

- [x] A · Cobertura por alvo e regressão de falso sucesso.
- [x] B · Kits privados e instalação isolada.
- [x] C · Inventário de distribuição e triagem dos sete feedbacks.
- [x] Revisão integrada e retorno único ao Master.

Registrar evidências por frente, comandos, arquivos e impedimentos. Sem homologação automática.

## Parecer do Master · 14/12/2026

Favorável ao escopo executado. Repeti o modo padrão, o alvo inexistente, as oito raízes, o preflight da REQ-113, mdd eval e o índice de 50 skills. Resultados compatíveis com REP-028. Os dois TSV registram 72 execuções com saída zero, 56 com sentinelas intactas e 16 sem sentinelas aplicáveis. Conferência documental das instalações. A ressalva de falso sucesso por raiz do BATCH-114 foi atendida. Homologação reservada a Otávio.

### Deliberações de planejamento

1. Priorizar [CR-002](../../change-requests/CR-002-memoria-unica-instaladores.md) e [REQ-114](../../human-requests/infra-agentes/req-114.md) para impedir memória duplicada. Aguardar aprovação explícita.
2. Preservar a regra 01 personalizada. Planejar alteração pontual por destino com prévia do diff, proteção de alterações locais e validação posterior, sem substituir o arquivo inteiro.
3. Antes de sincronizar Nexus, Lumix ou Home, mapear aliases e comparar conteúdo. Preservar versões únicas e bloquear colisões. Nexus sai da primeira leva. Mkt é candidato a piloto após verificar a colisão no estado de infraestrutura, branch, caminhos e origem consolidada. App requer alinhamento de nomes e Transformamp depende da regra 01. Home e Site continuam adiados. Nenhuma escrita autorizada.
4. Planejar paridade das cinco skills privadas PT com EN em lote próprio antes de distribuir kits, incluindo teste de referências e hash. Completar também cobertura de instruções Gemini, Claude aninhado e Codex e distinguir prompts isolados de instalação Copilot.
5. Curadoria futura conforme REP-028. Incorporar 010 (guarda geral), 015, 019 e 020 após conferir duplicatas. Aproveitar em 019 apenas o conteúdo comprovado de 012. Tratar 016 como nota com correção no Core. Encerrar 018 por absorção após corrigir a referência de evidência. Nenhum status de feedback alterado.

Manter verificador e fixtures juntos na futura consolidação seletiva dos lotes 114/115. Excluir FEAT-029 e conferir diffs mistos antes de qualquer inclusão.
