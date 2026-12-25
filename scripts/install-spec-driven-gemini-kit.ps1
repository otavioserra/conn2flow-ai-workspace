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

# Hook registration (REQ-149): an existing JSON is never overwritten, not even with -Force. The merge itself
# (Get-MddHookMerge) lives in scripts/lib/mdd-memory.ps1, shared with install-pre-tool-guard.ps1.
function Install-HookRegistration {
    param([string]$RelativePath, [string]$Container, [string]$EventName, [switch]$AnyContainer)

    $source = Join-Path $templateRoot $RelativePath
    $destination = Join-Path $targetRoot $RelativePath
    if (-not (Test-Path -LiteralPath $destination)) { Copy-GeminiFile -SourcePath $source -DestinationPath $destination; return }

    try {
        $merge = Get-MddHookMerge -KitBytes ([System.IO.File]::ReadAllBytes($source)) -UserBytes ([System.IO.File]::ReadAllBytes($destination)) -Container $Container -EventName $EventName -AnyContainer:$AnyContainer
    } catch {
        Write-Host "Warning: $destination was kept unchanged: it is not plain JSON (comments, syntax error) or its hooks have an unexpected format. Add the hook block by hand from $source"
        return
    }
    if ($merge.Status -ceq 'registered') { Write-Host "Governance hook already registered: $destination"; return }
    if ($merge.Status -ceq 'different') { Write-Host "Warning: $destination registers the governance hook with a command different from the kit. The file was kept; compare it with $source"; return }
    [System.IO.File]::WriteAllBytes($destination, $merge.Bytes)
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
