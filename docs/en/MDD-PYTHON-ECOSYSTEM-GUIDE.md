---
verified_at: fb46fe7
verified_in: BATCH-094
sources:
  - ../../vscode-extension/src/providers/mddHubManager.ts
  - ../../tools/mdd-client/src/mdd_client/mcp_server.py
  - ../../tools/mdd-client/pyproject.toml
  - ../../tools/mdd-client/src/mdd_client/cli.py
  - ../../tools/mdd-client/src/mdd_client/memory.py
  - ../../tools/mdd-hub/src/mdd_hub/api.py
  - ../../tools/mdd-hub/src/mdd_hub/watcher.py
  - ../../tools/mdd-hub/src/mdd_hub/evolution.py
---

# MDD Python ecosystem guide

[Português](../pt-br/GUIA-ECOSSISTEMA-PYTHON-MDD.md) · [Index](README.md)

## Availability and installation

MDD Client and MDD Hub are implemented as two independent Python 3.11+ packages. The Client maintains project memory; the Hub receives reports and monitors official AI documentation. Installation uses source code; neither package is published on PyPI.

From the repository root, create and activate a virtual environment and install the packages:

```sh
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
python -m pip install -e "tools/mdd-client[test]" -e "tools/mdd-hub[test]"
mdd --help
mdd-hub --help
```

Node.js is required for skill synchronization through the official pipeline. Git with a commit identity is required for headless mode. See the [complete manual](../../tools/README.md) for options, configuration and limitations.

## How to use the Client

```sh
mdd init ./my-project --type software
mdd sync --path ./my-project --matrix /path/to/conn2flow-ai-workspace
mdd status --path ./my-project
mdd compact --path ./my-project
mdd compact --path ./my-project --apply
mdd report --path ./my-project --log build.log
mdd watch --path ./my-project --once
```

| Command | Behavior |
| --- | --- |
| `init` | Creates the 00/01/02 triad, all memory areas, indexes and dual archives. Accepts software/mobile/general; `--kits` installs skills and rules into five kits. Preserves existing documents and configuration. |
| `sync` | Synchronizes 48 canonical skills and rules; preserves exclusive local skills/rules and configuration. Uses `--matrix`, `MDD_MATRIX` or the source checkout. `--audit` checks without propagating. |
| `compact` | Simulates by default and changes no document; only `--apply` archives and splits what is eligible above the ten-item window or 50 KiB (30 KiB router). Preserves original bytes, produces structural extracts and complete parts, repairs links and updates indexes. See [Safe retention](#safe-retention). |
| `status` | Displays a Rich dashboard or `--json`; returns exit 1 for noncompliant memory. |
| `report` | Exports health and error/warning/timeout counters as JSON; includes no raw log text. `--hub URL` submits the saved report. |
| `daemon` / `watch` | Asynchronous foreground service; emits JSON when health changes. Supports `--interval` and `--once`; Ctrl+C stops it. A service manager can host it in the background. |

Healthy documents remain intact. Archived originals retain their bytes and recorded relative base; summaries are structural navigation extracts, not approved semantic summaries. Inline references, Markdown definitions and internal file URIs are repaired. Nested syntax and custom HTML anchors require review. Exclusive locks prevent concurrent mutations; an abandoned lock requires inspection before explicit removal.

### Safe retention

Age and size never authorize a removal. A document is eligible only when:

- its own status is exactly `HOMOLOGATED` (or homologado/homologada, case-insensitive);
- it has no open checkbox and no other state in the form `Status: value` or in a status column, and every sentence about homologation is a plain confirmation such as "Homologated by Ana on 2026-12-01";
- it is not linked to active work in `CURRENT.md`, including the REQ ↔ BATCH counterpart by field or link and the wave guide, nor to an open checkbox in the checklist.

`REVIEWED`, a missing status and any doubt protect the document. Chief memory never leaves, and with `CURRENT.md` missing or empty nothing leaves. In `CURRENT.md` only a section whose title is just a history marker with dates, numbers or names ("History", "Homologated · 2026-12-01") does not protect. JSON cannot record a homologation: it stays whole and the size alert remains. In the checklist only homologated sections without open checkboxes leave; in the batch index, homologated rows; in the decision log, with a status column, homologated, superseded, rejected or revoked rows. An approved decision is in force and stays.

- `items` shows each document evaluated, the action, whether it was selected (`selected`) and why (`reason`).
- `--only DOCUMENT`, repeatable, limits the removal to the listed documents, as paths from the project root and without wildcards. An invalid, repeated or ineligible item refuses the whole list and writes nothing. The option exists only in the CLI and the Python API, not in MCP.
- `--approved-only` is still accepted, but homologation is always required: the option only disables splitting by size.
- After `--apply`, the exit code is 1 while the memory is still above its limits. Protected excess stays in the alert.

Reading prose is never complete: a state written loosely, such as "In review" or "Status READY-FOR-REVIEW" without a colon, can go unnoticed, so read `items` before deciding. Even a simulation creates `memory/.mdd.lock` while it runs; use a disposable copy when the memory must not be touched. After a crash or a power loss, check that no other command is running and remove `memory/.mdd.lock` before repeating; originals are written before anything is removed.

The command reads the homologation mark but does not verify who wrote it. Being selected in the simulation does not authorize applying it: `--apply` depends on the operator's decision.

## Skill feedback and regression checks

Verified repository lessons live in `memory/learnings/`. Run `mdd feedback submit` with evidence to propose a shared skill change in the matrix inbox. `--github` routes a submission to a GitHub Issue labeled `skill-feedback` when the matrix is unavailable. Use `mdd feedback list --json` to inspect entries and `mdd feedback triage` to record a verdict. Low and medium signals go to quarantine until distinct origins establish recurrence.

Run `mdd eval --matrix .` from the matrix root to check the versioned skill scenarios with the offline deterministic provider. A failure returns exit code 1. Both `mdd mcp` and `conn2flow-hub` expose feedback submission and listing.

## Hub and API

```sh
mdd-hub serve --root ./hub-project --port 8765
mdd report --path ./my-project --hub http://127.0.0.1:8765
mdd-hub serve --root ./hub-project --watch-docs --mode reviewer
```

The server binds to loopback by default. `MDD_HUB_TOKEN` enables Bearer authentication in both processes; external CLI binding requires a token. Use an HTTPS proxy for remote access. The [API schema](../../tools/mdd-hub/src/mdd_hub/models.py) specifies version 1, UUID, project, timezone-aware timestamp, health, nonnegative counters and bounded lessons. `/docs` provides the interactive reference.

| Route | Result |
| --- | --- |
| `POST /api/v1/reports` | 201 for new ingestion, 200 for an identical retry, 409 for conflicting ID reuse, 422 for invalid schema, 413 above 256 KiB and 401 without valid credentials. |
| `GET /api/v1/status` | Report/project counts, noncompliant reports and watcher state/errors. |

Reports persist under `memory/reports/clients/`; `consolidated.json` aggregates friction and recurring lessons. Deployment uses one worker and locked file storage, without a distributed database. The existing TypeScript MCP Hub is a separate service.

## Watcher and evolution modes

```sh
mdd-hub watch --root ./hub-project --mode reviewer --once
mdd-hub watch --root ./hub-project --mode monitored --interval 3600
mdd-hub watch --root ./hub-project --mode headless --once
```

The [seven configurable sources](../../tools/mdd-hub/src/mdd_hub/sources.py) cover Gemini, Antigravity, Claude Code, MCP SDK, Codex, Kimi and Cursor. `--sources file.yaml` overrides the HTTPS list. The first cycle establishes baselines; subsequent cycles extract added/removed flags, commands, parameters and shell notes. Extraction is bounded and heuristic, with a truncation indicator. Normalized snapshots live under `memory/raw/archive/watcher-state/`; fetch/evolution failures do not advance checkpoints. Up to three fetches run concurrently, with a 20-second timeout and 2 MiB response limit.

| Mode and alias | Output |
| --- | --- |
| `reviewer` / `supervisionado` | Queues observations under `memory/raw/inbox/` for human review. |
| `monitored` / `autonomo_com_report` | Reference documentation under `memory/proxies/ai-updates/` and an immediate executive report. |
| `headless` / `totalmente_autonomo` | Dedicated branch, isolated worktree, explicit-path commit and PR preparation manifest. `--publish` also pushes the branch to origin. |

The manifest includes branch, commit, title and body; it does not create a hosted GitHub PR. No mode executes scraped instructions or automatically promotes observations into normative policies/skills. Commit failures retain the worktree for recovery; incomplete branches are rejected on retries. The user's branch and staging area are preserved.

## Validation and VS Code integration

```sh
python -m pytest tools/mdd-client/tests tools/mdd-hub/tests tools/tests --cov=mdd_client --cov=mdd_hub --cov-fail-under=95
python -m ruff check tools
python tools/verify_mdd.py --output temp/mdd-smoke.json --live-docs
```

61 tests passed with 97.23% coverage on Windows/Python 3.12.4: initialization, retention, local preservation, API, real HTTP submission, parsing, retries and three evolution modes with real Git. All 11 CLI checks and live collection of seven sources passed. See [evidence](../../completions/BATCH-071-smoke.json) and [implementation record](../../memory/implementation/archive/batch-071.md). One Starlette/AnyIO deprecation warning remains, without failures. CI is configured for Windows/Linux and Python 3.11/3.12; remote execution is not part of this local evidence.

Conn2Flow Tools v1.2.0 manages the Client daemon and the TypeScript MCP Hub from **MDD Hub & Skills Control**, which also lists and triages skill feedback. The Python HTTP Hub runs independently. See the [panel guide](VSCODE-DEV-TOOLS-PANEL-GUIDE.md).
