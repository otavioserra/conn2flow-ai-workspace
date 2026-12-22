---
id: "FB-016"
title: "FB-016 — css:audit --url is documented but CssAuditCommand does not forward the option"
status: "READY"
verdict: "PENDING"
date: "2026-12-11"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: "REQ-206"
batch: "BATCH-193"
persona: "executor"
skill: "c2f-tailwind-css-architecture"
kind: "gap"
severity: "medium"
scope: "global"
recurrence: "1"
evidence: "conn2flow/cli/src/Commands/CssAuditCommand.php:90 and :154 build subprocess arguments without url; REQ-206 composition audit used the official css-auditoria.php directly by SSH in Lab."
summary_short: "css:audit --url is documented but CssAuditCommand does not forward the option"
github_issue: ""
promoted_by: "FB-020"
---

# FB-016 — css:audit --url is documented but CssAuditCommand does not forward the option

* **Skill**: `c2f-tailwind-css-architecture` · **Kind**: `gap` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow-site` REQ-206 BATCH-193 (persona `executor`)

## Evidence

conn2flow/cli/src/Commands/CssAuditCommand.php:90 and :154 build subprocess arguments without url; REQ-206 composition audit used the official css-auditoria.php directly by SSH in Lab.

## Proposal

Document the direct official-controller fallback until both local and SSH CLI branches forward --url, and add command argument coverage.
