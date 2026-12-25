# Resource System and Tailwind CSS v4 Architecture

## 1. Taxonomy of 11 Resources
- Resources live in `resources/<language>/<type>/<id>/`:
  * `paginas`, `layouts`, `componentes`, `templates`, `modulos`, `plugins`, `widgets`, `emails`, `arquivos`, `scripts`, `estilos`.
- Every resource contains its content file (`<id>.html`, `<id>.js`, `<id>.css`) and `<id>.json` metadata.

## 2. Mandatory Version Bump Rule
- When changing any JS script or CSS stylesheet in `resources/`, you must increment the version in the `<id>.json` metadata (e.g. `1.0.0` ➔ `1.0.1`).
- This forces cache invalidation in browsers and the production CDN.

## 3. Runtime Source of Truth (Database vs Disk)
- The runtime serves HTML and CSS exclusively from the **SQL DATABASE** (`gestor.php:2782`).
- `resources/` on disk is the authoring seed. Changes only reach the runtime after `c2f manager:update-all` or `c2f project:deploy <id>`.

## 4. Rebuilding Derived CSS with `c2f css:rebuild`
- Manually manipulating `paginas.css_compiled = NULL` is forbidden. Always use `c2f css:rebuild` to recalculate the derived fields (`css_precompiled` and `css_compiled`) from the current HTML.

## 5. CSS Auditing with `c2f css:audit`
- Use `c2f css:audit` and `c2f css:audit --url=<route>` to validate the origin of styles, detect orphan Tailwind classes and eliminate technical debt in PHP/JS.

## REQ-077 — Pipeline, worktrees and preservation (DEC-136)

- Project: `./c2f project:deploy <id>` is the default (95% of cases). Core: `./c2f manager:update-all` (with `--skip-css` in Category A). `./c2f project:update-all <id>` is forbidden in the pure project routine; allowed when the batch changes Core and needs to sync/validate it in the Lab of a project with `local: true` (mixed Core + project batch, or Core-only batch validated against a project's Lab, with `--skip-css` in Category A).
- Before deploying, check `git branch --show-current` and `git status --short` at the source; do not publish someone else's or unfinished work. Check the destination and its authorization. Category B (skills/documentation/tests/memory): local checks only, no deploy. Sequential, foreground execution, logs and locks remain mandatory.
- Worktrees for convenience are forbidden. Create one only under proven multi-agent concurrency in the same repository; when in doubt, ask the human first. Record the original root, temporary path and concurrency in the request and batch. On completion/approval, audit unique work, integration into main and junctions, then run `git worktree remove <path>` and `git worktree prune`. Never use force to destroy unintegrated work; preserve it and report blockers.
- DEC-136: keep by default; nothing is removed (file, `status='D'`, `DELETE`) without explicit confirmation from the human operator. A removal becomes a pending conflict; use `--confirmar-retirada` only when the operator asks for it. An incomplete source does not authorize removal.
