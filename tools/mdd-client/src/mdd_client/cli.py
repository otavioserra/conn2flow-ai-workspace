"""Typer command surface for MDD Client."""

import asyncio
import json
import os
import sqlite3
import subprocess
import sys
from functools import wraps
from pathlib import Path

import httpx
import typer
from rich.console import Console
from rich.table import Table

from . import daemon as monitoring
from . import memory
from . import report as reporting
from .core import indexer
from .sync import customize, find_matrix, install_kits
from .sync import sync as synchronize

app = typer.Typer(no_args_is_help=True, help="Manage project memory and agent skills.")
console = Console()
meta_app = typer.Typer(no_args_is_help=True, help="Read and mutate memory frontmatter.")
app.add_typer(meta_app, name="meta")


def guarded(function):
    @wraps(function)
    def run(*args, **kwargs):
        try:
            return function(*args, **kwargs)
        except (ValueError, OSError, sqlite3.Error, subprocess.SubprocessError, httpx.HTTPError) as exc:
            console.print(f"[red]{type(exc).__name__}: {exc}[/red]", markup=False)
            raise typer.Exit(1) from exc
        except KeyboardInterrupt:
            raise typer.Exit(130) from None

    return run


@app.command()
@guarded
def init(
    path: Path = typer.Argument(Path(".")),
    project_type: str = typer.Option("software", "--type"),
    kits: bool = typer.Option(False, "--kits"),
    matrix: Path | None = typer.Option(None),
):
    """Create a complete, non-destructive memory tree."""
    if kits:
        matrix = find_matrix(matrix)
    created = memory.init(path, project_type)
    if kits:
        install_kits(path.resolve(), matrix.resolve())
    console.print(f"Initialized {path.resolve()} ({len(created)} new documents)")


@app.command("update")
@app.command()
@guarded
def sync(ctx: typer.Context, matrix: Path | None = typer.Option(None), path: Path = typer.Option(Path(".")), audit: bool = False,
         customization: str | None = typer.Option(None, "--customize"),
         local_sha256: str | None = None, seed_sha256: str | None = None,
         remote: bool = typer.Option(False, "--remote"), source_url: str | None = typer.Option(None, "--source-url"),
         cache_dir: Path | None = typer.Option(None, "--cache-dir"), domain: str | None = typer.Option(None, "--domain"),
         check_only: bool = typer.Option(False, "--check-only"), apply: bool = typer.Option(False, "--apply"),
         as_json: bool = typer.Option(False, "--json")):
    """Synchronize canonical skills. The update alias uses the remote matrix."""
    if remote or ctx.info_name == "update":
        from .remote_sync import SOURCE_URL, remote_sync

        if matrix or customization or audit or local_sha256 or seed_sha256 or (check_only and apply):
            raise ValueError("Remote sync cannot combine local options or --check-only and --apply")
        data = remote_sync(path, source_url=source_url or SOURCE_URL, cache_dir=cache_dir,
                           domain=domain or "auto", check_only=check_only)
        typer.echo(json.dumps(data, ensure_ascii=False))
        return
    if source_url or cache_dir or domain or check_only:
        raise ValueError("Remote options require --remote or mdd update")
    data = ({"status": "PASS", "customization": customize(path, find_matrix(matrix), customization, local_sha256, seed_sha256)}
            if customization else synchronize(path, find_matrix(matrix), audit))
    for item in data.get("translation_drift", []):
        typer.echo(f"[DRIFT-WARNING] Skill '{item['skill']}' em '{item['language']}' diverge da matriz PT-BR ({item['reason']}).", err=True)
    typer.echo(json.dumps(data, ensure_ascii=False))
    if data["status"] not in {"PASS", "DRIFT_WARNING"}:
        raise typer.Exit(1)


@app.command()
@guarded
def compact(path: Path = typer.Option(Path(".")), apply: bool = typer.Option(False, "--apply"),
            approved_only: bool = typer.Option(False, "--approved-only", help="Kept for compatibility: homologation is always required. Only disables splitting."),
            only: list[str] | None = typer.Option(None, "--only", metavar="DOCUMENT", help="Archive this homologated document and nothing else. Repeat for more; path from the project root, no patterns.")):
    """Plan retention without writing; --apply performs it.

    Only documents with status HOMOLOGATED, nothing open and not active in
    CURRENT.md may leave. "items" explains each choice. Exits with 1 after
    --apply while the memory is still over its limits.
    """
    data = memory.compact(path, apply, approved_only=approved_only, only=only or None)
    typer.echo(json.dumps(data, ensure_ascii=False))
    if apply and not data.get("health", memory.status(path))["healthy"]:
        raise typer.Exit(1)


@app.command()
@guarded
def status(path: Path = typer.Option(Path(".")), as_json: bool = typer.Option(False, "--json")):
    """Display memory health (JSON output is available for integrations)."""
    data = memory.status(path)
    if as_json:
        typer.echo(json.dumps(data, ensure_ascii=False))
    else:
        table = Table(title=f"MDD — {data['project']}")
        table.add_column("Metric")
        table.add_column("Value")
        for name, value in data.items():
            if name != "project":
                table.add_row(name, str(value))
        console.print(table)
    if not data["healthy"]:
        raise typer.Exit(1)


@app.command()
@guarded
def report(path: Path = typer.Option(Path(".")), log: list[Path] = typer.Option([], "--log"), hub: str | None = None):
    """Export aggregate metrics and optionally submit to the Hub."""
    target, data = reporting.export(path.resolve(), log)
    console.print(str(target))
    if hub:
        typer.echo(json.dumps(asyncio.run(reporting.send(data, hub, os.environ.get("MDD_HUB_TOKEN")))))


@app.command("watch")
@app.command("daemon")
@guarded
def watch(
    path: Path = typer.Option(Path(".")), interval: float = 30, once: bool = False,
    mcp: bool = typer.Option(False, "--mcp"), transport: str = "stdio", port: int = 8765,
):
    """Monitor memory continuously; Ctrl+C stops; --once performs one cycle."""
    if mcp:
        if once:
            raise ValueError("--once cannot be combined with --mcp")
        from .mcp_server import serve

        asyncio.run(serve(path.resolve(), transport, port, monitor=True, interval=interval))
    else:
        asyncio.run(monitoring.watch(path.resolve(), interval, once, lambda data: typer.echo(json.dumps(data))))


@app.command("mcp")
@guarded
def mcp(path: Path = typer.Option(Path(".")), transport: str = "stdio", port: int = 8765):
    """Serve native MDD tools over stdio or loopback SSE."""
    from .mcp_server import serve

    asyncio.run(serve(path.resolve(), transport, port))


@app.command("index")
@guarded
def index(target_path: str | None = typer.Argument(None), path: Path = typer.Option(Path("."), "--path")):
    """Rebuild indexes; omitted target scans existing memory indexes."""
    for target in indexer.index(path, target_path):
        typer.echo(str(target))


@app.command("board")
@guarded
def board(
    path: list[Path] = typer.Option(None, "--path", help="Project root; repeat for several projects."),
    as_json: bool = typer.Option(False, "--json"),
    include_archive: bool = typer.Option(False, "--include-archive"),
):
    """Read-only Kanban projection of memory states (contract mdd-board/v1)."""
    from .board import COLUMNS, build_board

    data = build_board(path or [Path(".")], include_archive=include_archive)
    if as_json:
        typer.echo(json.dumps(data, ensure_ascii=False, indent=2))
        return
    table = Table(title=f"MDD board — {', '.join(p['id'] for p in data['projects'])}")
    for name in ("Column", "Card", "Raw status", "Reason", "Alerts"):
        table.add_column(name)
    for card in data["cards"]:
        table.add_row(card["column"] or "PENDING", card["card_id"], card["raw_status"], card["reason"],
                      ", ".join(alert["code"] for alert in card["alerts"]))
    console.print(table)
    console.print(" · ".join(f"{name}: {data['totals'][name]}" for name in (*COLUMNS, "PENDING")), markup=False)
    if data["read_status"] == "partial":
        missing = [f"{w['project_id']}:{w['path']}" for w in data["warnings"] if w["severity"] == "failure"]
        console.print(f"Partial read, not on the board: {', '.join(missing)}", markup=False)


@meta_app.command("get")
@guarded
def meta_get(
    target: str,
    field: str | None = typer.Argument(None),
    path: Path = typer.Option(Path("."), "--path"),
    as_json: bool = typer.Option(False, "--json"),
):
    """Read a document by path or unique ID; no field returns JSON."""
    value = indexer.get(path, target, field)
    typer.echo(json.dumps(value, ensure_ascii=False) if as_json or isinstance(value, dict) else value)


@meta_app.command("set")
@guarded
def meta_set(target: str, field: str, value: str, path: Path = typer.Option(Path("."), "--path")):
    """Atomically update a field and rebuild its directory index."""
    typer.echo(str(indexer.set_metadata(path, target, {field: value})))


req_app = typer.Typer(no_args_is_help=True, help="Read-only checks of human requests (REQ) and their closing reports.")
app.add_typer(req_app, name="req")


def _echo_text(*lines: str) -> None:
    """Escape what the output encoding cannot write: a redirected cp1252 output must not change the exit code."""
    encoding = sys.stdout.encoding or "utf-8"
    for line in lines:
        typer.echo(line.encode(encoding, "backslashreplace").decode(encoding))


@req_app.command("preflight")
def req_preflight(
    req: str = typer.Argument(..., help="REQ path under memory/ or unique ID (same resolution as meta get)."),
    path: Path = typer.Option(Path("."), "--path", help="Root that holds the REQ; always a declared root."),
    root: list[str] = typer.Option(None, "--root", help="Extra read-only root NAME=PATH; repeat for each repository."),
    target: str | None = typer.Option(None, "--target", help="Declared root name the REQ targets (default: target_repo)."),
    warn_only: bool = typer.Option(False, "--warn-only", help="Report confirmed errors but exit 0; read failures still exit 2."),
    as_json: bool = typer.Option(False, "--json", help="Emit the mdd-req-preflight/v1 report as JSON."),
):
    """Check paths, links and routes cited by a REQ against declared roots (read-only).

    Ok: found, planned-creation.

    Errors (exit 1): missing, other-repo, route-unmatched.

    Warnings: ambiguous, dynamic, inconclusive, outside-roots (outside the declared roots; not read).

    Exit 0 = no error (or --warn-only), 1 = confirmed error, 2 = read failure.

    Examples:

      mdd req preflight REQ-244 --path ../conn2flow-site --root conn2flow=../conn2flow

      mdd req preflight memory/human-requests/req-354.md --path ../conn2flow --warn-only --json
    """
    from .req_preflight import exit_code, preflight, render

    try:
        report = preflight(path, req, root, target)
    except (OSError, ValueError) as exc:
        _echo_text(f"Read failure: {type(exc).__name__}: {exc}")
        raise typer.Exit(2) from exc
    if as_json:
        # ASCII escapes suit any output encoding.
        typer.echo(json.dumps(report | {"exit_code": exit_code(report, warn_only)}, indent=2))
    else:
        _echo_text(*render(report))
    code = exit_code(report, warn_only)
    if code:
        raise typer.Exit(code)


@req_app.command("report-gate")
def req_report_gate(
    targets: list[str] = typer.Argument(None, help="Reports (path under memory/ or unique ID) or folders. "
                                                   "Default: every REP-*.md under memory/reports, archives included."),
    path: Path = typer.Option(Path("."), "--path", help="Project root that holds memory/."),
    as_json: bool = typer.Option(False, "--json", help="Emit the mdd-report-gate/v1 report as JSON."),
):
    """Refuse closing reports that still carry an unfinished marker, such as `[[PENDENTE` (read-only).

    Markers, in any case: `[[` followed by PENDENTE(S), PENDENCIA(S), PENDING, TODO, TBD, FIXME,
    PREENCHER, A PREENCHER or A DEFINIR. PENDENTE(S) and PENDING also count anywhere inside `[[...]]`
    on one line, as in `[[CI PENDENTE]]`. Inline code and closed fences are mentions and do not count.

    Only an open status (draft, in-progress, in-discussion, wip, blocked, ready-for-intake,
    or draft and in progress in Portuguese) accepts markers.
    A missing or unknown status is a warning, and an error when there is a marker.

    Exit 0 = no finding, 1 = marker in a closing report, 2 = read failure or nothing to check.

    Examples:

      mdd req report-gate REP-040

      mdd req report-gate --path ../conn2flow --json
    """
    from .report_gate import exit_code, gate, render

    report = gate(path, targets)
    code = exit_code(report)
    if as_json:
        typer.echo(json.dumps(report | {"exit_code": code}, indent=2))  # ASCII escapes suit any output encoding.
    else:
        _echo_text(*render(report))
    if code:
        raise typer.Exit(code)


db_app = typer.Typer(no_args_is_help=True, help="SQLite/FTS5 memory storage.")
app.add_typer(db_app, name="db")


def _db(workspace: Path):
    from .db import SQLiteMDDDriver
    return SQLiteMDDDriver(workspace.resolve() / "memory" / ".mdd.sqlite")


@db_app.command("sync")
@guarded
def db_sync(workspace: Path = Path("."), include_skills: bool = False):
    from .db import sync
    with _db(workspace) as driver:
        typer.echo(json.dumps(sync(workspace, driver, include_skills=include_skills)))


@db_app.command("query")
@guarded
def db_query(query: str, workspace: Path = Path("."), layer: str | None = None,
             target: str | None = None, limit: int = 10, as_json: bool = typer.Option(False, "--json")):
    with _db(workspace) as driver:
        rows = driver.query(query, layer=layer, target=target, limit=limit)
    typer.echo(json.dumps(rows, ensure_ascii=False) if as_json else "\n".join(f"{r['doc_id']}: {r['title']}\n{r['summary'] or ''}" for r in rows))


@db_app.command("graph")
@guarded
def db_graph(doc_id: str, workspace: Path = Path("."), as_json: bool = typer.Option(False, "--json")):
    with _db(workspace) as driver:
        rows = driver.graph(doc_id)
    typer.echo(json.dumps(rows) if as_json else "\n".join(f"{r['source_doc_id']} --{r['relation_type']}--> {r['target_doc_id']}" for r in rows))


@db_app.command("learn")
@guarded
def db_learn(layer: str = typer.Option(...), target: str = typer.Option("global"),
             doc_id: str = typer.Option(...), title: str = typer.Option(...),
             summary: str = "", content: str = typer.Option(...),
             workspace: Path = Path("."), write_md: bool = False):
    from .db import learn
    with _db(workspace) as driver:
        typer.echo(learn(driver, workspace.resolve(), dict(layer=layer, target=target, doc_id=doc_id,
                                                          title=title, summary=summary, content=content), write_md=write_md))


@db_app.command("export")
@guarded
def db_export(workspace: Path = Path("."), output: Path | None = None, target: str | None = None):
    with _db(workspace) as driver:
        data = "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in driver.export_records(target=target))
    if output:
        output.write_text(data, encoding="utf-8")
    else:
        typer.echo(data, nl=False)


@db_app.command("import")
@guarded
def db_import(source: Path, workspace: Path = Path(".")):
    with _db(workspace) as driver:
        typer.echo(driver.import_jsonl(source.read_text(encoding="utf-8")))


feedback_app = typer.Typer(no_args_is_help=True, help="Federated skill-feedback inbox (ARCH-018 Phase 2).")
app.add_typer(feedback_app, name="feedback")


def _feedback_root(path: Path, matrix: Path | None, scope: str, github: bool) -> Path | None:
    from . import feedback

    try:
        return feedback.resolve_root(path, matrix, scope)
    except ValueError:
        if github and scope == "global" and matrix is None:
            return None  # GitHub-only fallback when the matrix disk is unreachable.
        raise


@feedback_app.command("submit")
@guarded
def feedback_submit(
    persona: str = typer.Option(..., help="architect|executor|reviewer|curator|optimizer"),
    skill: str = typer.Option(...), kind: str = typer.Option(..., help="gap|bug|bloat|proposal|learning"),
    severity: str = typer.Option(..., help="high|medium|low"), summary: str = typer.Option(...),
    evidence: str = typer.Option(...), proposal: str = "", repo: str | None = None,
    req: str = typer.Option("", "--req"), batch: str = "", scope: str = typer.Option("global", help="global|local"),
    matrix: Path | None = typer.Option(None), path: Path = typer.Option(Path("."), "--path"),
    github: bool = typer.Option(False, "--github"), github_repo: str | None = typer.Option(None, "--github-repo"),
    force_ready: bool = typer.Option(False, "--force-ready", help="Skip the first-occurrence QUARANTINE (medium/low)"),
    as_json: bool = typer.Option(False, "--json"),
):
    """Record one structured FB-XXX feedback (inbox + optional GitHub Issue)."""
    from . import feedback

    root = _feedback_root(path, matrix, scope, github)
    data = dict(persona=persona, skill=skill, kind=kind, severity=severity, summary=summary, evidence=evidence,
                proposal=proposal, repo=repo or path.resolve().name, request=req, batch=batch, scope=scope)
    result = feedback.submit(root, data, github=github, github_repo=github_repo, force_ready=force_ready)
    typer.echo(json.dumps(result, ensure_ascii=False) if as_json else
               f"{result['id'] or 'GitHub-only'}: {result['status']} {result['path'] or ''} {result['github_issue'] or ''}".strip())
    if result.get("github_error"):
        typer.echo(f"[GITHUB-ERROR] {result['github_error']}", err=True)
        raise typer.Exit(1)


@feedback_app.command("list")
@guarded
def feedback_list(
    status: str | None = None, verdict: str | None = None, skill: str | None = None, repo: str | None = None,
    severity: str | None = None, include_github: bool = typer.Option(False, "--include-github"),
    github_repo: str | None = typer.Option(None, "--github-repo"), scope: str = "global",
    matrix: Path | None = typer.Option(None), path: Path = typer.Option(Path("."), "--path"),
    as_json: bool = typer.Option(False, "--json"),
):
    """List inbox feedback filtered by status, verdict, skill, repo or severity."""
    from . import feedback

    root = _feedback_root(path, matrix, scope, include_github)
    rows = feedback.list_feedback(root, dict(status=status, verdict=verdict, skill=skill, repo=repo, severity=severity),
                                  include_github=include_github, github_repo=github_repo)
    if as_json:
        typer.echo(json.dumps(rows, ensure_ascii=False))
        return
    table = Table(title=f"Skill feedback ({len(rows)})")
    for column in ("ID", "Status", "Verdict", "Skill", "Kind", "Severity", "Recurrence", "Repo", "Summary"):
        table.add_column(column)
    for row in rows:
        table.add_row(*(str(row.get(k, "")) for k in ("id", "status", "verdict", "skill", "kind", "severity", "recurrence", "repo", "summary_short")))
    console.print(table)


@feedback_app.command("triage")
@guarded
def feedback_triage(
    feedback_id: str, verdict: str = typer.Option(..., help="ACCEPT|NEEDS_EVIDENCE|QUARANTINE|REJECT|LOCAL_ONLY"),
    reason: str = typer.Option(...), reviewer: str = "curator", date: str | None = None, scope: str = "global",
    matrix: Path | None = typer.Option(None), path: Path = typer.Option(Path("."), "--path"),
    as_json: bool = typer.Option(False, "--json"),
):
    """Apply a Tribunal-of-4-Filters verdict to one FB-XXX record."""
    from . import feedback

    result = feedback.triage(feedback.resolve_root(path, matrix, scope), feedback_id, verdict,
                             reason=reason, reviewer=reviewer, today=date)
    typer.echo(json.dumps(result, ensure_ascii=False) if as_json else f"{result['id']}: {result['verdict']} ({result['path']})")


learn_app = typer.Typer(no_args_is_help=True, help="Learnings and supervised local skills of this project (ARCH-021).")
app.add_typer(learn_app, name="learn")
PROJECT = typer.Option(Path("."), "--path", help="Project root")
AS_JSON = typer.Option(False, "--json")


def _learned(data: dict | list, as_json: bool, text: str) -> None:
    typer.echo(json.dumps(data, ensure_ascii=False) if as_json else text)


@learn_app.command("record")
@guarded
def learn_record(
    kind: str = typer.Option(..., help="fact|learning|reusable_procedure"), title: str = typer.Option(...),
    problem: str = typer.Option(..., help="What went wrong and why"),
    reproduction: str = typer.Option(..., help="Minimal reproduction"),
    cost: str = typer.Option(..., help="Observed cost (time, retries, rework)"),
    solution: str = typer.Option(..., help="Tested solution"), evidence: str = typer.Option(..., help="Sanitized evidence"),
    req: str = typer.Option(..., "--req"), batch: str = typer.Option(..., "--batch"),
    theme: str = typer.Option("", help="Short theme that groups recurrences (default: from the title)"),
    author: str = "executor", path: Path = PROJECT, as_json: bool = AS_JSON,
):
    """Store one sanitized LRN-XXX learning; secrets and personal paths are refused."""
    from . import local_skills

    data = local_skills.record(path, dict(kind=kind, title=title, problem=problem, reproduction=reproduction, cost=cost,
                                          solution=solution, evidence=evidence, request=req, batch=batch, theme=theme, author=author))
    _learned(data, as_json, f"{data['id']}: {data['path']}")


@learn_app.command("list")
@guarded
def learn_list(kind: str | None = None, status: str | None = None,
               proposals: bool = typer.Option(False, "--proposals", help="List the skill proposals instead"),
               path: Path = PROJECT, as_json: bool = AS_JSON):
    """List learnings, or skill proposals with --proposals."""
    from . import local_skills

    rows = local_skills.list_learnings(path, kind=kind, status=status, proposals=proposals)
    _learned(rows, as_json, "\n".join(f"{row['id']} [{row['status']}] {row.get('title') or row.get('name')}" for row in rows)
             or "Nothing recorded")


@learn_app.command("propose-skill")
@guarded
def learn_propose(
    learning: str = typer.Argument(..., metavar="LRN-XXX"),
    slug: str | None = typer.Option(None, help="Skill name without the project prefix (default: theme of the learning)"),
    prefix: str | None = typer.Option(None, help="Project prefix (default: project folder name)"),
    skill: str | None = typer.Option(None, "--skill", help="Update this local skill"),
    new: bool = typer.Option(False, "--new", help="Create even though a similar local skill exists"),
    trigger: str | None = typer.Option(None, help="Default: problem of the learning"),
    limits: str | None = typer.Option(None, help="Required for a new skill"),
    procedure: str | None = typer.Option(None, help="Default: solution of the learning"),
    positive_test: str | None = typer.Option(None, "--positive-test", help="Default: reproduction of the learning"),
    counterexample: str | None = typer.Option(None, help="Required for a new skill"),
    description: str | None = None, author: str = "curator", path: Path = PROJECT, as_json: bool = AS_JSON,
):
    """Propose creating or updating a local skill. The proposal stays pending until approve."""
    from . import local_skills

    data = local_skills.propose(path, learning, slug=slug, prefix=prefix, skill=skill, new=new, description=description,
                                author=author, trigger=trigger, limits=limits, procedure=procedure,
                                positive_test=positive_test, counterexample=counterexample)
    _learned(data, as_json, f"{data['id']}: {data['action']} {data['skill']} ({data['status']}, not active) {data['path']}")


@learn_app.command("approve")
@guarded
def learn_approve(proposal: str = typer.Argument(..., metavar="SKP-XXX|SKILL"),
                  approved_by: str = typer.Option(..., "--approved-by", help="Who reviewed the proposal (declared, not verified)"),
                  path: Path = PROJECT, as_json: bool = AS_JSON):
    """Activate a reviewed proposal in .gemini/skills/, keeping the previous version for rollback.

    --approved-by is a declarative record: the approval gate is the process of the project, not this command.
    """
    from . import local_skills

    data = local_skills.approve(path, proposal, approved_by=approved_by)
    _learned(data, as_json, f"{data['skill']}: active at {data['path']} ({data['id']})\nNext step: {data['next_step']}")


@learn_app.command("rollback")
@guarded
def learn_rollback(skill: str, reason: str = typer.Option(...), path: Path = PROJECT, as_json: bool = AS_JSON):
    """Undo the last approval of a local skill; what leaves is kept as a snapshot."""
    from . import local_skills

    data = local_skills.rollback(path, skill, reason=reason)
    notice = f"\n{data['notice']}" if data["notice"] else ""
    _learned(data, as_json, f"{skill}: {data['status']}. pending_mirrors: {', '.join(data['pending_mirrors']) or 'none'}{notice}"
                            f"\nNext step: {data['next_step'] or 'none'}")


@learn_app.command("promote-check")
@guarded
def learn_promote_check(
    target: str = typer.Argument(..., metavar="LRN-XXX|SKILL"),
    target_skill: str = typer.Option("c2f-persona-curator", "--target-skill", help="Canonical skill that would receive it"),
    persona: str = "curator", severity: str = "low",
    private_term: list[str] | None = typer.Option(None, "--private-term", help="Client or project name to refuse. Repeat for more"),
    path: Path = PROJECT, as_json: bool = AS_JSON,
):
    """Refuse private data (exit 1) or write a local FB-XXX draft. It never submits nor publishes.

    CLEAN is not a guarantee: the check only knows patterns, and a person must read the draft. For example, a domain outside
    a URL with an uncommon ending (minhaloja.pizza, cliente.delivery) or one that looks like code (cliente.name) passes.
    """
    from . import local_skills

    data = local_skills.promote_check(path, target, target_skill=target_skill, persona=persona, severity=severity,
                                      private_terms=private_term or ())
    found = "; ".join(f"{item['field']}: {item['type']}" for item in data["findings"])
    _learned(data, as_json, f"{data['source']}: {data['status']} {data['draft'] or found}\n{data['notice']}")
    if data["findings"]:
        raise typer.Exit(1)


@app.command("eval")
@guarded
def skill_eval(
    matrix: Path | None = typer.Option(None, help="Matrix root (default: MDD_MATRIX or this workspace)"),
    skill: str | None = typer.Option(None, "--skill", help="Only the scenarios of one skill, or one local skill with --local"),
    provider: str = typer.Option("deterministic", "--provider", help="Evaluation provider (offline default: deterministic)"),
    scenarios: Path | None = typer.Option(None, "--scenarios", help="Scenario directory (default: tools/mdd-client/evals/skills)"),
    local: bool = typer.Option(False, "--local", help="Evaluate the active local skills of a project instead of the canonical ones"),
    path: Path | None = typer.Option(None, "--path", help="With --local: project root (default: current folder)"),
    isolated_from: list[Path] | None = typer.Option(
        None, "--isolated-from", help="With --local: another project, where no skill may appear. Repeat for more"),
    as_json: bool = typer.Option(False, "--json"),
):
    """Run skill regression evals; exit 1 on EVAL-FAIL.

    With --local, read the skills with scope: local in <path>/.gemini/skills. Each needs its five sections, a free name, at
    most 200 lines, equal copies in the installed clients and the expected activations. EVAL-EMPTY (exit 0): none exists.

    A skill activates for a case when at least 2 different terms of one item of its Gatilho appear in it (words of 3 or
    more characters, ignoring case, accents, a final s and connecting words; a one-term item needs that term).

    reincidencia_evitada: cases of its Teste positivo for which it activates in every installed client.

    ativacoes_indevidas: cases of its Contraexemplo for which it activates, plus its positive cases for which a copy
    activates in an --isolated-from project. A project without client folders has nothing to examine and adds no case.

    A case with fewer than 2 terms (N/A, a comment) fails and is not counted. A trigger item with fewer than 2 is a warning.

    linhas: lines of SKILL.md, its context cost.

    NOT measured: the behaviour of a real agent, how each client chooses skills, whether the solution is right, time saved.
    """
    from . import skill_eval as evals

    if local:
        if matrix or scenarios or provider != "deterministic":
            raise ValueError("--local does not take --matrix, --scenarios or --provider")
        if hasattr(sys.stdout, "reconfigure"):  # A name outside the code page of the console is escaped, not fatal.
            sys.stdout.reconfigure(errors="backslashreplace")
        data = evals.run_local(path or Path("."), skill=skill, isolated_from=isolated_from or ())
        lines = [f"{row['skill']}: {row['status']} " + " ".join(f"{key}={value}" for key, value in row["metrics"].items())
                 + "".join(f"\n  - {failure}" for failure in row["failures"])
                 + "".join(f"\n  - warning: {warning}" for warning in row["warnings"]) for row in data["results"]]
        lines += [f"Copy without source: {copy}" for copy in data["orphans"]]
        lines += [f"Without scope: local, not evaluated: {name}" for name in data["without_scope"]]
        typer.echo(json.dumps(data) if as_json else "\n".join([*lines, data["status"]]))
        if data["status"] == "EVAL-FAIL":
            raise typer.Exit(1)
        return
    if path or isolated_from:
        raise ValueError("--path and --isolated-from need --local")
    data = evals.run(find_matrix(matrix), skill=skill, provider=provider, scenarios_dir=scenarios)
    if as_json:
        typer.echo(json.dumps(data, ensure_ascii=False))
    else:
        table = Table(title=f"mdd eval — {data['status']} ({data['passed']}/{data['scenarios']}, provider {data['provider']})")
        for column in ("ID", "Skill", "Status", "Lines/Budget", "Failures"):
            table.add_column(column)
        for row in data["results"]:
            metrics = row["metrics"]
            table.add_row(row["id"], row["skill"], row["status"], f"{metrics['lines']}/{metrics['budget']} {metrics['budget_state']}",
                          "; ".join(row["failures"]) or "—")
        console.print(table)
        typer.echo(data["status"])
    if data["status"] != "EVAL-PASS":
        raise typer.Exit(1)


@app.command("bootstrap")
@guarded
def bootstrap_command(
    path: Path = typer.Option(Path("."), "--path", help="Project folder to initialize"),
    domain: str = typer.Option("auto", "--domain", help="auto or any <id> discovered in domains/"),
    list_domains: bool = typer.Option(False, "--list-domains", help="List the discovered domains and exit"),
    kits: str | None = typer.Option(None, "--kits", help="Comma list: gemini,claude,codex,cursor,copilot (default: all)"),
    matrix: Path | None = typer.Option(None, help="Matrix root with domains/ and .gemini/skills/"),
    domains_dir: Path | None = typer.Option(None, "--domains-dir", help="Alternative domains/ catalog"),
    dry_run: bool = typer.Option(False, "--dry-run", help="Detect and plan without writing"),
    with_ci_sync: bool = typer.Option(False, "--with-ci-sync", help="Install the optional weekly GitHub workflow"),
    as_json: bool = typer.Option(False, "--json"),
):
    """Install MDD (memory/, domain skills, local project guide) in any project without overwriting files."""
    from . import bootstrap as boot

    if list_domains:
        data = boot.list_domains(boot.find_domains_dir(matrix, domains_dir), path)
        if as_json:
            typer.echo(json.dumps(data, ensure_ascii=False))
            return
        table = Table(title=f"MDD domains — {data['domains_dir']}")
        for column in ("ID", "Name", "Skills", "Local guide"):
            table.add_column(column)
        for item in data["domains"]:
            table.add_row(item["id"], item["name"], item["skills_mode"], "yes" if item["generate_local_project_skill"] else "no")
        console.print(table)
        if data.get("detected"):
            detected = data["detected"]
            typer.echo(f"auto -> {detected['id']} ({', '.join(detected['evidence']) or 'fallback'})")
        for error in data["errors"]:
            typer.echo(f"invalid domain {error['domain']}: {error['error']}", err=True)
        return
    data = boot.bootstrap(path, domain, kits=boot.parse_kits(kits), matrix=matrix, domains_dir=domains_dir,
                          dry_run=dry_run, with_ci_sync=with_ci_sync)
    if as_json:
        typer.echo(json.dumps(data, ensure_ascii=False))
        return
    stacks = ", ".join(s["label"] for s in data["stack"]["stacks"]) or "none"
    typer.echo(f"Domain: {data['domain']} (requested {data['requested_domain']}) · stack: {stacks}")
    if with_ci_sync:
        typer.echo(f"CI sync: {data['ci_sync']['path']} ({data['ci_sync']['status']})")
    if dry_run:
        typer.echo(f"Planned skills: {len(data['skills']['planned'])} per kit · kits: {','.join(data['kits'])}")
        return
    typer.echo(f"memory/: {len(data['memory']['created'])} new item(s){' (existing memory preserved)' if data['memory']['preserved'] else ''}")
    typer.echo(f"Skills: {len(data['skills']['installed'])} installed, {len(data['skills']['preserved'])} preserved")
    for guide in data["local_skill"]["created"]:
        typer.echo(f"Local project skill: {guide}")


@app.command("doctor")
@guarded
def doctor_command(path: Path = typer.Option(Path("."), "--path"), matrix: Path | None = None,
                   core: Path | None = None, fix: bool = False, refresh: bool = False,
                   as_json: bool = typer.Option(False, "--json")):
    """Check persistent AI infrastructure; --fix provisions missing local prerequisites."""
    from .infra import doctor

    data = doctor(path, matrix=matrix, core=core, fix=fix, refresh=refresh)
    typer.echo(json.dumps(data, ensure_ascii=False) if as_json else
               f"Infrastructure: {data['status']}; pending: {', '.join(data['pending']) or 'none'}")
    if data["status"] != "ok":
        if not as_json:
            typer.echo(data["repair_command"])
        raise typer.Exit(1)


def main():
    app()


if __name__ == "__main__":
    main()
