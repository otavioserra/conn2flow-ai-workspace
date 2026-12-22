---
id: "FB-022"
title: "FB-022 — project:deploy a partir de worktree de Site regenera centenas de derivados alheios ao lote (precompiled.css, PaginasData*, schema-metadata); a skill não diz se versionar ou restaurar"
status: "READY"
verdict: "PENDING"
date: "2026-12-16"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow"
request: ""
batch: ""
persona: "executor"
skill: "c2f-project-pipeline-and-tasks"
kind: "gap"
severity: "medium"
scope: "global"
recurrence: "3"
evidence: "conn2flow-site BATCH-254: 363 arquivos, 3104+/3104- após ./c2f project:deploy conn2flow-site-req266-lab; restaurados com git checkout após salvar patch"
summary_short: "project:deploy a partir de worktree de Site regenera centenas de derivados alheios ao lote (precompiled.css, PaginasData*, schema-metadata);"
github_issue: ""
---

# FB-022 — project:deploy a partir de worktree de Site regenera centenas de derivados alheios ao lote (precompiled.css, PaginasData*, schema-metadata);

* **Skill**: `c2f-project-pipeline-and-tasks` · **Kind**: `gap` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `conn2flow`   (persona `executor`)

## Evidence

conn2flow-site BATCH-254: 363 arquivos, 3104+/3104- após ./c2f project:deploy conn2flow-site-req266-lab; restaurados com git checkout após salvar patch

## Proposal

_No proposal supplied._
