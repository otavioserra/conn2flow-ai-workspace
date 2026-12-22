param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRepoPath,

    [switch]$Force,

    [string]$AgentPrefix = '',

    [ValidateSet('pt-br', 'en')]
    [string]$Language = 'pt-br',

    [switch]$DryRun,

    [switch]$MigrateSdd
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$languageRoot = (Resolve-Path (Join-Path $scriptDir "..\templates\$Language")).Path
$templateRoot = (Resolve-Path (Join-Path $languageRoot 'templates\spec-driven-project-copilot-kit')).Path
$boilerplateRoot = (Resolve-Path (Join-Path $languageRoot 'mdd-boilerplate\memory')).Path

# Memory selection (CR-002 R2): only memory/, sdd/ merged on explicit -MigrateSdd. See scripts/lib/mdd-memory.ps1.
. (Join-Path $scriptDir 'lib\mdd-memory.ps1')
$targetRoot = Resolve-MddTargetRoot -Path $TargetRepoPath

$copyItems = @(
    @{ Source = '.github'; Destination = '.github' }
)

# Agent profiles: 'mdd' is the current family, 'sdd' the legacy one.
$agentRoles = @('coordinator', 'implementer', 'reviewer')
$currentAgentFamily = 'mdd'
$legacyAgentFamily = 'sdd'
$agentExtension = '.agent.md'

function Get-KitAgentFamily {
    param([string]$AgentsSourceDir)

    foreach ($family in @($currentAgentFamily, $legacyAgentFamily)) {
        $complete = $true
        foreach ($role in $agentRoles) {
            if (-not (Test-Path -LiteralPath (Join-Path $AgentsSourceDir "$family-$role$agentExtension"))) {
                $complete = $false
                break
            }
        }
        if ($complete) { return $family }
    }

    return ''
}

$kitAgentFamily = Get-KitAgentFamily -AgentsSourceDir (Join-Path $templateRoot '.github\agents')
$agentFamilyForNames = $kitAgentFamily
if ([string]::IsNullOrWhiteSpace($agentFamilyForNames)) { $agentFamilyForNames = $legacyAgentFamily }

$coordinatorAgent = "$agentFamilyForNames-coordinator"
$reviewerAgent = "$agentFamilyForNames-reviewer"

if (-not [string]::IsNullOrWhiteSpace($AgentPrefix)) {
    $coordinatorAgent = "$AgentPrefix-$agentFamilyForNames-coordinator"
    $reviewerAgent = "$AgentPrefix-$agentFamilyForNames-reviewer"
}

$promptAgentBindings = @{
    '.github\prompts\start-sdd-slice.prompt.md' = $coordinatorAgent
    '.github\prompts\continue-sdd-batch.prompt.md' = $coordinatorAgent
    '.github\prompts\raise-spec-change.prompt.md' = $coordinatorAgent
    '.github\prompts\review-current-batch.prompt.md' = $reviewerAgent
}

$promptExisted = @{}
foreach ($promptRelativePath in $promptAgentBindings.Keys) {
    $promptExisted[$promptRelativePath] = Test-Path (Join-Path $targetRoot $promptRelativePath)
}

$specializedMarkers = @(
    '.github\agents\nexus-sdd-coordinator.agent.md',
    '.github\agents\nexus-mdd-coordinator.agent.md',
    '.github\skills\nexus-validation\SKILL.md',
    '.github\hooks\nexus-sdd-session-start.json'
)

foreach ($marker in $specializedMarkers) {
    $markerPath = Join-Path $targetRoot $marker
    if (Test-Path $markerPath) {
        throw "Target repo already contains specialized Nexus SDD customizations ($marker). Do not install the generic Spec-Driven kit over it. Update the specialized files directly instead."
    }
}

$mddExitCode = Invoke-MddMemorySetup -TargetRoot $targetRoot -BoilerplateRoot $boilerplateRoot -DryRun:$DryRun -MigrateSdd:$MigrateSdd -KitTemplateRoot $templateRoot -KitPaths @('.github')
if ($mddExitCode -ne 0) { exit $mddExitCode }
if ($DryRun) {
    Write-Host 'Dry run finished: nothing was written (neither kit files nor memory).'
    exit 0
}
[void][System.IO.Directory]::CreateDirectory($targetRoot)

function Write-Utf8NoBom {
    param([string]$Path, [string]$Content)

    $encoding = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Path, $Content, $encoding)
}

function Rename-AgentFile {
    param([string]$AgentsDir, [string]$OldName, [string]$NewName)

    $oldPath = Join-Path $AgentsDir "$OldName$agentExtension"
    $newPath = Join-Path $AgentsDir "$NewName$agentExtension"

    if (-not (Test-Path -LiteralPath $oldPath)) { return '' }

    if (Test-Path -LiteralPath $newPath) {
        Write-Warning "Agent kept for human review, both files exist and nothing was removed: $oldPath and $newPath"
        return ''
    }

    Move-Item -LiteralPath $oldPath -Destination $newPath
    $content = [System.IO.File]::ReadAllText($newPath)
    $pattern = '(?m)^name:[ \t]*' + [regex]::Escape($OldName) + '([ \t]*\r?)$'
    $updated = [regex]::Replace($content, $pattern, ('name: ' + $NewName + '${1}'))
    if ($updated -ne $content) {
        Write-Utf8NoBom -Path $newPath -Content $updated
    }
    Write-Host "Renamed agent (local content preserved): $oldPath -> $newPath"
    return $newPath
}

function Update-TextFile {
    param([string]$Path, [string]$Pattern, [string]$Replacement)

    $content = [System.IO.File]::ReadAllText($Path)
    $updated = [regex]::Replace($content, $Pattern, $Replacement)
    if ($updated -ne $content) {
        Write-Utf8NoBom -Path $Path -Content $updated
        Write-Host "Updated legacy agent reference: $Path"
    }
}

# After a legacy migration, references to sdd-<role> (with or without prefix)
# point to mdd-<role> (handoffs, bound prompts), and migrated profiles link
# mdd-workflow when the kit ships it.
function Update-LegacyAgentReferences {
    param([string]$RepoRoot, [string[]]$MigratedFiles)

    $rolePattern = '(?<![A-Za-z0-9_])' + $legacyAgentFamily + '-(' + ($agentRoles -join '|') + ')(?![A-Za-z0-9_-])'
    $githubRoot = Join-Path $RepoRoot '.github'
    if (Test-Path -LiteralPath $githubRoot) {
        foreach ($file in Get-ChildItem -LiteralPath $githubRoot -Recurse -File) {
            Update-TextFile -Path $file.FullName -Pattern $rolePattern -Replacement ($currentAgentFamily + '-$1')
        }
    }

    if (Test-Path -LiteralPath (Join-Path $templateRoot '.github\skills\mdd-workflow')) {
        foreach ($file in $MigratedFiles) {
            Update-TextFile -Path $file -Pattern '(?<![A-Za-z0-9_-])sdd-workflow(?![A-Za-z0-9_-])' -Replacement 'mdd-workflow'
        }
    }
}

function Migrate-AgentNames {
    param(
        [string]$RepoRoot,
        [string]$KitFamily,
        [string]$Prefix
    )

    if ([string]::IsNullOrWhiteSpace($KitFamily)) { return }

    $agentsDir = Join-Path $RepoRoot '.github\agents'
    if (-not (Test-Path -LiteralPath $agentsDir)) { return }

    $namePrefixes = @('')
    if (-not [string]::IsNullOrWhiteSpace($Prefix)) { $namePrefixes += "$Prefix-" }

    # Legacy sdd-* profiles become mdd-* only when the kit ships mdd-*.
    if ($KitFamily -eq $currentAgentFamily) {
        $migratedFiles = @()
        foreach ($namePrefix in $namePrefixes) {
            foreach ($role in $agentRoles) {
                $migrated = Rename-AgentFile -AgentsDir $agentsDir -OldName "$namePrefix$legacyAgentFamily-$role" -NewName "$namePrefix$KitFamily-$role"
                if ($migrated) { $migratedFiles += $migrated }
            }
        }
        if ($migratedFiles.Count -gt 0) {
            Update-LegacyAgentReferences -RepoRoot $RepoRoot -MigratedFiles $migratedFiles
        }
    }

    # An unprefixed install receiving a prefix keeps its local content.
    if (-not [string]::IsNullOrWhiteSpace($Prefix)) {
        foreach ($role in $agentRoles) {
            Rename-AgentFile -AgentsDir $agentsDir -OldName "$KitFamily-$role" -NewName "$Prefix-$KitFamily-$role" | Out-Null
        }
    }
}

function Copy-MergedTree {
    param(
        [string]$SourceRoot,
        [string]$DestinationRoot,
        [bool]$Overwrite,
        [hashtable]$RenameMap = @{}
    )

    if (-not (Test-Path $DestinationRoot)) {
        New-Item -ItemType Directory -Path $DestinationRoot -Force | Out-Null
    }

    foreach ($entry in Get-ChildItem -LiteralPath $SourceRoot -Recurse -Force) {
        $relativePath = $entry.FullName.Substring($SourceRoot.Length).TrimStart([char[]]@('\', '/'))
        if ($RenameMap.ContainsKey($relativePath)) {
            $relativePath = $RenameMap[$relativePath]
        }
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

function Rebind-AgentPrefix {
    param(
        [string]$RepoRoot,
        [string]$Prefix,
        [string]$KitFamily
    )

    if ([string]::IsNullOrWhiteSpace($Prefix) -or [string]::IsNullOrWhiteSpace($KitFamily)) {
        return
    }

    # Agent files were already renamed before the copy (Migrate-AgentNames and the
    # copy rename map). Only references are rebound here, idempotently: a name
    # preceded by a letter, digit, '_' or '-' is already prefixed and is skipped.
    $mappings = @()
    foreach ($role in $agentRoles) {
        $mappings += @{ Old = "$KitFamily-$role"; New = "$Prefix-$KitFamily-$role" }
    }

    $githubRoot = Join-Path $RepoRoot '.github'
    if (-not (Test-Path $githubRoot)) {
        return
    }

    foreach ($file in Get-ChildItem -Path $githubRoot -Recurse -File) {
        $content = [System.IO.File]::ReadAllText($file.FullName)
        $updated = $content

        foreach ($mapping in $mappings) {
            $pattern = '(?<![A-Za-z0-9_-])' + [regex]::Escape($mapping.Old)
            $updated = [regex]::Replace($updated, $pattern, $mapping.New.Replace('$', '$$'))
        }

        if ($updated -ne $content) {
            Write-Utf8NoBom -Path $file.FullName -Content $updated
        }
    }
}

Migrate-AgentNames -RepoRoot $targetRoot -KitFamily $kitAgentFamily -Prefix $AgentPrefix
$agentRenameMap = @{}
if (-not [string]::IsNullOrWhiteSpace($AgentPrefix) -and -not [string]::IsNullOrWhiteSpace($kitAgentFamily)) {
    foreach ($role in $agentRoles) {
        $agentRenameMap["agents\$kitAgentFamily-$role$agentExtension"] = "agents\$AgentPrefix-$kitAgentFamily-$role$agentExtension"
    }
}

foreach ($item in $copyItems) {
    $sourcePath = Join-Path $templateRoot $item.Source
    $destinationPath = Join-Path $targetRoot $item.Destination

    Copy-MergedTree -SourceRoot $sourcePath -DestinationRoot $destinationPath -Overwrite ([bool]$Force) -RenameMap $agentRenameMap
}

# The old project/<front> layout is reported, never moved into sdd/.
Write-MddLegacyProjectWarning -TargetRoot $targetRoot
Rebind-AgentPrefix -RepoRoot $targetRoot -Prefix $AgentPrefix -KitFamily $kitAgentFamily

foreach ($binding in $promptAgentBindings.GetEnumerator()) {
    if (-not $Force -and $promptExisted[$binding.Key]) {
        continue
    }

    $promptPath = Join-Path $targetRoot $binding.Key
    if (-not (Test-Path $promptPath)) {
        continue
    }

    $content = [System.IO.File]::ReadAllText($promptPath)
    $updatedContent = $content -replace 'agent:\s*agent', "agent: $($binding.Value)"
    if ($updatedContent -ne $content) {
        Write-Utf8NoBom -Path $promptPath -Content $updatedContent
        Write-Host "Bound prompt to agent: $promptPath -> $($binding.Value)"
    }
}

Write-MddHookTargetWarnings -TargetRoot $targetRoot -JsonFiles @(Get-ChildItem -LiteralPath (Join-Path $targetRoot '.github\hooks') -Filter '*.json' -File -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) | Out-Null

# Final check after the kit copy (section 9, I2): warning only.
Write-MddFinalEntrypointCheck -TargetRoot $targetRoot

Write-Host 'Spec-Driven Copilot Kit installation finished.'
