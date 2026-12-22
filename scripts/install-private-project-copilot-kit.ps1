param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRepoPath,

    [switch]$Force,

    [string]$AgentPrefix,

    [ValidateSet('pt-br', 'en')]
    [string]$Language = 'pt-br',

    [switch]$DryRun,

    [switch]$MigrateSdd
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$languageRoot = (Resolve-Path (Join-Path $scriptDir "..\templates\$Language")).Path
$templateRoot = (Resolve-Path (Join-Path $languageRoot 'templates\private-project-copilot-kit')).Path
$boilerplateRoot = (Resolve-Path (Join-Path $languageRoot 'mdd-boilerplate\memory')).Path

# Memory selection (CR-002 R2): only memory/, sdd/ merged on explicit -MigrateSdd. See scripts/lib/mdd-memory.ps1.
. (Join-Path $scriptDir 'lib\mdd-memory.ps1')
$targetRoot = Resolve-MddTargetRoot -Path $TargetRepoPath
$mddExitCode = Invoke-MddMemorySetup -TargetRoot $targetRoot -BoilerplateRoot $boilerplateRoot -DryRun:$DryRun -MigrateSdd:$MigrateSdd -KitTemplateRoot $templateRoot -KitPaths @('.github', 'docs')
if ($mddExitCode -ne 0) { exit $mddExitCode }
if ($DryRun) {
    Write-Host 'Dry run finished: nothing was written (neither kit files nor memory).'
    exit 0
}
[void][System.IO.Directory]::CreateDirectory($targetRoot)

$copyItems = @(
    @{ Source = '.github'; Destination = '.github' },
    @{ Source = 'docs'; Destination = 'docs' }
    # Hook scripts ship in .github/hooks/scripts/ (outside memory/); the legacy template scripts/hooks/ is no longer installed.
)

function Copy-MergedTree {
    param(
        [string]$SourceRoot,
        [string]$DestinationRoot,
        [bool]$Overwrite
    )

    if (-not (Test-Path $DestinationRoot)) {
        New-Item -ItemType Directory -Path $DestinationRoot -Force | Out-Null
    }

    foreach ($entry in Get-ChildItem -LiteralPath $SourceRoot -Recurse -Force) {
        $relativePath = $entry.FullName.Substring($SourceRoot.Length).TrimStart([char[]]@('\', '/'))
        $targetPath = Join-Path $DestinationRoot $relativePath

        if ($entry.PSIsContainer) {
            if (-not (Test-Path $targetPath)) {
                New-Item -ItemType Directory -Path $targetPath -Force | Out-Null
            }
            continue
        }

        $targetParent = Split-Path -Parent $targetPath
        if (-not (Test-Path $targetParent)) {
            New-Item -ItemType Directory -Path $targetParent -Force | Out-Null
        }

        if ((Test-Path $targetPath) -and -not $Overwrite) {
            Write-Host "Skipping existing file: $targetPath"
            continue
        }

        Copy-Item $entry.FullName $targetPath -Force
        Write-Host "Installed: $targetPath"
    }
}

foreach ($item in $copyItems) {
    $sourcePath = Join-Path $templateRoot $item.Source
    $destinationPath = Join-Path $targetRoot $item.Destination

    Copy-MergedTree -SourceRoot $sourcePath -DestinationRoot $destinationPath -Overwrite ([bool]$Force)
}


function Bind-PromptAgents {
    param(
        [string]$RepoRoot,
        [string]$Prefix
    )

    $coordinatorName = 'private-project-coordinator'
    $reviewerName = 'private-project-reviewer'

    if (-not [string]::IsNullOrWhiteSpace($Prefix)) {
        $coordinatorName = "$Prefix-coordinator"
        $reviewerName = "$Prefix-reviewer"
    }

    $bindings = @(
        @{ Path = '.github\prompts\private-project-kickoff.prompt.md'; Agent = $coordinatorName },
        @{ Path = '.github\prompts\continue-private-work.prompt.md'; Agent = $coordinatorName },
        @{ Path = '.github\prompts\review-private-work.prompt.md'; Agent = $reviewerName }
    )

    foreach ($binding in $bindings) {
        $promptPath = Join-Path $RepoRoot $binding.Path
        if (-not (Test-Path $promptPath)) {
            continue
        }

        $content = [System.IO.File]::ReadAllText($promptPath)
        $updated = $content -replace '(?m)^agent:[ \t]*agent(?=\r?$)', "agent: $($binding.Agent)"
        if ($updated -ne $content) {
            [System.IO.File]::WriteAllText($promptPath, $updated, (New-Object System.Text.UTF8Encoding($false)))
        }
    }
}

function Rebind-AgentPrefix {
    param(
        [string]$RepoRoot,
        [string]$Prefix
    )

    if ([string]::IsNullOrWhiteSpace($Prefix)) {
        return
    }

    $mappings = @(
        @{ Old = 'private-project-coordinator'; New = "$Prefix-coordinator" },
        @{ Old = 'private-project-implementer'; New = "$Prefix-implementer" },
        @{ Old = 'private-project-reviewer'; New = "$Prefix-reviewer" }
    )

    $agentsDir = Join-Path $RepoRoot '.github\agents'

    foreach ($mapping in $mappings) {
        $oldPath = Join-Path $agentsDir ($mapping.Old + '.agent.md')
        $newFileName = $mapping.New + '.agent.md'

        if (Test-Path $oldPath) {
            Rename-Item -LiteralPath $oldPath -NewName $newFileName -Force
        }
    }

    $githubRoot = Join-Path $RepoRoot '.github'
    if (-not (Test-Path $githubRoot)) {
        return
    }

    foreach ($file in Get-ChildItem -Path $githubRoot -Recurse -File | Where-Object { $_.Extension -eq '.md' }) {
        $content = Get-Content -LiteralPath $file.FullName -Raw
        $updated = $content

        foreach ($mapping in $mappings) {
            $updated = $updated.Replace($mapping.Old, $mapping.New)
        }

        if ($updated -ne $content) {
            Set-Content -LiteralPath $file.FullName -Value $updated -Encoding utf8
        }
    }
}

Bind-PromptAgents -RepoRoot $targetRoot -Prefix $AgentPrefix
Rebind-AgentPrefix -RepoRoot $targetRoot -Prefix $AgentPrefix

Write-MddHookTargetWarnings -TargetRoot $targetRoot -JsonFiles @(Get-ChildItem -LiteralPath (Join-Path $targetRoot '.github\hooks') -Filter '*.json' -File -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) | Out-Null

# Final check after the kit copy (section 9, I2): warning only.
Write-MddFinalEntrypointCheck -TargetRoot $targetRoot

Write-Host 'Private Project Copilot Kit installation finished.'