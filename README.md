# Conn2Flow AI Workspace

### The Memory-Driven Development operating system for multi-agent engineering

[Português](README-PT-BR.md) · [Documentation](docs/en/README.md)

![50 canonical skills](https://img.shields.io/badge/skills-50-blue) ![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-yellow) ![VS Code extension](https://img.shields.io/badge/editor-VS%20Code-blue) ![Multi-model ecosystem](https://img.shields.io/badge/ecosystem-Gemini%20%7C%20Claude%20%7C%20Codex%20%7C%20Cursor-purple)

Long-running AI projects lose context between sessions. **Memory-Driven Development (MDD)** keeps specifications, decisions, execution evidence and reusable procedures in Git so the next agent can resume from a small index and verified sources.

**MDD is the foundation of Conn2Flow.** The file layout follows Spec-Driven Development (SDD) conventions. Persistent memory connects specifications, decisions, implementation and validation across sessions. The workspace provides MDD Client for local memory, the Python MDD Hub for reports and documentation monitoring, and Conn2Flow Tools v1.2.7 for VS Code. General skills apply to any project, while Conn2Flow skills support its PHP and resource ecosystem.

## How it fits together

```mermaid
flowchart TB
  H["Human: direction and approval"] --> A["Architect"]
  A --> E["Executor"]
  E --> R["Reviewer"]
  R --> H
  A <--> M["memory/: 4 layers, indexes, dual archive"]
  E <--> M
  R <--> M
  V["VS Code"] --> E
  C["MDD Client CLI / Daemon"] --> M
  C --> U["Python MDD Hub / Watcher"]
  V --> B["MDD Hub & Skills Control"]
  B --> C
  B --> T["conn2flow-hub (MCP)"]
```

Four layers separate episodes, approved knowledge, procedures and raw observations. Hierarchical indexes guide retrieval; dual archives preserve both a concise summary and the original evidence.

Verified lessons live in [`memory/learnings/`](memory/learnings/index.md), and improvement proposals go to [`memory/inbox/feedback/`](memory/inbox/feedback/index.md). The [generated skills index](.gemini/skills/index.md) covers **50 skills**, shows the **Skill Budget** by category and points to detailed topics in `subskills/`. The six canonical personas are:

- [`c2f-persona-architect`](.gemini/skills/c2f-persona-architect/SKILL.md)
- [`c2f-persona-execution-architect`](.gemini/skills/c2f-persona-execution-architect/SKILL.md)
- [`c2f-persona-executor`](.gemini/skills/c2f-persona-executor/SKILL.md)
- [`c2f-persona-reviewer`](.gemini/skills/c2f-persona-reviewer/SKILL.md)
- [`c2f-persona-curator`](.gemini/skills/c2f-persona-curator/SKILL.md)
- [`c2f-persona-optimizer`](.gemini/skills/c2f-persona-optimizer/SKILL.md)

## Quickstart in three steps

1. **Install the Client.** From the root, with Python 3.11+ and an activated virtual environment, run `python -m pip install -e tools/mdd-client`. To set up a project, run `mdd bootstrap --path ./my-project`.
2. **Build and install the extension.** The `.vsix` package is not stored in Git, and this repository has no GitHub release with it yet, so build it from your clone. With Node.js 22+, run from the root:

   ```sh
   cd vscode-extension
   npm ci
   npx @vscode/vsce package --no-dependencies
   ```

   This compiles the extension and creates `vscode-extension/conn2flow-tools-1.2.7.vsix` without changing the version. Do not use `npm run package` here, because it raises the version first. In VS Code, open **Extensions**, choose **Install from VSIX...** in the `...` menu, select that file and reload the window. The [panel guide](docs/en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md) explains configuration and controls.
3. **Open the request and activate a persona.** Read `memory/human-requests/CURRENT.md` when available and the relevant `index.md`. Select repository scope, topology and autonomy, invoke the persona by skill name and record the checks before review.

## Keep project skills up to date

Run `mdd sync --remote --check-only --json` to check for updates, then `mdd update --apply` to apply files with a known source. The client refreshes a shared shallow Git cache under `~/.mdd/cache/`. A check leaves the project files intact. Local skills, recognized customizations and files with unverified local changes are preserved. Commit `memory/skill-sync-state.json` with your skills so other clones and CI can recognize the installed seeds.

Add `--with-ci-sync` to `mdd bootstrap --path ./my-project` to generate the optional [weekly workflow](templates/ci/mdd-skills-autosync.yml). The workflow opens a reviewable pull request for updates. GitHub must allow Actions to create pull requests in the destination repository. [GitHub Actions repository settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)

## Explore the documentation

| Guide | Contents |
| --- | --- |
| [Memory mechanics and retention](docs/en/MDD-FRAMEWORK-SPECIFICATION.md) | Four layers, 10 active items, 50 KB and archives. |
| [Python Client and Hub](docs/en/MDD-PYTHON-ECOSYSTEM-GUIDE.md) | Client commands and Hub evolution modes. |
| [Architect, Executor, Reviewer](docs/en/DOUBLE-AGENT-ARCHITECTURE.md) | Responsibilities and independent review. |
| [50 canonical skills](docs/en/SKILLS-CATALOG.md) | When to load each procedure. |
| [Core CLI and MCP](docs/en/QUICKSTART-CLI-AND-MCP.md) | Available tools and configuration. |
| [VS Code panel](docs/en/VSCODE-DEV-TOOLS-PANEL-GUIDE.md) | Controls, conflicts and MDD Hub & Skills Control. |
| [Multi-agent workflow](docs/en/MULTI-AGENT-ORCHESTRATION-PLAYBOOK.md) | From briefing to verifiable receipt. |
| [Roadmap and delivery status](docs/en/FUTURE-EVOLUTION-ROADMAP.md) | Implemented, approved and incubated. |
| [Extension packaging and publishing](docs/en/VSCODE-MARKETPLACE-PUBLISHING-GUIDE.md) | Manifest, package and local checks. |

## What is available

The federated feedback bus uses `mdd feedback submit/list/triage`. Without access to the matrix, `submit --github` opens an issue labeled `skill-feedback`. Both MCP servers, `conn2flow-hub` and `mdd mcp`, expose submission and listing. Run `mdd eval` to check deterministic skill regression scenarios. In VS Code, **MDD Hub & Skills Control** monitors the processes and lists and triages feedback. Memory discovery prefers `memory/` and falls back to `sdd/`. See the [changelog](CHANGELOG.md).

Use the code and current configuration to check behavior. Documentation distinguishes implementation from intent; an old memory entry never overrides current source. See [LICENSE](LICENSE).

## Suggested GitHub description and topics

**Description:** Memory-Driven Development for multi-agent engineering: persistent project memory, 50 skills, a VS Code panel and Python tooling.

**Topics:** `memory-driven-development`, `multi-agent`, `ai-engineering`, `agent-skills`, `mcp`, `vscode-extension`, `python`, `developer-tools`, `conn2flow`.
