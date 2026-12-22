# Main private project instructions (positive fixture, EN)

- Repository memory: `memory/` (MDD). If a project only has the legacy `sdd/` folder, stop and guide the installer migration (`--dry-run`, then `--migrate-sdd` once authorized).
- `memory/backlog/` is a draft incubator; human promotion goes to `memory/human-requests/`.
- Use the `/private-project-kickoff` prompt for new requests and `project-sdd-context` for local workstreams.

## REQ-077 — Pipeline and preservation (DEC-136)

- Project: `./c2f project:deploy <id>` is the default. `./c2f project:update-all <id>` is forbidden in the routine; only in a batch that changes Core and project.
- DEC-136: keep by default; nothing is removed without explicit confirmation from the human operator.
