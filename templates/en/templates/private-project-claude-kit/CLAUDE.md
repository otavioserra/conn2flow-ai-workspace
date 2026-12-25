# Conn2Flow Private Project

- Treat this private repository as the project layer that overlays the open core in `conn2flow`.
- Before changing anything in the system, first check whether the change can live only in the private repository.
- When a file exists in both private and core layers, prioritize reading and editing the private file.
- If a file does not yet exist in the private layer and the feature is project-specific, create it in the private repository instead of editing the core.
- Edit `conn2flow` only when the fix or feature is generic, reusable, and useful to other projects.
- When touching `gestor` code, preserve Conn2Flow patterns and avoid broad refactors without need.
- When using examples or snippets from `gestor`, `db`, `javascript/ajax`, or `models`, confirm syntax and field correspondence; avoid copying a structural snippet mistake into the final code.
- If the request is anchored in `project/<workstream>/` and that workstream has `00-START-HERE.md`, `01-WORKFLOW.md`, batches, and a validation checklist, treat it as local SDD.
- Treat `project/<workstream>/human-requests/` only as non-normative human intake; read that material first and then classify the request into the correct SDD artifact.

## Main skills

- Use `/private-project-kickoff` for a new request or when the split between private and core is still unclear.
- Use `/continue-private-work` when the task is already in progress and there is new operational delta.
- Use `/review-private-work` for findings-first review.

## Automatic skills

- `private-project-context`: decide between the private repository, `conn2flow`, or a split.
- `project-sdd-context`: operate local workstreams inside `project/` that already use SDD.
- `gestor-module-integration`: avoid structurally incomplete gestor modules.
- `local-validation`: use when the task requires Docker, logs, JWT, Phinx, DB, or environment work.
- `local-tests`: use when the task requires local tests in the Conn2Flow ecosystem after implementing modules, pages, or features.

## Human docs

- `docs/claude-workflow-projeto-privado.md`
- `docs/claude-casos-de-uso-operacionais.md`
- `docs/claude-continuidade-e-interrupcoes.md`
- `docs/claude-hooks-e-skills.md`

## Final rule

- Use `CLAUDE.md` for always-on rules, `.claude/rules/` for path-based rules, `.claude/skills/` for workflows and on-demand runbooks, `.claude/agents/` for specialized subagents, and `.claude/settings.json` for language, permissions, and small hooks.

## Backlog Intake Gate

- Repository memory: `memory/` (MDD) when it exists. A legacy project that still keeps the `sdd` folder (pending MDD migration): run the installer with `--migrate-sdd` (`-MigrateSdd`); until then, no agent operates on the legacy memory. Never keep both memories active, and never rename or overwrite the existing one without a human request (DEC-136); do not create `sdd` in a new project.
- `memory/backlog/` is a draft incubator managed by the User and AI Architect.
- Executors may read items for context, but must never implement them, open an execution batch, or change code directly from them.
- An item, including `READY`, becomes executable only after explicit human promotion to `memory/human-requests/req-XXX.md`, a `CURRENT.md` update, and batch assignment.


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
