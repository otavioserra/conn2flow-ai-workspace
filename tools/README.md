# MDD tools

MDD Client creates and maintains project memory. MDD Hub receives aggregate reports and monitors official AI documentation. Both packages require Python 3.11+. Source installations are available; packages have not been published to PyPI.

## Install

From this repository, create and activate a virtual environment, then install either package independently:

```sh
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
python -m pip install -e "tools/mdd-client[test]"
python -m pip install -e "tools/mdd-hub[test]"
mdd --help
mdd-hub --help
```

Node.js is required for Client skill synchronization; Git with a configured commit identity is required for headless Hub evolution. The Hub does not depend on the Client package. The cross-package integration suite requires both packages.

## Client

```sh
mdd init ./my-project --type software
mdd init ./my-project --kits --matrix /path/to/conn2flow-ai-workspace
mdd sync --path ./my-project --matrix /path/to/conn2flow-ai-workspace
mdd sync --path ./my-project --matrix /path/to/conn2flow-ai-workspace --audit
mdd status --path ./my-project
mdd status --path ./my-project --json
mdd compact --path ./my-project
mdd compact --path ./my-project --apply
mdd report --path ./my-project --log build.log
mdd daemon --path ./my-project --interval 30
mdd watch --path ./my-project --once
mdd index --path ./my-project
mdd index human-requests --path ./my-project
mdd meta set req-001 status IN-PROGRESS --path ./my-project
mdd meta get req-001 status --json --path ./my-project
```

`init` accepts `software`, `mobile` and `general`, preserves existing documents, and provisions the foundation triad plus all memory areas and archive indexes. `--kits` installs canonical skills and rules into `.gemini`, `.claude`, `.cursor`, `.codex` and `.github`. Existing configuration files and exclusive local skills/rules remain intact. Canonical names are updated from the matrix. Sync delegates to `scripts/skills/sync-skills.cjs --target`; it does not propagate to other repositories or templates. Matrix selection uses `--matrix`, then `MDD_MATRIX`, then the source checkout when installed editably.

`compact` simulates by default and changes no document; only `--apply` archives and splits what is eligible above ten files in requests, implementation, decisions and reports, or ten entries in the validation checklist and the decision/batch tables. Infrastructure does not count. Eligible documents at 50 × 1024 bytes are partitioned; the baseline router uses a 30 KiB threshold. Healthy documents are unchanged.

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

Dual archiving preserves original bytes with SHA-256 and writes structural extracts explicitly labeled as incomplete summaries. Large Markdown documents retain their complete text in indexed parts and an active router; internal inline links, reference definitions and file URIs are relocated and active references repaired. External links are preserved. Original archive bytes are never rewritten: their original relative base is recorded in the summary. Nested link syntax and custom HTML anchors are not automatically repaired. Very large routers fail before active-file mutation and need manual division into smaller nodes.

Mutation commands use an exclusive `memory/.mdd.lock`; they refuse symlinks/junctions and paths outside the target. A lock left after a killed process must be inspected before explicit removal. Archive collisions fail rather than overwriting different originals. Status returns exit 1 for noncompliance; applied compaction also returns exit 1 when protected documents prevent compliance.

`report` writes versioned JSON with a UUID, UTC timestamp, memory health, friction counters and lessons. Only explicitly selected logs are scanned, at most 5 MiB each; counts of errors, warnings and timeouts are exported, without raw log text, absolute project paths or credentials. Relative `--log` paths resolve against `--path`. `--hub URL` submits the saved report and retains it if HTTP delivery fails.

### REQ preflight

```sh
mdd req preflight REQ-244 --path ../conn2flow-site --root conn2flow=../conn2flow
mdd req preflight memory/human-requests/req-354.md --path ../conn2flow --root conn2flow-site=../conn2flow-site --warn-only --json
```

`mdd req preflight <req>` is read-only. It resolves the REQ like `meta get` (path under `memory/` or unique ID) and checks inline-code paths, relative Markdown links and `/routes/` outside fenced code against declared roots only: `--path` plus each `--root NAME=PATH`. The target root is `--target`, else the frontmatter `target_repo`, else `--path`. Escapes (`..`, absolute paths, symlinks, junctions) are reported as `outside-roots`: outside the declared roots, not read. Absolute Unix system paths under `/var`, `/opt`, `/etc`, `/usr`, `/tmp`, `/proc` or `/sbin` are `outside-roots` too; `/home/...` and `/users/...` are treated as routes. Routes are matched against `"path"` values in module/resource JSON. Each finding shows line, target, root and state: `found`, `planned-creation` (only the first reference after a creation verb, references joined to it by `e`/`and`/`,`, the first reference of a list item under an H2+ creation heading, or the REQ's own `batch` receipt; heuristic limit: that first target counts as created even inside parentheses or when it is only context, so cite existing files before the verb or outside those list items), the errors `missing`, `other-repo` and `route-unmatched`, and the warnings `ambiguous`, `dynamic` (placeholders such as `<slug>` or `XXX`), `inconclusive` (removal/leak context, one-segment tokens such as `/goal` with no similar route in any declared root, no route registry) and `outside-roots`. Exit 0 = no error, 1 = confirmed error, 2 = read failure. `--warn-only` keeps findings and exits 0, except on read failures. Path anchors (`x.json#L3`), line suffixes (`:10-20`), backslashes and percent-encoding (`%20`) are normalized before checking. The index walk skips `node_modules`, `vendor`, `dev-environment`, `temp`, `backups`, `build`, `dist` and dot folders other than the agent kits (`.gemini`, `.claude`, `.github`, `.codex`, `.cursor`); a file mirrored in several kits counts as found. JSON uses `mdd-req-preflight/v1`.

### Closing report gate

```sh
mdd req report-gate REP-040 --path ../conn2flow-ai-workspace
mdd req report-gate --path ../conn2flow-ai-workspace --json
```

`mdd req report-gate [TARGET...]` is read-only and refuses a closing report that still carries an unfinished marker. A target is a path under `memory/`, a unique ID or a folder; without targets it checks every `REP-*.md` under `memory/reports`, archives included. The closed marker list, in any case and with or without accents, is `[[` followed by `PENDENTE(S)`, `PENDENCIA(S)`, `PENDING`, `TODO`, `TBD`, `FIXME`, `PREENCHER`, `A PREENCHER` or `A DEFINIR`. `PENDENTE(S)` and `PENDING` also count as whole words anywhere inside `[[...]]` on one line, as in `[[CI PENDENTE]]`. Only the frontmatter status counts. `draft`, `in-progress`, `in-discussion`, `wip`, `blocked`, `ready-for-intake` and the Portuguese `rascunho`, `em-andamento` and `em-execucao` accept markers; every other status refuses them. A missing, invalid or unknown status is a warning, and an error when there is a marker. Inline code and closed fences are mentions and do not count; a stray backtick, an unclosed fence, an HTML comment or code made only by indentation does not hide a marker. The gate cannot tell a real pending item written inside code from a quotation. Exit codes: 0 = no finding, 1 = marker in a closing report, 2 = read failure or nothing to check.

`daemon` and `watch` are aliases. They run a foreground asynchronous service, emit JSON when health changes, stop with Ctrl+C (exit 130), and support `--once`. They neither compact memory nor upload reports automatically. Use an OS service manager to host them in the background.

## Hub API

Metadata/index commands share the PHP Core contract (`c2f memory:index/set/get --repo=PATH`). Indexing reads scalar YAML and falls back to legacy headings/prose without altering documents. Set preserves the body, updates string metadata and immediately rebuilds the local index. Per-file replacements are atomic; failure to write the index rolls back the document. A process crash between replacements requires index regeneration. Unsupported or malformed frontmatter is refused for mutation. The reusable API is `mdd_client.core.indexer`; init now also provisions human-reviews archive indexes. Pending human reviews are not automatically archived by compact.

```sh
mdd-hub serve --root ./hub-project --port 8765
mdd report --path ./my-project --hub http://127.0.0.1:8765
mdd-hub serve --root ./hub-project --watch-docs --mode reviewer --interval 3600
```

The default bind address is loopback. Set `MDD_HUB_TOKEN` on both Client and Hub to enable bearer authentication. Non-loopback CLI binding requires a token. For remote access, provide HTTPS through a reverse proxy. No credentials are embedded in project configuration.

| Route | Behavior |
| --- | --- |
| `POST /api/v1/reports` | Validates schema version 1, UUID, timezone-aware timestamp, health, nonnegative friction and bounded lessons. Returns 201 for new reports, 200 for an identical retry, 409 for conflicting reuse of an ID, 422 for invalid data, 413 above 256 KiB and 401 for invalid credentials. |
| `GET /api/v1/status` | Reports stored report/project counts, unhealthy reports and the last watcher cycle/errors. |
| `/docs` | FastAPI-generated schema and interactive API reference. |

Reports persist atomically under `memory/reports/clients/`. `consolidated.json` aggregates friction and counts recurring lessons; no lesson is automatically promoted into a normative skill. Start one Hub worker for this filesystem-backed deployment. Cross-process report/evolution locks reject competing mutations; this is not a distributed database.

## Documentation watcher

```sh
mdd-hub watch --root ./hub-project --mode reviewer --once
mdd-hub watch --root ./hub-project --mode monitored --interval 3600
mdd-hub watch --root ./hub-project --mode headless --once
mdd-hub watch --root ./hub-project --mode headless --publish --once
```

Default HTTPS sources cover Gemini, Antigravity, Claude Code, MCP Python SDK, Codex, Kimi CLI and Cursor. They are declared in [sources.py](mdd-hub/src/mdd_hub/sources.py). Pass `--sources sources.yaml` to override them:

```yaml
sources:
  - name: codex
    url: https://developers.openai.com/codex/changelog/
```

The first successful cycle establishes a baseline. Later cycles normalize HTML/text, compare SHA-256 digests and extract added/removed flags, slash commands, parameters, changed lines and shell notes. Extraction is bounded and heuristic; `truncated` identifies omitted observations. Original normalized snapshots persist in `memory/raw/archive/watcher-state/`. At most three fetches run concurrently, with 20-second request timeouts, three attempts for transient failures and a 2 MiB response limit. Empty content and HTTP errors are recorded per source; failures never replace a good checkpoint. Checkpoints advance only after the selected evolution mode succeeds.

| Mode (alias) | Result |
| --- | --- |
| `reviewer` (`supervisionado`) | Queues JSON observations in `memory/raw/inbox/`, with an index, for human review. |
| `monitored` (`autonomo_com_report`) | Writes dated/digested reference notes under `memory/proxies/ai-updates/` and immediate executive reports under `memory/reports/`. |
| `headless` (`totalmente_autonomo`) | Creates a dedicated `auto/docs-update-...` branch in an isolated Git worktree, commits explicit reference/report paths and prepares a PR manifest under `memory/raw/pull-requests/`. `--publish` pushes the branch to origin. |

Headless preserves the user's branch and staging area. An incomplete/conflicting existing branch fails; failed worktrees are retained for recovery. PR preparation creates a manifest containing branch, base commit, commit, title and body; it does not create a hosted GitHub PR. There is no automatic merge. Remote publication is opt-in. The watcher never executes scraped text or rewrites approved policies/skills from heuristic observations. The MCP Hub in `mcp-hub/` remains a separate TypeScript service; ARCH-014 VS Code integration is future work.

## Verification

```sh
python -m pytest tools/mdd-client/tests tools/mdd-hub/tests tools/tests --cov=mdd_client --cov=mdd_hub --cov-fail-under=95
python -m ruff check tools
python tools/verify_mdd.py --output temp/mdd-smoke.json
python tools/verify_mdd.py --output temp/mdd-live-smoke.json --live-docs
```

Unit tests run in temporary projects, mock upstream documentation and exercise real Git repositories. Integration tests start a real authenticated Uvicorn server on a temporary loopback port and submit Client reports. CLI smoke checks invoke installed modules and audit sync idempotence. `--live-docs` additionally contacts the seven official sources and records baseline sizes/digests without storing external content in permanent evidence. CI runs Python 3.11/3.12 on Windows/Linux; local validation and exact versions are recorded in [BATCH-071 smoke evidence](../completions/BATCH-071-smoke.json).
