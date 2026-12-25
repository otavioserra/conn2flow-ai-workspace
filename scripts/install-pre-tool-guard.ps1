param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRepoPath,

    [ValidateSet('pt-br', 'en')]
    [string]$Language = 'pt-br',

    # Shows what would change and writes nothing. Same checks and exit codes as a real run.
    [switch]$DryRun
)

# Installs only the PreToolUse guard (REQ-158) in an existing repository: the pre-tool-guard scripts and
# their registration for Claude Code, Codex, Gemini CLI and Antigravity. Nothing else of the kits is copied.
# Everything is computed before the first write, and a failed write is undone.
#
# Exit codes: 0 ok, 1 usage, 2 unsafe target (not a repository root, not on main, uncommitted changes, link),
# 4 conflict (invalid JSON, or an existing guard different from the kit), 5 write failure (target restored).

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $scriptDir 'lib\mdd-memory.ps1')
$kitsRoot = Join-MddPath (Split-Path -Parent $scriptDir) "templates/$Language/templates"
$targetRoot = Resolve-MddTargetRoot -Path $TargetRepoPath

$guards = @(
    @{ Kit = 'claude'; Json = '.claude/settings.json'; Scripts = '.claude/hooks/pre-tool-guard'; Container = 'hooks'; EventName = 'PreToolUse'; AnyContainer = $false }
    @{ Kit = 'codex'; Json = '.codex/hooks.json'; Scripts = '.codex/hooks/pre-tool-guard'; Container = 'hooks'; EventName = 'PreToolUse'; AnyContainer = $false }
    @{ Kit = 'gemini'; Json = '.gemini/settings.json'; Scripts = '.gemini/hooks/pre-tool-guard'; Container = 'hooks'; EventName = 'BeforeTool'; AnyContainer = $false }
    # Antigravity reads .agents/hooks.json, where any named group counts, and runs the scripts of .gemini/hooks.
    @{ Kit = 'gemini'; Json = '.agents/hooks.json'; Scripts = ''; Container = 'governance-guard'; EventName = 'PreToolUse'; AnyContainer = $true }
)

function Stop-Install {
    param([int]$Code, [string[]]$Messages)
    foreach ($message in $Messages) { Write-MddErr $message }
    Write-MddErr 'Nothing was written.'
    exit $Code
}

function Get-LfBytes {
    param([string]$Path)
    return , $script:MddLatin1.GetBytes($script:MddLatin1.GetString([System.IO.File]::ReadAllBytes($Path)).Replace("`r`n", "`n"))
}

# ---- target: root of a repository, on main, without uncommitted changes
if (-not [System.IO.Directory]::Exists($targetRoot)) { Stop-Install 2 "Target folder not found: $targetRoot" }
if (-not (Test-Path -LiteralPath (Join-Path $targetRoot '.git'))) { Stop-Install 2 "Target is not the root of a Git repository: $targetRoot" }
$branch = "$(git -C $targetRoot branch --show-current)"
if ($LASTEXITCODE -ne 0) { Stop-Install 2 "Git could not read the target: $targetRoot" }
if ($branch -cne 'main') { Stop-Install 2 "Target is not on main (current branch: '$branch')." }
$changes = @(git --no-optional-locks -C $targetRoot status --porcelain --untracked-files=all)
if ($LASTEXITCODE -ne 0) { Stop-Install 2 "Git could not read the target: $targetRoot" }
if ($changes.Count -gt 0) { Stop-Install 2 "Target has uncommitted changes ($($changes.Count)). Commit them first; this installer never mixes with work in progress." }

# ---- plan, in memory
$plan = New-Object System.Collections.Generic.List[object]
$unsafe = New-Object System.Collections.Generic.List[string]
$conflicts = New-Object System.Collections.Generic.List[string]
$cache = New-MddOrdinalDictionary
foreach ($guard in $guards) {
    $kitRoot = Join-Path $kitsRoot "spec-driven-project-$($guard.Kit)-kit"
    $files = @()
    if ($guard.Scripts) { $files += "$($guard.Scripts).ps1", "$($guard.Scripts).sh" }
    $files += $guard.Json
    foreach ($rel in $files) {
        $source = Join-MddPath $kitRoot $rel
        $destination = Join-MddPath $targetRoot $rel
        $link = Get-MddLinkComponent $cache $targetRoot $rel
        if ($link) { $unsafe.Add("Symbolic link or junction: $link (for $rel)"); continue }
        if ([System.IO.Directory]::Exists($destination)) { $unsafe.Add("A folder is in the place of the file: $rel"); continue }
        $exists = [System.IO.File]::Exists($destination)
        if ($rel -cne $guard.Json) {
            # LF always: the matrix or the target may have been checked out with CRLF.
            $bytes = Get-LfBytes $source
            if (-not $exists) { $plan.Add([pscustomobject]@{ Rel = $rel; Path = $destination; Bytes = $bytes; Before = $null; Action = 'create' }); continue }
            if ($script:MddLatin1.GetString((Get-LfBytes $destination)) -cne $script:MddLatin1.GetString($bytes)) {
                $conflicts.Add("$rel exists and is different from the kit. Compare it with $source")
            } else { $plan.Add([pscustomobject]@{ Rel = $rel; Path = $destination; Bytes = $null; Before = $null; Action = 'unchanged' }) }
            continue
        }
        # A missing JSON gets only the guard, not the rest of the kit file.
        if ($exists) { $before = [System.IO.File]::ReadAllBytes($destination); $original = $before; $action = 'merge' }
        else { $before = $script:MddLatin1.GetBytes("{}`n"); $original = $null; $action = 'create' }
        try {
            $merge = Get-MddHookMerge -KitBytes ([System.IO.File]::ReadAllBytes($source)) -UserBytes $before -Container $guard.Container -EventName $guard.EventName -AnyContainer:$guard.AnyContainer
        } catch {
            $conflicts.Add("$rel is not plain JSON (comments, syntax error) or its hooks have an unexpected format.")
            continue
        }
        if ($merge.Status -ceq 'different') { $conflicts.Add("$rel registers the guard with a command different from the kit. Compare it with $source"); continue }
        if ($merge.Status -ceq 'registered') { $plan.Add([pscustomobject]@{ Rel = $rel; Path = $destination; Bytes = $null; Before = $null; Action = 'unchanged' }); continue }
        $plan.Add([pscustomobject]@{ Rel = $rel; Path = $destination; Bytes = $merge.Bytes; Before = $original; Action = $action })
    }
}
if ($unsafe.Count -gt 0) { Stop-Install 2 $unsafe }
if ($conflicts.Count -gt 0) { Stop-Install 4 $conflicts }

$pending = @($plan | Where-Object { $_.Action -cne 'unchanged' })
foreach ($item in $plan) { Write-MddInfo "$($item.Action): $($item.Rel)" }
if ($DryRun) { Write-MddInfo "Dry run finished: nothing was written ($($pending.Count) files would change)."; exit 0 }

# ---- write
$written = New-Object System.Collections.Generic.List[object]
try {
    foreach ($item in $pending) {
        [void][System.IO.Directory]::CreateDirectory((Split-Path -Parent $item.Path))
        $written.Add($item)
        [System.IO.File]::WriteAllBytes($item.Path, $item.Bytes)
    }
} catch {
    $failure = $_.Exception.Message
    $left = @()
    foreach ($item in $written) {
        try {
            if ($null -eq $item.Before) { [System.IO.File]::Delete($item.Path); continue }
            # The file that refused the write (read-only, for example) may still be intact.
            $now = $script:MddLatin1.GetString([System.IO.File]::ReadAllBytes($item.Path))
            if ($now -cne $script:MddLatin1.GetString($item.Before)) { [System.IO.File]::WriteAllBytes($item.Path, $item.Before) }
        } catch { $left += $item.Rel }
    }
    Write-MddErr "Write failed: $failure"
    if ($left.Count -gt 0) { Write-MddErr "Could not be restored, check by hand: $($left -join ', ')" } else { Write-MddErr 'The files already written were restored.' }
    exit 5
}
Write-MddInfo "PreToolUse guard installation finished ($($pending.Count) files changed)."
exit 0
