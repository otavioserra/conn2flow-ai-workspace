---
id: "FEAT-040"
title: "Trava de git add -A dos agentes não bloqueia de fato"
status: "APPROVED"
date: "2026-12-23"
author: "architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "Corrigir a saída do hook, provar o bloqueio real e propagar (prioridade alta)."
summary_medium: "Trava de git add -A dos agentes não bloqueia de fato.\nCorrigir a saída do hook, provar o bloqueio real e propagar (prioridade alta).\nOrigem: parecer de segunda opinião pedido por Otávio em 23/12/2026."
---

# FEAT-040 · Trava de git add -A dos agentes não bloqueia de fato

Origem: parecer de segunda opinião pedido por Otávio em 23/12/2026. Rascunho para o Arquiteto Master; não autoriza execução.

## Problema

`.claude/hooks/pre-tool-guard.ps1` reconhece `git add -A` e cópia manual, mas termina com código 1 e imprime `permissionDecision` na raiz do JSON. Pela [documentação do Claude Code](https://code.claude.com/docs/en/hooks), `PreToolUse` só bloqueia com código 2 ou com `hookSpecificOutput.permissionDecision: "deny"`. Logo, a regra tende a não valer.

## Evidência (23/12/2026)

- Entradas simuladas: `git add -A` saiu com 1; `git commit -am x` e `git -C ../x add -A` passaram com 0, sem aviso.
- O texto do JSON sai com acentuação corrompida.
- O mesmo código de saída está em `conn2flow`, `conn2flow-site`, `lumix` e `transformamp`. `conn2flow-nexus`, `conn2flow-app`, `conn2flow-mkt` e `conn2flow-home` não têm esse hook.
- Não verificado: bloqueio em sessão real, os `.sh` e o contrato de saída dos kits Codex e Gemini.

## Escopo sugerido

1. Bloquear com o contrato oficial de cada cliente e cobrir `git commit -a/-am` e `git -C <pasta> add -A`.
2. Testar o script e provar o bloqueio em uma sessão real, em repositório descartável.
3. Propagar à matriz, aos 8 satélites e aos kits PT/EN.

## Situação após a Onda 8 (23/12/2026)

Itens 1 e 2 feitos na matriz e nos kits PT/EN (`REQ-140` / `BATCH-142`, commit `b3c9e8a`). A prova em sessão real existe só no Claude Code. Falta levar aos 8 satélites (Onda 10) e decidir o registro da trava em Antigravity e Gemini CLI ([REP-039](../reports/REP-039-onda-8-estabilidade-hooks-higiene-catalogo.md), seção 2).

## Situação após a Onda 9 (24/12/2026)

Trava registrada em `.agents/hooks.json` e `.gemini/settings.json`, na matriz e nos kits Gemini (`REQ-145` / `BATCH-147`, commit `f70c369`). Aguarda sessão real e homologação de Otávio ([REP-040](../reports/REP-040-onda-9-higiene-publica-hub-hooks-memoria.md)). Continuam abertos os 8 satélites (Onda 10) e a lacuna do Gemini CLI no Windows, à espera de decisão do Master.

## Situação após a Onda 10 (24/12/2026)

Lacuna do Gemini CLI no Windows corrigida na matriz e nos kits, e `.agents/hooks.json` entregue pelos instaladores Gemini (`REQ-149` / `BATCH-151`, commits `b3d3a1a` e `bda1fc3`). Aguarda sessão real e homologação de Otávio ([REP-041](../reports/REP-041-onda-10-painel-hub-hooks-windows-ci.md)). Continuam abertos os satélites, previstos para a Onda 11, e as fugas restantes em PowerShell listadas no [lote 151](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-151.md).

## Situação após a Onda 12 (25/12/2026)

Trava publicada em `conn2flow-app` e `conn2flow-nexus` (`REQ-158` / [BATCH-160](../implementation/onda-12-rollout-satelites-feat050-kits-en/batch-160.md)). Continuam abertos: sete satélites pulados ([FEAT-053](FEAT-053-alinhar-kits-regras-e-rollout-dos-satelites-pulados.md)), bloqueio em subpasta no Gemini CLI e no Antigravity ([FEAT-052](FEAT-052-robustecer-trava-e-ferramental-de-rollout.md)), prova em sessão real e homologação de Otávio ([REP-043](../reports/REP-043-onda-12-rollout-satelites-feat050-kits-en.md)).

## Situação após a Onda 13 (25/12/2026)

A trava passou a valer quando o hook é executado em subpasta (`REQ-159`). O Claude Code e o Gemini CLI não carregam o hook se forem abertos em subpasta; a orientação é abrir na raiz. Continuam abertos os satélites e a prova em sessão real.

Aguarda homologação de Otávio ([REP-044](../reports/REP-044-onda-13-fechamento-infra-rollout-painel-hub.md)).
