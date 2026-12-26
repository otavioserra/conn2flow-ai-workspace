# Conn2Flow AI Workspace changelog

## 1.3.0 — 2026-12-26

VS Code extension. This version has no GitHub release yet; the [README](README.md) explains how to build the package.

- New read-only **MDD Kanban Board** with the backlog, requests and batches of the open MDD projects in six columns. It filters by project, text and alerts, opens the document of each card and copies a prompt that matches its stage.
- The [extension changelog](vscode-extension/CHANGELOG.md) lists the details.

## 1.2.7 — 2026-12-26

VS Code extension. This version has no GitHub release yet; the [README](README.md) explains how to build the package.

- Clearing the PHP log and the project actions of `.c2f/actions.json` also run only once per confirmation.
- Project actions accept `"impact"`: `"read"`, `"remote"` or `"destructive"`. Only `"read"` actions can be repeated with "Rerun Task". Without the field, an action counts as destructive.
- The [extension changelog](vscode-extension/CHANGELOG.md) lists the other changes and the known limits.

## Workspace tools — 2026-12-25

- The Brazilian Portuguese private project kits for Claude and Copilot now include all 50 canonical skills. Nine were missing, among them the Architect and Executor personas.
- The English private project kits still lack four skills: `c2f-ai-features`, `c2f-multilingual-skills-governance`, `c2f-persona-curator` and `c2f-persona-optimizer`.
- The READMEs and guides now cite the current extension version and skill total. `node scripts/docs/public-facts.cjs --write` updates these numbers from their sources and leaves doubtful ones for review.
- Continuous integration now fails when a guide cites another extension version or skill total, when a kit loses a skill, or when a Portuguese kit differs from the source skills.
- The command guard now also blocks `$x=git add -A`, `git add ., b` and `git add @(".")` in PowerShell.
- The `.ps1` installers now work when started from PowerShell 7.
- The installer check now fails when a protected kit does not register the command guard.
- `mdd` and the Python MDD Hub now write the inbox index under the same lock and try again when Windows denies access. They detect an incomplete read and repeat it, so notes are not dropped.
- Skills, kits, scripts and MCP settings no longer contain local paths with a user name. `scripts/tests/check-public-paths.cjs` has no exceptions left and accepts a clean repository when you give it the name of your own user folder.
- `mdd doctor` now saves a repair command with relative paths. Run it from the project root.
- `conn2flow-hub` finds the Core next to this workspace. Set `C2F_CORE_ROOT` to use another folder.

## 1.2.6 — 2026-12-24

VS Code extension. This version has no GitHub release yet; the [README](README.md) explains how to build the package.

- The panel now works with the Core that requires `--confirmar-remoto` for remote targets. It adds the flag only after you accept the confirmation form, and only to that run.
- An accepted command runs only once. "Rerun Task" or restoring the window no longer repeats it.
- The [extension changelog](vscode-extension/CHANGELOG.md) lists the other changes.

## 1.2.5 — 2026-12-23

VS Code extension. This version has no GitHub release yet; the [README](README.md) explains how to build the package.

- These panel commands now show the source and destination and start only after you tick a confirmation box: project and Core updates, file and Core sync to a project, CSS rebuild, skill distribution and the manual remote skill sync. Other commands that write, such as resource sync, still start without this form. Deploy already asked and now also shows the source and the site address.
- Servers that are not marked as local in `environment.json` get a remote target warning. The panel refuses to start when the destination is unknown or changes while the form is open.
- The [extension changelog](vscode-extension/CHANGELOG.md) lists the other changes, such as MDD scope, repository cloning and release messages.

Workspace tools

- Notes written in the inbox index while `mdd` or the Python MDD Hub updates it are much less likely to be lost. If another program empties the index, both tools wait up to about two seconds for its text to return.
- `mdd` and the Python MDD Hub no longer read or write project files through Windows junctions on Python 3.11, and the receipts index handles unusual file names.
- `conn2flow-hub` has a local channel for agents to warn each other before a Git operation. It is off by default.
- Current documents no longer show local paths with a user name, and `scripts/tests/check-public-paths.cjs` checks for new ones. Some skills, templates and configuration files still have them.
- Continuous integration now also tests `conn2flow-hub`, the VS Code extension, the repository checks and the action catalog on Ubuntu and Windows. The Python tests already ran on both systems, and one failure no longer cancels the others.
- The catalog in `tools/devtools-catalog` now describes the actions of extension 1.2.5, including which ones ask for confirmation.

## 1.2.4 — 2026-11-24

- Added mdd sync --remote and the mdd update alias, with a shallow shared cache and seed hashes for preserving local skill changes.
- Added periodic remote skill sync and a manual GitHub sync command to the VS Code MDD Hub.
- Added an optional weekly GitHub workflow through mdd bootstrap --with-ci-sync.

## 1.2.3 — 2026-11-24

- Updated the VS Code Marketplace overview, localized subtitles, and search keywords for framework-agnostic MDD and native Conn2Flow tools.
- Documented how to preserve line endings when editing files with Git Bash or Windows Python and added a bilingual skill evaluation.
- Added an isolated satellite skill rollout command with dry runs, scoped commits, and remote verification.

## 1.2.0 — 2026-11-24

- Added the **MDD Hub & Skills Control** view with status, Start, Stop and Restart for the MDD Client daemon and the TypeScript `conn2flow-hub`.
- Lists and triages `FB-XXX` skill feedback through the MDD Client CLI, with optional GitHub Issues.
- Uses MDD labels and prefers `memory/`, with a fallback to legacy `sdd/` projects.
- Completed [ARCH-018](memory/backlog/archive/original/ARCH-018-autonomous-skills-evolution-personas-and-learnings.md) with five canonical personas, a 48-skill index, `subskills/`, repository learnings, federated feedback with recurrence-based quarantine, Skill Budget and `mdd eval`.
- Updated the [English and Brazilian Portuguese guides](docs/README.md) for the available Client, MCP servers and local VS Code release.

See the [extension changelog](vscode-extension/CHANGELOG.md) for the VS Code package.
