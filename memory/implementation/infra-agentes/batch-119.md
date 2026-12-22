---
id: "BATCH-119"
title: "Consolidação Git seletiva e push na nuvem da REQ-116 (+ Adendo 1) na matriz e nos 8 satélites"
status: "HOMOLOGATED"
date: "2026-12-17"
author: "architect"
target_repo: "conn2flow-ai-workspace"
request: "REQ-117"
category: "B"
branch: "main"
topology: "dupla"
autonomy: "supervisionado"
summary_short: "Registro de commits seletivos e push na nuvem dos artefatos homologados da REQ-116 (+ Adendo 1) na matriz e nos 8 satélites."
summary_medium: "Execução coordenada pelo Arquiteto de Execução para salvar na nuvem com segurança (commit seletivo + push, sem git add -A e sem trocar de branch) os arquivos da REQ-116 na matriz e nos 8 satélites, preservando integralmente os demais lotes ativos."
---

# BATCH-119 · Commit Seletivo e Push na Nuvem (`REQ-116` + Adendo 1)

[REQ-117](../../human-requests/infra-agentes/req-117.md) · [REQ-116](../../human-requests/infra-agentes/req-116.md) · [BATCH-118](batch-118.md). Aprovada por Otávio em 2026-12-17. O recibo em si é publicado num segundo commit da matriz, só de documentação.

## Checklist de Evidências do Lote

- [x] Registrar preflight (`mdd req preflight`), plano de ondas e responsáveis.
- [x] Registrar hash do commit, `git show --stat` resumido e status do push na matriz `conn2flow-ai-workspace` (comprovando preservação de `BATCH-114/115/116`).
- [x] Registrar tabela consolidada dos 8 satélites (branch, hash, quantidade de arquivos de skills commitados, status do push e preservação dos diffs alheios).
- [x] Confirmar ausência de troca de branch, ausência de `git add -A` e ausência de push forçado.
- [x] Registrar revisão independente e CI.
- [x] Devolver relatório consolidado ao Arquiteto Master para fechamento.

## Evidências

### 1. Preflight e ondas

- `mdd req preflight`: código 0, 41 referências, 0 erros.
- Esforço médio em todas as frentes. Nunca houve dois agentes no Git do mesmo repositório.
  - Onda 1: commits locais em três frentes: matriz (perfil médio); satélites em `main` e satélites em branches de feature (perfil budget).
  - Onda 2: auditoria de cada commit pelo Arquiteto de Execução, antes de qualquer push.
  - Onda 3: push.
  - Onda 4: revisão independente (perfil médio) e este recibo (perfil budget).

### 2. Matriz e satélites

Cada satélite recebeu `chore(skills): sincroniza 50 skills canonicas e doutrina REQ-116`. Seis receberam um complemento só com `c2f-persona-executor`: o arquivo antigo estava gravado em CRLF e o novo entra em LF.

| Repositório | Branch | Commits | Arquivos | Push |
|---|---|---|---|---|
| `conn2flow-ai-workspace` | `main` | `0d9224b` | 44 | PUSHED (`origin/main` em `0d9224b`) |
| `conn2flow-nexus` | `main` | `7556f33`, `f6b528a` | 267 | PUSHED |
| `conn2flow-app` | `main` | `349a5db`, `916f6cb` | 316 | PUSHED |
| `transformamp` | `main` | `14953b8`, `9815686` | 120 | PUSHED |
| `conn2flow-home` | `main` | `2b6bdd1` | 335 (15 remoções) | PUSHED |
| `conn2flow-mkt` | `main` | `20acac1` | 364 (7 remoções) | LOCAL-ONLY-NO-REMOTE |
| `lumix` | `feat/req-255-snapphoton-planos-3-colunas` | `a52f70e`, `8bb4f82` | 126 | PUSHED |
| `conn2flow-site` | `feat/req-269-site-pre-producao-checkout-rate-limit-e-merge` | `92e9095`, `b25a4f2` | 105 | PUSHED (branch nova no remoto) |
| `conn2flow` | `feat/req-371-core-pre-producao-3-3-1` | `9c97dc8`, `a87ec8e` | 55 | PUSHED (branch nova no remoto) |

- **Auditoria dos satélites:** 0 arquivos fora da lista, 0 faltando, conteúdo igual ao da matriz.
- **Alterações alheias:** conferidas por sha256 logo após os commits, todas intactas: `conn2flow` 23, `conn2flow-site` 399, `lumix` 11, `conn2flow-home` 495, `conn2flow-mkt` 5, demais 0.
- **`conn2flow`:** o push levou também 9 commits de outros trabalhos (REQ-367 e REQ-371, de `aad126d3` a `3fe07aa4`), que já estavam na branch e ainda não tinham sido enviados. O repositório é público. Uma busca por padrões de segredo nesses commits não achou nada.
- **Matriz:** o push levou junto 2 commits anteriores, só da FEAT-030: `7e51764` e `fb7d5c9`.

### 3. Conteúdo do commit da matriz

- 33 arquivos inteiros e 11 parciais. Dos parciais entraram só os trechos da REQ-116/117: `translated.json`, índice de skills, `CURRENT`, `BATCH-INDEX`, `BACKLOG-INDEX`, índices de memória e memória de execução.
- Os 966 caminhos alterados da árvore ficaram idênticos no disco.
- A contagem 49→50 entrou em testes, `audit-mdd-governance.cjs` e `sync.py`, porque a skill nova falha sem ela.

### 4. Validação

Conteúdo do commit testado isolado, fora da árvore de trabalho:

- `ruff`: 0 erros.
- `pytest`: 253 aprovados, 96,44% de cobertura.
- Índice de skills: PASS.
- `mdd eval`: 26/26.
- `verify_mdd`: PASS.

Os números são menores que os do BATCH-118 porque testes e evals de outros lotes não foram incluídos.

- **CI:** nenhum workflow de deploy é disparado por esses pushes. O workflow "MDD Python" (run `50032362197`) fechou verde nos 4 jobs: Windows e Ubuntu, Python 3.11 e 3.12.
- **Revisão independente:** aprovada com ressalvas, sem bloqueante. Os reflogs dos 9 repositórios só têm commits do lote: sem troca de branch, reset, amend ou stash. Limite: o reflog não mostra a forma do `git add`; a prova é o conteúdo dos commits.

### 5. Regras de segurança

- Sem `git add -A`, `git add .` ou `git commit -a`; sem troca de branch; sem push forçado.
- Nenhum arquivo de `BATCH-114/115/116` entrou no commit da matriz. A frase vale para arquivos: a seção FEAT-028 da skill publicada veio do BATCH-114 (ver ressalvas).

## Ressalvas

- **Principal: seis skills foram aos 8 satélites com texto do BATCH-114**, ainda sem homologação e sem commit na matriz: `c2f-payment-gateways`, `c2f-persona-reviewer`, `review-current-batch`, `c2f-persona-executor`, `c2f-persona-architect` e `start-mdd-slice`. O Adendo 1 mandou propagar as 50 skills, então não é desvio. Os satélites estão à frente do `origin/main` da matriz nessas seis. Rodar `sync-skills.cjs --apply --all` a partir de um clone limpo de `origin/main` pode devolvê-las à versão antiga; evitar até o BATCH-114 ser homologado e commitado. `conn2flow` e `conn2flow-nexus` são públicos.
- `mdd-coordinator.md` (matriz e templates) não foi publicado. A renomeação `sdd-*` → `mdd-*` é do BATCH-107 / REQ-105, homologado em 13/12/2026 ([batch-107](../batch-107.md)), mas ainda sem commit. O `origin` ainda tem os agentes `sdd-*`; publicar só o coordinator deixaria duas famílias lado a lado. O A2 sai junto com o commit do BATCH-107, que depende de autorização.
- `test_req_preflight.py` (A1) ficou fora e depende do BATCH-114.
- A skill publicada cita `mdd req preflight`, `c2f-payment-gateways` §9 e a revisão financeira de `review-current-batch`, que ainda não estão em `origin/main`.
- `.cursor` da matriz e `.claude` de `conn2flow` e `lumix` são ignorados pelo git; as cópias não rastreadas ali não foram à nuvem.
- No `CURRENT.md` publicado, abaixo da seção nova continua o texto antigo "Ponteiro Ativo: Nenhum / IDLE". A versão local já está correta, mas depende de outros lotes.
- `c2f-project-pipeline-and-tasks` e `c2f-multilingual-system` continuam em CRLF em `lumix`, `conn2flow-nexus`, `conn2flow-app` e `transformamp`, como já era. O conteúdo está certo.
- `conn2flow-mkt` precisa de um remoto para ter cópia na nuvem.

## Pendências para a FEAT-031

- `scripts/docs/validate-public-docs.cjs:92` e `scripts/skills/req103-final-gates.py:25` exigem 49 skills e falham com 50. Nenhum dos dois roda no CI.
- `AGENTS.md`, `GEMINI.md` e catálogos de docs ainda dizem 49.

## Decisões pendentes de Otávio (frente do outro Master)

- Homologar o BATCH-114 (libera commit das 6 skills e `test_req_preflight.py`).
- Autorizar o commit do BATCH-107 (leva junto o `mdd-coordinator.md`).
- Criar um remoto para o `conn2flow-mkt`.

**Homologação:** `REQ-117` / `BATCH-119` **`HOMOLOGATED`** por Otávio em 2026-12-17.
