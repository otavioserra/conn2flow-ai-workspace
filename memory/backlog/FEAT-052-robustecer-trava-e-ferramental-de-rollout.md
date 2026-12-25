---
id: "FEAT-052"
title: "Robustecer a trava de Git e as ferramentas de rollout"
status: "APPROVED"
date: "2026-12-25"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Fazer a trava valer em subpasta e corrigir os riscos de -Force, --apply e --help nas ferramentas de rollout."
---

# FEAT-052 · Robustecer a trava de Git e as ferramentas de rollout

Origem: Onda 12, [REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md). Rascunho para o Arquiteto Master; não autoriza execução. Convém resolver antes do rollout do [FEAT-053](FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md).

## Problemas

1. **Subpasta:** `.gemini/settings.json` e `.agents/hooks.json` usam caminho relativo. Aberto fora da raiz, o cliente não acha a trava e o comando passa. Vale para a matriz, os kits e os satélites.
2. **`-Force` do kit Claude:** substitui o `settings.json` e apaga `permissions.deny` do projeto.
3. **`rollout-satellites.cjs --apply`:** publica sem revisão, grava CRLF e, sem `--repos`, alcança a `origin/main` de todos os satélites, até dos sujos.
4. **`sync-skills.cjs --help`:** não existe; o comando audita todos os satélites, só em leitura.
5. **`install-pre-tool-guard.ps1`:** não atualiza trava antiga diferente (código 4) e só existe em PowerShell.

## Aceite

- [ ] A trava bloqueia `git add -A` na raiz e em subpasta nos quatro clientes, com teste automatizado e prova em sessão real.
- [ ] `-Force` preserva `permissions.deny` e os hooks próprios do projeto.
- [ ] `--apply` exige `--repos` e mantém o fim de linha do repositório.
- [ ] `sync-skills.cjs --help` mostra a ajuda e não lê satélites.
- [ ] Há um caminho oficial para atualizar uma trava antiga sem perder personalização.

## Situação após a Onda 13 (25/12/2026)

- **Feito:** os cinco problemas, com testes em Windows e Ubuntu (`REQ-159` / [BATCH-161](../implementation/onda-13-fechamento-infra-rollout-painel-hub/batch-161.md)).
- **Limite:** a trava cobre o hook executado em subpasta, não o cliente aberto nela. O Claude Code e o Gemini CLI não carregam o hook nesse caso. A orientação é abrir na raiz.
- **Aberto:** prova em sessão real. A linha nova da trava ainda não foi a nenhum satélite.

Aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)).
