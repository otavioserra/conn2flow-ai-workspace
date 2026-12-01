---
id: "FB-009"
title: "FB-009 — Avaliar empiricamente novos recursos do chrome-devtools-mcp v1.11-v1.13 (config allowedUrlPattern/--watchConfig, set_logpoints, script local, paralelo, lighthouse_audit inline)"
status: "TRIAGED"
verdict: "ACCEPT"
date: "2026-12-01"
author: "architect"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-ai-workspace"
request: ""
batch: ""
persona: "architect"
skill: "c2f-agent-visual-inspection"
kind: "proposal"
severity: "medium"
scope: "global"
recurrence: "1"
evidence: "https://developer.chrome.com/blog/new-in-devtools-december-2026 | .gemini/mcp_config.json:9-16 (usa chrome-devtools-mcp@latest) | .gemini/skills/c2f-agent-visual-inspection/SKILL.md:130-142 (ancorada em v1.10.1, regra anti-producao apenas textual)"
summary_short: "Avaliar empiricamente novos recursos do chrome-devtools-mcp v1.11-v1.13 (config allowedUrlPattern/--watchConfig, set_logpoints, script local"
github_issue: ""
triage_reason: "Validado empiricamente em chrome-devtools-mcp 1.14.0 no Windows; aprovado pelo operador humano com ajustes de seguranca (blockedUrlPattern, --filesystemRoot, performanceCrux:false, ^1.14.0 e extracao para subskill)."
triage_reviewer: "curator"
triage_date: "2026-12-01"
---

# FB-009 — Avaliar empiricamente novos recursos do chrome-devtools-mcp v1.11-v1.13 (config allowedUrlPattern/--watchConfig, set_logpoints, script local

* **Skill**: `c2f-agent-visual-inspection` · **Kind**: `proposal` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow-ai-workspace`   (persona `architect`)

## Evidence

https://developer.chrome.com/blog/new-in-devtools-december-2026 | .gemini/mcp_config.json:9-16 (usa chrome-devtools-mcp@latest) | .gemini/skills/c2f-agent-visual-inspection/SKILL.md:130-142 (ancorada em v1.10.1, regra anti-producao apenas textual)

## Proposal

Validar empiricamente no ambiente local quais recursos do chrome-devtools-mcp v1.11-v1.13 funcionam de fato no Windows/workspace: (1) arquivo de configuracao com auto-discovery + --watchConfig + allowedUrlPattern/blockedUrlPattern como trava tecnica contra producao; (2) set_logpoints sem sujar git diff; (3) avaliacao de script diretamente de arquivo local (ex: memory/validation/); (4) execucao paralela entre paginas + wait_for somente texto visivel + screencast nativo; (5) lighthouse_audit com falhas/nos DOM inline e ignoreCache. Checar Skill Budget em .gemini/skills/index.md (avaliar extracao para subskill/) e retornar parecer ao Arquiteto.
