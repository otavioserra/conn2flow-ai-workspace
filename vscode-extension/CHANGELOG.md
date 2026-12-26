# Conn2Flow Tools changelog

## 1.3.0 — 2026-12-26

- New **MDD Kanban Board**, opened from **MDD Hub & Skills Control** or from the Command Palette. It shows the backlog, requests and batches of the open MDD projects in six columns: Discovery, Ready, Approved, In progress, Review and homologation, and Done. Each card has its ID, title, original status and alerts.
- Filter the board by project, by text or by alerts. "Only with governance alerts" keeps the four alerts about homologation. The other option also includes informational alerts, such as external links that were not checked.
- Selecting a card opens its document. **Copy Prompt** copies a prompt with the persona, repository, branch, request and batch that match the stage of the card.
- The board is read-only. It never changes a status or records a homologation.
- Items with an unrecognized status appear in a separate strip instead of being placed in a column. The board also says when the read was partial, when the installed `mdd` does not report it, and which projects or items were left out.
- When a read fails, the board shows the reason and keeps the last successful read on screen.
- The board needs a trusted workspace and an `mdd-client` with the `mdd board` command.

## 1.2.7 — 2026-12-26

- Clearing the PHP log and the project actions of `.c2f/actions.json` also run only once per confirmation: "Rerun Task" gets the same refusal as the other commands. The actions still run in the shell chosen in VS Code. If that shell is not bash, zsh, sh, ksh, dash, fish, PowerShell or cmd, the action does not start and the panel explains why.
- Project actions accept `"impact"`: `"read"`, `"remote"` or `"destructive"`. A `"read"` action can still be repeated with "Rerun Task". Without the field, or with any other value, the action counts as destructive, as before. Every action still shows its command before the first run.
- Clearing the PHP log calls Docker directly, without a shell. It needs PHP or PowerShell on this computer to enforce the single run.
- The sample `.c2f/actions.json` now shows the `"impact"` field.
- Known limits of the single run in shell actions:
  - Existing actions without `"impact"` count as destructive, so "Rerun Task" no longer repeats them until they declare `"impact": "read"`. In an unknown shell, such as `nu` or `wsl.exe`, `"remote"` and `"destructive"` actions do not start.
  - A confirmation that was never used expires after 60 seconds only while VS Code is open. If VS Code closes earlier, that confirmation still allows one run.
  - In cmd, quotes are handled differently. A command written with an extra pair of quotes, such as `""C:\...\node.exe" -p "1+1""`, stops working. The natural form, `"C:\...\node.exe" -p "1+1"`, now works.
  - The protection is written for the shell that VS Code reports. If the line ran in a different shell, some combinations would not block the repetition: the cmd protection in Git Bash, and the bash or fish protection in cmd when the command has `&` or `||`. No real way to reach this is known.
  - The action is refused on the first run if the path of the temporary folder has `%NAME%` (cmd) or two spaces in a row (PowerShell).

## 1.2.6 — 2026-12-24

- Remote targets now work with the Core that requires `--confirmar-remoto`. In deploy, project update, project sync, Core sync and CSS rebuild, every project without `"local": true` (the boolean) shows its identifier, the destination and the warning. The panel adds the flag only after you accept that form, and only to that run. Nothing is remembered: the next run asks again, and cancelling runs nothing.
- An accepted command runs only once. "Rerun Task", "Rerun Last Task", restarting the terminal or restoring the window no longer repeat it: the terminal answers that the confirmation was already used, and you start again from the panel. This covers deploy, project update, project sync, Core sync, CSS rebuild, Core update, skill distribution and releases. The command still runs in the same terminal, with live output, keyboard input and Ctrl+C.
- The form shows the exact command that will run, including `--confirmar-remoto`, and the site address of the project. If the destination, the address or the `local` mark changes while the form is open, nothing starts.
- A project that uses a folder on this computer without `"local": true` is now also treated as remote in the confirmation.
- The Core update always writes its target (`--target=<id>`) instead of letting the Core choose. The target project is used only with `"local": true`. Otherwise the target is `devEnvironment` (`__core__`). Without the `local` key, it needs the remote confirmation over SSH or the site API; with `local` set to anything other than `true`, it is not used. When the chosen target is not available, the Core stops with an error instead of moving to the next one. With no usable target, the command only builds on this computer (`--build-only`).
- Updating a project or the Core now also shows where the assets (`dist/`) are published: `ssh_public_path` on the server, or `PUBLIC_PATH` of the Core. Over SSH, the form warns that a `.env` in the local folder decides which database receives the CSS.
- The transport shown in the form (`C2F_PROJECT_TRANSPORT`) is fixed in the run, even if the terminal settings of VS Code define another value.
- Skill distribution runs PowerShell directly, without going through the terminal shell.
- Rebuilding the CSS or updating a project that is not marked as local no longer stops halfway. The confirmation says when the CSS rebuild will run inside the SSH server.
- Older Core versions keep working: deploy and sync ignore the flag, and the other commands already accepted it.

## 1.2.5 — 2026-12-23

- `memory/` is now the only MDD folder the extension reads or writes. Projects that only have `sdd/` get migration guidance, and projects with neither folder get initialization guidance. No files are created in either case.
- The selected scope is never swapped for another open project. Folders that are not in `environment.json` can now be selected as a scope, and the selection is remembered.
- The active request follows the link in `CURRENT.md`, including themed subfolders. When the top block lists several requests, the status bar and the agent prompt name all of them instead of picking one.
- The request, batch, decision and handoff browsers include themed subfolders.
- Cloning missing repositories now runs Git directly, waits for each clone and reports what was cloned, what failed and why. It can be cancelled, and an interrupted clone leaves no partial repository behind. Before, the command could finish without calling Git.
- Release tag and commit messages reach the Core CLI intact, including quotes, typographic apostrophes and `$`. On Windows, the Core still replaces double quotes, `%` and `!` with spaces. Releases no longer go through the terminal shell.
- Release messages that are empty, have more than one line, contain control characters or start with `-` are refused before anything runs. They could turn a manual release into an automatic one.
- Core commands (Core update, resources, CSS, deploy, project sync, project update, AI sync and memory check) now run PHP directly with separate arguments, whatever terminal is active. Before, with PowerShell or with no terminal, Windows could open the "Open with" dialog instead of running the command. Output still appears in the task terminal, where it can be interrupted.
- Core commands and releases put Git Bash first on PATH on Windows, so the Core scripts no longer depend on opening VS Code from Git Bash.
- Core commands are refused, with the reason, when the project identifier is invalid, PHP is missing, the Core CLI is missing, more than one Core could be used or the project comes from the `environment.json` of another Core.
- Syncing project files (`project:sync-files`) now shows the source, the destination and what will change, and only starts after explicit confirmation. Cancelling or closing the form runs nothing.
- Updating a project (`project:update-all`), sending the Core to a project (`project:sync-core`), updating the Core, rebuilding the project CSS, distributing skills to the repositories and the manual remote skill sync now show the source, the destination and what will change, and only start after explicit confirmation. Updating a project also warns about maintenance mode. Before, one click started them.
- Confirmations highlight remote targets in text: SSH servers, and sites updated over HTTP, without `"local": true` in `environment.json`. Any other value, including the text `"true"`, counts as remote.
- The confirmation tells in advance when the Core will refuse the CSS rebuild, or stages of the project update, because the project is not marked as local.
- The deploy form now shows the source and the site address.
- Project commands, including deploy, and the Core update are refused when the destination is unknown, or when it changes while the confirmation is open.
- Distributing skills to the repositories no longer runs at the same time as another exclusive command.
- Confirmation forms only accept a checkbox that was really ticked, and ignore malformed submissions.
- Releases and delivery conflicts are refused when more than one Core could be used, before Git, GitHub or the Core CLI is called. A release only runs in the Core where its draft was prepared, so drafts saved by an earlier version must be prepared again.
- An exclusive command no longer starts if another one began while its confirmation was open.
- The skill validation command no longer shows a fixed number of skills.
- Development only: the extension test suite runs under a process guard (`test/support/processGuard.cjs`) that refuses any process not explicitly allowed. It is not part of the installed extension.

## 1.2.4 — 2026-11-24

- Added remote skill checks, opt-in automatic updates and a manual sync command in MDD Hub & Skills Control.
- The default Notify mode reports available updates in trusted workspaces. Auto mode applies safe updates and records conflicts in the MDD Hub output.

## 1.2.3 — 2026-11-24

- Rewrote the Marketplace overview and quickstart around Memory-Driven Development, plug-in domains, five agent roles, and MDD Hub & Skills Control.
- Updated the English and Brazilian Portuguese subtitles and added search keywords for MDD, multi-agent development, and MCP.

## 1.2.2 — 2026-11-24

- O título e os itens do MDD Hub são atualizados imediatamente ao mudar o idioma da extensão.
- Estados dos servidores, grupos de triagem e detalhes dos registros têm traduções em português e inglês. Os títulos e resumos escritos nos registros mantêm o idioma original.

## 1.2.1 — 2026-11-24

- Fixed garbled accents in feedback titles and tooltips: every `mdd` call now runs Python in UTF-8 mode (`PYTHONUTF8=1`, `PYTHONIOENCODING=utf-8`).
- **Triage Skill Feedback** is now also in the right-click menu of feedback items, next to the inline button.
- **Refresh** and **Toggle GitHub Issues** show progress on the view and report when they finish, including whether GitHub Issues are on or off.
- The MDD Hub shows a `conn2flow-hub` started by another client (such as the VS Code MCP client) as `RUNNING (external)` with its PID. The panel never stops a process it did not start.
- New **Initialize MDD in this Project** command: pick `auto` or any domain found in the matrix `domains/` folder, then run `mdd bootstrap`. Nothing that already exists is overwritten.
- New `conn2flow.projectDomain` setting (default `auto`, any domain id). Projects outside Conn2Flow hide the Core, Projects and Diagnostics sections and keep the MDD panels.

## 1.2.0 — 2026-11-24

- Added the **MDD Hub & Skills Control** view with status, Start, Stop and Restart for the MDD Client daemon and the TypeScript `conn2flow-hub`.
- Lists and triages `FB-XXX` skill feedback through the MDD Client CLI, with optional GitHub Issues.
- Uses MDD labels and prefers `memory/`, with a fallback to legacy `sdd/` projects.
