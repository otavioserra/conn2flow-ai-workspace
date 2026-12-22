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
