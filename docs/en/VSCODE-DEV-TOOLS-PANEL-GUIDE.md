---
verified_at: fb46fe7
verified_in: BATCH-094
sources:
  - ../../memory/backlog/ARCH-018-autonomous-skills-evolution-personas-and-learnings.md
  - ../../vscode-extension/src/providers/mddHubManager.ts
  - ../../vscode-extension/package.json
  - ../../vscode-extension/src/providers/conn2flowTreeProvider.ts
  - ../../vscode-extension/src/providers/sddScopeManager.ts
  - ../../vscode-extension/src/providers/projectConflictsManager.ts
  - ../../vscode-extension/src/providers/commandRunner.ts
  - ../../vscode-extension/src/providers/hubTaskWatcher.ts
  - ../../vscode-extension/src/providers/releaseManager.ts
---


# Conn2Flow Tools panel

[Português](../pt-br/GUIA-PAINEL-DEV-TOOLS-VSCODE.md) · [Documentation index](README.md)

## Version and delivery state

The [manifest](../../vscode-extension/package.json) states the version. Install the locally packaged VSIX and open **MDD Hub & Skills Control** from the Conn2Flow activity bar.

## How to use

1. Install a built VSIX and open the repository in VS Code. Select the intended repository scope and target project in Main Controls.
2. Choose language, topology and autonomy. Open CURRENT, its approved request, SPEC and validation before starting work.
3. Use Copy Executor Prompt or Start Claude Code (/goal) for the approved slice; follow task output, checks and receipts. Prepare Architect Review opens the handoff and Source Control, without committing or pushing.

Command execution depends on Workspace Trust where required. Missing repository context or an unconfigured project target must be resolved before contextual operations.

## Panel tree

| Section | Contents |
| --- | --- |
| Main Controls | Repository scope, target, language, topology, autonomy, HubTaskWatcher |
| MDD & Planning | Agent bridge, CURRENT, SPEC, checks, requests, batches, backlog, decisions, handoffs and gardening |
| Core & Releases | Core pipelines and guarded release preparation/execution |
| Projects & Test Environment | Project targeting, updates, scaffolding and delivery conflicts |
| Environment & Diagnostics | Docker, logs, CSS and skill synchronization |
| Documentation & Settings | Guides and configuration |

The tree uses progressive disclosure and persists expansion state. Native tooltips explain purpose and impact. Main Controls starts expanded; other sections start collapsed.

## Repository scope, language and autonomy

The panel reads and writes only `memory/`, in the root of the selected scope. If the root only has `sdd/`, it points to the migration (`--migrate-sdd`); if it has neither, it points to **Initialize MDD in this Project**. In both cases nothing is read from `sdd/` or created. A missing document does not silently fall back to another repository's governance. Documents support preview, source or side-by-side display. Backlog navigation reads BACKLOG-INDEX and reports index/file drift; promotion prepares context rather than authorizing execution.

conn2flow.language supports auto, pt-BR and en. Runtime labels update immediately; palette labels may need Reload Window. The panel supports solo/dual/triad topology and supervised/monitored/headless workflow selection. These differ from the Python MDD Hub evolution modes.

## Delivery conflicts

Select a configured project and open its delivery conflicts. With more than one possible Core, or with a project list from another Core, the panel refuses before querying anything. The panel lists the CLI's conflict records, opens the live/received diff when both files exist, and offers only actions returned by the CLI: sobrescrever, manter or mesclar.

When mesclar is available, open and edit the merged file, save it, confirm continuation and choose whether to apply to the live delivery or local test environment (--local). Removed-file conflicts can show only the live file; database-record conflicts can proceed without files. If no action is available, the panel warns and does not invent a resolution. Invalid CLI JSON, missing files and CLI failures are surfaced to the user.

## Cloning missing repositories

**Clone Missing Repositories** requires a trusted workspace and Git on PATH. It runs Git directly, without a terminal, shows progress in a notification and can be cancelled. At the end, the panel lists what was cloned, what was not and why. An existing destination is never changed, and an interrupted clone leaves no partial repository behind. Git does not ask for a password in the terminal: private repositories depend on the credential manager. If Git prints nothing for 5 minutes, the clone is stopped.

## Core commands

Core commands, releases and delivery conflicts call PHP directly, with `cli/c2f.php` and separate arguments, without a shell. The active terminal does not matter: PowerShell, Git Bash, cmd or none. PHP must be on PATH, as `.exe` or `.com` on Windows. For Core commands and releases, the panel also puts Git Bash first on PATH, because the Core scripts use `bash` and `ssh`.

The panel refuses to start and explains why when:

| Situation | What to do |
| --- | --- |
| More than one Core could be used | Open only the `conn2flow` folder you want in the window. The open folder wins over neighbours |
| The Core with `cli/c2f.php` was not found | Open the `conn2flow` folder or keep it next to the project |
| The project was read from the `environment.json` of another Core | Keep only one Core and its projects in the window |
| PHP is not on PATH | Install PHP or fix PATH, then restart VS Code |
| The project identifier is invalid | Use letters, numbers, `.`, `_`, `-`, `:` and `=`, without spaces and without a leading `-` |
| The workspace is not trusted | Trust the workspace. Only read-only commands work without it |
| Another exclusive command is running | Wait for it to finish |

**Sync Files** (`project:sync-files`) overwrites files at the destination, which can be a folder on this computer or an SSH server. Before starting, the panel shows the source, the destination, whether the server is marked as local and what will change. The command only starts with the checkbox ticked and the **Run** button. Cancelling or closing the form runs nothing. If the destination is missing or invalid in `environment.json`, or changes while the form is open, the panel refuses.

Deploy also asks for confirmation, with the target and the command. Updating the project and syncing the Core do not: check the target project first. Ctrl+C in the task terminal interrupts a running command, and the panel reports the failure. Changes made up to that point are not undone.

**Validate Skills** (`ai:sync`) checks the skills and their contracts in the kits of the `conn2flow` folder and prints a table. Despite the command name, it does not change files.

## Tasks, watcher and releases

Dedicated tasks run with an explicit directory and succeed only at exit code 0. Exclusive operations are guarded against concurrent execution. Remote/destructive actions show a review form; project actions require a valid target and the applicable trust check.

HubTaskWatcher observes tasks/*.json and completions/*.json and displays dispatch/receipt state; it does not execute queued work or scrape documentation. Core release preparation stores a draft, verifies GitHub permission and preflight conditions, and only then enables the separate execution phase. With more than one possible Core, the permission check, preparation and execution are refused before Git or GitHub is queried. Execution only accepts a draft prepared in the same Core, and the final confirmation shows its folder. A draft saved by an earlier panel version must be prepared again. Tag and commit messages reach the Core CLI intact, but on Windows it still replaces double quotes, `%` and `!` with spaces before creating the tag and the commit. The panel refuses a message that is empty, has more than one line, contains control characters or starts with `-`, because the selected mode would be lost.

## MDD Hub & Skills Control

1. Install MDD Client. Set `conn2flow.mddExecutable` to its absolute executable path if VS Code cannot find `mdd` on PATH.
2. Build `mcp-hub/` with `npm ci` and `npm run build` from that directory. The view starts the TypeScript `conn2flow-hub` from the matrix checkout and manages it alongside the MDD Client daemon.
3. Expand **Servers** to see status and use **Start**, **Stop** or **Restart**. Expand **Skill Feedback** to open inbox entries, optionally include GitHub Issues and triage eligible entries with a reason.

Feedback operations call the Client CLI. The [CLI and MCP guide](QUICKSTART-CLI-AND-MCP.md) covers connector setup and the [packaging guide](VSCODE-MARKETPLACE-PUBLISHING-GUIDE.md) covers the local VSIX.
