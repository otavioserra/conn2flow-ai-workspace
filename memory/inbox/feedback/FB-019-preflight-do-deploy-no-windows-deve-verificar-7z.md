---
id: "FB-019"
title: "FB-019 — Preflight do deploy no Windows deve verificar 7z no PATH do Git Bash antes de compilar"
status: "READY"
verdict: "PENDING"
date: "2026-12-11"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: "REQ-212"
batch: "BATCH-199"
persona: "executor"
skill: "c2f-project-pipeline-and-tasks"
kind: "gap"
severity: "medium"
scope: "global"
recurrence: "2"
evidence: "conn2flow-site memory/raw/active/req212-deploy-central.log para no empacotamento; Git Bash type -a 7z retornou not found; C:/Program Files/7-Zip/7z.exe criou pacote 75 MiB com exit 0; PATH de processo resolveu no retry"
summary_short: "Preflight do deploy no Windows deve verificar 7z no PATH do Git Bash antes de compilar"
github_issue: ""
---

# FB-019 — Preflight do deploy no Windows deve verificar 7z no PATH do Git Bash antes de compilar

* **Skill**: `c2f-project-pipeline-and-tasks` · **Kind**: `gap` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow-site` REQ-212 BATCH-199 (persona `executor`)

## Evidence

conn2flow-site memory/raw/active/req212-deploy-central.log para no empacotamento; Git Bash type -a 7z retornou not found; C:/Program Files/7-Zip/7z.exe criou pacote 75 MiB com exit 0; PATH de processo resolveu no retry

## Proposal

Documentar checagem de 7z e diagnostico da saida do empacotador quando deploy encerra sem mensagem; nao ocultar stderr de falha.
