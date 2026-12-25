# MDD Governance and Inviolable Operating Rules

## 1. Normative Source of Truth
- The numbered files in `memory/` (`SPEC.md`, `0X-*.md`) and the decision records in `memory/decisions/` are the single, sovereign source of truth.
- `memory/human-requests/` is the intake area. Before changing any file, check `memory/human-requests/CURRENT.md` to validate the authorized request and batch.
- A legacy project that still keeps the `sdd` folder (pending MDD migration): run the installer with `--migrate-sdd` (`-MigrateSdd`); until then, no agent operates on the legacy memory. Never keep both memories active, and never rename or overwrite the existing one without a human request (DEC-136); do not create `sdd` in a new project.

## 2. Absolute Prohibition of `git add -A` and `git add .`
- Commits must ALWAYS list specific paths explicitly (`git add <path1> <path2>`).
- Never include accidental files, caches, `.env` or changes from other branches.

## 3. Strict Prohibition of Manual Copy to Test Environments
- NEVER copy files manually (`cp`, `copy`, `Copy-Item`) to test folders or mirrors (`dev-environment/data/sites/`).
- Always use the official pipeline: `./c2f manager:update-all` (system) or `./c2f project:deploy <id>` (projects).

## 4. Exclusively Sequential Execution
- Batch compilation commands (`manager:update-all`, `project:update-all`, `css:rebuild`, `resources:sync`) must run one at a time in the foreground with unbuffered logs, without suppressing PHP warnings.

## 5. Eliminating the Post-Deploy Hybrid State
- Changes to HTML/classes/CSS/compilation sources require the matching derived CSS. Backend work without those changes does not require a Tailwind rebuild; documentation/skills/tests/memory use local checks only, without deploy. Respect the applicable pipeline and the flags that are actually supported.
- `manager:update-all` and `project:update-all` (the latter only when the batch changes Core and needs a project's Lab) already regenerate the derived CSS (`css:rebuild`) as a step of their own, except with `--skip-css`. `project:deploy` does not call `css:rebuild`: `update-resource-data.sh` compiles Tailwind per resource before packaging. Do not run `css:rebuild` routinely after these commands; use it to repair the derived CSS of a specific project, type or resource (`--project`, `--tipo`, `--id`).

## 6. Engineering Memory Management
- Respect the canonical memory limits: pruning is forbidden below 50 KB / 200 lines, a warning applies at that level, the mandatory ceiling is 75 KB / 300 lines, and the post-pruning target is ~25 KB with the 20 to 25 most recent tasks.
- Never modify `03-memory-engineering-chief.md` without explicit authorization from the human user.

## REQ-077 — Pipeline, worktrees and preservation (DEC-136)

- Project: `./c2f project:deploy <id>` is the default (95% of cases). Core: `./c2f manager:update-all` (with `--skip-css` in Category A). `./c2f project:update-all <id>` is forbidden in the pure project routine; allowed when the batch changes Core and needs to sync/validate it in the Lab of a project with `local: true` (mixed Core + project batch, or Core-only batch validated against a project's Lab, with `--skip-css` in Category A).
- Before deploying, check `git branch --show-current` and `git status --short` at the source; do not publish someone else's or unfinished work. Check the destination and its authorization. Category B (skills/documentation/tests/memory): local checks only, no deploy. Sequential, foreground execution, logs and locks remain mandatory.
- Worktrees for convenience are forbidden. Create one only under proven multi-agent concurrency in the same repository; when in doubt, ask the human first. Record the original root, temporary path and concurrency in the request and batch. On completion/approval, audit unique work, integration into main and junctions, then run `git worktree remove <path>` and `git worktree prune`. Never use force to destroy unintegrated work; preserve it and report blockers.
- DEC-136: keep by default; nothing is removed (file, `status='D'`, `DELETE`) without explicit confirmation from the human operator. A removal becomes a pending conflict; use `--confirmar-retirada` only when the operator asks for it. An incomplete source does not authorize removal.
