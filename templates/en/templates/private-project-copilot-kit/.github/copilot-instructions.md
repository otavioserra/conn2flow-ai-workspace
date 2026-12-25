# Main private project instructions

- Treat the private repository as the project layer that overlays the open core in `conn2flow`.
- Before changing anything in the system, first check whether the change can live only in the private repository.
- When a file exists in both the private project and the core, prioritize reading and editing the private file.
- If a file does not yet exist in the private layer and the feature is project-specific, create the file in the private repository instead of editing the core.
- Edit `conn2flow` only when the fix or feature is generic, reusable, and useful to all projects.
- When touching `gestor` code, preserve existing Conn2Flow patterns and avoid broad refactors without need.
- For structural gestor module creation or refactor, load the skill [gestor-module-integration](./skills/gestor-module-integration/SKILL.md).
- When using examples or snippets from `gestor`, `db`, `javascript/ajax`, or `models`, confirm syntax and field correspondence; avoid copying snippet mistakes into the final code.
- For multi-step tasks, prefer coordinating the work with specialized agents, prompts, and skills instead of concentrating everything into a single long prompt.
- When the request falls under `project/<workstream>/` and that workstream already has `00-START-HERE.md`, `01-WORKFLOW.md`, batches, and a validation checklist, treat it as local SDD for that scope and use the skill [project-sdd-context](./skills/project-sdd-context/SKILL.md).
- When `project/<workstream>/human-requests/` exists, treat that folder only as non-normative human intake. If the request comes as a Markdown file or as the folder itself, read that material first and then classify the request into the correct SDD artifact.
- For environment tasks, local validation, Docker, JWT tokens, Phinx, and logs, load the skill [local-validation](./skills/local-validation/SKILL.md).
- To decide correctly between the private repository and `conn2flow`, use the skill [private-project-context](./skills/private-project-context/SKILL.md).
- Also consult [workflow-completo.md](../docs/workflow-completo.md), [copilot-casos-de-uso-operacionais.md](../docs/copilot-casos-de-uso-operacionais.md), [continuidade-e-interrupcoes.md](../docs/continuidade-e-interrupcoes.md), and [gestor-modulos-integracao-pratica.md](../docs/gestor-modulos-integracao-pratica.md).
- The hook [private-project-session-start.json](./hooks/private-project-session-start.json) injects a short scope reminder at session start; keep that hook small and audible.

## Backlog Intake Gate

- Repository memory: `memory/` (MDD) when it exists. A legacy project that still keeps the `sdd` folder (pending MDD migration): run the installer with `--migrate-sdd` (`-MigrateSdd`); until then, no agent operates on the legacy memory. Never keep both memories active, and never rename or overwrite the existing one without a human request (DEC-136); do not create `sdd` in a new project.
- `memory/backlog/` is a read-only draft incubator managed by the User and AI Architect.
- Executors may inspect items, but cannot implement them, open an executable batch, or change code directly from them.
- Even a `READY` item requires human promotion to `memory/human-requests/`, an updated `CURRENT.md`, and an assigned batch.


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
