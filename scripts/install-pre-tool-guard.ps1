param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRepoPath,

    [ValidateSet('pt-br', 'en')]
    [string]$Language = 'pt-br',

    # Shows what would change and writes nothing. Same checks and exit codes as a real run.
    [switch]$DryRun,

    # Also replaces guards of older kit versions. Anything not recognized as an older kit version still stops with 4.
    [switch]$UpdateGuard
)

# Installs only the PreToolUse guard (REQ-158) in an existing repository: the pre-tool-guard scripts and
# their registration for Claude Code, Codex, Gemini CLI and Antigravity. Nothing else of the kits is copied.
# Everything is computed before the first write, and a failed write is undone.
#
# An older guard is only replaced with -UpdateGuard: a script whose content is one of $oldScripts, or a
# registration whose command is one of the OldCommands. In the JSON only the command changes; matcher, timeout,
# permissions and the other hooks stay. A customized script or command is never replaced.
# When the kit guard changes, add the version it replaces to these lists.
#
# Exit codes: 0 ok, 1 usage, 2 unsafe target (not a repository root, not on main, uncommitted changes, link),
# 4 conflict (invalid JSON, or an existing guard that differs from the kit and was not updated), 5 write failure (target restored).

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $scriptDir 'lib\mdd-memory.ps1')
$kitsRoot = Join-MddPath (Split-Path -Parent $scriptDir) "templates/$Language/templates"
$targetRoot = Resolve-MddTargetRoot -Path $TargetRepoPath

# SHA-256 of the older pre-tool-guard.ps1 and .sh, with LF line endings.
$oldScripts = @(
    '72d9f9860d197ea927fd423b1e41918aeda48ae05f4c43f4da8b7675b7f2fa86', '0941a62c6d2438522e028c4b858c00f0e986069aa3e3a1bc56ea6b2d06a65fe4'
    '75ceb5fd55d160d77ed1847bfe61e76b3abb1ff3da6764729f1c8eca37a05ec6', 'cea1df3fb7647993f38d5f7dc46d31dea7e391783f74ece4feb400a30a3d9ff5'
    '2c047d8f20c3c8b319fa48b39553be8d2e1b0c2d1038e68517ed843fcd7f8c1e', '99469e022d579771ae8a3b80f212f802e4a7ab35b299111c572e65875377b58c'
    '2b12c03e1dd4bce08129cb29f535430b27bdff5d855a4a4e2336c2beee11df63', '39e568fec0535094937be37d49b9c38aa2dbfcafe3affeeaaf3885628ffb6b8a'
)
# Older commands, all relative to the current folder: they did not block in a subfolder. @ = folder of the scripts.
$oldPs = 'powershell -NoProfile -ExecutionPolicy Bypass -File @/hooks/pre-tool-guard.ps1'
$oldAntigravity = "$oldPs antigravity || bash @/hooks/pre-tool-guard.sh antigravity"
$oldGemini = 'echo `# <#` >/dev/null; if command -v powershell >/dev/null 2>&1; then ' + $oldPs +
    ' antigravity; else bash @/hooks/pre-tool-guard.sh antigravity; fi; exit 0 #> > $null; ' + $oldPs + ' antigravity; exit 0'

$guards = @(
    @{ Kit = 'claude'; Json = '.claude/settings.json'; Scripts = '.claude/hooks/pre-tool-guard'; Container = 'hooks'; EventName = 'PreToolUse'; AnyContainer = $false; OldCommands = @($oldPs.Replace('@', '.claude')) }
    @{ Kit = 'codex'; Json = '.codex/hooks.json'; Scripts = '.codex/hooks/pre-tool-guard'; Container = 'hooks'; EventName = 'PreToolUse'; AnyContainer = $false; OldCommands = @($oldPs.Replace('@', '.claude'), $oldPs.Replace('@', '.codex')) }
    @{ Kit = 'gemini'; Json = '.gemini/settings.json'; Scripts = '.gemini/hooks/pre-tool-guard'; Container = 'hooks'; EventName = 'BeforeTool'; AnyContainer = $false; OldCommands = @($oldGemini.Replace('@', '.claude'), $oldGemini.Replace('@', '.gemini')) }
    # Antigravity reads .agents/hooks.json, where any named group counts, and runs the scripts of .gemini/hooks.
    @{ Kit = 'gemini'; Json = '.agents/hooks.json'; Scripts = ''; Container = 'governance-guard'; EventName = 'PreToolUse'; AnyContainer = $true; OldCommands = @($oldAntigravity.Replace('@', '.claude'), $oldAntigravity.Replace('@', '.gemini')) }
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

function Test-OldScript {
    param([byte[]]$Bytes)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { return $oldScripts -ccontains [System.BitConverter]::ToString($sha.ComputeHash($Bytes)).Replace('-', '').ToLowerInvariant() } finally { $sha.Dispose() }
}

# New bytes of a JSON whose only guard registration is an older kit command; $null when it is anything else.
function Get-RegistrationUpdate {
    param([byte[]]$KitBytes, [byte[]]$UserBytes, [hashtable]$Guard)
    $kitText = $script:MddLatin1.GetString($KitBytes).Replace("`r", '')
    $userText = $script:MddLatin1.GetString($UserBytes)
    $user = Read-MddHookJson $userText $Guard.Container $Guard.EventName $Guard.AnyContainer
    if ($user.Commands.Count -ne 1) { return $null }
    # The project may have saved the same command with other escapes (\u0027, for example).
    if ($Guard.OldCommands -cnotcontains (ConvertFrom-Json "{`"v`":$($user.Commands[0])}").v) { return $null }
    $found = [regex]::Matches($userText, '"command"\s*:\s*' + [regex]::Escape($user.Commands[0]))
    if ($found.Count -ne 1) { return $null }
    $start = $found[0].Index
    $end = $start + $found[0].Length
    $kitCommand = (Read-MddHookJson $kitText $Guard.Container $Guard.EventName $Guard.AnyContainer).Commands[0]
    $new = '"command": ' + $kitCommand
    # Codex has one more key for Windows, which the older registration did not have.
    $windows = [regex]::Match($kitText, '"commandWindows"\s*:\s*"(?:[^"\\]|\\.)*pre-tool-guard\.(?:[^"\\]|\\.)*"')
    if ($windows.Success) {
        $open = $userText.LastIndexOf('{', $start)
        $close = $userText.IndexOf('}', $end)
        if ($userText.Substring($open, $close - $open).Contains('"commandWindows"')) { return $null }
        $line = [regex]::Match($userText.Substring(0, $start), '\r?\n[ \t]*\z')
        $new += ',' + $(if ($line.Success) { $line.Value } else { ' ' }) + $windows.Value
    }
    $updated = $userText.Substring(0, $start) + $new + $userText.Substring($end)
    $check = Read-MddHookJson $updated $Guard.Container $Guard.EventName $Guard.AnyContainer
    if ($check.Commands.Count -ne 1 -or $check.Commands[0] -cne $kitCommand) { return $null }
    return , $script:MddLatin1.GetBytes($updated)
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
            $current = Get-LfBytes $destination
            if ($script:MddLatin1.GetString($current) -cne $script:MddLatin1.GetString($bytes)) {
                if (-not (Test-OldScript $current)) { $conflicts.Add("$rel exists and is different from the kit. Compare it with $source") }
                elseif (-not $UpdateGuard) { $conflicts.Add("$rel is an older version of the kit guard. Run again with -UpdateGuard to update it.") }
                else { $plan.Add([pscustomobject]@{ Rel = $rel; Path = $destination; Bytes = $bytes; Before = [System.IO.File]::ReadAllBytes($destination); Action = 'update' }) }
            } else { $plan.Add([pscustomobject]@{ Rel = $rel; Path = $destination; Bytes = $null; Before = $null; Action = 'unchanged' }) }
            continue
        }
        # A missing JSON gets only the guard, not the rest of the kit file.
        if ($exists) { $before = [System.IO.File]::ReadAllBytes($destination); $original = $before; $action = 'merge' }
        else { $before = $script:MddLatin1.GetBytes("{}`n"); $original = $null; $action = 'create' }
        $update = $null
        try {
            $merge = Get-MddHookMerge -KitBytes ([System.IO.File]::ReadAllBytes($source)) -UserBytes $before -Container $guard.Container -EventName $guard.EventName -AnyContainer:$guard.AnyContainer
            if ($merge.Status -ceq 'different') { $update = Get-RegistrationUpdate -KitBytes ([System.IO.File]::ReadAllBytes($source)) -UserBytes $before -Guard $guard }
        } catch {
            $conflicts.Add("$rel is not plain JSON (comments, syntax error) or its hooks have an unexpected format.")
            continue
        }
        if ($null -ne $update) {
            if ($UpdateGuard) { $plan.Add([pscustomobject]@{ Rel = $rel; Path = $destination; Bytes = $update; Before = $original; Action = 'update' }) }
            else { $conflicts.Add("$rel registers the guard with an older command of the kit. Run again with -UpdateGuard to update it.") }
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
