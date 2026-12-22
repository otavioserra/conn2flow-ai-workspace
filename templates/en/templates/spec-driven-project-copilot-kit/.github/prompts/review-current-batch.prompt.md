---
name: review-current-batch
description: Reviews the current batch of an SDD repository with focus on SDD drift, batch drift, bugs, and validation.
agent: mdd-reviewer
argument-hint: 'Optionally cite files, a suspected risk, or a .md file in memory/human-requests/.'
---

Review the most recent change in the current batch.

If the additional context points to `memory/human-requests/`, use that file only as non-normative briefing about the human expectation for the round.

Additional context:

${input:context:No additional context}