# 🎨 Specialized Context: Resource System (`resources/`)

When working in the resources directory (`resources/` or `gestor/resources/`), you are handling the compilation seed for layouts, pages, components and assets.

## ⛔ Inviolable Resource Rules
1. **Runtime Source of Truth (Database vs Disk)**:
   - The Conn2Flow runtime serves HTML and CSS exclusively from the SQL **DATABASE** (`gestor.php:2782`).
   - The `resources/` directory is the **authoring compilation seed** — files on disk do NOT reach the visitor until the official pipeline runs:
     * For the system: `./c2f manager:update-all` (4 steps with `css:rebuild`)
     * For projects: `./c2f project:deploy <id>` (the project's default pipeline; it is not the Core's six-step pipeline)
2. **The 11 Canonical Resource Types**:
   - Every resource lives under `<language>/<type>/<id>/<id>.html` and `<id>.json`.
   - Loose `.html`, `.css` or `.md` files outside the official taxonomy are forbidden (`c2f-html-css-pages-and-components`).
3. **Mandatory Version Bump Rule**:
   - When changing any static JavaScript or CSS file, you **must increment the `"versao"` field** in the `<id>.json` metadata file (`c2f-resources-system` and `c2f-javascript-ajax`). This prevents stale caches in client browsers and test agents.
4. **Tailwind CSS v4 Governance**:
   - Never run manual Tailwind CLI commands (`npx tailwindcss`). Use `./c2f resources:sync`.
   - Strict separation: `html`/`css` = AUTHORING vs `css_precompiled`/`css_compiled` = DERIVED. To recalculate CSS use `./c2f css:rebuild`.

## REQ-077 — Pipeline, worktrees and preservation (DEC-136)

- Project: `./c2f project:deploy <id>` is the default (95% of cases). Core: `./c2f manager:update-all` (with `--skip-css` in Category A). `./c2f project:update-all <id>` is forbidden in the pure project routine; allowed when the batch changes Core and needs to sync/validate it in the Lab of a project with `local: true` (mixed Core + project batch, or Core-only batch validated against a project's Lab, with `--skip-css` in Category A).
- Before deploying, check `git branch --show-current` and `git status --short` at the source; do not publish someone else's or unfinished work. Check the destination and its authorization. Category B (skills/documentation/tests/memory): local checks only, no deploy. Sequential, foreground execution, logs and locks remain mandatory.
- Worktrees for convenience are forbidden. Create one only under proven multi-agent concurrency in the same repository; when in doubt, ask the human first. Record the original root, temporary path and concurrency in the request and batch. On completion/approval, audit unique work, integration into main and junctions, then run `git worktree remove <path>` and `git worktree prune`. Never use force to destroy unintegrated work; preserve it and report blockers.
- DEC-136: keep by default; nothing is removed (file, `status='D'`, `DELETE`) without explicit confirmation from the human operator. A removal becomes a pending conflict; use `--confirmar-retirada` only when the operator asks for it. An incomplete source does not authorize removal.
