---
id: "FB-018"
title: "FB-018 — Chaves de idempotencia precisam de namespace por instalacao quando tenants compartilham conta do gateway"
status: "READY"
verdict: "PENDING"
date: "2026-12-11"
author: "executor"
target_repo: "conn2flow-ai-workspace"
repo: "conn2flow-site"
request: "REQ-212"
batch: "BATCH-199"
persona: "executor"
skill: "c2f-payment-gateways"
kind: "gap"
severity: "high"
scope: "global"
recurrence: "1"
evidence: "conn2flow-site memory/implementation/BATCH-199.md Rodada 3: fixtures iguais no Central/Distribuido receberam o mesmo `<payment-id-prefix>`; teste real apos correcao e tests/Unit/PHP/SubscriptionsIdempotencyReq212Test.php comprovam isolamento"
summary_short: "Chaves de idempotencia precisam de namespace por instalacao quando tenants compartilham conta do gateway"
github_issue: ""
---

# FB-018 — Chaves de idempotencia precisam de namespace por instalacao quando tenants compartilham conta do gateway

* **Skill**: `c2f-payment-gateways` · **Kind**: `gap` · **Severity**: `high` · **Scope**: `global`
* **Origin**: `conn2flow-site` REQ-212 BATCH-199 (persona `executor`)

## Evidence

conn2flow-site memory/implementation/BATCH-199.md Rodada 3: fixtures iguais no Central/Distribuido receberam o mesmo `<payment-id-prefix>`; teste real apos correcao e tests/Unit/PHP/SubscriptionsIdempotencyReq212Test.php comprovam isolamento

## Proposal

Incluir identificador canonico da instalacao e conta/gateway na chave e exigir teste com dois tenants usando mesmo pedido, moeda e conta sandbox.
