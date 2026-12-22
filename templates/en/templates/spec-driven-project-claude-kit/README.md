# Spec-Driven Project Claude Kit

This kit is a starting point for repositories that use `memory/` (MDD, with SDD as the conceptual foundation) as the normative source of truth and want to operate that workflow in Claude Code.

## What the kit includes

- `CLAUDE.md`: always-on SDD workflow rules.
- `.claude/settings.json`: shared Claude Code configuration.
- `.claude/rules/sdd.md`: path-specific rule for artifacts under `memory/`.
- `.claude/skills/*/SKILL.md`: reusable slash commands and SDD runbooks.
- `.claude/agents/*.md`: lightweight subagents for coordination, implementation, and review.

## Installation

1. From the root of `conn2flow-ai-workspace`, run `scripts/install-spec-driven-claude-kit.ps1 -TargetRepoPath <repo>` on Windows or `scripts/install-spec-driven-claude-kit.sh <repo>` in Bash.
2. If you prefer a manual setup, copy `CLAUDE.md` and `.claude/` to the target repository root.
3. The installer creates `memory/` from the MDD boilerplate when the target has no memory; see the section below about `--dry-run`, `--migrate-sdd`, and exit codes.
4. Validate the load in Claude Code with `/memory`, `/skills`, `/agents`, `/hooks`, and `/status`.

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
