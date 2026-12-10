---
id: "FB-014"
title: "FB-014 — Authorization negative tests require a valid CSRF token to isolate the rejection cause"
status: "TRIAGED"
verdict: "QUARANTINE"
date: "2026-12-10"
author: "curator"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: "REQ-103"
batch: "BATCH-165"
persona: "curator"
skill: "project-validation"
kind: "learning"
severity: "medium"
scope: "global"
recurrence: "1"
evidence: "conn2flow-site/memory/learnings/LRN-003-delegacao-e-painel-premium.md; BATCH-165; Core checks CSRF before module dispatch"
summary_short: "Authorization negative tests require a valid CSRF token to isolate the rejection cause"
github_issue: ""
triage_reason: "LRN-003 and Core CSRF-first dispatch support the test design trap. Single batch BATCH-165, medium severity; keep in quarantine until recurrence. No private host data enters the generic proposal."
triage_reviewer: "curator"
triage_date: "2026-12-10"
---

# FB-014 — Authorization negative tests require a valid CSRF token to isolate the rejection cause

* **Skill**: `project-validation` · **Kind**: `learning` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow-site` REQ-103 BATCH-165 (persona `curator`)

## Evidence

conn2flow-site/memory/learnings/LRN-003-delegacao-e-painel-premium.md; BATCH-165; Core checks CSRF before module dispatch

## Proposal

Require valid CSRF and an otherwise valid fixture when testing module permission denial.
