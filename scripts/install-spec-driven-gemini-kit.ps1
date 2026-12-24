param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRepoPath,

    [switch]$Force,

    [string]$AgentPrefix = "",

    [ValidateSet('pt-br', 'en')]
    [string]$Language = 'pt-br',

    [switch]$DryRun,

    [switch]$MigrateSdd
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$languageRoot = (Resolve-Path (Join-Path $scriptDir "..\templates\$Language")).Path
$templateRoot = (Resolve-Path (Join-Path $languageRoot 'templates\spec-driven-project-gemini-kit')).Path
$boilerplateRoot = (Resolve-Path (Join-Path $languageRoot 'mdd-boilerplate\memory')).Path

# Memory selection (CR-002 R2): only memory/, sdd/ merged on explicit -MigrateSdd. See scripts/lib/mdd-memory.ps1.
. (Join-Path $scriptDir 'lib\mdd-memory.ps1')
$targetRoot = Resolve-MddTargetRoot -Path $TargetRepoPath
$mddExitCode = Invoke-MddMemorySetup -TargetRoot $targetRoot -BoilerplateRoot $boilerplateRoot -DryRun:$DryRun -MigrateSdd:$MigrateSdd -KitTemplateRoot $templateRoot -KitPaths @('GEMINI.md', '.geminiignore', '.aiexclude', '.gemini', '.agents')
if ($mddExitCode -ne 0) { exit $mddExitCode }
if ($DryRun) {
    Write-Host 'Dry run finished: nothing was written (neither kit files nor memory).'
    exit 0
}
[void][System.IO.Directory]::CreateDirectory($targetRoot)
$installedFiles = [System.Collections.Generic.List[string]]::new()

function Copy-GeminiFile {
    param([string]$SourcePath, [string]$DestinationPath)

    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $DestinationPath) | Out-Null
    if ((Test-Path -LiteralPath $DestinationPath) -and -not $Force) {
        Write-Host "Skipping existing file: $DestinationPath"
        return
    }

    Copy-Item -LiteralPath $SourcePath -Destination $DestinationPath -Force
    $script:installedFiles.Add($DestinationPath)
    Write-Host "Installed: $DestinationPath"
}

# Hook registration (REQ-149): an existing JSON is never overwritten, not even with -Force. The kit
# block is inserted as text, so every byte of the user stays. Same scanner and rules as the .sh pair.
$script:jsonToken = [regex]'\G(?:(?<s>"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]))*")|(?<n>-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][-+]?[0-9]+)?)|(?<l>true|false|null)|(?<p>[{}\[\]:,]))'

function Read-JsonToken($j) {
    while ($j.P -lt $j.S.Length -and " `t`r`n".IndexOf($j.S[$j.P]) -ge 0) { $j.P++ }
    $j.TS = $j.P
    if ($j.P -ge $j.S.Length) { $j.T = 'eof'; return }
    $m = $script:jsonToken.Match($j.S, $j.P)
    if (-not $m.Success) { throw 'invalid JSON' }
    $j.P += $m.Length
    $j.T = if ($m.Groups['p'].Success) { $m.Value } elseif ($m.Groups['s'].Success) { 's' } else { 'v' }
}
function Get-JsonTokenText($j) { return $j.S.Substring($j.TS, $j.P - $j.TS) }

# Id: r = root, c = container, e = event array. Records where each one starts, ends and accepts members.
function Read-JsonValue($j, [int]$Depth, [string]$Id, [string]$Key) {
    if ($j.T -ceq 's' -or $j.T -ceq 'v') {
        if ($j.T -ceq 's' -and $Key -ceq '"command"' -and $j.K[2] -ceq $j.Event -and ($j.AnyContainer -or $j.K[1] -ceq $j.Container)) {
            $text = Get-JsonTokenText $j
            if ($text.Contains('pre-tool-guard.')) { $j.Commands.Add($text) }
        }
        return
    }
    if (($j.T -cne '{' -and $j.T -cne '[') -or $Depth -gt 60) { throw 'invalid JSON' }
    $open = $j.T
    $close = if ($open -ceq '{') { '}' } else { ']' }
    if ($Id) { $j.Type[$Id] = $open; $j.Open[$Id] = $j.P }
    Read-JsonToken $j
    if ($j.T -ceq $close) { return }
    while ($true) {
        $child = ''; $name = ''; $start = $j.TS
        if ($open -ceq '{') {
            if ($j.T -cne 's') { throw 'invalid JSON' }
            $name = Get-JsonTokenText $j
            if ($Depth -le 1 -and $name.Contains('\')) { throw 'escaped key' }
            Read-JsonToken $j
            if ($j.T -cne ':') { throw 'invalid JSON' }
            Read-JsonToken $j
            if ($Depth -eq 0 -and $name -ceq $j.Container) { $child = 'c' } elseif ($Id -ceq 'c' -and $name -ceq $j.Event) { $child = 'e' }
        }
        if ($Depth -lt 2) { $j.K[$Depth + 1] = $name }
        if ($child) {
            if ($j.Start.ContainsKey($child)) { throw 'duplicate key' }
            $j.Start[$child] = $start
        }
        Read-JsonValue $j ($Depth + 1) $child $name
        if ($child) { $j.End[$child] = $j.P }
        if ($Id) { $j.Last[$Id] = $j.P }
        if ($Id -ceq 'e' -and -not $j.Start.ContainsKey('i')) { $j.Start['i'] = $start; $j.End['i'] = $j.P }
        Read-JsonToken $j
        if ($j.T -ceq $close) { return }
        if ($j.T -cne ',') { throw 'invalid JSON' }
        Read-JsonToken $j
    }
}
function Read-HookJson([string]$Text, [string]$Container, [string]$EventName, [bool]$AnyContainer) {
    $j = @{ S = $Text; P = 0; TS = 0; T = ''; K = @('', '', ''); Container = "`"$Container`""; Event = "`"$EventName`""; AnyContainer = $AnyContainer
        Type = @{}; Open = @{}; Last = @{}; Start = @{}; End = @{}; Commands = [System.Collections.Generic.List[string]]::new() }
    if ($Text.StartsWith([string][char]239 + [char]187 + [char]191, [StringComparison]::Ordinal)) { $j.P = 3 }
    Read-JsonToken $j
    if ($j.T -cne '{') { throw 'not an object' }
    Read-JsonValue $j 0 'r' ''
    Read-JsonToken $j
    if ($j.T -cne 'eof') { throw 'invalid JSON' }
    if (($j.Start.ContainsKey('c') -and $j.Type['c'] -cne '{') -or ($j.Start.ContainsKey('e') -and $j.Type['e'] -cne '[')) { throw 'unexpected type' }
    return $j
}
function Install-HookRegistration {
    param([string]$RelativePath, [string]$Container, [string]$EventName, [switch]$AnyContainer)

    $source = Join-Path $templateRoot $RelativePath
    $destination = Join-Path $targetRoot $RelativePath
    if (-not (Test-Path -LiteralPath $destination)) { Copy-GeminiFile -SourcePath $source -DestinationPath $destination; return }

    # Latin-1 maps each byte to one character: nothing outside the inserted block changes.
    $latin1 = [System.Text.Encoding]::GetEncoding(28591)
    try {
        $kitText = $latin1.GetString([System.IO.File]::ReadAllBytes($source)).Replace("`r", '')
        $userText = $latin1.GetString([System.IO.File]::ReadAllBytes($destination))
        $kit = Read-HookJson $kitText $Container $EventName ([bool]$AnyContainer)
        $user = Read-HookJson $userText $Container $EventName ([bool]$AnyContainer)
        if ($user.Commands.Count -gt 0) {
            if ($user.Commands.Contains($kit.Commands[0])) { Write-Host "Governance hook already registered: $destination" }
            else { Write-Host "Warning: $destination registers the governance hook with a command different from the kit. The file was kept; compare it with $source" }
            return
        }
        # Deepest level that already exists: r gets the container, c gets the event, e gets the item.
        $at = 'r'; $piece = 'c'; $indent = ''
        if ($user.Start.ContainsKey('e')) { $at = 'e'; $piece = 'i'; $indent = '    ' } elseif ($user.Start.ContainsKey('c')) { $at = 'c'; $piece = 'e'; $indent = '  ' }
        $block = "`n$indent  " + $kitText.Substring($kit.Start[$piece], $kit.End[$piece] - $kit.Start[$piece])
        if ($user.Last.ContainsKey($at)) { $position = $user.Last[$at]; $block = ',' + $block }
        else { $position = $user.Open[$at]; $block += "`n$indent" }
        if ($userText.Contains("`r`n")) { $block = $block.Replace("`n", "`r`n") }
        $merged = $userText.Insert($position, $block)
        if (-not (Read-HookJson $merged $Container $EventName ([bool]$AnyContainer)).Commands.Contains($kit.Commands[0])) { throw 'merge check failed' }
    } catch {
        Write-Host "Warning: $destination was kept unchanged: it is not plain JSON (comments, syntax error) or its hooks have an unexpected format. Add the hook block by hand from $source"
        return
    }
    [System.IO.File]::WriteAllBytes($destination, $latin1.GetBytes($merged))
    Write-Host "Merged governance hook into: $destination"
}

function Copy-GeminiTree {
    param([string]$SourceRoot, [string]$DestinationRoot)

    New-Item -ItemType Directory -Force -Path $DestinationRoot | Out-Null
    Get-ChildItem -LiteralPath $SourceRoot -Recurse -Force | ForEach-Object {
        $relativePath = $_.FullName.Substring($SourceRoot.Length).TrimStart([char[]]@('\', '/'))
        $targetPath = Join-Path $DestinationRoot $relativePath
        if ($_.PSIsContainer) {
            New-Item -ItemType Directory -Force -Path $targetPath | Out-Null
        } elseif ($_.FullName -ne (Join-Path $templateRoot '.gemini\settings.json')) {
            Copy-GeminiFile -SourcePath $_.FullName -DestinationPath $targetPath
        }
    }
}

function Set-AgentIdentity {
    $agentName = if ([string]::IsNullOrWhiteSpace($AgentPrefix)) { 'sdd-executor' } else { "$AgentPrefix-sdd-executor" }
    foreach ($file in $installedFiles) {
        $content = Get-Content -LiteralPath $file -Raw -Encoding UTF8
        if ($content.Contains('{{AGENT_NAME}}')) {
            $content.Replace('{{AGENT_NAME}}', $agentName) | Set-Content -LiteralPath $file -NoNewline -Encoding UTF8
        }
    }
}

foreach ($filename in @('GEMINI.md', '.geminiignore', '.aiexclude')) {
    Copy-GeminiFile -SourcePath (Join-Path $templateRoot $filename) -DestinationPath (Join-Path $targetRoot $filename)
}
Copy-GeminiTree -SourceRoot (Join-Path $templateRoot '.gemini') -DestinationRoot (Join-Path $targetRoot '.gemini')
# Gemini CLI reads .gemini/settings.json; Antigravity reads .agents/hooks.json, where any named group counts.
Install-HookRegistration -RelativePath '.gemini/settings.json' -Container 'hooks' -EventName 'BeforeTool'
Install-HookRegistration -RelativePath '.agents/hooks.json' -Container 'governance-guard' -EventName 'PreToolUse' -AnyContainer
Set-AgentIdentity

Write-MddHookTargetWarnings -TargetRoot $targetRoot -JsonFiles @((Join-Path $targetRoot '.gemini\hooks.json'), (Join-Path $targetRoot '.agents\hooks.json')) | Out-Null

# Final check after the kit copy (section 9, I2): warning only.
Write-MddFinalEntrypointCheck -TargetRoot $targetRoot

Write-Host 'Spec-Driven Gemini Kit installation finished.'
