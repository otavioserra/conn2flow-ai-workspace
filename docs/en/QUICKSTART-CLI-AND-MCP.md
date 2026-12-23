---
verified_at: fb46fe7
verified_in: BATCH-094
sources:
  - ../../tools/mdd-client/src/mdd_client/cli.py
  - ../../scripts/skills/sync-skills.cjs
  - ../../scripts/install-spec-driven-codex-kit.ps1
  - ../../scripts/setup-mcp-connectors.ps1
  - ../../mcp-hub/src/server.ts
  - ../../mcp-hub/src/tools/dispatchTask.ts
  - ../../mcp-hub/src/tools/c2fCommand.ts
  - ../../mcp-hub/src/tools/gitNotices.ts
---


# Quick guide: Core CLI, MDD and MCP

[Português](../pt-br/GUIA-RAPIDO-CLI-E-MCP.md) · [Documentation index](README.md)

## Choose the repository and tool

| Tool | Repository | Purpose | Availability |
| --- | --- | --- | --- |
| c2f | conn2flow Core | Product resources, environment and project pipelines | Implemented in the separate Core repository |
| Skills synchronizer | conn2flow-ai-workspace | Audit/propagate canonical skills | Implemented |
| conn2flow-hub MCP | conn2flow-ai-workspace/mcp-hub | Run Core commands, queue tasks and record receipts | Implemented in TypeScript |
| MDD Client / Python MDD Hub | tools/mdd-client and tools/mdd-hub | Local memory, reports and documentation monitoring | Available from source |

## Core CLI

From the Core root, start with help. Its commands do not run from this workspace's cli/ folder.

```sh
./c2f help
./c2f resources:sync
./c2f manager:update-all
./c2f project:update-all <id>
```

PowerShell uses `.\c2f.ps1 help`; direct PHP uses `php cli/c2f.php help`. The pipeline examples require a configured test environment and the relevant Core skills. Run resource and update pipelines one at a time in the foreground with visible logs; never replace them with file copies into test mirrors. Confirm the target before project operations.

## Canonical skills and new projects

From the matrix root, use:

```sh
node scripts/skills/sync-skills.cjs
node scripts/skills/sync-skills.cjs --apply c2f-ai-features
```

The default is a read-only audit. Applying a named skill writes configured kits and preserves exclusive local skills and declared translations. The existing Codex installer accepts TargetRepoPath and Language:

```powershell
.\scripts\install-spec-driven-codex-kit.ps1 -TargetRepoPath "C:\projects\my-project" -Language en
```

The seven installers (Shell and PowerShell) use `memory/` as the only operational memory; SDD remains the conceptual foundation of MDD. They accept two new options: `--dry-run` (`-DryRun`) prints the plan without writing anything, and `--migrate-sdd` (`-MigrateSdd`) authorizes incorporating a legacy `sdd` folder into `memory/` and retiring it from the root after SHA-256 proof. `--force` applies to kit files only and never decides a memory conflict.

| Code | Meaning |
| --- | --- |
| 0 | Success (or `--dry-run` with a viable plan) |
| 1 | Usage or argument error |
| 2 | Unsafe target (`memory` or `sdd` is a file, symbolic link or junction, path escaping the root), `.mdd-migration/.lock` present (check that no installer is running and remove the orphan lock recursively: in the Shell `.mdd-migration/.lock` is a folder with an `owner` file, in PowerShell it is a file; the Git Bash PID is the MSYS one and may not show in Task Manager), or path above 260 characters on Windows PowerShell 5.1 (use a short path or `pwsh`) |
| 3 | `sdd` folder without `--migrate-sdd`: plan printed, nothing written |
| 4 | Conflict (content, name case, identifier, `CURRENT.md`): nothing written; resolve by moving or renaming one side |
| 5 | Migration failure: target restored |

Each migration writes its recovery to `.mdd-migration/<YYYYMMDDTHHMMSSZ>/` (copy of `sdd`, `memory-before/`, TSV manifests, `state`). An interrupted run is restored by the next run, and repeating the installation after success does not change the memory. That installer does not implement `mdd init` or prove a satellite has migrated.

## MDD Client

From the repository root, install the Client in an active Python 3.11+ virtual environment.

```sh
python -m pip install -e tools/mdd-client
mdd init ./my-project --type software --kits
mdd status --path ./my-project
mdd feedback list --json
mdd eval
```

Use `mdd feedback submit --help` and `mdd feedback triage --help` for their required arguments. Run the feedback and eval examples from the matrix root. See the [Python guide](MDD-PYTHON-ECOSYSTEM-GUIDE.md) for sync, feedback routing, quarantine and regression scenarios.

## MCP Hub setup

The [Hub server](../../mcp-hub/src/server.ts) speaks JSON-RPC over stdin/stdout. Install/build from mcp-hub/ using npm ci and npm run build, then configure the client to launch Node with an absolute path to mcp-hub/dist/index.js. The repository also supplies a Docker Compose configuration; Docker is optional for the local Node connector.

```json
{
  "mcpServers": {
    "conn2flow-hub": {
      "command": "node",
      "args": ["C:/projects/conn2flow-ai-workspace/mcp-hub/dist/index.js"]
    }
  }
}
```

This is the connector shape used by the repository injector; confirm the target client's configuration format before applying it. The current setup-mcp-connectors.ps1 also writes a legacy .agents/mcp_config.json entry. The matrix now requires .gemini/ configuration; do not treat that legacy entry as canonical. This documentation change leaves the helper unchanged and records the mismatch.

The Python connector runs `mdd mcp` over stdio by default. Configure it with the absolute executable path from the virtual environment when the MCP client cannot see `mdd` on PATH. It shares `submit_skill_feedback` and `list_skill_feedback` with `conn2flow-hub`. Feedback triage uses the Client CLI.

## Tools, modes and evidence

| Tool | Required input | Result |
| --- | --- | --- |
| c2f_run_command | command; optional args and absolute repoPath | Core CLI exitCode, stdout, stderr, duration and success |
| dispatch_task | repo, req_id, prompt; optional mode | JSON task record in tasks/ |
| report_completion | batch_id, status (success/failed), logs | Completion receipt; optional task_id/req_id/role correlate the work |
| log_session_event | batch_id, agent_id, role, summary | Shared session timeline event |

dispatch_task accepts **supervised**, **live_autonomous** and **headless_autonomous**; the default is supervised. It writes the queue record, rather than starting a Python daemon or autonomously executing a batch. The VS Code watcher observes task and receipt changes. Include the target project, absolute root, request, batch, scope and stop conditions in prompts.

The Python MDD Hub evolution modes headless/monitored/reviewer are a separate interface. A success receipt describes executed checks; it does not replace independent review or human homologation. See the [workflow playbook](MULTI-AGENT-ORCHESTRATION-PLAYBOOK.md).

## Notice before a Git operation

When several agents work in the same repository, a commit, merge or branch switch made by one of them changes the base of the others. `conn2flow-hub` has an optional channel to give notice first and to know who answered. It covers only the sessions that joined the channel, on this machine. **The Hub never runs Git and never authorizes Git:** permission still comes from the workflow, the request and the operator. The manual procedure of the [workflow](../../memory/process/01-WORKFLOW.md) still applies, and the channel complements it.

Terms used here: the **root** is the repository with all its worktrees (working folders linked to the same repository); **HEAD** is the commit the folder is on; the **base** is the branch and HEAD at the time of the notice; the **author** is the session that will run the operation.

### Four different things

| Situation | What it means | What it does not mean |
| --- | --- | --- |
| Delivery (`delivered`) | The session queried the Hub and the notice was in the answer | That anyone read it or agreed |
| Awareness (`received`) | The session says it knows about the operation | That it stopped writing |
| Readiness (`ready`) | The session promises not to write until the notice is closed | That the commit is authorized |
| Git permission | Comes from the workflow, the request and the operator | It never comes from the Hub: every answer carries `authorizesGit: false` |

### Activation

The channel is off by default. Turning it on is the operator's decision, made in the configuration of each client: set `C2F_HUB_GIT_NOTICE_DIR` in the Hub process and restart the client. Use the absolute path of a dedicated folder, on a local disk, outside OneDrive, network shares and repositories. Every client must point to the same folder.

```json
{
  "mcpServers": {
    "conn2flow-hub": {
      "command": "node",
      "args": ["C:/projects/conn2flow-ai-workspace/mcp-hub/dist/index.js"],
      "env": { "C2F_HUB_GIT_NOTICE_DIR": "C:/c2f-git-notices" }
    }
  }
}
```

### Step by step

1. **Everyone joins.** Each session calls `git_notice_join` with its working folder and keeps the credential it gets back. Presence lasts 15 minutes by default and is renewed by every call.
2. **The author gives notice.** It calls `git_notice_open` with the operation, the REQ and the batch. There is only one open notice per root: if another author came first, the answer is `operation_conflict`, and you have to wait. Sessions that do not use the Hub go in `unsupported_sessions`.
3. **The author asks for the query.** The Hub does not call anyone. Tell each session, by the usual means, to query it.
4. **The other sessions answer.** They call `git_notice_list` and then `git_notice_respond` with `busy`, `received` or `ready`. Answer `ready` only with no pending work and, if the folder is the same, with your HEAD equal to the one in the notice. If you go back to work before the start, answer `busy`.
5. **The author asks to start.** It calls `git_notice_advance` with `begin`. A missing answer, `received`, `busy` or an expired presence blocks it. An unsupported session, or nobody connected, requires `manual_evidence_ref`: the REQ, batch or report where you recorded the check made outside the Hub. If the base changed, the notice is cancelled: go back to step 2 and collect every answer again.
6. **The author decides.** Go on only with `newStart: true`. `idempotent: true` is a repetition, not a new clearance. With `basis: confirmed`, every registered session answered. With `basis: manual`, part of the readiness is a declaration: check the listed sessions outside the Hub and go on only with a record of that check; without one, cancel.
7. **The author runs Git.** Read branch and HEAD again immediately before. If they changed, cancel and go back to step 2. Use explicit paths in the commit.
8. **The author closes.** Call `conclude`, which records the previous and the new HEAD, or `cancel` if nothing was done.
9. **Everyone reads the base again.** Each session queries the outcome and reads the new HEAD before going on.

Fields the client has to keep or repeat:

| Field | Where it is used | Value |
| --- | --- | --- |
| `session_id`, `session_token` | In every call after `join` | `sessionId` and `sessionToken` returned by `git_notice_join`. The token appears only once: do not copy it to messages or memory files |
| `request_id` | `git_notice_open` | 32 lowercase hexadecimal characters, created by the author. Use the same one when repeating the call and a new one for each new notice |
| `base_head` | `git_notice_respond` | The `baseHead` of the notice you are answering |
| `event_id` | Answering, advancing and writing off | The `eventId` of the notice. For a write-off, the notice must be open |
| `target_session_id`, `evidence_ref` | Write-off, with `git_notice_leave` | The expired session and the reference of the check. Both go together with `event_id` |

After closing, the author is still in the root: it also has to answer the next notice. Leaving with `git_notice_leave` during an open notice, without having answered `ready`, makes the basis `manual`.

### Templates to copy

Advance notice:

```text
GIT NOTICE: I am about to run <operation> in <project>, branch <branch>.
Author: <role and session>. REQ/batch: <REQ-NNN / BATCH-NNN>.
Base: <current HEAD>. Files: <paths>.
Hub notice: <eventId or "no Hub">.
Stop writing and answer: READY, BUSY (what is left) or AWARE.
I am waiting for your answer. This does not authorize you to use Git.
```

Conclusion or cancellation:

```text
GIT NOTICE CLOSED: <concluded or cancelled> in <project>, branch <branch>.
Previous HEAD: <hash>. Current HEAD: <hash>.
Author: <role and session>. REQ/batch: <REQ-NNN / BATCH-NNN>.
Read branch, HEAD and differences again before writing.
```

### Manual alternative

Use it when the channel is off, when there is a session outside it or when the Hub refuses the operation because of its own failure.

1. List the sessions open in the repository: agents, terminals, IDEs and scheduled tasks.
2. Send the advance notice to each one and wait for an explicit answer. Silence is not readiness.
3. With a busy session, no answer or a different base, suspend the operation.
4. Read branch and HEAD again immediately before, run the operation and send the conclusion with both HEADs.
5. Record in the batch who answered. If the channel was also used, that is the reference for `manual_evidence_ref`.

### Limits that change your decision

- **There is no automatic notification.** Whoever does not query does not find out, and the notice stays undelivered. This holds for any client.
- **Disconnected client:** its presence expires and starts to block. If the session does not come back, another one can write it off with `git_notice_leave` and a reference (`REQ`, `BATCH`, `REP` or `REV`). The write-off is an act of whoever asked for it, not an answer of the absent session, and the basis becomes `manual`. If the expired session answered `busy`, the write-off is refused in that notice (`target_busy`): check its work, cancel the notice, open another one and only then write it off.
- **Whoever never joined is invisible.** Another clone, another machine, a terminal, an IDE and a client without the variable need a manual notice. A Hub in WSL or in a container does not share the folder with the Windows one. There is no network coverage.
- **Whoever leaves after a cancellation**, without having answered `busy`, does not count in the next notice. Check outside the Hub whether that session left pending work.
- **Author's worktree removed after `begin`:** there is no immediate way out, because `conclude` and `cancel` need the folder. The author must stop calling the Hub, since every call renews its presence. When it expires (15 minutes by default, 60 at most), another session checks the repository and writes the author off, which releases the root.
- **`state_corrupt`:** there is an unreadable or deleted record in that root. Today the only recovery is to restore the original file; the Hub offers no other way out. Do not delete files from the folder. Until it is restored, use the manual alternative.
- **A started notice can go back to `announced`** if a process freezes for more than 3 seconds while writing. That is why the clearance to go on is the `newStart: true` you received, only once, and not the state read later. On `write_uncertain`, do not run Git based on that call.

The full contract is in the [Hub README](../../mcp-hub/README.md#presença-e-avisos-antes-de-uma-operação-git-req-131--batch-133-protótipo-desligado) (in Portuguese). As of 23/12/2026, the channel was rehearsed with test programs, not with real clients: see the [rehearsal batch](../../memory/implementation/coordenacao-mcp/batch-134.md) (in Portuguese).
