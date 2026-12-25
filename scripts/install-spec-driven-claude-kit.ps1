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
$templateRoot = (Resolve-Path (Join-Path $languageRoot "templates\spec-driven-project-claude-kit")).Path
$boilerplateRoot = (Resolve-Path (Join-Path $languageRoot "mdd-boilerplate\memory")).Path

# Memory selection (CR-002 R2): only memory/, sdd/ merged on explicit -MigrateSdd. See scripts/lib/mdd-memory.ps1.
. (Join-Path $scriptDir 'lib\mdd-memory.ps1')
$targetRoot = Resolve-MddTargetRoot -Path $TargetRepoPath
$mddExitCode = Invoke-MddMemorySetup -TargetRoot $targetRoot -BoilerplateRoot $boilerplateRoot -DryRun:$DryRun -MigrateSdd:$MigrateSdd -KitTemplateRoot $templateRoot -KitPaths @('CLAUDE.md', '.worktreeinclude', '.claude', 'gestor/modulos/CLAUDE.md', 'resources/CLAUDE.md', 'cli/CLAUDE.md')
if ($mddExitCode -ne 0) { exit $mddExitCode }
if ($DryRun) {
    Write-Host 'Dry run finished: nothing was written (neither kit files nor memory).'
    exit 0
}
[void][System.IO.Directory]::CreateDirectory($targetRoot)

# Agent profiles: 'mdd' is the current family, 'sdd' the legacy one.
$agentRoles = @('coordinator', 'implementer', 'reviewer')
$currentAgentFamily = 'mdd'
$legacyAgentFamily = 'sdd'

function Get-KitAgentFamily {
    param([string]$AgentsSourceDir)

    foreach ($family in @($currentAgentFamily, $legacyAgentFamily)) {
        $complete = $true
        foreach ($role in $agentRoles) {
            if (-not (Test-Path -LiteralPath (Join-Path $AgentsSourceDir "$family-$role.md"))) {
                $complete = $false
                break
            }
        }
        if ($complete) { return $family }
    }

    return ''
}

$kitAgentFamily = Get-KitAgentFamily -AgentsSourceDir (Join-Path $templateRoot '.claude\agents')

function Write-Utf8NoBom {
    param([string]$Path, [string]$Content)

    $encoding = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Path, $Content, $encoding)
}

function Rename-AgentFile {
    param([string]$AgentsDir, [string]$OldName, [string]$NewName)

    $oldPath = Join-Path $AgentsDir "$OldName.md"
    $newPath = Join-Path $AgentsDir "$NewName.md"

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
# point to mdd-<role>, and migrated profiles list mdd-workflow when the kit ships it.
function Update-LegacyAgentReferences {
    param([string]$RepoRoot, [string[]]$MigratedFiles)

    $rolePattern = '(?<![A-Za-z0-9_])' + $legacyAgentFamily + '-(' + ($agentRoles -join '|') + ')(?![A-Za-z0-9_-])'
    $candidateFiles = @()
    $claudePath = Join-Path $RepoRoot 'CLAUDE.md'
    if (Test-Path -LiteralPath $claudePath) { $candidateFiles += $claudePath }
    $claudeRoot = Join-Path $RepoRoot '.claude'
    if (Test-Path -LiteralPath $claudeRoot) {
        $candidateFiles += @(Get-ChildItem -LiteralPath $claudeRoot -Recurse -File | ForEach-Object { $_.FullName })
    }
    foreach ($file in $candidateFiles) {
        Update-TextFile -Path $file -Pattern $rolePattern -Replacement ($currentAgentFamily + '-$1')
    }

    if (Test-Path -LiteralPath (Join-Path $templateRoot '.claude\skills\mdd-workflow')) {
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

    $agentsDir = Join-Path $RepoRoot '.claude\agents'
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

# An existing settings.json is never overwritten, not even with -Force (REQ-159): it holds permissions.deny and
# hooks of the project. Only the guard registration is inserted. Get-MddHookMerge lives in scripts/lib/mdd-memory.ps1.
function Merge-ClaudeSettings {
    param([string]$SourcePath, [string]$DestinationPath)

    try {
        $merge = Get-MddHookMerge -KitBytes ([System.IO.File]::ReadAllBytes($SourcePath)) -UserBytes ([System.IO.File]::ReadAllBytes($DestinationPath)) -Container 'hooks' -EventName 'PreToolUse'
    } catch {
        Write-Host "Warning: $DestinationPath was kept unchanged: it is not plain JSON (comments, syntax error) or its hooks have an unexpected format. Add the hook block by hand from $SourcePath"
        return
    }
    if ($merge.Status -ceq 'registered') { Write-Host "Governance hook already registered: $DestinationPath"; return }
    if ($merge.Status -ceq 'different') { Write-Host "Warning: $DestinationPath registers the governance hook with a command different from the kit. The file was kept; compare it with $SourcePath or, for an older kit version, run scripts/install-pre-tool-guard.ps1 -UpdateGuard"; return }
    [System.IO.File]::WriteAllBytes($DestinationPath, $merge.Bytes)
    Write-Host "Merged governance hook into: $DestinationPath. The existing file was kept: only the guard was added, and the other settings of the kit were not applied. To replace a guard of an older kit version, run scripts/install-pre-tool-guard.ps1 -UpdateGuard."
}

function Copy-MergedTree {
    param(
        [string]$SourceRoot,
        [string]$DestinationRoot,
        [bool]$Overwrite,
        [hashtable]$RenameMap = @{}
    )

    if (-not (Test-Path $DestinationRoot)) {
        New-Item -ItemType Directory -Force -Path $DestinationRoot | Out-Null
    }

    Get-ChildItem -LiteralPath $SourceRoot -Recurse -Force | ForEach-Object {
        $relativePath = $_.FullName.Substring($SourceRoot.Length).TrimStart([char[]]@('\', '/'))
        if ($RenameMap.ContainsKey($relativePath)) {
            $relativePath = $RenameMap[$relativePath]
        }
        $targetPath = Join-Path $DestinationRoot $relativePath

        if ($_.PSIsContainer) {
            New-Item -ItemType Directory -Force -Path $targetPath | Out-Null
            return
        }

        $targetDir = Split-Path -Parent $targetPath
        New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

        if ($relativePath -eq 'settings.json' -and (Test-Path -LiteralPath $targetPath)) {
            Merge-ClaudeSettings -SourcePath $_.FullName -DestinationPath $targetPath
            return
        }

        if ((Test-Path $targetPath) -and -not $Overwrite) {
            Write-Host "Skipping existing file: $targetPath"
            return
        }

        Copy-Item $_.FullName $targetPath -Force
        Write-Host "Installed: $targetPath"
    }
}

function Copy-File {
    param(
        [string]$SourceRelative,
        [string]$DestinationRelative
    )

    $sourcePath = Join-Path $templateRoot $SourceRelative
    $destinationPath = Join-Path $targetRoot $DestinationRelative
    $targetDir = Split-Path -Parent $destinationPath

    New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

    if ((Test-Path $destinationPath) -and -not $Force) {
        Write-Host "Skipping existing file: $destinationPath"
        return
    }

    Copy-Item $sourcePath $destinationPath -Force
    Write-Host "Installed: $destinationPath"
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

    $candidateFiles = @()
    $claudePath = Join-Path $RepoRoot 'CLAUDE.md'
    if (Test-Path $claudePath) {
        $candidateFiles += Get-Item -LiteralPath $claudePath
    }

    $claudeRoot = Join-Path $RepoRoot '.claude'
    if (Test-Path $claudeRoot) {
        $candidateFiles += Get-ChildItem -Path $claudeRoot -Recurse -File
    }

    foreach ($file in $candidateFiles) {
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

Copy-File "CLAUDE.md" "CLAUDE.md"
if (Test-Path (Join-Path $templateRoot ".worktreeinclude")) {
    Copy-File ".worktreeinclude" ".worktreeinclude"
}
Migrate-AgentNames -RepoRoot $targetRoot -KitFamily $kitAgentFamily -Prefix $AgentPrefix
$agentRenameMap = @{}
if (-not [string]::IsNullOrWhiteSpace($AgentPrefix) -and -not [string]::IsNullOrWhiteSpace($kitAgentFamily)) {
    foreach ($role in $agentRoles) {
        $agentRenameMap["agents\$kitAgentFamily-$role.md"] = "agents\$AgentPrefix-$kitAgentFamily-$role.md"
    }
}
Copy-MergedTree -SourceRoot (Join-Path $templateRoot '.claude') -DestinationRoot (Join-Path $targetRoot '.claude') -Overwrite ([bool]$Force) -RenameMap $agentRenameMap

foreach ($nf in @('gestor\modulos\CLAUDE.md', 'resources\CLAUDE.md', 'cli\CLAUDE.md')) {
    $srcNf = Join-Path $templateRoot $nf
    if (Test-Path $srcNf) {
        $destParent = Join-Path $targetRoot (Split-Path -Parent $nf)
        if (Test-Path $destParent) {
            Copy-File $nf $nf
        }
    }
}
# The old project/<front> layout is reported, never moved into sdd/.
Write-MddLegacyProjectWarning -TargetRoot $targetRoot
Rebind-AgentPrefix -RepoRoot $targetRoot -Prefix $AgentPrefix -KitFamily $kitAgentFamily

Write-MddHookTargetWarnings -TargetRoot $targetRoot -JsonFiles @((Join-Path $targetRoot '.claude\settings.json')) | Out-Null

# Final check after the kit copy (section 9, I2): warning only.
Write-MddFinalEntrypointCheck -TargetRoot $targetRoot

Write-Host "Spec-Driven Claude Kit installation finished."
