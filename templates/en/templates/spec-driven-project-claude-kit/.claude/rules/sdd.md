# Spec-Driven Development Project

- Treat `memory/README.md` and the numbered documents in `memory/` as the normative source of truth.
- Before editing code or the numbered documents, read `memory/README.md`, `memory/process/00-START-HERE.md`, `memory/process/01-WORKFLOW.md`, `memory/implementation/BATCH-INDEX.md`, the current batch, `memory/validation/VALIDATION-CHECKLIST.md`, and `memory/decisions/DECISION-LOG.md`.
- Treat `memory/human-requests/` solely as human intake. If a request is provided as a Markdown path or folder, read that material first and classify it into the correct MDD artifact.
- **Engineering Memories**: At the start of each session, mandatorily read `memory/03-memory-engineering-chief.md` and `memory/04-memory-engineering-execution.md` to align context before making any changes.
- **Execution Memory Maintenance**: At the end of each task, update `memory/04-memory-engineering-execution.md` with new findings, resolved bugs, and environment quirks. Never modify `memory/03-memory-engineering-chief.md` without explicit human instruction.
- Classify the request early: change request, batch implementation, review, or validation.
- Do not rewrite the numbered documents in `memory/` for minor review feedback.
- Edit the numbered documents in `memory/` only when requirements, contracts, acceptance criteria, or approved decisions actually change.
- Keep work in small batches with explicit validation targets.
- A project that only has the legacy `sdd` folder (pending MDD migration): stop and ask for authorization to migrate; check it first with `--dry-run` (`-DryRun`) and only then run the installer with `--migrate-sdd` (`-MigrateSdd`). Until then, no agent reads or writes the legacy memory. Never keep both memories active, and never rename or overwrite the existing one without a human request (DEC-136); do not create `sdd` in a new project.

## MANDATORY Skills by Workflow Milestone

Explicitly invoke the corresponding skill BEFORE editing code or closing batches:
- **Task Start**: `/start-mdd-slice` (new intake), `/continue-mdd-batch` (resume batch), `mdd-workflow` (workflow alignment).
- **During Implementation**: invoke relevant Core Skills (`c2f-*`) for the stack being touched (database, variables, resources, layout, etc.).
- **Closing & Validation**: `project-validation` (testing strategy), `/review-current-batch` (findings-first review), `mdd-memory-gardening` (memory pruning).
- **Normative Changes**: `/raise-spec-change` (if contracts/requirements change).

## Context Optimization and Archiving

- Keep `memory/decisions/DECISION-LOG.md`, `memory/implementation/BATCH-INDEX.md`, and `memory/validation/VALIDATION-CHECKLIST.md` at a maximum of 10 active items.
- Keep `memory/human-requests/` lean, preserving at most 10 active requests outside of `archive/`.
- Move older history to the corresponding `archive/` subfolder: `memory/decisions/archive/`, `memory/human-requests/archive/`, `memory/implementation/archive/`, or `memory/validation/archive/`.
- In the main files, replace archived history with clean Markdown summary tables linking directly to the archived files.
- When loading initial context, prioritize active files and load archived files only when referenced by the active batch or requirement.

## Backlog Intake Gate

- `memory/backlog/` is an incubator draft space managed by the User and the Architect AI.
- The Executor may read items for context, but is strictly prohibited from implementing them or editing code directly from backlog files.
- An item becomes executable only after explicit human promotion to `memory/human-requests/req-XXX.md`, updating `CURRENT.md`, and associating it with an active batch.

## Pipeline and preservation (REQ-077 / DEC-136)

- Project: `./c2f project:deploy <id>` is the default (95% of cases). Core: `./c2f manager:update-all` (with `--skip-css` in Category A). `./c2f project:update-all <id>` is forbidden in the pure project routine; allowed when the batch changes Core and needs to sync/validate it in the Lab of a project with `local: true` (mixed Core + project batch, or Core-only batch validated against a project's Lab, with `--skip-css` in Category A).
- DEC-136: keep by default; nothing is removed (file, `status='D'`, `DELETE`) without explicit confirmation from the human operator.
