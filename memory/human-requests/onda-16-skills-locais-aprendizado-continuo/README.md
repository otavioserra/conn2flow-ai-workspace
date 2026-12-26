---
id: "ONDA-16"
title: "Onda 16 · Aprendizado Contínuo e Skills Locais dos Projetos (ARCH-021)"
status: "APPROVED"
date: "2026-12-26"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Guia da Onda 16: implementar ARCH-021 (ciclo mdd learn -> skill local supervisionada, proteção no sync/rollout, prova E2E de não reincidência e atualização das personas)."
---

# Onda 16 · Aprendizado Contínuo e Skills Locais dos Projetos (`ARCH-021`)

Projeto `conn2flow-ai-workspace` em `%USERPROFILE%/OneDrive/Documentos/GIT/conn2flow-ai-workspace`, branch `main`, topologia `dupla` (com Revisor Independente dedicado), autonomia `autonomo_monitorado`, categoria B. Aprovada por Otávio em 26/12/2026 ([DEC-015](../../decisions/DECISION-LOG.md)), a partir do `HEAD 175219c` (pós-Onda 15).

## Escopo e paralelismo seguro em 2 etapas

| Etapa | Frente | REQ / BATCH | Escopo exclusivo (1 dono por arquivo na etapa) | Responsável |
| --- | --- | --- | --- | --- |
| **Etapa 1** | CLI `mdd learn` e proposta de skill local | [REQ-170](req-170.md) / [BATCH-172](../../implementation/onda-16-skills-locais-aprendizado-continuo/batch-172.md) | Novo `tools/mdd-client/src/mdd_client/local_skills.py`, integração em `tools/mdd-client/src/mdd_client/cli.py` e `feedback.py` + testes em `tools/mdd-client/tests/` | Executor A (`Opus 5.6 Medium`) |
| **Etapa 1** | Proteção de skills locais no sync/rollout + `--help` do indexador | [REQ-171](req-171.md) / [BATCH-173](../../implementation/onda-16-skills-locais-aprendizado-continuo/batch-173.md) | `scripts/skills/sync-skills.cjs`, `scripts/skills/rollout-satellites.cjs`, `scripts/skills/generate-skills-index.cjs` (`--help` sem gravar) e testes em `scripts/tests/` | Executor B (`Opus 5.6 Medium`) |
| **Etapa 1** | Governança `ARCH-021` nas personas + CI `paths` | [REQ-173](req-173.md) / [BATCH-175](../../implementation/onda-16-skills-locais-aprendizado-continuo/batch-175.md) | `.gemini/skills/c2f-persona-curator/SKILL.md`, `c2f-persona-executor/SKILL.md`, `c2f-persona-architect/SKILL.md` (PT/EN + `translated.json` + `sync-skills.cjs` na matriz) e `.github/workflows/node-ci.yml` (`req077-governance.py`) | Executor C (`Opus 5.6 Medium`) |
| **Etapa 2** (após Etapa 1 verde) | Avaliação `mdd eval` local e prova E2E de valor | [REQ-172](req-172.md) / [BATCH-174](../../implementation/onda-16-skills-locais-aprendizado-continuo/batch-174.md) | `tools/mdd-client/src/mdd_client/skill_eval.py` + novo `tools/mdd-client/tests/test_arch021_local_skills_e2e.py` (prova ponta a ponta de descoberta, não reincidência, contraexemplo, isolamento, atualização sem duplicar, reversão e 2 syncs preservando) | Executor A (`Opus 5.6 Medium`) |
| **Todas** | Revisão Independente | Todas as 4 frentes | Auditoria de diffs, mutações/testes isolados e CIs | Revisor D (`Opus 5.6 Medium`) |
| **Fase 0 e 2** | Git, CIs e Notificação | Abertura e fechamento | Commits seletivos, push na matriz, CIs verdes, `report-gate REP-047`, registro em `por-tema/08` e notificação no celular (app Claude Code) | Subagente operacional (`Sonnet 5.6 Medium`) |

## Regras invioláveis da Onda 16

- **Modelos e limite (`DEC-005`)**: conversa única de Arquiteto de Execução coordenando **até 4 subagentes diretos simultâneos, sem redelegação** (`Opus 5.6 Medium` padrão; `Sonnet 5.6 Medium` para Git/tarefas simples).
- **Sequenciamento obrigatório**: concluir e integrar **Etapa 1** (`REQ-170`, `REQ-171`, `REQ-173`) na `main` com Node CI 11/11 e MDD Python 4/4 verdes **antes** de iniciar a Etapa 2 (`REQ-172`).
- **Fronteira de segurança do `ARCH-021`**:
  - Nenhum relato bruto ganha autoridade automática: propostas de skill local nascem supervisionadas e exigem aprovação conforme autonomia do projeto, com snapshot para reversão.
  - Nunca enviar nem publicar automaticamente material privado do cliente para a matriz.
- **Somente matriz nesta onda**: não tocar nos repositórios satélites (apenas acrescentar pendências novas em `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md` no fechamento, sem commit lá).
- **Portões obrigatórios (`FEAT-041`)**:
  1. Rodar `node scripts/tests/check-public-paths.cjs --user $env:USERNAME` antes de todo commit (saída `0`). Nunca usar `git add -A`, `git add .` ou `git commit -a`.
  2. Rodar `mdd req report-gate REP-047 --path .` com `REP-047` já em status `ready-for-review` (saída `0`), e só encerrar com Node CI (11/11+) e MDD Python (4/4) verdes nos últimos commits que disparam cada CI.
  3. Acrescentar `BATCH-172` a `BATCH-175` em `memory/PENDENCIAS-HUMANAS.md` (histórico) e em `conn2flow-site/memory/human-pending/por-tema/08-ferramentas-workspace-home.md` (com origem `REQ/BATCH`), e **enviar notificação ao celular de Otávio (app Claude Code)** ao finalizar. Homologação humana exclusiva de Otávio.
