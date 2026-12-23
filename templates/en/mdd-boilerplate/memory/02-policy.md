# MDD Policy

> [!IMPORTANT]
> **MDD (Memory Driven Development) is the direct evolution of SDD (Spec-Driven Development)**: it fully preserves the discipline of normative specifications, contracts, atomic requests and validation that AI models already master in SDD, and extends it with persistent 4-layer memory, hierarchical indexing (`index.md`), dual compaction (`compacted`/`original`) and continuous feedback of learnings. Operational references use MDD and `memory/`, the only operational memory. A project that only has the legacy `sdd` folder: stop and ask for authorization to migrate with the kit installer (`--dry-run` first, `--migrate-sdd` once authorized); until then, no agent reads or writes the legacy memory.

## Five canonical root documents

| File | Purpose |
| --- | --- |
| [00-baseline-architecture.md](00-baseline-architecture.md) | Architecture and context router |
| [01-general-memory.md](01-general-memory.md) | Memory mechanics and lifecycle |
| [02-policy.md](02-policy.md) | Governance and agent policy |
| [03-memory-engineering-chief.md](03-memory-engineering-chief.md) | Chief engineering directives and strategic journal |
| [04-memory-engineering-execution.md](04-memory-engineering-execution.md) | Dated execution sessions and technical lessons |

Numbering standardizes filenames; historical content may remain multilingual. SPEC.md and index.md are supporting infrastructure.

## Raw observations and execution archives

Use [raw/active/](raw/active/index.md) for temporary scratchpads, observable logs and shareable decision summaries, without secrets or private reasoning transcripts. Raw observations have no normative authority.

Execution memory has a preventive 50 KiB ceiling and a critical alert at 75 KiB. Plan maintenance at 50 KiB; never prune healthy memory merely to close a session. When authorized maintenance is needed, preserve the complete original in [raw/archive/original/](raw/archive/original/index.md) and a traceable summary in [raw/archive/compacted/](raw/archive/compacted/index.md) before reducing the active document to about 25 KiB with the 20–25 most recent records and all unresolved items. Repair links and update hierarchical indexes in the same operation.
Keep explicit git staging paths. Preserve chief directives; executors may not rewrite them without explicit authorization.

## REQ-103 — Thematic folders and evidence

Agents may freely create thematic folders under `memory/` and domain subfolders. Each new folder needs an `index.md` or `README.md` explaining its purpose and an entry in the Thematic Folder Catalog in `memory/index.md`; regenerate with `mdd index`.
The Rule of 10 Active Files applies recursively to every canonical and thematic folder. Archive only eligible approved excess, preserving pending work: `archive/original/` stores the full original and `archive/compacted/` its summary, with deterministic link repair. Use `ai:archive-memory` v2 (Core REQ-341); confirm support in `--help`. Earlier Core versions cannot prove recursive dual retention.
`memory/raw/active/` holds scratchpads, logs, dumps and heavy evidence; record only observations and shareable decision summaries, never private reasoning or secrets. At batch closure/acceptance, preserve conclusions in `memory/raw/archive/compacted/` and a recoverable original in `memory/raw/archive/original/` before cleaning authorized binaries/temporary files (DEC-136). Without removal authorization, preserve and report.
`memory/validation/` contains only lightweight Markdown checklists, objective results and opinions, within ten batches. Screenshots and dumps belong in `raw/active/`. This does not authorize pruning healthy execution memory.
