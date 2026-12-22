---
name: 'Spec-Driven SDD'
description: 'Use when editing SDD, reviews, batches, decisions, validation, or change requests in SDD repositories.'
applyTo: 'memory/**/*.md'
---

- Numbered SDD files are the normative source of truth.
- Treat `memory/human-requests/` only as non-normative human intake; any consolidation should go to `change-requests/`, `reviews/`, `implementation/`, `validation/`, `decisions/`, or approved numbered SDD files.
- Use `memory/change-requests/` for requirement changes, `memory/reviews/` for round feedback, `memory/implementation/` for batches, `memory/validation/` for evidence, and `memory/decisions/` for rationale.
- Do not rewrite numbered SDD files for review comments that do not change the requirement.
- At the start of every session, read `memory/03-memory-engineering-chief.md` and `memory/04-memory-engineering-execution.md` to align context.
- At the end of every task, update `memory/04-memory-engineering-execution.md` with learnings, resolved bugs, and environment quirks. Never modify `memory/03-memory-engineering-chief.md` without explicit instruction from the human user.

## Context Optimization and Archive Governance

- Keep `memory/decisions/DECISION-LOG.md`, `memory/implementation/BATCH-INDEX.md`, and `memory/validation/VALIDATION-CHECKLIST.md` limited to at most 10 current or active items.
- Keep `memory/human-requests/` lean as well, preserving at most 10 current or recent requests outside `archive/`.
- Move older history into the matching `archive/` subfolder: `memory/decisions/archive/`, `memory/human-requests/archive/`, `memory/implementation/archive/`, or `memory/validation/archive/`.
- In the main files, replace archived history with concise Markdown summary tables containing 1 row per item and a direct link to the file in `archive/`.
- When loading initial context, prioritize the main files and open items in `archive/` only when the active batch, active request, or a traceability link requires it.
