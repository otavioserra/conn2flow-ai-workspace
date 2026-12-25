---
name: c2f-infra-health-check
description: "Check persistent AI infrastructure at MDD entry; diagnose and repair missing CLI, MCP, personas and feedback configuration."
---

# ⚡ MANDATORY TRIGGER
- **TRIGGER**: Start any session, batch resume or `c2f-persona-*` activation in an MDD flow; read `.gemini/c2f-infra-state.json` first.
- **APPLIES TO**: Checking `mdd` on PATH, the `conn2flow-hub` MCP, `memory/learnings/`, v2 personas and the feedback channel (`--github`). An `ok` state ends the skill at no extra cost.
- **CONSEQUENCE OF IGNORING**: Sessions on degraded infrastructure without warning, lost feedback, archiving without a trace and outdated personas.

# AI infrastructure — persistent checklist (REQ-103)

## Lightweight entry

Read only `.gemini/c2f-infra-state.json`. With `schema_version: 1`, `infra_version: 1` and `status: "ok"`, stop this skill and perform the task. Do not load diagnostic instructions or repeat probes on this zero-cost happy path beyond reading the state. New requirements increment `infra_version` both here and in the provisioner.

Missing, invalid, outdated state or `status: "needs_setup"` requires bounded deterministic diagnosis, without scanning the codebase:

```sh
mdd doctor --refresh --path <satellite> --matrix <matrix> --core <core>
```

If `mdd` is absent from PATH, use the Python environment that installed `tools/mdd-client`: `<python> -m mdd_client.cli doctor ...`. Do not install dependencies or change global configuration outside existing authorization.

## State contract

The JSON stores `schema_version`, `infra_version`, UTC `checked_at`, `status` (`ok` | `needs_setup`), boolean `checks`, `pending`, `feedback_channel` and `repair_command`. The `repair_command` uses relative paths: run it from the project root.

| Check | Required evidence |
| --- | --- |
| `mdd_cli_in_path` | CLI resolves on PATH and `mdd --help` returns zero |
| `mcp_conn2flow_hub` | active `.gemini/mcp_config.json` entry, local command and artifact present; a relative path is resolved from the project root |
| `memory_learnings_dir` | `memory/learnings/index.md` exists |
| `memory_raw_active_dir` | `memory/raw/active/` exists |
| `personas_v2_synced` | five `c2f-persona-*` in every existing kit, no legacy aliases |
| `archive_memory_v2` | supplied Core contains recursive dual implementation REQ-341 |
| `cloud_feedback_channel` | accessible local matrix or valid `gh auth status` for `--github` |

Valid MCP configuration does not prove connectivity in this session: use `submit_skill_feedback` only when the tool is available; otherwise use the CLI. Never mark failed probes as successful.

## Degraded path and repair

Show exact pending checks and the repair command; offer: **"Would you like me to fix this now?"**. When the task already authorizes repair, proceed without asking again. Keep a short warning in replies until fixed or explicitly silenced by the human; silence does not change status to `ok`.

```sh
mdd doctor --fix --refresh --path <satellite> --matrix <matrix> --core <core>
```

Repair exposes the existing CLI installation on Windows user PATH, adds only a missing MCP server, creates missing folders/indexes and revalidates everything before writing `ok`. On other systems, confirm that Scripts/bin already belongs to the persistent shell PATH. It never replaces an existing server, private skills or translations. Invalid configuration is preserved and returns an error.

Legacy personas: use the official selective synchronizer after inspecting aliases and dirty paths. Missing archiver: integrate Core REQ-341 through the authorized workflow; never invent v2 support. Use absolute paths and preserve DEC-136, locks and destination authorization. Diagnosis never authorizes deploy, push or human acceptance.

## Closure

At batch closure consult `c2f-persona-executor`: retention of approved items, shareable summary in `memory/raw/archive/compacted/`, preserved original and universal MCP/CLI feedback. Without matrix disk access use `mdd feedback submit --github`. Never store private reasoning transcripts or secrets.
