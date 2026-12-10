---
id: "FB-015"
title: "FB-015 — PowerShell SSH remove aspas internas do comando Linux em chamadas nativas"
status: "READY"
verdict: "PENDING"
date: "2026-12-10"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow"
request: "REQ-345"
batch: "BATCH-354"
persona: "executor"
skill: "c2f-shell-and-windows-traps"
kind: "learning"
severity: "low"
scope: "global"
recurrence: "4"
evidence: "REQ-345 BATCH-354: ssh prod com SELECT DATABASE() falhou no parser bash; mesmo comando via payload UTF-8 base64 passou e selecionou transformamp_site."
summary_short: "PowerShell SSH remove aspas internas do comando Linux em chamadas nativas"
github_issue: ""
---

# FB-015 — PowerShell SSH remove aspas internas do comando Linux em chamadas nativas

* **Skill**: `c2f-shell-and-windows-traps` · **Kind**: `learning` · **Severity**: `low` · **Scope**: `global`
* **Origin**: `conn2flow` REQ-345 BATCH-354 (persona `executor`)

## Evidence

REQ-345 BATCH-354: ssh prod com SELECT DATABASE() falhou no parser bash; mesmo comando via payload UTF-8 base64 passou e selecionou transformamp_site.

## Proposal

Documentar transporte de scripts SSH a partir do PowerShell por arquivo protegido ou payload base64, sem interpolar credenciais e com propagacao do exit code.
