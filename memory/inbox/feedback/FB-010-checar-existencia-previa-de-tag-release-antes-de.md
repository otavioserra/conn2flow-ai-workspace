---
id: "FB-010"
title: "FB-010 — Checar existência prévia de tag/release antes de iniciar release e restaurar derivados antes de renovar demo-wasm.allowlist"
status: "READY"
verdict: "PENDING"
date: "2026-12-09"
author: "architect"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow"
request: "REQ-344"
batch: "BATCH-353"
persona: "architect"
skill: "c2f-persona-executor"
kind: "gap"
severity: "medium"
scope: "global"
recurrence: "2"
evidence: "conn2flow/memory/implementation/BATCH-353.md §7 (gestor-v3.1.5 já existia como Latest de 08/12; allowlist do Demo chegou a aprovar asset_version CRLF sujo antes de restaurar derivados)"
summary_short: "Checar existência prévia de tag/release antes de iniciar release e restaurar derivados antes de renovar demo-wasm.allowlist"
github_issue: ""
---

# FB-010 — Checar existência prévia de tag/release antes de iniciar release e restaurar derivados antes de renovar demo-wasm.allowlist

* **Skill**: `c2f-persona-executor` · **Kind**: `gap` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow` REQ-344 BATCH-353 (persona `architect`)

## Evidence

conn2flow/memory/implementation/BATCH-353.md §7 (gestor-v3.1.5 já existia como Latest de 08/12; allowlist do Demo chegou a aprovar asset_version CRLF sujo antes de restaurar derivados)

## Proposal

Adicionar duas guardas curtas em c2f-persona-executor: (1) antes de aceitar o número de tag/release pedido na REQ, checar `git ls-remote --tags origin` / `gh release list`; (2) no laço do allowlist do Demo (`demo-wasm.allowlist`), restaurar derivados sujos à HEAD antes de renovar hashes para só incluir arquivos-fonte do lote.
