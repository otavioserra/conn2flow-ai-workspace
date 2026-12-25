"""REQ-103: persistent, bounded infrastructure doctor; repair never deletes files."""

import json
import os
import shlex
import shutil
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path

from .storage import contained, lock, write

SCHEMA_VERSION = 1
INFRA_VERSION = 1
STATE = ".gemini/c2f-infra-state.json"
PERSONAS = ("architect", "executor", "reviewer", "curator", "optimizer")
LEGACY = ("c2f-architect-master", "c2f-executor-agent", "c2f-reviewer-agent")
KITS = (".gemini", ".claude", ".codex", ".cursor", ".github")


def _json(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def cached(root: Path) -> dict | None:
    """Happy path reads only the state file; never probes commands or the tree."""
    data = _json(root / STATE)
    if (data.get("schema_version") == SCHEMA_VERSION and data.get("infra_version") == INFRA_VERSION
            and data.get("status") == "ok"):
        return data
    return None


def _runs(args: list[str]) -> bool:
    try:
        return subprocess.run(args, capture_output=True, timeout=15, check=False).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def _user_path(folder: Path) -> None:
    """Persist a Windows user PATH entry, without replacing other entries."""
    if os.name == "nt":
        import winreg

        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, "Environment") as key:
            try:
                current, kind = winreg.QueryValueEx(key, "Path")
            except FileNotFoundError:
                current, kind = "", winreg.REG_EXPAND_SZ
            if str(folder).casefold() not in {p.casefold() for p in current.split(os.pathsep)}:
                winreg.SetValueEx(key, "Path", 0, kind, current + (os.pathsep if current else "") + str(folder))
    # Other platforms use a stable user-bin wrapper; shell PATH is operator-owned.
    if str(folder) not in os.environ.get("PATH", "").split(os.pathsep):
        os.environ["PATH"] = str(folder) + os.pathsep + os.environ.get("PATH", "")


def expose_cli() -> None:
    scripts = Path(sys.executable).parent
    executable = scripts / ("mdd.exe" if os.name == "nt" else "mdd")
    if not executable.is_file():
        raise ValueError("Install mdd-client first: python -m pip install -e tools/mdd-client")
    _user_path(scripts)


def _portable(root: Path, path: Path) -> str:
    """Path relative to the project for files that may be versioned; it never names the user folder."""
    path = Path(os.path.abspath(path))
    path = path.parent.resolve() / path.name  # A venv interpreter is a link: only its folder is resolved.
    try:
        home = Path.home().resolve()
    except RuntimeError:  # No HOME or USERPROFILE: there is no user folder to hide.
        home = None
    if home and path.is_relative_to(home) and not root.is_relative_to(home):
        return os.path.join("~", path.relative_to(home))
    try:
        return os.path.relpath(path, root)
    except ValueError:  # Another Windows drive.
        return str(path)


def _repair_command(root: Path, matrix: Path | None, core: Path | None, cli: str | None) -> str:
    """Command to run from the project root."""
    executable = _portable(root, Path(sys.executable))
    if executable.startswith("~"):  # Quoted, no shell expands it as a command.
        launcher = ["mdd"] if cli else ["python" if os.name == "nt" else "python3", "-m", "mdd_client.cli"]
    else:
        launcher = [executable if os.path.dirname(executable) else os.path.join(".", executable), "-m", "mdd_client.cli"]
    args = [*launcher, "doctor", "--fix", "--refresh", "--path", "."]
    for option, folder in (("--matrix", matrix), ("--core", core)):
        if folder:
            args += [option, _portable(root, folder)]
    return subprocess.list2cmdline(args) if os.name == "nt" else shlex.join(args)


def _hub_entry(root: Path, hub: Path) -> str:
    """MCP clients do not expand ``~``, so only a relative path replaces the absolute one."""
    relative = _portable(root, hub)
    return str(hub) if relative.startswith("~") else Path(relative).as_posix()


def _hub_valid(config: dict, root: Path) -> bool:
    server = config.get("mcpServers", {}).get("conn2flow-hub", {})
    if not isinstance(server, dict) or server.get("disabled") is True:
        return False
    command, args = server.get("command"), server.get("args")
    return (isinstance(command, str) and bool(shutil.which(command)) and isinstance(args, list)
            and len(args) == 1 and isinstance(args[0], str) and (root / args[0]).is_file())


def _archive_v2(core: Path | None) -> bool:
    if core is None:
        return False
    source = core / "cli/src/Commands/AiArchiveMemoryCommand.php"
    if not source.is_file():
        return False
    text = source.read_text(encoding="utf-8-sig")
    return all(marker in text for marker in ("compacted", "original", "Recursive"))


def doctor(root: Path, *, matrix: Path | None = None, core: Path | None = None,
           fix: bool = False, refresh: bool = False) -> dict:
    root = root.expanduser().resolve()
    if not root.is_dir():
        raise ValueError("Target folder does not exist")
    contained(root, root / STATE)
    if not fix and not refresh and (state := cached(root)):
        return state
    matrix = matrix.expanduser().resolve() if matrix else None
    core = core.expanduser().resolve() if core else None
    with lock(root):
        config_path = contained(root, root / ".gemini/mcp_config.json")
        config = _json(config_path)
        if config_path.exists():
            try:
                parsed = json.loads(config_path.read_text(encoding="utf-8-sig"))
            except ValueError as exc:
                raise ValueError("Invalid MCP config; preserved without changes") from exc
            if not isinstance(parsed, dict) or not isinstance(parsed.get("mcpServers", {}), dict):
                raise ValueError("Invalid MCP config; preserved without changes")
        if fix:
            expose_cli()
            hub = matrix / "mcp-hub/dist/index.js" if matrix else None
            if hub and hub.is_file() and shutil.which("node"):
                servers = config.setdefault("mcpServers", {})
                if "conn2flow-hub" not in servers:
                    servers["conn2flow-hub"] = {"command": "node", "args": [_hub_entry(root, hub)]}
                    write(root, config_path, json.dumps(config, indent=2, ensure_ascii=False) + "\n")
            for relative, purpose in (("memory/learnings", "Verified repository learnings"),
                                      ("memory/raw/active", "Temporary observations and heavy evidence")):
                directory = contained(root, root / relative)
                directory.mkdir(parents=True, exist_ok=True)
                if not (directory / "index.md").exists():
                    write(root, directory / "index.md", f"# {purpose}\n\nREQ-103 infrastructure provisioner.\n")
        kits = [root / kit / "skills" for kit in KITS if (root / kit / "skills").is_dir()]
        personas = bool(kits) and all(
            all((kit / f"c2f-persona-{persona}/SKILL.md").is_file() for persona in PERSONAS)
            and not any((kit / legacy).exists() for legacy in LEGACY) for kit in kits)
        local = bool(matrix and (matrix / ".gemini/skills").is_dir() and (matrix / "tools/mdd-client").is_dir())
        cli = shutil.which("mdd")
        checks = {
            "mdd_cli_in_path": bool(cli and _runs([cli, "--help"])),
            "mcp_conn2flow_hub": _hub_valid(config, root),
            "memory_learnings_dir": (root / "memory/learnings/index.md").is_file(),
            "memory_raw_active_dir": (root / "memory/raw/active").is_dir(),
            "personas_v2_synced": personas,
            "archive_memory_v2": _archive_v2(core),
            "cloud_feedback_channel": local or bool(shutil.which("gh") and _runs(["gh", "auth", "status"])),
        }
        pending = [key for key, value in checks.items() if not value]
        state = {"schema_version": SCHEMA_VERSION, "infra_version": INFRA_VERSION,
                 "checked_at": datetime.now(UTC).isoformat(),
                 "status": "needs_setup" if pending else "ok", "checks": checks, "pending": pending,
                 "feedback_channel": "matrix" if local else "github",
                 "repair_command": _repair_command(root, matrix, core, cli)}
        previous = _json(root / STATE)
        # A repeated audit with unchanged facts preserves the original timestamp and bytes.
        if {k: v for k, v in previous.items() if k != "checked_at"} == {k: v for k, v in state.items() if k != "checked_at"}:
            return previous
        write(root, root / STATE, json.dumps(state, indent=2, ensure_ascii=False) + "\n")
        return state
