---
id: "CURRENT-2026-12-24"
title: "CURRENT.md integral até a abertura da Onda 9"
status: "ARCHIVED"
date: "2026-12-24"
author: "executor"
target_repo: "conn2flow-ai-workspace"
request: "REQ-146"
source_path: "memory/human-requests/CURRENT.md"
source_sha256: "f9a7e15056897b00e608739094d2a5d48f0668afa15cc004fbe45c0937610f99"
summary_short: "Conteúdo integral do CURRENT.md antes do enxugamento da REQ-146."
summary_medium: "Histórico não normativo das ondas até 24/12/2026.\nTexto preservado; só os destinos dos links foram ajustados para esta pasta."
---

# CURRENT ACTIVE REQUEST

- **Onda 9 (aprovada via [DEC-008](../../../decisions/DECISION-LOG.md) em 24/12/2026 — frente retomada com Arquiteto Master dedicado da matriz, pronta para acionamento do Arquiteto de Execução)** · [Guia](../../onda-9-higiene-publica-hub-hooks-memoria/README.md) · `conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente), autonomia `autonomo_monitorado`, categoria B, base `53803be`: [REQ-143](../../onda-9-higiene-publica-hub-hooks-memoria/req-143.md) / [BATCH-145](../../../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-145.md) (desrastreamento autorizado `REP-038` / `DEC-008`, `B2b`, `batch-114`/`FB-018` e modo CI do verificador), [REQ-144](../../onda-9-higiene-publica-hub-hooks-memoria/req-144.md) / [BATCH-146](../../../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-146.md) (`mcp-hub/dist/` com checagem na CI, `challengeHook` 20 s, `.gitattributes` LF, catálogo `remote` e CIs), [REQ-145](../../onda-9-higiene-publica-hub-hooks-memoria/req-145.md) / [BATCH-147](../../../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-147.md) (registro real da trava para Antigravity e Gemini CLI) e [REQ-146](../../onda-9-higiene-publica-hub-hooks-memoria/req-146.md) / [BATCH-148](../../../implementation/onda-9-higiene-publica-hub-hooks-memoria/batch-148.md) (memória enxuta `FEAT-043` e gate anti-`[[PENDENTE` / CI verde `FEAT-041`). Fila humana: [PENDENCIAS-HUMANAS.md](../../../PENDENCIAS-HUMANAS.md).
- **Onda 8 (encerrada tecnicamente em 23/12/2026, aguarda homologação de Otávio)** · [Guia](../../onda-8-estabilidade-hooks-higiene-catalogo/README.md) · [REQ-139](../../onda-8-estabilidade-hooks-higiene-catalogo/req-139.md) / [BATCH-141](../../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-141.md) (Hub no Windows), [REQ-140](../../onda-8-estabilidade-hooks-higiene-catalogo/req-140.md) / [BATCH-142](../../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-142.md) (trava de Git), [REQ-141](../../onda-8-estabilidade-hooks-higiene-catalogo/req-141.md) / [BATCH-143](../../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-143.md) (inventário [REP-038](../../../reports/REP-038-inventario-completions-e-memory-raw.md) e guarda pública) e [REQ-142](../../onda-8-estabilidade-hooks-higiene-catalogo/req-142.md) / [BATCH-144](../../../implementation/onda-8-estabilidade-hooks-higiene-catalogo/batch-144.md) (catálogo 1.2.5, Node CI e README). Commits `b996e5f`, `b3c9e8a`, `0bb1b9b` e `ad7da8e`, com pareceres favoráveis e CIs verdes. Nada foi retirado do Git. Decisões, ressalvas e testes manuais: [REP-039](../../../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md). Fila humana para janeiro/2027: [PENDENCIAS-HUMANAS.md](../../../PENDENCIAS-HUMANAS.md).
- **Onda 7 (encerrada tecnicamente em 23/12/2026, aguarda homologação de Otávio)** · [Guia](../../onda-7-blindagem-ci-vsix/README.md) · [REQ-136](../../onda-7-blindagem-ci-vsix/req-136.md) / BATCH-138 (índice zerado, `mdd compact` e junctions em Client + Hub Python), [REQ-137](../../onda-7-blindagem-ci-vsix/req-137.md) / BATCH-139 (CI Node/TS) e [REQ-138](../../onda-7-blindagem-ci-vsix/req-138.md) / BATCH-140 (pacote 1.2.5 da extensão). Aprovada via [DEC-007](../../../decisions/DECISION-LOG.md). Commits `17b2b75`, `b86362a`, `c223fc6` e `59f9b88`, com pareceres favoráveis (REQ-137 e REQ-138 com ressalvas). O painel em uso só muda quando Otávio instalar o pacote. `memory/raw/` bruto segue fora. Resultado das CIs, decisões, ressalvas e testes manuais: [REP-037](../../../reports/REP-037-onda-7-blindagem-ci-vsix.md).
- **Onda 4 (encerrada tecnicamente em 23/12/2026, aguarda homologação de Otávio)** · [Guia](../../coordenacao-mcp/README.md) · [REQ-130](../../infra-agentes/req-130.md) / BATCH-132 (CI Python), [REQ-131](../../coordenacao-mcp/req-131.md) / BATCH-133 (avisos no `mcp-hub/`, desligados por padrão) e [REQ-132](../../coordenacao-mcp/req-132.md) / BATCH-134 (ensaio e guias). Publicadas em `origin/main` até `c36d615`, com pareceres favoráveis (REQ-131 com ressalvas) e CI Python verde nos quatro ambientes. `memory/raw/` bruto e as 15 exclusões pendentes seguem fora (`DEC-136`). Decisões, ressalvas e testes manuais: [REP-034](../../../reports/REP-034-onda-4-ci-python-e-avisos-git.md).
- **Onda 5 (encerrada tecnicamente em 23/12/2026, aguarda homologação de Otávio)** · [Guia](../../melhorias-p0/README.md) · [REQ-133](../../melhorias-p0/req-133.md) / BATCH-135 (confirmação no painel antes de gravar em um ambiente) e [REQ-134](../../melhorias-p0/req-134.md) / BATCH-136 (notas concorrentes na inbox do `mdd-client`, `.gitignore` de travas e `fail-fast: false` na CI). Código publicado em `origin/main` em `20ab20a`, com pareceres favoráveis (REQ-133 com ressalvas) e [CI 51345381904](https://github.com/otavioserra/conn2flow-ai-workspace/actions/runs/51345381904) verde nos quatro ambientes; ela não cobre a REQ-133. O painel instalado só muda com um pacote novo da extensão. `memory/raw/` bruto e as 15 exclusões `sdd-*` seguem fora. Decisões, ressalvas e testes manuais: [REP-035](../../../reports/REP-035-onda-5-melhorias-p0.md).
- **Onda 6 (encerrada tecnicamente em 23/12/2026, aguarda homologação de Otávio)** · [Guia](../../onda-6-sanitizacao/README.md) · [REQ-135](../../onda-6-sanitizacao/req-135.md) / BATCH-137 (caminhos com nome de usuário) e 15 exclusões `sdd-*` (`185b60f`, [DEC-006](../../../decisions/DECISION-LOG.md)). Sanitização em `393b542` e verificador em `9d225b3`, com pareceres favoráveis. Restam skills, templates e 14 arquivos individuais justificados. A CI não dispara para estes arquivos. `memory/raw/` intocado: a retirada depende de confirmação nominal de Otávio. Decisões, ressalvas e testes manuais: [REP-036](../../../reports/REP-036-onda-6-sanitizacao.md).

## Terceira onda de 22/12/2026 · executada, aguarda testes manuais e homologação

[Guia](../../onda-2212-r3/README.md) · conn2flow-ai-workspace, main, dupla supervisionada, categoria B. [REQ-126](../../onda-2212-r3/req-126.md) / BATCH-128 (painel), [REQ-127](../../onda-2212-r3/req-127.md) / BATCH-129 (recibos), [REQ-128](../../onda-2212-r3/req-128.md) / BATCH-130 (retenção, [CR-003](../../../change-requests/CR-003-retencao-segura.md)) e [REQ-129](../../onda-2212-r3/req-129.md) / BATCH-131 (kits). Sem arquivamento real. [Pendências do Core](../../onda-2212-r3/core-indice.md) ficam fora da onda. Aprovada por Otávio em 22/12/2026 e executada no mesmo dia, com revisão independente: REQ-126 e REQ-127 favoráveis, REQ-128 e REQ-129 favoráveis com ressalvas. Aguarda testes manuais e homologação de Otávio; nada homologado. Retorno único: [REP-033](../../../reports/REP-033-onda-2212-r3-painel-recibos-retencao-e-kits.md).

## Segunda onda de 22/12/2026 · executada, aguarda testes manuais e homologação

[Guia](../../onda-2212-r2/README.md) · conn2flow-ai-workspace, main, dupla supervisionada, categoria B. [REQ-123](../../onda-2212-r2/req-123.md) / BATCH-125 (painel), [REQ-124](../../onda-2212-r2/req-124.md) / BATCH-126 (inbox e diagnóstico) e [REQ-125](../../onda-2212-r2/req-125.md) / BATCH-127 (regras). Aprovada por Otávio em 22/12/2026 e executada no mesmo dia, com revisão independente: REQ-123 e REQ-124 favoráveis, REQ-125 favorável com ressalvas. Aguarda testes manuais e homologação de Otávio; nada homologado. Retorno único: [REP-032](../../../reports/REP-032-onda-2212-r2-painel-indices-e-regras.md). A REQ-124 corrige o Client, mas `c2f memory:index` do Core ainda apaga a lista da inbox na matriz; o Core tem encaminhamento separado, sem despacho.

## Onda de 22/12/2026 · executada, aguarda homologação

[Guia conjunto](../../onda-2212/README.md) · conn2flow-ai-workspace, main, dupla supervisionada, categoria B. Aprovada por Otávio em 22/12/2026 e executada em onda única, com revisão independente: três pareceres favoráveis (REQ-120 com ressalvas). Aguarda homologação de Otávio. Retorno único: [REP-031](../../../reports/REP-031-onda-2212-clonagem-hub-docker-e-skills.md). O bloco de Otávio ativou [REQ-120](../../onda-2212/req-120.md) / BATCH-122 (extensão), [REQ-121](../../onda-2212/req-121.md) / BATCH-123 (Hub Docker) e [REQ-122](../../onda-2212/req-122.md) / BATCH-124 (skills e Gemini). Não reabrir a onda de 21/12, que recebeu parecer favorável com ressalvas do Master e aguarda homologação humana.

## Onda de 21/12/2026 · memória única

[Guia conjunto](../../infra-agentes/README.md) · conn2flow-ai-workspace, main, dupla supervisionada, categoria B. Aprovadas por Otávio em 21/12/2026 e executadas em uma única onda, com pareceres favoráveis com ressalvas. Aguarda homologação de Otávio. Retorno único: [REP-030](../../../reports/REP-030-onda-2112-memoria-unica.md). Requisições: [REQ-115](../../infra-agentes/req-115.md) / BATCH-117, [REQ-118](../../infra-agentes/req-118.md) / BATCH-120 e [REQ-119](../../infra-agentes/req-119.md) / BATCH-121. Substitui o bloco isolado da REQ-115. Não reabrir REQ-116 e REQ-117.

## Infraestrutura dos agentes · 17/12/2026 · concluídas e homologadas

[REQ-117](../../infra-agentes/req-117.md) / [BATCH-119](../../../implementation/infra-agentes/batch-119.md) · Commit seletivo e push na nuvem das entregas homologadas da `REQ-116` (+ Adendo 1) na matriz `conn2flow-ai-workspace` e nos 8 satélites. **`HOMOLOGATED`** por Otávio em 17/12/2026 (`origin/main` em `b33b93d`, CI verde 4/4; 8/9 repositórios na nuvem; `conn2flow-mkt` commit local `20acac1` sem remote). Ressalvas de `BATCH-114`/`BATCH-107` seguem com a frente de consolidação do outro Arquiteto Master.

[REQ-116](../../infra-agentes/req-116.md) / [BATCH-118](../../../implementation/infra-agentes/batch-118.md) · Doutrina do Arquiteto de Execução ([FEAT-030](../../../backlog/archive/original/FEAT-030-doutrina-arquiteto-de-execucao-subagentes-e-alto-nivel.md)) + Adendo 1 no `conn2flow-ai-workspace`, `main`, dupla supervisionada, categoria B. **`HOMOLOGATED`** por Otávio em 17/12/2026 (`ruff` 0 erros, `sync-skills.cjs` global PASS em 59 alvos / 0 divergências, `mdd eval` 28/28, `pytest` 375/375; 11 kits novos mantidos nos satélites; pendências residuais registradas em [FEAT-031](../../../backlog/FEAT-031-higiene-satelites-auditoria-e-padronizacao-gatilho.md)). Sem commit/push automático; preserva alterações pré-existentes.

## Infraestrutura dos agentes · 15/12/2026 · acionamento separado

[REQ-115](../../infra-agentes/req-115.md) / [BATCH-117](../../../implementation/infra-agentes/batch-117.md) · MCP Hub no conn2flow-ai-workspace, main, dupla supervisionada, categoria B. Só iniciar pelo bloco humano desta REQ. Preservar a onda Home independente.

[REQ-114 R2](../../infra-agentes/req-114.md) / [BATCH-116](../../../implementation/infra-agentes/batch-116.md) · conn2flow-ai-workspace, main, dupla supervisionada, categoria B. CR-002 R2 e REQ-114 R2 aprovadas por Otávio em 15/12/2026. Executado: [REP-029](../../../reports/REP-029-batch116-memoria-unica-instaladores.md), 112/112 e 436/436, revisão independente favorável. Aguarda homologação humana. Parecer favorável do Master ao escopo testado. Não repetir o despacho.

[REQ-113](../../infra-agentes/req-113.md) / [BATCH-115](../../../implementation/infra-agentes/batch-115.md) · [REP-028](../../../reports/REP-028-batch115-verificador-distribuicao.md). Parecer favorável do Master com ressalvas de distribuição. Aguarda homologação humana.

[REQ-112](../../infra-agentes/req-112.md) / [BATCH-114](../../../implementation/infra-agentes/batch-114.md) · Parecer favorável com ressalva de cobertura do verificador. Aguarda homologação humana. Não redistribuir tarefas.

## Onda ativa de 14/12/2026 · conn2flow-home

[Guia da onda](../../../../../conn2flow-home/memory/human-requests/onda-14/README.md). H2.1 liberou integração offline. O prompt único de Otávio ao Arquiteto de Execução autoriza coordenar A, B e C com dois a quatro subagentes diretos e um relatório consolidado. Um bloco manual de executor autoriza apenas sua fila. Conferir atribuições antes de iniciar, sem duplicar trabalho. Main, dupla supervisionada, categoria B. Este guia prevalece sobre as instruções históricas de uma conversa por lote.

- A · [REQ-034](../../../../../conn2flow-home/memory/human-requests/onda-14/req-034.md) a 036 · BATCH-032 a 034 · F3, instalação simulada e recuperação.
- B · [REQ-037](../../../../../conn2flow-home/memory/human-requests/onda-14/req-037.md) a 039 · BATCH-035 a 037 · Kanban e sincronização simulada.
- C · [REQ-040](../../../../../conn2flow-home/memory/human-requests/onda-14/req-040.md) a 042 · BATCH-038 a 040 · prévias de release e estação Developer.

## Histórico anterior à onda · 14/12/2026

[REP-027 · continuidade do Master](../../../reports/REP-027-retomada-master-home.md). Home REQ-025 / BATCH-023 F3 R2 com parecer favorável à leitura offline e ressalva de preservação. Home REQ-023 / BATCH-021 H2.1 já tem alterações locais, aguarda retorno manual. Não duplicar acionamento. Integração F3 após parecer H2.1 e novo bloco. Home 033 R2 em avaliação humana. K0 favorável, integração planejada. Sem provisionamento.

## Onda de 13/12/2026 — início manual

Otávio prefere uma conversa nova por lote e por rodada de correção. O bloco manual identifica uma única frente. Ler a REQ completa, seu adendo mais recente e o BATCH correspondente antes de atuar. Preservar a implementação e evidências anteriores mesmo que o chat tenha sido arquivado. Não assumir outras frentes. D e E receberam parecer favorável na rodada 2. A frente F mantém escopo independente. Retorno manual ao Master com evidências, limitações e próxima decisão.

Topologia dupla, autonomia supervisionado, main. Cada bloco autoriza somente sua frente APPROVED. Retorno manual ao Master. Os demais lotes são rascunhos no [plano](../../../implementation/BATCH-INDEX.md).

- **Frente C** · [REQ-109](../../kanban/req-109.md) / [BATCH-111](../../../implementation/kanban/batch-111.md) · Parecer favorável, aguarda homologação de Otávio.

- **Frente D** · Parecer favorável, aguarda homologação de Otávio · [REQ-111](../../devtools/req-111.md) / [BATCH-113](../../../implementation/devtools/batch-113.md) · Catálogo portátil dos comandos DevTools · `tools/devtools-catalog/`

- **Frente G** · [REQ-110](../../kanban/req-110.md) / [BATCH-112](../../../implementation/kanban/batch-112.md) · Parecer favorável, aguarda homologação de Otávio.

## Histórico — BATCH-110 homologado por Otávio

* **Ponteiro anterior**: [req-108.md](../../req-108.md) — acionamento do Opus e levantamento do Kanban
* **Status**: `HOMOLOGATED` em 13/12/2026
* **Lote Relacionado**: [BATCH-110](../../../implementation/batch-110.md) homologado por Otávio em 13/12/2026, Opus 5.5 em início assistido.
* **Histórico**: [REQ-107](../../req-107.md) / [BATCH-109](../../../implementation/batch-109.md) em 13/12/2026 por Otávio ao autorizar avançar.
* **Anterior**: [REQ-106](../../req-106.md) / [BATCH-108](../../../implementation/batch-108.md) homologado.
* **Topologia de Agentes**: `dupla`
* **Nível de Autonomia**: `supervisionado`
* **Data de Entrada**: 2026-12-13
* **Frentes Anteriores Concluídas Aguardando Homologação Final Unificada**:
  - [req-079.md](../../req-079.md) / [BATCH-081](../../../implementation/batch-081.md): Motor de Banco de Dados MDD (`SQLite3 + FTS5` Local e Multi-Driver SQL) no `mdd-client` (`ready-for-review`).
  - [req-078.md](../../req-078.md) / [BATCH-080](../../../implementation/batch-080.md): Internacionalização das 46 skills e detecção de drift por SHA-256; [REV-080](../../../human-reviews/rev-080.md) `RECOMMEND-APPROVAL`.
  - [req-077.md](../../req-077.md) / [BATCH-079](../../../implementation/batch-079.md): Governança de pipelines, worktrees e DEC-136; [REV-079](../../../human-reviews/rev-079.md) `RECOMMEND-APPROVAL`.
* **Entregas Anteriores com Homologação Visual Pendente na Fila Humana**:
  - [BATCH-077](../../../implementation/batch-077.md), revisão [REV-077](../../../human-reviews/rev-077.md) (`RECOMMEND-APPROVAL`).
  - [BATCH-076](../../../implementation/archive/batch-076.md), revisão [REV-076](../../../human-reviews/rev-076.md) (`RECOMMEND-APPROVAL`).
* **Frentes Homologadas no Ciclo**:
  - [req-102.md](../../req-102.md) (`BATCH-104`, Remoção do vício de Docker / alinhamento ao transporte Core `REQ-314` em 9 pares de skills PT-BR/EN e regras espelhadas + endurecimento comportamental de `c2f-persona-architect` [proatividade REQ/Backlog + Gate Final de caixinha enxuta], `EVAL-022`/`EVAL-023` [`23/23 EVAL-PASS`], `pytest` 200/200 [95,60%], `OVER: 0`, 0 mojibake, Regra dos 10 Ativos com 0 links órfãos, `healthy: true` e rollout em 4/7 satélites com `origin` [`conn2flow`, `lumix` e `website-conn2flow` pulados por árvore suja], `HOMOLOGATED` em 2026-12-01)
  - [req-101.md](../../req-101.md) (`BATCH-103`, `FEAT-015` [Sistema de Recursos dinâmico 1..N + exceção controlada com aviso/justificativa obrigatórios + 4 armadilhas `BATCH-003` em 7 skills PT-BR/EN] + Adendo 1 [saneamento de 168+168 sequências de mojibake UTF-8 + gate preventivo em `generate-skills-index.cjs` + 8 testes], `EVAL-021` [`21/21 EVAL-PASS`], `pytest` 231/231 [96,22%], `OVER: 0`, Regra dos 10 Ativos com 0 links órfãos, `healthy: true` e rollout em 5/7 satélites com `origin` [`conn2flow-site` e `website-conn2flow` pulados por alterações locais], `HOMOLOGATED` em 2026-12-01)
  - [req-100.md](../../req-100.md) (`BATCH-102`, Adoção empírica do Chrome DevTools MCP `1.14.0` [`FB-009` `ACCEPT`], `.gemini/cd4a.config.json` + consolidação MCP, subskill `chrome-devtools-mcp.md` PT-BR/EN [`OVER: 0`], `EVAL-020` [`20/20 EVAL-PASS`], `pytest` 223/223 [96,22%], higiene `DEC-136`, Regra dos 10 Ativos com 0 links órfãos, `healthy: true` e rollout em 5/7 satélites com `origin` [`conn2flow-site` e `website-conn2flow` pulados por alterações locais], `HOMOLOGATED` em 2026-12-01)
  - [req-099.md](../../req-099.md) (`BATCH-101`, Checklist inviolável de ativação de novos idiomas em `c2f-multilingual-system` [47/300], `c2f-environment-configuration` [121/300] e `c2f-persona-executor` [163/200] PT-BR/EN com SHA-256 e `OVER: 0`, `EVAL-019` [`19/19 EVAL-PASS`], `pytest` 223/223 [96,22%], Regra dos 10 Ativos com 0 links órfãos, `healthy: true` e rollout em 7/7 satélites com `origin`, `HOMOLOGATED` em 2026-11-27)
  - [req-098.md](../../req-098.md) (`BATCH-100`, Saneamento dos 26 links relativos quebrados em `memory/validation/archive/` e `memory/implementation/` [`ai:archive-memory` exit 0, 0 links órfãos], `EVAL-018` para `c2f-persona-executor` [`18/18 EVAL-PASS`], `pytest` 222/222 [96,21%], `OVER: 0` e `healthy: true`, `HOMOLOGATED` em 2026-11-26)
  - [req-097.md](../../req-097.md) (`BATCH-099`, Ajuste nas skills `c2f-project-pipeline-and-tasks` [265/300] e `c2f-persona-executor` [157/200] PT-BR/EN diferenciando `dist/` Lab/SSH vs HTTP-only + fallback `404` `arquivo-estatico` + `REQ-306`, `EVAL-017` 17/17, `pytest` 222/222 [96,21%], `OVER: 0`, `healthy: true` e rollout em 7/7 satélites com `origin`, `HOMOLOGATED` em 2026-11-26)
  - [req-096.md](req-096.md) (`BATCH-098`, Fase 2 do `ARCH-019`: `mdd sync --remote` / `mdd update` com cache global `~/.mdd/cache/`, Auto-Sync periódico na extensão VS Code `v1.2.4` [172/172], template GitHub Action `--with-ci-sync`, Python 222 testes [96,21% cov], `EVAL-PASS` 16/16, `OVER: 0` e `healthy: true`, `HOMOLOGATED` em 2026-11-24)
  - [req-095.md](../req-095.md) (`BATCH-097`, Overview moderno do Marketplace `v1.2.3`, `FB-008` PT-BR/EN + `EVAL-016`, `rollout-satellites.cjs` e rollout das 11 novas `subskills/` nos 7 satélites com `origin` + 0 worktrees, `HOMOLOGATED` em 2026-11-24)
  - [req-094.md](../req-094.md) (`BATCH-096`, CI Python 211/211 com 96,32% de cobertura [>=95%], correção i18n instantânea da aba MDD Hub + VSIX `v1.2.2` [169/169], poda do checklist e `mdd status` `healthy: true`, `HOMOLOGATED` em 2026-11-24)
  - [req-093.md](../req-093.md) (`BATCH-095`, Fase 1 do `ARCH-019`: catálogo plugável `domains/` + `mdd bootstrap`, VSIX `v1.2.1` [166/166, UTF-8, triagem botão direito, hub externo, domínio dinâmico], label `skill-feedback` no `--github`, `FB-004`/`FB-007`, 1ª rodada Optimizer [11 novas subskills, `OVER: 0`], `pytest` 162/162 e `mdd eval` 15/15, `HOMOLOGATED` em 2026-11-24)
  - [req-092.md](../req-092.md) (`BATCH-094`, Release VSIX `v1.2.0` [154/154, pronto para instalação local], saneamento cirúrgico de 57 sobras de skills da `REQ-082` em website/Core/Home, atualização completa da documentação viva [READMEs, CHANGELOGs, 11 pares em `docs/`, 284 links PASS] e inventário de curadoria `DEC-136`, `HOMOLOGATED` em 2026-11-24)
  - [req-091.md](../req-091.md) (`BATCH-093`, Fase 4 Final do `ARCH-018`: quarentena por recorrência, `--budget-report` + divergência EN, `mdd eval` 13/13, curadoria real `FB-001..003`, `pytest` 153/153, rollout global consolidado em 7/9 satélites via worktree com 100% de limpeza e `ARCH-018` `COMPLETED`; `conn2flow-home` e `conn2flow-mkt` sem `origin` a cargo dos chefes locais, `HOMOLOGATED` em 2026-11-24)
  - [req-090.md](../req-090.md) (`BATCH-092`, Fase 3 do `ARCH-018`: aba MDD Hub & Skills Control na extensão VS Code [154/154, homologação visual pendente], fila serial `mcp-hub` [7/7], paridade MCP Python [142/142], docs 48 skills, poda do checklist, e Core CLI `ai:archive-memory` publicado em `origin/main` `6e146f7aa8b6` via worktree limpa, `HOMOLOGATED` em 2026-11-24)
  - [req-089.md](../req-089.md) (`BATCH-091`, Fase 2 do `ARCH-018`: barramento `mdd feedback` + inbox `FB-XXX` + GitHub Issues + tools MCP no `conn2flow-hub` + conexão das 4 personas + notas `REP-010` + READMEs 48 skills + Regra dos 10, `HOMOLOGATED` em 2026-11-24)
  - [req-088.md](../req-088.md) (`BATCH-090`, Fase 1 do `ARCH-018`: 5 personas canônicas `c2f-persona-*` com mapa de aliases, 48 skills, `.gemini/skills/index.md` + `subskills/` com piloto Mercado Pago, `memory/learnings/` e Regra dos 10 Ativos, `HOMOLOGATED` em 2026-11-24)
  - [req-087.md](../req-087.md) (`BATCH-089`, Fase 0 do `ARCH-018`: 4 melhorias operacionais + notas `REP-008` + saneamento `SDD`→`MDD` nas 13 skills + explicitação MDD como evolução do SDD, `HOMOLOGATED` em 2026-11-24)
  - [req-086.md](../req-086.md) (`BATCH-088`, Melhorias em 7 skills canônicas na matriz + Propagação Global Isolada via Worktree das 11 skills do ciclo `REQ-084/085/086` em 7/9 satélites com limpeza total das worktrees + alinhamento `AGENTS.md`/`GEMINI.md`; `conn2flow-home` e `conn2flow-mkt` sem `origin` a cargo dos chefes locais, `HOMOLOGATED` em 2026-11-23)
  - [req-085.md](../req-085.md) (`BATCH-087`, Melhorias em 4 skills canônicas + 2 micro-ajustes do `REP-007` em PT-BR/EN somente na matriz, `HOMOLOGATED` em 2026-11-23)
  - [req-084.md](../req-084.md) (`BATCH-086`, Melhorias em 3 skills canônicas PT-BR/EN na matriz + Faxina Determinística dos 10 Ativos com reescrita de links, `HOMOLOGATED` em 2026-11-23)
  - [req-083.md](../req-083.md) (`BATCH-085`, Ajustes do `REP-005` + Paridade PHP de `memory:get/set` no Core + Integração Isolada via Worktree em 7/9 Satélites com Limpeza Total das Worktrees; `conn2flow-home` e `conn2flow-mkt` sem `origin` a cargo dos chefes locais, `HOMOLOGATED` em 2026-11-23)
  - [req-082.md](../req-082.md) (`BATCH-084`, Propagação Global da `REQ-081` + Melhorias do `REP-004` [`FEAT-018` / `FEAT-019`] + Diretriz Git do Arquiteto Master + Segunda Propagação Global, `HOMOLOGATED` em 2026-11-23)
  - [req-081.md](../req-081.md) (`BATCH-083`, Caixa Copiável Obrigatória no Arquiteto Master [`FEAT-016`] e Relatório Obrigatório de Dificuldades do Executor [`FEAT-017`], `HOMOLOGATED` em 2026-11-21)
  - [req-080.md](../req-080.md) (`BATCH-082`, Saneamento Visual de Choques por Projeto, Editor Isolado de Dados do Projeto no `environment.json`, Exclusão e Cadastro Pré-Preenchido de Projetos e Release `v1.1.7` do VSIX, `HOMOLOGATED` em 2026-11-18)
  - [req-076.md](../req-076.md) (`BATCH-078`, Limpeza Geral do Ecossistema, Memory Gardening Global, Poda de Worktrees e Sincronização Canônica de Todos os Repositórios)
  - [req-073.md](../req-073.md) (`BATCH-075`, Consolidação Harmônica das Branches MDD na main, `HOMOLOGATED` em 2026-10-09 via [rev-075.md](../../../human-reviews/rev-075.md))
  - [req-072.md](../req-072.md) (`BATCH-074`, Trava Tripla MDD, CLI de Mutação Atômica, 45ª Skill e Human Reviews, `HOMOLOGATED` em 2026-10-09 via [rev-074.md](../../../human-reviews/rev-074.md))
  - [req-071.md](../req-071.md) (`BATCH-073`, Padronização das Memórias 03 e 04 em Inglês e Boilerplates, concluída nos 8 repositórios)
* **Contrato de Handoff**: REQ-072 / ARCH-015. `solo`: auto-revisão do Executor; `dupla`: retorno ao Macro-Arquiteto; `triade`: recibo e Revisor Independente com ficha em `memory/human-reviews/`. `supervisionado` aguarda input humano em cada transição; `autonomo_monitorado` mantém Live Todo e aciona próximo papel autorizado; `autonomo_headless` persiste despacho e recibos. Nenhum modo simula homologação humana. Detalhes em [02-policy.md](../../../02-policy.md).

---

## Histórico — REQ-108 / BATCH-110

Seguir a [Live Todo](../../req-108.md).

## Histórico — REQ-107 / BATCH-109

Seguir a [Live Todo](../../req-107.md). O início pode ser manual. Despacho, consulta e recibo passam pelo Hub MCP.

## Histórico — REQ-103 / BATCH-105

1. **Frente 1 (Nova Skill `#49` `c2f-infra-health-check`)**: criar skill PT-BR + EN (`<= 200` linhas) baseada no arquivo persistente `.gemini/c2f-infra-state.json` (caminho feliz zero-custo; caminho degradado avisa pendências de `mdd`, `conn2flow-hub`, `learnings/`, personas e canal nuvem `--github` e oferece auto-reparo guiado).
2. **Frente 2 (Pastas Temáticas + `memory/index.md` + `raw/` vs `validation/`)**: atualizar `02-policy.md`, skills pertinentes e `AGENTS.md`/`GEMINI.md` (PT-BR + EN) formalizando criação livre de pastas temáticas com catálogo em `memory/index.md`, Regra dos 10 recursiva dual (`original`/`compacted` via Core `REQ-341`) e política de `raw/active/` ➔ limpeza com rastro compactado em `raw/archive/compacted/`.
3. **Frente 3 (Automaticidade Real nos Satélites + Curadoria `LRN-001..003` + 5 Lacunas Distribuídos)**: implementar provisionador/doctor determinístico (`mdd` no `PATH` + `conn2flow-hub` em `.gemini/mcp_config.json` + `memory/learnings/` + `.gemini/c2f-infra-state.json`), gatilho de fechamento de lote (limpeza + feedback MCP/`--github`), triagem de `LRN-001..003`, e fechar as 5 lacunas em `conn2flow-site-modulo-distribuido` (`ai_modes`, AJAX via `gestor.roteador.paginas`, validação do Central sem iframe, choques do overlay e `build.py` não detectar CSS de componente) + reflexo universal na matriz.
4. **Frente 4 (2ª Rodada Optimizer + Evals `EVAL-024`/`EVAL-025`)**: aliviar as 4 skills em `NEAR` (`49` skills, `OVER: 0`, `0` mojibake), validar `25/25 EVAL-PASS`, `pytest` (`>= 95%`), Regra dos 10 Ativos (`healthy: true`), rollout local seletivo (`0` worktrees) e entregar `BATCH-105` + `REP-022` em `ready-for-review` (sem push).
