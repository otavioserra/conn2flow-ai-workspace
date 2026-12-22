---
id: "BATCH-TEMPLATE"
title: "Batch template"
status: "template"
date: ""
author: "architect"
target_repo: "PROJECT-ID"
summary_short: "Template for new batches; copy it as batch-YYY.md and never record it as an executed batch."
summary_medium: "Per-repository composition, preflight, checkpoint per block and financial acceptance.\nReplace id, status, date and fields before use."
request: "REQ-XXX"
category: ""
topology: ""
autonomy: ""
branch: ""
---

# BATCH-YYY: Batch template

A template, not an executed batch. Copy it to `batch-YYY.md` and fill it in. `BATCH-000` in `BATCH-INDEX.md` is the real bootstrap.

Request: REQ-XXX. Project, absolute root, branch, topology and autonomy: fill in.

## Composition and preflight

| Repository | Items | Above 8? | Block | Owner per file |
| --- | --- | --- | --- | --- |
| | | | | |

- Reference of 6 to 8 items per repository, with no minimum; above eight, a warning and a split or the Master Architect's justification.
- Splits applied: disputed file, contract, cross dependency, financial risk (own block even below the limit).
- Preflight `mdd req preflight <req> --path <root>` (one `--root NAME=PATH` per cited repository; repeat on the promoted backlog items): command, exit code and findings. Exit 2 blocks even with `--warn-only`.

## Checkpoint per block

| Block | Checks | Result | Fixes | Repeated checks |
| --- | --- | --- | --- | --- |
| | | | | |

## Financial acceptance (if the block touches money)

- Behavioral tests (simulated input → expected → observed) covering the applicable cases of `c2f-payment-gateways` §9.
- Independent financial review before the commit: reviewer, verdict and link to the review form.

## Evidence and pending work

- Commands and results:
- Pending work:
