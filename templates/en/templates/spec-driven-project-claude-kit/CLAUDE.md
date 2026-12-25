# Spec-Driven Development Project

## MDD persona selection

Only the human is Chief Engineer. Follow the human's latest explicit role selection at any time, regardless of model or client. Read the corresponding local SKILL.md and preserve pending work and approval boundaries. Role mentions and quoted prompts do not switch roles.

- Master Architect (Arquiteto Master) uses `c2f-persona-architect` for scope and acceptance criteria.
- Execution Architect (Arquiteto de Execução) uses `c2f-persona-execution-architect` for technical planning and delegation.
- Implementer or Executor (Implementador or Executor) uses `c2f-persona-executor` for implementation and validation.
- Reviewer, Curator and Optimizer use `c2f-persona-reviewer`, `c2f-persona-curator` and `c2f-persona-optimizer` respectively.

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


## 📋 Transparency Protocol & Live Todo List

- Upon starting any request or batch, immediately render the full task list (`Todo List`) with checkboxes `[ ]`.
- After each relevant step or command finishes, update and re-display the list marking `[x]` on completed steps and highlighting the current step (`⏳ [IN PROGRESS]`).
- Never execute long sequences of actions without updating visual progress for the user.

## 🛡️ 3-Tier AI Autonomy Spectrum

1. **Tier 1: SUPERVISED (Mandatory Default / Human-in-the-Loop)**:
   - The agent implements code and runs tests, but **DOES NOT commit, push, or deploy automatically**.
   - The human developer reviews and approves diffs in the chat/IDE before merging.

2. **Tier 2: MONITORED AUTONOMOUS (Live Autopilot / Glass-Box in Chat)**:
   - Activated when the request specifies `mode: monitored_autonomous` (or `autonomo_monitorado`) or the user explicitly authorizes live execution.
   - The agent executes the entire pipeline with a **Live Todo List (`[ ]` ➔ `[x]`) visible and updated in real time**:
     * Branch creation (`feat/req-XXX`); worktree only under proven concurrency, per REQ-077.
     * Code implementation and resource compilation (`c2f resources:sync`).
     * Automated unit test suite execution (`c2f db:test`).
     * **DEPLOY EXCLUSIVELY TO LOCAL TEST ENVIRONMENT** (`./c2f project:deploy <id>` for the project; `c2f manager:update-all` only for the Core; or local Docker).
     * ⛔ **STRICT SAFETY RULE: NEVER PERFORM AUTOMATED DEPLOYS TO PRODUCTION OR REMOTE SERVERS.**
     * Semantic commit and push to the working branch.
     * Final executive report with validation evidence.

3. **Tier 3: HEADLESS AUTONOMOUS (Silent Background / Black-Box)**:
   - Activated when the request specifies `mode: headless_autonomous` (or `autonomo_headless`).
   - The agent executes the entire pipeline in isolated background processes via MCP Hub / Git Worktrees, delivering a completion notification and final report upon completion.

## 🔒 Mandatory Multi-Agent Concurrency Rules

1. **Strict Prohibition of `git add -A` and `git commit -a`**:
   - The agent MUST execute `git add <path-1> <path-2>` strictly listing the files touched in its approved batch, preventing commits from capturing concurrent code or uncommitted changes from other agents.
2. **Atomic Numbering Check for `req-XXX.md`**:
   - The agent must re-read `memory/human-requests/` immediately before creating request files to prevent number collision and accidental overwrites.

## REQ-077 — Pipeline, worktrees, and preservation (DEC-136)

- Project: `./c2f project:deploy <id>` is the default (95% of cases). Core: `./c2f manager:update-all` (with `--skip-css` in Category A). `./c2f project:update-all <id>` is forbidden in the pure project routine; allowed when the batch changes Core and needs to sync/validate it in the Lab of a project with `local: true` (mixed Core + project batch, or Core-only batch validated against a project's Lab, with `--skip-css` in Category A).
- Before deploying, check `git branch --show-current` and `git status --short` at the source; do not publish someone else's or unfinished work. Check the destination and its authorization. Category B (skills/documentation/tests/memory): local checks only, no deploy. Sequential, foreground execution, logs, and locks remain mandatory.
- Worktrees for convenience are forbidden. Create one only under proven multi-agent concurrency in the same repository; when in doubt, ask the human first. Record the original root, temporary path, and concurrency in the request and batch. On completion/approval, audit unique work, integration into main, and junctions, then run `git worktree remove <path>` and `git worktree prune`. Never use force to destroy unintegrated work; preserve it and report blockers.
- DEC-136: keep by default; nothing is removed (file, `status='D'`, `DELETE`) without explicit confirmation from the human operator. A removal becomes a pending conflict; use `--confirmar-retirada` only when the operator asks for it. An incomplete source does not authorize removal.
