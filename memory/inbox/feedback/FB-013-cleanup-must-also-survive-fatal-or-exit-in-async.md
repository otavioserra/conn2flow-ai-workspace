---
id: "FB-013"
title: "FB-013 — Cleanup must also survive fatal or exit in asynchronous runners"
status: "TRIAGED"
verdict: "QUARANTINE"
date: "2026-12-10"
author: "curator"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: "REQ-103"
batch: "BATCH-164"
persona: "curator"
skill: "c2f-system-tasks"
kind: "learning"
severity: "medium"
scope: "global"
recurrence: "1"
evidence: "conn2flow-site/gestor/modulos/host-manager/includes/orchestrator-distributed-runner.php:139; LRN-002 / BATCH-164"
summary_short: "Cleanup must also survive fatal or exit in asynchronous runners"
github_issue: ""
triage_reason: "Evidence verified at runner line 139; one originating batch BATCH-164, medium severity. Universal candidate; project rollback and host details remain local. No duplicate addition pending recurrence and skeptical review."
triage_reviewer: "curator"
triage_date: "2026-12-10"
---

# FB-013 — Cleanup must also survive fatal or exit in asynchronous runners

* **Skill**: `c2f-system-tasks` · **Kind**: `learning` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow-site` REQ-103 BATCH-164 (persona `curator`)

## Evidence

conn2flow-site/gestor/modulos/host-manager/includes/orchestrator-distributed-runner.php:139; LRN-002 / BATCH-164

## Proposal

Review reusable shutdown cleanup guidance; retain project-specific rollback policy locally.
