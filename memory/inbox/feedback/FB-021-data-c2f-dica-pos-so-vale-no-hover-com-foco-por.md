---
id: "FB-021"
title: "FB-021 — data-c2f-dica-pos só vale no :hover; com foco por teclado (:focus-visible) a dica sempre sobe e é cortada no topo de iframe/contêiner."
status: "QUARANTINE"
verdict: "QUARANTINE"
date: "2026-12-13"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: "REQ-240"
batch: "BATCH-228"
persona: "executor"
skill: "c2f-interface-v2-architecture"
kind: "gap"
severity: "low"
scope: "global"
recurrence: "1"
evidence: "conn2flow/gestor/assets/interface/controles.css:335-341 (posições só em :hover::after); medido em /analytics-manager/pipeline/ no iframe distribuído (conn2flow-site BATCH-228 §1.5)"
summary_short: "data-c2f-dica-pos só vale no :hover; com foco por teclado (:focus-visible) a dica sempre sobe e é cortada no topo de iframe/contêiner."
github_issue: ""
---

# FB-021 — data-c2f-dica-pos só vale no :hover; com foco por teclado (:focus-visible) a dica sempre sobe e é cortada no topo de iframe/contêiner.

* **Skill**: `c2f-interface-v2-architecture` · **Kind**: `gap` · **Severity**: `low` · **Scope**: `global`
* **Origin**: `conn2flow-site` REQ-240 BATCH-228 (persona `executor`)

## Evidence

conn2flow/gestor/assets/interface/controles.css:335-341 (posições só em :hover::after); medido em /analytics-manager/pipeline/ no iframe distribuído (conn2flow-site BATCH-228 §1.5)

## Proposal

Aplicar as mesmas regras de posição em :focus-visible::after no controles.css e citar na skill.
