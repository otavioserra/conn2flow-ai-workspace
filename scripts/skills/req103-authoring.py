"""REQ-103 reviewed bilingual authoring transformations (preserve checkout EOL)."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[2]
EN = ROOT / "templates/en/templates/spec-driven-project-codex-kit/.codex/skills"


def read(path):
    return path.read_bytes().decode("utf-8-sig").replace("\r\n", "\n")


def save(path, text):
    old = path.read_bytes() if path.exists() else b""
    eol = "\r\n" if b"\r\n" in old else "\n"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((text.replace("\r\n", "\n").rstrip() + "\n").replace("\n", eol).encode("utf-8"))


PT_RULE = """## REQ-103 — Pastas temáticas e evidências

É permitido criar livremente pastas temáticas sob `memory/` e subpastas de domínio. Cada pasta criada tem `index.md` ou `README.md` com finalidade e entrada no Catálogo de Pastas Temáticas em `memory/index.md`; regenere com `mdd index`.
A Regra dos 10 Ativos vale recursivamente para todas as pastas canônicas e temáticas. Arquive somente excedentes homologados/elegíveis, sem esconder pendências: `archive/original/` preserva o original e `archive/compacted/` a síntese, com reparo determinístico de links. Use `ai:archive-memory` v2 (Core REQ-341); confirme suporte no `--help`. Core anterior não comprova retenção recursiva dual.
`memory/raw/active/` recebe scratchpads, logs, dumps e evidências pesadas; registre apenas observações e sínteses compartilháveis de decisões, nunca raciocínio privado ou segredos. No fechamento/homologação, preserve rastro de conclusões em `memory/raw/archive/compacted/` e original recuperável em `memory/raw/archive/original/` antes de limpar binários/temporários autorizados (DEC-136). Sem autorização de retirada, preserve e reporte.
`memory/validation/` contém exclusivamente checklists, resultados objetivos e pareceres leves Markdown, janela de dez lotes. Screenshots e dumps pertencem a `raw/active/`. Isto não autoriza podar a memória de execução saudável.
"""
EN_RULE = """## REQ-103 — Thematic folders and evidence

Agents may freely create thematic folders under `memory/` and domain subfolders. Each new folder needs an `index.md` or `README.md` explaining its purpose and an entry in the Thematic Folder Catalog in `memory/index.md`; regenerate with `mdd index`.
The Rule of 10 Active Files applies recursively to every canonical and thematic folder. Archive only eligible approved excess, preserving pending work: `archive/original/` stores the full original and `archive/compacted/` its summary, with deterministic link repair. Use `ai:archive-memory` v2 (Core REQ-341); confirm support in `--help`. Earlier Core versions cannot prove recursive dual retention.
`memory/raw/active/` holds scratchpads, logs, dumps and heavy evidence; record only observations and shareable decision summaries, never private reasoning or secrets. At batch closure/acceptance, preserve conclusions in `memory/raw/archive/compacted/` and a recoverable original in `memory/raw/archive/original/` before cleaning authorized binaries/temporary files (DEC-136). Without removal authorization, preserve and report.
`memory/validation/` contains only lightweight Markdown checklists, objective results and opinions, within ten batches. Screenshots and dumps belong in `raw/active/`. This does not authorize pruning healthy execution memory.
"""


def append_once(path, marker, content):
    text = read(path)
    if marker not in text:
        save(path, text.rstrip() + "\n\n" + content + "\n")


def extract(base, skill, start, end, relative, summary):
    path = base / skill / "SKILL.md"
    text = read(path)
    if f"]({relative})" in text:
        return
    start = start.replace("Reg(?:ra|le)", "(?:Regra|Rule)")
    end = end.replace("Reg(?:ra|le)", "(?:Regra|Rule)")
    first = re.search(start, text, re.M)
    assert first, (skill, start)
    last = re.search(end, text[first.end():], re.M)
    assert last, (skill, end)
    stop = first.end() + last.start()
    body = text[first.start():stop]
    save(base / skill / relative, body)
    replacement = summary + f" [{relative}]({relative}).\n\n"
    save(path, text[:first.start()] + replacement + text[stop:])


NEW_EN = """---
name: c2f-infra-health-check
description: "Check persistent AI infrastructure at MDD entry; diagnose and repair missing CLI, MCP, personas and feedback configuration."
---

# AI infrastructure — persistent checklist (REQ-103)

## Lightweight entry

Read only `.gemini/c2f-infra-state.json`. With `schema_version: 1`, `infra_version: 1` and `status: "ok"`, stop this skill and perform the task. Do not load diagnostic instructions or repeat probes on this zero-cost happy path beyond reading the state. New requirements increment `infra_version` both here and in the provisioner.

Missing, invalid, outdated state or `status: "needs_setup"` requires bounded deterministic diagnosis, without scanning the codebase:

```sh
mdd doctor --refresh --path <satellite> --matrix <matrix> --core <core>
```

If `mdd` is absent from PATH, use the Python environment that installed `tools/mdd-client`: `<python> -m mdd_client.cli doctor ...`. Do not install dependencies or change global configuration outside existing authorization.

## State contract

The JSON stores `schema_version`, `infra_version`, UTC `checked_at`, `status` (`ok` | `needs_setup`), boolean `checks`, `pending`, `feedback_channel` and `repair_command`.

| Check | Required evidence |
| --- | --- |
| `mdd_cli_in_path` | CLI resolves on PATH and `mdd --help` returns zero |
| `mcp_conn2flow_hub` | active `.gemini/mcp_config.json` entry, local command and artifact present |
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
"""
save(EN / "c2f-infra-health-check/SKILL.md", NEW_EN)

for base, english in ((ROOT / ".gemini/skills", False), (EN, True)):
    # Recipes retain their full text; critical constraints stay in the entrypoint.
    extract(base, "c2f-payment-gateways", r"^### 2\.1 ", r"^## 3\. ", "subskills/order-token-hmac.md",
            "Use per-order random salt, environment HMAC key and timing-safe `hash_equals()`; never expose the key. Read before implementing public order tokens:" if english else
            "Use salt aleatório por pedido, chave HMAC do ambiente e `hash_equals()`; nunca exponha a chave. Leia antes de implementar tokens públicos de pedidos:")
    extract(base, "c2f-payment-gateways", r"^### 6\.1 ", r"^## 7\. ", "subskills/sdk-loading.md",
            "Load only the selected gateway SDK; verify network requests and hide unselected containers. Read before SDK integration or E2E:" if english else
            "Carregue só o SDK selecionado; confira requisições de rede e oculte containers não selecionados. Leia antes de integrar SDK ou validar E2E:")
    extract(base, "c2f-persona-executor", r"^#### (?:Difficulties|Relatório)", r"^## ✍", "subskills/friction-report.md",
            "At every implementation closure produce the five-part REQ-081 report, including evidence and FB IDs; in the matrix also write REP-XXX. Required closure recipe:" if english else
            "No fechamento de toda implementação produza o relatório REQ-081 de cinco partes, com evidências e FBs; na matriz grave também REP-XXX. Receita obrigatória de fechamento:")
    extract(base, "c2f-persona-executor", r"^## ✍", r"^## (?:Scripts|REQ-071)", "subskills/public-writing.md",
            "Before writing public pages, news or README, read the audience, privacy and generator rules:" if english else
            "Antes de escrever páginas públicas, notícias ou README, leia regras de público, privacidade e geradores:")
    extract(base, "c2f-persona-executor", r"^### (?:Concurrent advance|Avanço concorrente)", r"^## REP-002", "subskills/concurrent-main.md",
            "Before an approved merge or push, fetch and verify current refs and complete delivery; stop on ambiguity or divergence. Required when main advanced:" if english else
            "Antes de merge/push aprovado, faça fetch e confira refs atuais e entrega integral; pare em ambiguidade/divergência. Leitura obrigatória se main avançou:")
    extract(base, "mdd-workflow", r"^## 🔒", r"^## 🧠", "subskills/request-reservation.md",
            "Use explicit Git paths. A new request reservation requires verified remote refs and authorization for publication; supervised mode never permits automatic commit/push. Before reserving an ID, read:" if english else
            "Use caminhos Git explícitos. Reserva de nova requisição exige refs remotas verificadas e autorização de publicação; supervisionado nunca permite commit/push automático. Antes de reservar ID, leia:")
    extract(base, "mdd-workflow", r"^## 🧯", r"^## 🧾", "subskills/shared-tree.md",
            "Before every shared-tree commit verify branch and foreign stage; preserve others' work, never restore/reset/stash/clean it. Read the full coordination procedure:" if english else
            "Antes de cada commit em árvore compartilhada confira branch e stage alheio; preserve trabalho alheio, sem restore/reset/stash/clean. Leia o procedimento de coordenação:")
    extract(base, "c2f-project-pipeline-and-tasks", r"^## .*Reg(?:ra|le) #4", r"^## .*Reg(?:ra|le) #5", "subskills/tasks-cli.md",
            "When mapping VS Code tasks to CLI commands or documenting commands, read:" if english else
            "Ao mapear tasks VS Code para CLI ou documentar comandos, leia:")
    extract(base, "c2f-project-pipeline-and-tasks", r"^## .*Reg(?:ra|le) #7", r"^## .*Reg(?:ra|le) #8", "subskills/api-memory-diagnosis.md",
            "For API deploy HTTP 500, correlate session, Nginx and PHP logs before concluding memory exhaustion; then inspect SQL. Diagnostic recipe:" if english else
            "No HTTP 500 do deploy API, correlacione sessão, Nginx e PHP antes de concluir estouro de memória; depois confira SQL. Receita diagnóstica:")
    extract(base, "c2f-project-pipeline-and-tasks", r"^## .*Reg(?:ra|le) #9", r"^## .*Reg(?:ra|le) #11", "subskills/deployment-verification.md",
            "After content changes verify compiled data, DB sync log and HTTP body; exit zero is insufficient. Serialize deploys, inspect idle environment and verify integration hashes. Required verification recipe:" if english else
            "Após conteúdo alterado confira dado compilado, log de sync e corpo HTTP; saída zero não basta. Serialize deploys, confira ambiente ocioso e hashes da integração. Receita obrigatória de verificação:")
    for skill in ("mdd-workflow", "mdd-memory-gardening", "c2f-mdd-indexing-and-handoffs", "c2f-persona-architect", "c2f-persona-executor"):
        append_once(base / skill / "SKILL.md", "## REQ-103", EN_RULE if english else PT_RULE)
    for skill in ("c2f-persona-architect", "c2f-persona-executor"):
        path = base / skill / "SKILL.md"
        text = read(path)
        trigger = ("At entry read `.gemini/c2f-infra-state.json`: `ok` at the current version skips diagnosis; otherwise apply `c2f-infra-health-check`." if english else
                   "Na entrada leia `.gemini/c2f-infra-state.json`: `ok` na versão vigente dispensa diagnóstico; caso contrário aplique `c2f-infra-health-check`.")
        if trigger not in text:
            save(path, text.replace("\n# ⚡", "\n" + trigger + "\n\n# ⚡", 1))
    closure = ("At satellite batch closure audit retention and archive only authorized approved excess with link repair; preserve raw originals and a compacted conclusion trace before authorized cleanup. Automatically submit evidenced universal friction via `submit_skill_feedback` or `mdd feedback submit`; without matrix disk access add `--github`. Preserve failed submissions for retry and report the error; never claim delivery on failure." if english else
               "No fechamento de lote em satélite audite retenção e arquive somente excesso homologado autorizado, reparando links; preserve originais raw e rastro compactado de conclusões antes de limpeza autorizada. Submeta automaticamente atritos universais com evidência via `submit_skill_feedback` ou `mdd feedback submit`; sem disco da matriz acrescente `--github`. Preserve falhas de envio para retry e reporte o erro; não alegue entrega se falhar.")
    append_once(base / "c2f-persona-executor/SKILL.md", closure, closure)

for language, rule in (("pt-br", PT_RULE), ("en", EN_RULE)):
    for path in (ROOT / "templates" / language).rglob("*"):
        if path.is_file() and path.name in ("AGENTS.md", "GEMINI.md", "02-policy.md"):
            append_once(path, "## REQ-103", rule)
for name in ("AGENTS.md", "GEMINI.md", "memory/02-policy.md"):
    path = ROOT / name
    if path.exists():
        append_once(path, "## REQ-103", PT_RULE)

# Canonical totals, not historical batch claims.
for path in [ROOT / "AGENTS.md", ROOT / "GEMINI.md", ROOT / "memory/00-baseline-architecture.md", *[p for lang in ("en", "pt-br") for p in (ROOT / "templates" / lang).rglob("*") if p.name in ("AGENTS.md", "GEMINI.md")]]:
    if path.exists():
        text = read(path)
        text = re.sub(r"\b(?:46|48)(?= skills| Skills)", "49", text)
        text = re.sub(r"\*\*(?:46|48)(?= skills)", "**49", text)
        text = text.replace("(3 papéis, 34 de core e 9 de governança)", "(5 personas, 34 de core e 10 de governança)")
        text = text.replace("34 core e 9 de governança", "34 core e 10 de governança")
        text = re.sub(r"(Skills de Governança[^\n]*|Governance[^\n]*)\(9 Skills\)", r"\1(10 Skills)", text)
        if "c2f-infra-health-check" not in text:
            text += "\n- `c2f-infra-health-check`: " + ("persistent infrastructure state (REQ-103)." if "/en/" in path.as_posix() else "estado persistente de infraestrutura (REQ-103).") + "\n"
        save(path, text)

# Register translation before official sync, which preserves declared translations.
registry = ROOT / "scripts/skills/translated.json"
data = json.loads(read(registry))
assert "en" in data
data["en"].setdefault("c2f-infra-health-check", {"source_sha256": "0" * 64, "translated_at": "2026-12-10", "translator": "executor-req103"})
save(registry, json.dumps(data, ensure_ascii=False, indent=2) + "\n")

# Reviewed EN source is replicated into each pre-existing English kit only.
changed = ["c2f-infra-health-check", "c2f-payment-gateways", "c2f-persona-executor", "mdd-workflow", "c2f-project-pipeline-and-tasks", "mdd-memory-gardening", "c2f-mdd-indexing-and-handoffs", "c2f-persona-architect"]
for kit in (ROOT / "templates/en/templates").iterdir():
    for client in (".claude", ".codex", ".cursor", ".gemini", ".github"):
        target = kit / client / "skills"
        if not target.is_dir() or target == EN:
            continue
        for skill in changed:
            for source in (EN / skill).rglob("*.md"):
                save(target / skill / source.relative_to(EN / skill), read(source))

for relative in ("scripts/skills/generate-skills-index.cjs", "tools/mdd-client/src/mdd_client/skill_eval.py"):
    path = ROOT / relative
    text = read(path)
    if "'c2f-infra-health-check'" not in text and '"c2f-infra-health-check"' not in text:
        text = text.replace("'c2f-multilingual-skills-governance'", "'c2f-multilingual-skills-governance', 'c2f-infra-health-check'", 1) if relative.endswith("cjs") else text.replace('"c2f-multilingual-skills-governance"}', '"c2f-multilingual-skills-governance", "c2f-infra-health-check"}', 1)
    save(path, text)
for base in [ROOT / ".gemini/skills", *[p for p in (ROOT / "templates/en/templates").glob("*/*/skills")]]:
    for skill in [*changed, "c2f-hooks-system", "c2f-ai-features"]:
        for path in (base / skill).rglob("*.md"):
            save(path, read(path))
for path in [ROOT / "memory/02-policy.md", *[p for lang in ("en", "pt-br") for p in (ROOT / "templates" / lang).rglob("02-policy.md")]]:
    save(path, read(path))
print("REQ-103 bilingual authoring complete")
