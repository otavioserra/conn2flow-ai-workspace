---
id: "FB-017"
title: "FB-017 — Inherited sync_resources tables need project seed files without repeating their table contracts"
status: "QUARANTINE"
verdict: "QUARANTINE"
date: "2026-12-11"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: "REQ-206"
batch: "BATCH-193"
persona: "executor"
skill: "c2f-resources-system"
kind: "learning"
severity: "medium"
scope: "global"
recurrence: "1"
evidence: "Core atualizacao-dados-recursos.php:988 rebinds inherited table contracts to project resources. REQ-206 repeated modulos and usuarios_perfis_modulos in project_tables_config: 198 module rows for 99 keys. Removing duplicate contracts restores 99 unique keys."
summary_short: "Inherited sync_resources tables need project seed files without repeating their table contracts"
github_issue: ""
---

# FB-017 — Inherited sync_resources tables need project seed files without repeating their table contracts

* **Skill**: `c2f-resources-system` · **Kind**: `learning` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow-site` REQ-206 BATCH-193 (persona `executor`)

## Evidence

Core atualizacao-dados-recursos.php:988 rebinds inherited table contracts to project resources. REQ-206 repeated modulos and usuarios_perfis_modulos in project_tables_config: 198 module rows for 99 keys. Removing duplicate contracts restores 99 unique keys.

## Proposal

Before declaring project_tables_config for an existing Core table, inspect inherited sync_resources and metadata_file. Seed that metadata file directly when its contract already exists; do not repeat the configuration.
