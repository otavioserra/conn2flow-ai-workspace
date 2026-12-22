# Spec-Driven Project Copilot Kit

This kit is a starting point for repositories that use `memory/` (MDD, with SDD as the conceptual foundation) as the normative source of truth.

## Expected prerequisites in the target repo

- `memory/README.md`
- numbered SDD files with requirements and contracts
- `memory/human-requests/` for non-normative human intake
- `memory/process/`
- `memory/change-requests/`
- `memory/reviews/`
- `memory/implementation/`
- `memory/validation/`
- `memory/decisions/`

## What the kit includes

- `.github/copilot-instructions.md`: always-on rules for SDD-anchored work.
- `.github/instructions/*.instructions.md`: rules for SDD, Python source, and tests.
- `.github/agents/*.agent.md`: coordination, batch implementation, and review.
- `.github/prompts/*.prompt.md`: kickoff, continuation, review, and change request entry points.
- `.github/skills/*/SKILL.md`: SDD workflow and local validation.
- `.github/hooks/*.json` and `.github/hooks/scripts/*`: lightweight session-start reminder.

## Installation

1. From the root of `conn2flow-ai-workspace`, run `scripts/install-spec-driven-copilot-kit.ps1 -TargetRepoPath <repo>` or `scripts/install-spec-driven-copilot-kit.sh <repo>`.
2. If you prefer a manual setup, copy `.github` and `.github/hooks/scripts` to the target repository root.
3. The installer automatically binds the generic prompts to `mdd-coordinator` and `mdd-reviewer`; if you copy manually, adjust that binding in the prompts.
4. Adjust agent names, validation commands, and project-specific paths.
5. If the repo already has a specialized SDD setup, do not reapply this generic kit with force; update the specialized files directly.
6. Validate the load in Chat Diagnostics.

## Human intake

Use `memory/human-requests/` for human briefs, loose requests, round drafts, and input Markdown files.

Rules:

- `memory/human-requests/` is not normative.
- approved requirements should still flow into `memory/change-requests/`, `memory/reviews/`, `memory/implementation/`, `memory/validation/`, and `memory/decisions/`.
- numbered SDD files remain the normative source of truth.
- when the user passes only the `memory/human-requests/` folder, the workflow should choose `CURRENT.md`, then `README.md`, then the most recent `.md` file.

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
