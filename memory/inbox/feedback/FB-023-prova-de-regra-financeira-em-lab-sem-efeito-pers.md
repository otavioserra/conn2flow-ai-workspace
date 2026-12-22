---
id: "FB-023"
title: "FB-023 — Prova de regra financeira em Lab sem efeito persistente: sonda em transação com SAVEPOINT por cenário e ROLLBACK, conferindo @@in_transaction e checksums; conexão auxiliar de GET_LOCK precisa"
status: "QUARANTINE"
verdict: "QUARANTINE"
date: "2026-12-18"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: ""
batch: ""
persona: "executor"
skill: "c2f-database-testing"
kind: "gap"
severity: "low"
scope: "global"
recurrence: "1"
evidence: "conn2flow-site tests/fixtures/req274-lab-mariadb.php; memory/implementation/BATCH-262.md Rodada 7; erro 'MySQL server has gone away' na conexão auxiliar com @@global.wait_timeout=10"
summary_short: "Prova de regra financeira em Lab sem efeito persistente: sonda em transação com SAVEPOINT por cenário e ROLLBACK, conferindo @@in_transactio"
github_issue: ""
---

# FB-023 — Prova de regra financeira em Lab sem efeito persistente: sonda em transação com SAVEPOINT por cenário e ROLLBACK, conferindo @@in_transactio

* **Skill**: `c2f-database-testing` · **Kind**: `gap` · **Severity**: `low` · **Scope**: `global`
* **Origin**: `conn2flow-site`   (persona `executor`)

## Evidence

conn2flow-site tests/fixtures/req274-lab-mariadb.php; memory/implementation/BATCH-262.md Rodada 7; erro 'MySQL server has gone away' na conexão auxiliar com @@global.wait_timeout=10

## Proposal

_No proposal supplied._
