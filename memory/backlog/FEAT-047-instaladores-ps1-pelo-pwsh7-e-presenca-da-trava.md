---
id: "FEAT-047"
title: "Instaladores .ps1 abertos pelo PowerShell 7 e conferência da presença da trava"
status: "APPROVED"
date: "2026-12-24"
author: "execution-architect"
target_repo: "conn2flow-ai-workspace"
summary_short: "O instalador .ps1 pode falhar quando aberto pelo pwsh 7, e o verificador não acusa a falta da trava PreToolUse inteira."
---

# FEAT-047 · Instaladores `.ps1` pelo PowerShell 7 e presença da trava

Origem: Onda 10, [BATCH-152](../implementation/onda-10-painel-hub-hooks-windows-ci/batch-152.md) (REQ-150). Rascunho para o Arquiteto Master; não autoriza execução.

## Problema

1. **Instalador.** Quando o `pwsh` 7 abre o `powershell.exe` 5.1, este herda o `PSModulePath` do 7 e pode não achar `Get-FileHash`, usado em `scripts/lib/mdd-memory.ps1` (`Get-MddHash`). O instalador sai com 2. Na revisão, 28 de 56 casos da matriz falharam assim. A REQ-150 corrigiu só o verificador, que retira a variável antes de abrir o instalador.
2. **Verificador.** `scripts/tests/check-installers-memory.cjs` confere se o arquivo citado por um hook existe. Se o registro `PreToolUse` inteiro sumir de um kit, ele aprova.

## Escopo sugerido

1. Calcular o SHA-256 pelo .NET, sem depender de `Get-FileHash`, ou corrigir o `PSModulePath` no próprio instalador.
2. Declarar quais kits devem ter a trava e reprovar quando o registro faltar.

## Aceite

- [x] Instalação dos 7 kits a partir do `pwsh` 7, sem a proteção do verificador.
- [x] Retirar o `PreToolUse` de um kit reprova o verificador.

## Situação após a Onda 11 (25/12/2026)

Critérios atendidos (`REQ-151` / [BATCH-153](../implementation/onda-11-trava-fonte-unica-inbox-sanitizacao/batch-153.md), commit `701b150`). O segundo vale para os 4 kits que instalam a trava; os dois do Copilot e o do Cursor não a têm. Aguarda homologação de Otávio ([REP-042](../reports/REP-042-onda-11-trava-fonte-unica-inbox-sanitizacao.md)).
