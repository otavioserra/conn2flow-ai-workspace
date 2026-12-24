---
id: "BATCH-114"
title: "Infraestrutura dos agentes · validação de requisições e qualidade dos lotes"
status: "ready-for-review"
date: "2026-12-14"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Validar referências antes do despacho, corrigir regras divergentes e exigir evidência comportamental em finanças."
summary_medium: "Recorte local de FEAT-020, 022, 026 e 028.\nCoordenação supervisionada com delegação interna e retorno único ao Master."
request: "REQ-112"
category: "B"
topology: "dupla"
autonomy: "supervisionado"
branch: "main"
---

# BATCH-114 · Registro de execução

[REQ-112 e critérios](../../human-requests/infra-agentes/req-112.md). Sem despacho na preparação. Registrar autorização humana, branch, estado inicial e arquivos em disputa antes de atribuir.

## Autorização registrada · 14/12/2026

Otávio aprovou expressamente a REQ-112 e autorizou a execução integral em lote único, com dois a quatro subagentes diretos, sem recursão, e sem novas aprovações entre etapas. REQ-112 → `APPROVED` e BATCH-114 → `in-progress` por `mdd meta set`. Coordenação: Arquiteto de Execução, Opus 5.5 Medium (Claude Code, VS Code).

Estado inicial: branch `main`, HEAD `0360015`, 243 entradas locais de outros lotes (Kanban REQ-109/110 em `tools/mdd-client/`, Hub REQ-105 a 107, persona Arquiteto de Execução, kits `mdd-*`). Tudo preservado. Arquivos em disputa: `tools/mdd-client/src/mdd_client/cli.py` (já com +24 linhas do Kanban; A acrescenta sem reescrever) e as personas Master/Executor com diffs locais (B edita por acréscimo).

| Frente | Responsável e modelo efetivo | Canal | Evidência e pendências |
| --- | --- | --- | --- |
| A · Client | Subagente A, Opus 5.5 observado (`claude-opus-5-5`) | Agent nativo, 3 rodadas | Concluída. `mdd req preflight <req> [--path] [--root NOME=CAMINHO] [--target] [--warn-only] [--json]`, saída 0/1/2, em `req_preflight.py` (novo) + `cli.py` (acréscimo; Kanban intacto, md5 conferido) + `tools/README.md`. 22 testes de preflight. Duas execuções idênticas: fixtures ~20–40 ms; REQ-354 Core ~1,9 s (4 erros verdadeiros); REQ-244 Site ~2,0 s (0 erros, 7 avisos legítimos); 0 falso positivo. Rodadas 2–3 corrigiram I-1..I-3, M-1..M-4, R-1..R-3 da revisão. |
| B · qualidade e integração | Subagente B, Opus 5.5 observado | Agent nativo, 3 rodadas | Concluída. FEAT-020 em executor, payment-gateways (§9, matriz de 6 casos), reviewer, review-current-batch e `rev-example.template.md`; FEAT-028 + preflight em persona-architect, persona-execution-architect, start-mdd-slice, `req-000.md` e `batch-template.md` (frontmatter `BATCH-TEMPLATE`). PT/EN, 7 hashes EN, sync seletivo de 71 arquivos, idempotente (2ª rodada 0 escritos, 526 hashes iguais). EVAL-026/027; `mdd eval` 27/27; `OVER: 0`. Evidência comportamental em `memory/raw/active/batch-114/` (fixture financeira: 3 negativos + controle positivo + 4/8/9 itens + financeiro separado; mutação EVAL-FAIL). FB-018 validada pelo Site BATCH-199 R3; ID `<payment-id-prefix>` não encontrado. |
| C · regras | Subagente C, Sonnet 5.5 observado | Agent nativo, 3 rodadas | Concluída. Origem das 01–03 = `.gemini/rules` (commit `bef6b38`); `.claude/rules/01-03` do Core são cópias locais ignoradas pelo git. Corrigidas a 01 na matriz e nos kits Gemini, e `sdd.md`/`sdd.mdc`/AGENTS/copilot dos kits (`memory/`, legado `sdd/`, `project:deploy`, DEC-136, nomes `mdd-*` que o kit instala). CSS: `manager:update-all` e `project:update-all` já rodam `css:rebuild`; `project:deploy` envia pré-compilado. `node scripts/tests/check-agent-rules.cjs` exit 0 (auto-teste com 6 fixtures legadas e 2 compatíveis); contra Core e Site exit 1. |
| Revisão independente | Subagente D, Opus 5.5, somente leitura | Agent nativo, 2 rodadas | 1ª: RECOMMEND-REVISION restrito (I-1..I-4, M-1..M-9). 2ª: RECOMMEND-APPROVAL com ressalvas R-1..R-4; R-1..R-3 corrigidas em seguida e reconferidas pelo coordenador. |

Esforço médio solicitado; não é observável no subagente.

**Validação final do coordenador (14/12/2026):** Client `pytest` 340/340; `preflight REQ-112` exit 0; `preflight REQ-354` exit 1 com os 4 erros reais; `check-agent-rules.cjs` exit 0; `mdd eval` EVAL-PASS; auditoria do sync PASS (582 iguais, 342 traduzidas, 0 divergentes); `generate-skills-index.cjs --check` PASS (50 skills). Índice de `memory/raw` regenerado com `batch-114/`.

**Pendências externas:** correção das regras locais no Core (`.claude/rules/01-03` e regra 5 de `.gemini/rules/01`) e no Site (`.gemini/rules/01:19`, `css:rebuild` obrigatório), fora deste lote; instalador ainda cria `sdd/` a partir do `sdd-boilerplate`; kits `private-project-*` não verificados; `req-000.md` do boilerplate sem frontmatter (anterior); `completions/skills-audit.json` regravado pela auditoria (decidir no commit); arquivos com diff misto de outros lotes (personas Master/Executor, `translated.json`, `.gemini/skills/index.md`, `cli.py`) exigem commit seletivo cuidadoso.

- [x] Conferir escopo e registrar aprovação e distribuição única.
- [x] Reunir resultados positivos, negativos, tempos e regressão do Client.
- [x] Conferir origem das regras, gabaritos, avaliações, traduções e hashes locais.
- [x] Revisar diff, discriminar pendências externas e entregar relatório único ao Master.

Homologação reservada a Otávio.

## Parecer do Master · 14/12/2026

Favorável ao recorte local com ressalva. Conferidos os 22 testes do preflight, a simulação financeira e de blocos, mdd eval, o preflight desta REQ e o verificador padrão. O teste financeiro demonstra o critério de revisão em dados simulados. O Site BATCH-199 confirma a colisão e o isolamento posterior, sem comprovar o identificador literal da FB-018.

Achado reproduzido em scripts/tests/check-agent-rules.cjs, função collect. Ao receber a raiz do repositório, o verificador retorna 0 sem examinar regras. Informando diretamente as pastas .gemini/rules e .claude/rules, retorna 1 com três arquivos divergentes no Core e um no Site. A verificação explícita atende ao recorte local. Corrigir o falso sucesso antes da distribuição conforme [REQ-113](../../human-requests/infra-agentes/req-113.md). Preservar diffs mistos e separar o relatório gerado de auditoria até conferir se contém alterações alheias. Sem homologação automática.
