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
$templateRoot = (Resolve-Path (Join-Path $languageRoot 'templates\spec-driven-project-codex-kit')).Path
$boilerplateRoot = (Resolve-Path (Join-Path $languageRoot 'mdd-boilerplate\memory')).Path

# Memory selection (CR-002 R2): only memory/, sdd/ merged on explicit -MigrateSdd. See scripts/lib/mdd-memory.ps1.
. (Join-Path $scriptDir 'lib\mdd-memory.ps1')
$targetRoot = Resolve-MddTargetRoot -Path $TargetRepoPath
$mddExitCode = Invoke-MddMemorySetup -TargetRoot $targetRoot -BoilerplateRoot $boilerplateRoot -DryRun:$DryRun -MigrateSdd:$MigrateSdd -KitTemplateRoot $templateRoot -KitPaths @('CODEX.md', 'AGENTS.md', '.codex')
if ($mddExitCode -ne 0) { exit $mddExitCode }
if ($DryRun) {
    Write-Host 'Dry run finished: nothing was written (neither kit files nor memory).'
    exit 0
}
[void][System.IO.Directory]::CreateDirectory($targetRoot)
$installedFiles = [System.Collections.Generic.List[string]]::new()

function Copy-CodexFile {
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

function Copy-CodexTree {
    param([string]$SourceRoot, [string]$DestinationRoot)

    New-Item -ItemType Directory -Force -Path $DestinationRoot | Out-Null
    Get-ChildItem -LiteralPath $SourceRoot -Recurse -Force | ForEach-Object {
        $relativePath = $_.FullName.Substring($SourceRoot.Length).TrimStart([char[]]@('\', '/'))
        $targetPath = Join-Path $DestinationRoot $relativePath
        if ($_.PSIsContainer) {
            New-Item -ItemType Directory -Force -Path $targetPath | Out-Null
        } else {
            Copy-CodexFile -SourcePath $_.FullName -DestinationPath $targetPath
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

foreach ($filename in @('CODEX.md', 'AGENTS.md')) {
    Copy-CodexFile -SourcePath (Join-Path $templateRoot $filename) -DestinationPath (Join-Path $targetRoot $filename)
}
Copy-CodexTree -SourceRoot (Join-Path $templateRoot '.codex') -DestinationRoot (Join-Path $targetRoot '.codex')
Set-AgentIdentity

Write-MddHookTargetWarnings -TargetRoot $targetRoot -JsonFiles @((Join-Path $targetRoot '.codex\hooks.json')) | Out-Null

# Final check after the kit copy (section 9, I2): warning only.
Write-MddFinalEntrypointCheck -TargetRoot $targetRoot

Write-Host 'Spec-Driven Codex Kit installation finished.'
