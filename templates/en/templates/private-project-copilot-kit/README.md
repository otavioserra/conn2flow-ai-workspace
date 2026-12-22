# Private Project Copilot Kit

This kit is a starting point for private Conn2Flow-based projects.

## What the kit includes

- `.github/copilot-instructions.md`: always-on rules for the private repository.
- `.github/instructions/php-gestor.instructions.md`: specific conventions for gestor PHP files.
- `.github/instructions/project-sdd.instructions.md`: rules for local workstreams that already use SDD inside `project/`.
- `.github/agents/*.agent.md`: lightweight agents for coordination, implementation, and review.
- `.github/prompts/*.prompt.md`: quick entry points for kickoff and continuation.
- `.github/skills/*/SKILL.md`: reusable runbooks for scope decisions, gestor module integration, local validation, and local SDD.
- `docs/*.md`: operational documentation for the human workflow with the agent.

## Recommended additional documentation

- `docs/workflow-completo.md`: main flow for kickoff, continuation, and review.
- `docs/copilot-casos-de-uso-operacionais.md`: map of when to use prompt, agent, skill, hook, handoff, and subagent.
- `docs/gestor-modulos-integracao-pratica.md`: guide to avoid structurally incomplete gestor modules.

## Additional kit skills

- `gestor-module-integration`: protects gestor modules against incomplete bootstrap, JSON, dispatch, or AJAX wiring.
- `project-sdd-context`: helps operate batches, reviews, and validation in local workstreams inside `project/`.

## Recommended flow

1. Install this kit with `scripts/install-private-project-copilot-kit.ps1 -TargetRepoPath <repo>` or `scripts/install-private-project-copilot-kit.sh <repo>` from the root of `conn2flow-ai-workspace`.
2. If you prefer a manual setup, copy `.github` (including `.github/hooks/scripts/`) and `docs` to the private repository root.
3. Adjust names, paths, and examples for the real project.
4. Validate the load in Chat Diagnostics.
5. Start new requests with `/private-project-kickoff`, resume with `/continue-private-work`, and review with `/review-private-work`.

## Project memory and installation

- `memory/` is the only operational memory of the project. SDD remains the conceptual foundation of MDD, not a second installation target.
- Target without memory: the installer creates only `memory/` from the MDD boilerplate of the chosen language (`--language`) and checks `memory/human-requests/CURRENT.md` and the sample request `req-000.md`. It never creates the legacy `sdd` folder.
- Target that already has `memory/`: it is preserved as is, even empty or partial, with a warning if `README.md` or `human-requests/CURRENT.md` is missing.
- Target with the legacy `sdd` folder (alone or next to `memory/`): without authorization the installer prints the plan and exits with code 3, writing nothing. Use `--dry-run` (PowerShell: `-DryRun`) to see the plan without writing and `--migrate-sdd` (PowerShell: `-MigrateSdd`) to authorize incorporating it into `memory/` and retiring the root `sdd` folder, only after SHA-256 proof (DEC-136).
- `--force` (PowerShell: `-Force`) applies to kit files only. It never decides a memory conflict, never overwrites `memory/`, and never authorizes retiring the legacy folder.

| Code | Meaning |
| --- | --- |
| 0 | Success (or `--dry-run` with a viable plan) |
| 1 | Usage or argument error |
| 2 | Unsafe target: `memory` or `sdd` is a file, symbolic link or junction, path escaping the root, `.mdd-migration` occupied by a file, `.mdd-migration/.lock` present (another migration in progress or an orphan lock), path above the 260-character limit of Windows PowerShell 5.1 (use a short path or `pwsh`) |
| 3 | Legacy `sdd` folder without `--migrate-sdd`: plan printed, nothing written |
| 4 | Conflict (content, name case, identifier, incompatible `CURRENT.md`): nothing written; move or rename one side and run again |
| 5 | Failure during migration: target restored from the recovery copy |

Recovery: each migration writes `.mdd-migration/<YYYYMMDDTHHMMSSZ>/` at the target root, with a copy of the `sdd` folder, `memory-before/`, TSV manifests with SHA-256, and the `state` file. If a run is interrupted (`state` other than `completed` or `restored`), the next run restores the target from it, marks the old stamp as `restored`, and then continues normally under a new stamp. Re-running the installation after success does not change the memory. Orphan lock: if the installer exits with 2 naming `.mdd-migration/.lock`, check that no installer is running, remove `.mdd-migration/.lock`, and run again (the lock stores the PID and time of its creator). In the Shell installers `.mdd-migration/.lock` is a folder with an `owner` file inside, and in PowerShell it is a file: remove it recursively (`rm -r .mdd-migration/.lock` or `Remove-Item -Recurse .mdd-migration/.lock`). The PID written by Git Bash is the MSYS one and may not show up in Task Manager. Keep `.mdd-migration/` until you have checked the result; removing it is a human decision. Adding `.mdd-migration/` to the project `.gitignore` is recommended.
## Optional agent prefix

If you want project-named agents, use the installer with the optional prefix.

- PowerShell: `scripts/install-private-project-copilot-kit.ps1 -TargetRepoPath <repo> -AgentPrefix transformamp`
- Bash: `scripts/install-private-project-copilot-kit.sh <repo> --agent-prefix transformamp`

This automatically renames the agents and updates internal references from `private-project-*` to `<prefix>-*`.