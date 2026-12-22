import re, sys, pathlib

ROOT = pathlib.Path(r"C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace/scripts")
NL = "\r\n"

SETUP_HEAD = NL.join([
    "# Memory selection (CR-002 R2): only memory/, sdd/ merged on explicit -MigrateSdd. See scripts/lib/mdd-memory.ps1.",
    ". (Join-Path $scriptDir 'lib\\mdd-memory.ps1')",
    "$targetRoot = Resolve-MddTargetRoot -Path $TargetRepoPath",
]) + NL
SETUP_RUN = NL.join([
    "$mddExitCode = Invoke-MddMemorySetup -TargetRoot $targetRoot -BoilerplateRoot $boilerplateRoot -DryRun:$DryRun -MigrateSdd:$MigrateSdd",
    "if ($mddExitCode -ne 0) { exit $mddExitCode }",
    "if ($DryRun) {",
    "    Write-Host \"Dry run: kit files would be installed from $templateRoot into $targetRoot (Force: $([bool]$Force)). Nothing was written.\"",
    "    exit 0",
    "}",
    "[void][System.IO.Directory]::CreateDirectory($targetRoot)",
]) + NL
SETUP = SETUP_HEAD + SETUP_RUN


def sub_once(text, old, new, label):
    count = text.count(old)
    if count != 1:
        sys.exit(f"{label}: expected 1 match, found {count}: {old[:80]!r}")
    return text.replace(old, new)


def drop_function(text, name, label):
    pattern = re.compile(r"function " + re.escape(name) + r" \{.*?\r\n\}\r\n\r\n", re.S)
    new, n = pattern.subn("", text, count=1)
    if n != 1:
        sys.exit(f"{label}: function {name} not found")
    return new


def params(text, label):
    for quote in ("'", '"'):
        old = f"[string]$Language = {quote}pt-br{quote}{NL})"
        if old in text:
            return sub_once(text, old, f"[string]$Language = {quote}pt-br{quote},{NL}{NL}    [switch]$DryRun,{NL}{NL}    [switch]$MigrateSdd{NL})", label)
    sys.exit(f"{label}: Language param not found")


def boiler(text, label):
    for old, new in (
        ('(Join-Path $languageRoot "sdd-boilerplate\\sdd")', '(Join-Path $languageRoot "mdd-boilerplate\\memory")'),
        ("(Join-Path $languageRoot 'sdd-boilerplate\\sdd')", "(Join-Path $languageRoot 'mdd-boilerplate\\memory')"),
    ):
        if old in text:
            return sub_once(text, old, new, label)
    sys.exit(f"{label}: boilerplate root not found")


SIMPLE_TARGET = "New-Item -ItemType Directory -Force -Path $TargetRepoPath | Out-Null" + NL + "$targetRoot = (Resolve-Path $TargetRepoPath).Path" + NL
TESTED_TARGET = ("if (-not (Test-Path $TargetRepoPath)) {" + NL +
                 "    New-Item -ItemType Directory -Path $TargetRepoPath -Force | Out-Null" + NL + "}" + NL + NL +
                 "$targetRoot = (Resolve-Path $TargetRepoPath).Path" + NL)


def patch(name, fn):
    path = ROOT / name
    raw = path.read_bytes()
    assert not raw.startswith(b"\xef\xbb\xbf"), name
    text = raw.decode("ascii")
    crlf = "\r\n" in text
    if crlf:
        assert "\n" not in text.replace("\r\n", ""), f"{name}: mixed endings"
    else:
        assert "\r" not in text
        text = text.replace("\n", "\r\n")
    text = fn(text, name)
    assert "\n" not in text.replace("\r\n", ""), f"{name}: bare LF introduced"
    if not crlf:
        text = text.replace("\r\n", "\n")
    path.write_bytes(text.encode("ascii"))
    print("patched", name)


def generic_spec(prefix_fn_calls):
    def fn(text, label):
        text = params(text, label)
        text = boiler(text, label)
        text = sub_once(text, SIMPLE_TARGET, SETUP, label)
        for func in ("Install-SddBoilerplate", "Install-EngineeringMemories", "Install-SddArchiveGovernance", "Install-SddBacklogGovernance"):
            text = drop_function(text, func, label)
        text = sub_once(text, prefix_fn_calls, "", label)
        return text
    return fn


CALLS = NL.join(["Install-SddBoilerplate", "Install-EngineeringMemories", "Install-SddArchiveGovernance", "Install-SddBacklogGovernance"]) + NL


def private_claude(text, label):
    text = params(text, label)
    text = boiler(text, label)
    text = sub_once(text, SIMPLE_TARGET, SETUP, label)
    text = drop_function(text, "Install-SddBoilerplate", label)
    text = drop_function(text, "Copy-MergedTree", label)
    text = sub_once(text, "Install-SddBoilerplate -SourceRoot $boilerplateRoot -RepoRoot $targetRoot" + NL, "", label)
    return text


def private_copilot(text, label):
    text = params(text, label)
    text = boiler(text, label)
    text = sub_once(text, TESTED_TARGET, SETUP, label)
    text = drop_function(text, "Install-SddBoilerplate", label)
    text = sub_once(text, "Install-SddBoilerplate -SourceRoot $boilerplateRoot -RepoRoot $targetRoot" + NL, "", label)
    return text


SPEC_TAIL = NL.join([
    "Install-SddBoilerplate -SourceRoot $boilerplateRoot -RepoRoot $targetRoot",
    "# An MDD memory/ never receives a parallel set of SDD memory files.",
    "$hasMddMemory = @('README.md', 'SPEC.md', 'index.md') | Where-Object { Test-Path -LiteralPath (Join-Path (Join-Path $targetRoot 'memory') $_) }",
    "if ($hasMddMemory) {",
    "    Write-Host \"Preserving existing MDD memory directory, SDD memory files not installed: $(Join-Path $targetRoot 'memory')\"",
    "}",
    "else {",
    "    Install-EngineeringMemories -BoilerplateRoot $boilerplateRoot -RepoRoot $targetRoot",
    "    Install-SddArchiveGovernance -BoilerplateRoot $boilerplateRoot -RepoRoot $targetRoot",
    "    Install-SddBacklogGovernance -BoilerplateRoot $boilerplateRoot -RepoRoot $targetRoot",
    "}",
]) + NL


def spec_common(text, label):
    for func in ("Install-SddBoilerplate", "Install-EngineeringMemories", "Install-SddArchiveGovernance", "Install-SddBacklogGovernance", "Migrate-LegacySdd"):
        text = drop_function(text, func, label)
    text = sub_once(text, "Migrate-LegacySdd -RepoRoot $targetRoot" + NL + SPEC_TAIL,
                    "# The old project/<front> layout is reported, never moved into sdd/." + NL +
                    "Write-MddLegacyProjectWarning -TargetRoot $targetRoot" + NL, label)
    return text


def spec_claude(text, label):
    text = params(text, label)
    text = boiler(text, label)
    text = sub_once(text, SIMPLE_TARGET, SETUP, label)
    return spec_common(text, label)


def spec_copilot(text, label):
    text = params(text, label)
    text = boiler(text, label)
    text = sub_once(text, TESTED_TARGET, SETUP_HEAD, label)
    nexus_end = ("        throw \"Target repo already contains specialized Nexus SDD customizations ($marker). Do not install the generic Spec-Driven kit over it. Update the specialized files directly instead.\"" + NL +
                 "    }" + NL + "}" + NL)
    text = sub_once(text, nexus_end, nexus_end + NL + SETUP_RUN, label)
    text = spec_common(text, label)
    text = sub_once(text, "Copy-MergedTree -SourceRoot (Join-Path $templateRoot 'sdd\\scripts\\hooks') -DestinationRoot (Join-Path $targetRoot 'sdd\\scripts\\hooks') -Overwrite ([bool]$Force)" + NL, "", label)
    return text


patch("install-private-project-claude-kit.ps1", private_claude)
patch("install-private-project-copilot-kit.ps1", private_copilot)
patch("install-spec-driven-claude-kit.ps1", spec_claude)
patch("install-spec-driven-copilot-kit.ps1", spec_copilot)
patch("install-spec-driven-codex-kit.ps1", generic_spec(CALLS))
patch("install-spec-driven-cursor-kit.ps1", generic_spec(CALLS))
patch("install-spec-driven-gemini-kit.ps1", generic_spec(CALLS))
