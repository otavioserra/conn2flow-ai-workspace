# SDD Agents — Multi-Agent Configuration for OpenAI Codex & Antigravity

## MDD persona selection

Only the human is Chief Engineer. At any time, including mid-conversation, follow the human's latest explicit role selection, regardless of client, model or previous persona. Read the corresponding SKILL.md in the local kit or in `.gemini/skills/` and preserve the batch, pending work and approval boundaries. Role mentions and quoted prompts do not switch roles.

- “Assume the Master Architect persona” (Arquiteto Master) activates `c2f-persona-architect` for scope, decisions and acceptance criteria.
- “Assume the Execution Architect persona” (Arquiteto de Execução) activates `c2f-persona-execution-architect` for the technical plan, delegation and integration.
- “Assume the Implementer persona” or “Assume the Executor persona” (Implementador or Executor) activates `c2f-persona-executor` for implementation, tests and evidence.
- Reviewer, Curator and Optimizer activate `c2f-persona-reviewer`, `c2f-persona-curator` and `c2f-persona-optimizer` respectively.

Also accept the Portuguese phrases (“assuma a persona ...”, “assuma o persona ...”) and variations in case and accents. If no persona has been set yet, use the task and the MDD context to identify the role. When in doubt between planning and executing, confirm the intent before changing files.

## 👥 Dual-Agent Roles

### 🏛️ Architect (Macro-Orchestrator)
- **Responsibility**: Translate human needs and briefings into normative specifications (`memory/SPEC.md`), decision records (`memory/decisions/`) and formal requests (`memory/human-requests/req-XXX.md`).
- **Rule**: Never commits or pushes code directly to the core or modules.

### ⚙️ Executor (Micro-Operator)
- **Responsibility**: Implement code, compile resources, run tests and record evidence in the batch at `memory/implementation/batch-YYY.md` and in `memory/validation/VALIDATION-CHECKLIST.md`.
- **Rule**: Reads the briefing in `memory/human-requests/CURRENT.md` before starting any change and updates the Live Todo List (`[ ]` ➔ `[x]`).

### 👨‍💻 Human-in-the-Loop (You)
- **Responsibility**: Direct the Architect and review code diffs before final consolidation.

---

## 📦 Skills Configuration (50 Official Skills)

All **50 skills** of the framework are available in `.claude/skills/` and `.gemini/skills/` (mirrored to the other clients) and follow the open progressive disclosure standard (`SKILL.md`):

### 1. Canonical MDD Personas (6 Skills):
- `c2f-persona-architect`: Master Architect (macro governance, living documentation, backlog and restriction on direct editing).
- `c2f-persona-execution-architect`: Execution Architect (technical planning and coordination).
- `c2f-persona-executor`: Tactical Micro-Executor (Live Todo List `[ ]` ➔ `[x]`, official compilation and compliance with contracts).
- `c2f-persona-reviewer`: Technical Reviewer / Quality Auditor (findings-first inspection of `git diff`, CSRF, `variables.json`).
- `c2f-persona-curator`: Curator of learnings and skills (local project scope with `memory/learnings/` and local skills).
- `c2f-persona-optimizer`: Long-term catalog optimizer (*Skill Budget*, merging redundancies and extraction to `subskills/`).

### 2. Core, Module and Infrastructure Skills (34 Skills):
- `c2f-ai-features`
- `c2f-agent-visual-inspection`
- `c2f-database-operations`
- `c2f-database-testing`
- `c2f-dev-scripts`
- `c2f-docker-environment`
- `c2f-documentation`
- `c2f-documentation-governance`
- `c2f-environment-configuration`
- `c2f-gd-image-safety`
- `c2f-gestor-functions`
- `c2f-global-variables`
- `c2f-hooks-system`
- `c2f-html-css-pages-and-components`
- `c2f-interface-v2-architecture`
- `c2f-javascript-ajax`
- `c2f-json-resources-sync`
- `c2f-modelo-templates`
- `c2f-module-crud-scaffolding`
- `c2f-module-visual-assets`
- `c2f-multilingual-system`
- `c2f-mysql-utf8-emoji-encoding`
- `c2f-payment-gateways`
- `c2f-plugin-architecture`
- `c2f-preview-modals-system`
- `c2f-project-pipeline-and-tasks`
- `c2f-projects-system`
- `c2f-resources-system`
- `c2f-shell-and-windows-traps`
- `c2f-system-tasks`
- `c2f-tailwind-css-architecture`
- `c2f-tailwind-module-migration`
- `c2f-variables-system`
- `c2f-widget-development`

### 3. MDD Governance and Workflow Skills (10 Skills):
- `c2f-mdd-indexing-and-handoffs`
- `mdd-workflow`
- `start-mdd-slice`
- `continue-mdd-batch`
- `raise-spec-change`
- `review-current-batch`
- `project-validation`
- `mdd-memory-gardening`
- `c2f-multilingual-skills-governance`: governance of skill translations and SHA-256 hash pairing.
- `c2f-infra-health-check`: persistent infrastructure state (REQ-103).

---

## ⚡ Zero-Prompt Initialization Protocol (Auto-Boot)

When the user opens a chat and sends short commands (e.g. `"start"`, `"go"`, `"run"`, `"status"`, or in Portuguese `"começa aí"`, `"chefe"`, `"inicia"`, `"bora"`, `"executa"`):
1. **Automatic Identification**: The agent immediately assumes the context of the `conn2flow-ai-workspace` repository at `%USERPROFILE%\OneDrive\Documentos\GIT\conn2flow-ai-workspace`.
2. **Mandatory Reading of `CURRENT.md`**: The agent opens `memory/human-requests/CURRENT.md` to inspect the active request pointer (`req-XXX.md`), the corresponding batch and the autonomy mode (`supervisionado`, `autonomo_monitorado` or `autonomo_headless`).
3. Apply the MDD persona selection defined at the beginning of this document.
4. **Automatic MCP Integration**: Uses the MCP Hub (`conn2flow-hub`) for CLI operations (`c2f_run_command`), dispatch (`dispatch_task`) and completion receipts (`report_completion`).

---

## 🛡️ Inviolable Governance Rules

1. **Absolute Prohibition of `git add -A` and `git add .`**: Commits must ALWAYS list specific files (`git add <specific-paths>`).
2. **Prohibition of Synchronization by Manual Copy**: NEVER copy files manually (`cp`, `copy`, `Copy-Item`) to test/mirror folders (`dev-environment/data/sites/`). Always use `./c2f manager:update-all` (system) or `./c2f project:deploy <id>` (project).
3. **Exclusively Sequential Execution**: Batch compilation commands (`manager:update-all`, `project:update-all`, `css:rebuild`, `resources:sync`) must run one at a time in the foreground with unbuffered logs.
4. **Runtime Source of Truth**: The runtime serves HTML and CSS exclusively from the SQL database. `resources/` is the authoring seed.
5. **Mandatory Version Bump**: When changing JS scripts or static styles, increment the version in the resource's `<id>.json` metadata.
6. **Goal Mode (`/goal`)**: Use `/goal` in the prompt for uninterrupted execution of complex slices in Monitored Autonomous mode until all acceptance criteria in `VALIDATION-CHECKLIST.md` are met.
7. **Repository Identification in Handoffs and Prompts**: Always state the project identifier and the absolute path of the target repository root (e.g. `conn2flow-ai-workspace` at `%USERPROFILE%\OneDrive\Documentos\GIT\conn2flow-ai-workspace`) in messages that trigger other agents.
8. **Boost Mode (`/boost`)**: Use `/boost` in the prompt for tasks that require deep analytical reasoning, multi-step planning, multiple perspectives and rigorous cross-validation.
9. **Per-Project Configuration in `.gemini/config.json`**: The `.gemini/config.json` file is the canonical per-project configuration point in Antigravity v2.16+. Settings, skills, MCP servers and discovery live in `.gemini/`. `.agents/hooks.json` is the official path for Antigravity hooks: do not remove it in cleanups.

## REQ-077 — Pipeline, worktrees and preservation (DEC-136)

- Project: `./c2f project:deploy <id>` is the default (95% of cases). Core: `./c2f manager:update-all` (with `--skip-css` in Category A). `./c2f project:update-all <id>` is forbidden in the pure project routine; allowed when the batch changes Core and needs to sync/validate it in the Lab of a project with `local: true` (mixed Core + project batch, or Core-only batch validated against a project's Lab, with `--skip-css` in Category A).
- On a Core version with REQ-314, check `--help`. Use `--target=<projectID>` to select a destination from `environment.json` and `--transport=auto|ssh|docker|api` to select the channel. Order in `auto`: configured SSH (HestiaCP / VM / WSL) → Docker (legacy/optional, configured and `conn2flow-app` running) → remote API with URL and token (`/_api/system/update`) → local build (also available with `--build-only`). When both target and transport are implicit, an unavailable channel ends the pipeline after the local build. Use `--build-only` to compile assets, resources and Tailwind without resolving a target or synchronizing the runtime.
- Before deploying, check `git branch --show-current` and `git status --short` at the source; do not publish someone else's or unfinished work. Check the destination and its authorization. Category B (skills/documentation/tests/memory): local checks only, no deploy. Sequential, foreground execution, logs and locks remain mandatory.
- Worktrees for convenience are forbidden. Create one only under proven multi-agent concurrency in the same repository; when in doubt, ask the human first. Record the original root, temporary path and concurrency in the request and batch. On completion/approval, audit unique work, integration into main and junctions, then run `git worktree remove <path>` and `git worktree prune`. Never use force to destroy unintegrated work; preserve it and report blockers.
- DEC-136: keep by default; nothing is removed (file, `status='D'`, `DELETE`) without explicit confirmation from the human operator. A removal becomes a pending conflict; use `--confirmar-retirada` only when the operator asks for it. An incomplete source does not authorize removal.

## REQ-103 — Thematic folders and evidence

Agents may freely create thematic folders under `memory/` and domain subfolders. Each new folder needs an `index.md` or `README.md` explaining its purpose and an entry in the Thematic Folder Catalog in `memory/index.md`; regenerate with `mdd index`.
The Rule of 10 Active Files applies recursively to every canonical and thematic folder. Archive only eligible approved excess, preserving pending work: `archive/original/` stores the full original and `archive/compacted/` its summary, with deterministic link repair. Use `ai:archive-memory` v2 (Core REQ-341); confirm support in `--help`. Earlier Core versions cannot prove recursive dual retention.
`memory/raw/active/` holds scratchpads, logs, dumps and heavy evidence; record only observations and shareable decision summaries, never private reasoning or secrets. At batch closure/acceptance, preserve conclusions in `memory/raw/archive/compacted/` and a recoverable original in `memory/raw/archive/original/` before cleaning authorized binaries/temporary files (DEC-136). Without removal authorization, preserve and report.
`memory/validation/` contains only lightweight Markdown checklists, objective results and opinions, within ten batches. Screenshots and dumps belong in `raw/active/`. This does not authorize pruning healthy execution memory.

- A legacy project that still keeps the `sdd` folder (pending MDD migration): run the installer with `--migrate-sdd` (`-MigrateSdd`); until then, no agent operates on the legacy memory. Never keep both memories active, and never rename or overwrite the existing one without a human request (DEC-136); do not create `sdd` in a new project.
