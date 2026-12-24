---
verified_at: 90af52a
verified_in: BATCH-105
sources:
  - ../../memory/backlog/archive/original/ARCH-018-autonomous-skills-evolution-personas-and-learnings.md
  - ../../.gemini/skills/c2f-mdd-indexing-and-handoffs/SKILL.md
  - ../../.gemini/skills/c2f-ai-features/SKILL.md
  - ../../scripts/skills/sync-skills.cjs
---

# Catalog of 50 canonical skills

[Português](../pt-br/CATALOGO-DE-SKILLS.md) · [Documentation index](README.md)

The canonical source is .gemini/skills/. The .claude/, .cursor/, .codex/ and .github/ kits receive mirrors through the official synchronizer. Load only task-relevant skills and read the full SKILL.md before the corresponding operation. MDD is the evolution of SDD: the workflow skills now use mdd-* names, the matrix uses memory/, and the tools keep a technical fallback to sdd/ in legacy projects.

## Canonical personas — 6 skills

| Skill | When to use |
| --- | --- |
| [`c2f-persona-architect`](../../.gemini/skills/c2f-persona-architect/SKILL.md) | Approved specifications, decisions, briefs and homologation. |
| [`c2f-persona-execution-architect`](../../.gemini/skills/c2f-persona-execution-architect/SKILL.md) | Technical coordination of an approved request: planning, distribution to implementers and integration. |
| [`c2f-persona-executor`](../../.gemini/skills/c2f-persona-executor/SKILL.md) | Approved implementation, Live Todo List, checks and receipts. |
| [`c2f-persona-reviewer`](../../.gemini/skills/c2f-persona-reviewer/SKILL.md) | Independent findings-first audit and evidence verification. |
| [`c2f-persona-curator`](../../.gemini/skills/c2f-persona-curator/SKILL.md) | Triage of learnings and skill suggestions: global scope in the matrix, local scope in projects (`memory/learnings/`). |
| [`c2f-persona-optimizer`](../../.gemini/skills/c2f-persona-optimizer/SKILL.md) | Periodic catalog review: Skill Budget, redundancy and extraction to `subskills/`. |

## Core, modules and infrastructure — 34 skills

| Skill | When to use |
| --- | --- |
| [`c2f-ai-features`](../../.gemini/skills/c2f-ai-features/SKILL.md) | Conn2Flow Pro AI integration under the eight pillars below. |
| [`c2f-agent-visual-inspection`](../../.gemini/skills/c2f-agent-visual-inspection/SKILL.md) | Autonomous screen, console, animation and authenticated-route inspection. |
| [`c2f-database-operations`](../../.gemini/skills/c2f-database-operations/SKILL.md) | SQL, banco.php CRUD and Phinx migrations. |
| [`c2f-database-testing`](../../.gemini/skills/c2f-database-testing/SKILL.md) | Isolated SQLite/MySQL tests and realistic database fixtures. |
| [`c2f-dev-scripts`](../../.gemini/skills/c2f-dev-scripts/SKILL.md) | Project scripts, CLI paths and execution environments. |
| [`c2f-docker-environment`](../../.gemini/skills/c2f-docker-environment/SKILL.md) | Container operations, ports and synchronized local data. |
| [`c2f-documentation`](../../.gemini/skills/c2f-documentation/SKILL.md) | Code-derived bilingual docs, metadata and publication pipeline. |
| [`c2f-documentation-governance`](../../.gemini/skills/c2f-documentation-governance/SKILL.md) | Verify technical documentation against authoritative source. |
| [`c2f-environment-configuration`](../../.gemini/skills/c2f-environment-configuration/SKILL.md) | Credentials, environment variables and central configuration. |
| [`c2f-gd-image-safety`](../../.gemini/skills/c2f-gd-image-safety/SKILL.md) | PHP GD format support, memory and image integrity. |
| [`c2f-gestor-functions`](../../.gemini/skills/c2f-gestor-functions/SKILL.md) | Layouts, sessions, redirects and gestor.php core helpers. |
| [`c2f-global-variables`](../../.gemini/skills/c2f-global-variables/SKILL.md) | Safe access to routing, configuration and database globals. |
| [`c2f-hooks-system`](../../.gemini/skills/c2f-hooks-system/SKILL.md) | Registered actions, filters and extension parameters. |
| [`c2f-html-css-pages-and-components`](../../.gemini/skills/c2f-html-css-pages-and-components/SKILL.md) | Author screens and components in the resource system. |
| [`c2f-interface-v2-architecture`](../../.gemini/skills/c2f-interface-v2-architecture/SKILL.md) | Administrative modals, cards, breadcrumbs and responsive layout. |
| [`c2f-javascript-ajax`](../../.gemini/skills/c2f-javascript-ajax/SKILL.md) | CSRF-aware AJAX, fetch, multipart and JSON envelopes. |
| [`c2f-json-resources-sync`](../../.gemini/skills/c2f-json-resources-sync/SKILL.md) | Data.json compilation, checksums and resource synchronization. |
| [`c2f-modelo-templates`](../../.gemini/skills/c2f-modelo-templates/SKILL.md) | Modelo templates and their rendering conventions. |
| [`c2f-module-crud-scaffolding`](../../.gemini/skills/c2f-module-crud-scaffolding/SKILL.md) | Canonical administrative modules, CRUD and audit history. |
| [`c2f-module-visual-assets`](../../.gemini/skills/c2f-module-visual-assets/SKILL.md) | Module covers, thumbnails and canonical visual prompts. |
| [`c2f-multilingual-system`](../../.gemini/skills/c2f-multilingual-system/SKILL.md) | Language isolation, international routes and queries. |
| [`c2f-mysql-utf8-emoji-encoding`](../../.gemini/skills/c2f-mysql-utf8-emoji-encoding/SKILL.md) | MySQL persistence of emoji and special Unicode characters. |
| [`c2f-payment-gateways`](../../.gemini/skills/c2f-payment-gateways/SKILL.md) | Payment authority, idempotent webhooks and credential-free tests. |
| [`c2f-plugin-architecture`](../../.gemini/skills/c2f-plugin-architecture/SKILL.md) | Plugin packaging, installation, tables and clean removal. |
| [`c2f-preview-modals-system`](../../.gemini/skills/c2f-preview-modals-system/SKILL.md) | Live editor previews, iframe isolation and CSP. |
| [`c2f-project-pipeline-and-tasks`](../../.gemini/skills/c2f-project-pipeline-and-tasks/SKILL.md) | Sequential synchronization, builds, tests and deployment pipelines. |
| [`c2f-projects-system`](../../.gemini/skills/c2f-projects-system/SKILL.md) | Project overlays, tenant isolation and project deployment. |
| [`c2f-resources-system`](../../.gemini/skills/c2f-resources-system/SKILL.md) | Native resource types, bindings, builds and cache invalidation. |
| [`c2f-shell-and-windows-traps`](../../.gemini/skills/c2f-shell-and-windows-traps/SKILL.md) | PowerShell/Git Bash escaping, MSYS, junctions and tool binaries. |
| [`c2f-system-tasks`](../../.gemini/skills/c2f-system-tasks/SKILL.md) | Background jobs, scheduled tasks, workers and loop prevention. |
| [`c2f-tailwind-css-architecture`](../../.gemini/skills/c2f-tailwind-css-architecture/SKILL.md) | Tailwind v4 cascade, database-derived CSS and build integrity. |
| [`c2f-tailwind-module-migration`](../../.gemini/skills/c2f-tailwind-module-migration/SKILL.md) | Fomantic-to-Tailwind module migration and legacy JS compatibility. |
| [`c2f-variables-system`](../../.gemini/skills/c2f-variables-system/SKILL.md) | Configurable localized labels, messages and user-facing text. |
| [`c2f-widget-development`](../../.gemini/skills/c2f-widget-development/SKILL.md) | Widget renderers, scope isolation and modular grids. |

## Governance and workflow — 10 skills

| Skill | When to use |
| --- | --- |
| [`c2f-mdd-indexing-and-handoffs`](../../.gemini/skills/c2f-mdd-indexing-and-handoffs/SKILL.md) | Memory frontmatter, atomic metadata mutation, derived indexes and topology/autonomy handoffs. |
| [`c2f-infra-health-check`](../../.gemini/skills/c2f-infra-health-check/SKILL.md) | Persistent infrastructure state, bounded diagnosis and guided satellite repair through `mdd doctor`. |
| [`mdd-workflow`](../../.gemini/skills/mdd-workflow/SKILL.md) | Classify changes and follow memory governance and authority. |
| [`start-mdd-slice`](../../.gemini/skills/start-mdd-slice/SKILL.md) | Start an approved bounded request with acceptance criteria. |
| [`continue-mdd-batch`](../../.gemini/skills/continue-mdd-batch/SKILL.md) | Resume the current batch without repeating completed stages. |
| [`raise-spec-change`](../../.gemini/skills/raise-spec-change/SKILL.md) | Propose normative changes through approved change requests. |
| [`review-current-batch`](../../.gemini/skills/review-current-batch/SKILL.md) | Review evidence and diffs before human approval or a PR. |
| [`c2f-multilingual-skills-governance`](../../.gemini/skills/c2f-multilingual-skills-governance/SKILL.md) | Create, rename or edit skills and template languages while keeping translations and source hashes aligned. |
| [`project-validation`](../../.gemini/skills/project-validation/SKILL.md) | Run checks capable of detecting real regressions and state limits. |
| [`mdd-memory-gardening`](../../.gemini/skills/mdd-memory-gardening/SKILL.md) | Threshold-driven memory maintenance, preservation and link repair. |

## c2f-ai-features: eight Conn2Flow Pro AI pillars

1. **Unified provider** — Use the shared provider layer; modules do not duplicate HTTP adapters.
2. **Credits through hooks** — Authorize and account through registered hooks; do not debit twice or assume absent hooks enforce billing.
3. **Editable modes, fixed security** — Keep writing instructions configurable while permissions, limits and sanitization remain fixed.
4. **Data isolation** — Wrap minimal authorized context in data delimiters, handle delimiter injection and validate output.
5. **Safe rendering** — Use text nodes or a tested allowlist; never render an unsanitized response as raw HTML.
6. **Telemetry without raw content** — Record permitted metadata, tokens and status, without prompts, generated text or secrets.
7. **Graceful degradation** — Exercise unavailable providers, insufficient credits, refusals, timeouts and failures while keeping independent actions usable.
8. **Sensitive data and database** — Exclude passwords/hashes, mask identities and release the MySQL connection before a long HTTP wait.

These are procedures from the canonical skill, not certification of every Pro module. Inspect the actual provider library and modules before integration; validate masked requests, responses, permissions and failures. Without an accessible provider, state that tests use doubles and do not claim real-response homologation.

## Synchronization and preservation

```sh
node scripts/skills/sync-skills.cjs
node scripts/skills/sync-skills.cjs --apply c2f-ai-features
```

Run from the matrix root. The first command audits without writing; the second propagates the named skill to configured targets. The script preserves exclusive local skills and declared template translations; --apply --all propagates the full catalog. Use `mdd sync` for the same workflow through the Python Client.

The total was checked against the 50 canonical folders containing SKILL.md. Synchronization counts and targets come from the script rather than historical guide numbers. See the [CLI/MCP guide](QUICKSTART-CLI-AND-MCP.md).

## Index, budget and regression checks

The [generated index](../../.gemini/skills/index.md) tracks the 50 entry points, their line counts and detailed topics in `subskills/`. Run `node scripts/skills/generate-skills-index.cjs --budget-report` to list skills near or over their category budget. Run `mdd eval` from the matrix root to check the versioned regression scenarios. Submit evidence-backed suggestions through `mdd feedback submit`. See the [Client guide](MDD-PYTHON-ECOSYSTEM-GUIDE.md).
