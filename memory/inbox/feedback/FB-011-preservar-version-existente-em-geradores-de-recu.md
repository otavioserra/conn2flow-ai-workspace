---
id: "FB-011"
title: "FB-011 — Preservar version existente em geradores de recursos e documentar pull read-only de páginas editadas no painel"
status: "QUARANTINE"
verdict: "QUARANTINE"
date: "2026-12-09"
author: "architect"
target_repo: "conn2flow-ai-workspace"
repo: "lumix"
request: "REQ-187"
batch: "BATCH-335"
persona: "architect"
skill: "c2f-resources-system"
kind: "gap"
severity: "medium"
scope: "global"
recurrence: "1"
evidence: "lumix/memory/implementation/BATCH-335.md §1.1 e §1.4 (news/build.py regrediu home-preview de 1.1 para 1.0; pull read-only de páginas com user_modified=1 em forcar_atualizacao)"
summary_short: "Preservar version existente em geradores de recursos e documentar pull read-only de páginas editadas no painel"
github_issue: ""
---

# FB-011 — Preservar version existente em geradores de recursos e documentar pull read-only de páginas editadas no painel

* **Skill**: `c2f-resources-system` · **Kind**: `gap` · **Severity**: `medium` · **Scope**: `global`
* **Origin**: `lumix` REQ-187 BATCH-335 (persona `architect`)

## Evidence

lumix/memory/implementation/BATCH-335.md §1.1 e §1.4 (news/build.py regrediu home-preview de 1.1 para 1.0; pull read-only de páginas com user_modified=1 em forcar_atualizacao)

## Proposal

Adicionar em c2f-resources-system: (1) geradores de recursos devem sempre preservar version existente quando a entrada já existe (só usar default 1.0 em entrada nova); (2) receita curta de pull read-only de páginas editadas pelo painel (mariadb -N -B --raw, alerta sobre forcar_atualizacao em páginas com user_modified=1 e checagem de @@[[).
