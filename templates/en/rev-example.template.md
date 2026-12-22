---
id: "REV-XXX"
title: "Technical review of BATCH-YYY"
status: "awaiting-review"
date: "YYYY-MM-DD"
author: "reviewer"
target_repo: "PROJECT-ID"
summary_short: "Technical findings and delivery evidence awaiting human homologation."
summary_medium: "Describe scope and verified results.\nRecord limits without inventing approval."
---

# REV-XXX — BATCH-YYY / REQ-XXX

Project: PROJECT-ID. Absolute root: ABSOLUTE-ROOT. Topology: triade. Autonomy: AUTONOMY.

## 1. Executive delivery summary

Describe the problem, resulting behavior and scope.

## 2. Security, variables and regression audit

List findings by severity with file/line and evidence; assess CSRF and variables.json when applicable.

## 3. Technical evidence and executed tests

Record actual commands, environment, results and links to batch/checklist/receipt. Name untested paths.

### 3.1 Independent financial review (batch that touches money)

Fill in before any commit; otherwise write "not applicable" with the reason. Reviewer: _____ (not the implementer).

| Case | Simulated input | Expected | Observed | Test executed |
| --- | --- | --- | --- | --- |
| Webhook replay | | | | |
| Per-installation isolation | | | | |
| Renewal × upgrade | | | | |
| Cancellation | | | | |
| Coupon: consumption and refund | | | | |
| Currency and rounding | | | | |

A text-only test, a renewal that switches the plan or a cancelled coupon still applied requires RECOMMEND-REVISION. No real payments.

## 4. Reviewer recommendation

Select RECOMMEND-APPROVAL or RECOMMEND-REVISION with evidence and outstanding work.

## 5. Human homologation signature

- [ ] Homologated by: _____
- Date: _____
- Notes: _____
