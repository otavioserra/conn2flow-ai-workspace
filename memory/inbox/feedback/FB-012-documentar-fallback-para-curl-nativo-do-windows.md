---
id: "FB-012"
title: "FB-012 — Documentar fallback para cURL nativo do Windows em HTTP 000/erro 43 e espera por template-load em previews de iframe distribuído"
status: "READY"
verdict: "PENDING"
date: "2026-12-09"
author: "architect"
target_repo: "conn2flow-ai-workspace"
repo: "lumix"
request: "REQ-187"
batch: "BATCH-335"
persona: "architect"
skill: "c2f-project-pipeline-and-tasks"
kind: "gap"
severity: "medium"
scope: "global"
recurrence: "1"
evidence: "lumix/memory/implementation/BATCH-335.md §Rodada 2 e conn2flow-site/memory/implementation/BATCH-187.md §Beta e Dev (cURL do Git Bash retornou HTTP 000 / erro 43 em uploads HTTPS ao Beta/Dev; cURL nativo do Windows concluiu com TLS verificado; captura de preview distribuído exige esperar template-load e estilos computados)"
summary_short: "Documentar fallback para cURL nativo do Windows em HTTP 000/erro 43 e espera por template-load em previews de iframe distribuído"
github_issue: ""
promoted_by: "FB-019"
---

# FB-012 — Documentar fallback para cURL nativo do Windows em HTTP 000/erro 43 e espera por template-load em previews de iframe distribuído

* **Skill**: `c2f-project-pipeline-and-tasks` · **Kind**: `gap` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `lumix` REQ-187 BATCH-335 (persona `architect`)

## Evidence

lumix/memory/implementation/BATCH-335.md §Rodada 2 e conn2flow-site/memory/implementation/BATCH-187.md §Beta e Dev (cURL do Git Bash retornou HTTP 000 / erro 43 em uploads HTTPS ao Beta/Dev; cURL nativo do Windows concluiu com TLS verificado; captura de preview distribuído exige esperar template-load e estilos computados)

## Proposal

Documentar em c2f-project-pipeline-and-tasks e c2f-shell-and-windows-traps: no Windows, quando o cURL do Git Bash falhar com HTTP 000 / erro 43 no upload de deploy, usar o cURL nativo do Windows (System32\curl.exe) com TLS verificado; e em inspeções Playwright de previews distribuídos (iframe duplo), aguardar a resposta template-load e validar estilos computados internos em vez de apenas HTTP 200 da moldura.
