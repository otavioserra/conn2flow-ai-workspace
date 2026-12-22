param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRepoPath,

    [ValidateSet('pt-br', 'en')]
    [string]$Language = 'pt-br',

    [ValidateSet('', 'private-project-claude-kit', 'private-project-copilot-kit', 'spec-driven-project-claude-kit', 'spec-driven-project-copilot-kit')]
    [string]$KitName = '',

    [string]$AgentPrefix = ''
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$workspaceRoot = (Resolve-Path (Join-Path $scriptDir '..')).Path
$languageRoot = (Resolve-Path (Join-Path (Join-Path $workspaceRoot 'templates') $Language)).Path

if (-not (Test-Path $TargetRepoPath)) {
    throw "Target repo path does not exist: $TargetRepoPath"
}

$targetRoot = (Resolve-Path $TargetRepoPath).Path

function Get-DetectedKits {
    param(
        [string]$RepoRoot
    )

    # Private kits also ship mdd-workflow: on the same platform the private marker wins.
    $platforms = @(
        @{ Directory = '.claude'; Private = 'private-project-claude-kit'; Spec = 'spec-driven-project-claude-kit' },
        @{ Directory = '.github'; Private = 'private-project-copilot-kit'; Spec = 'spec-driven-project-copilot-kit' }
    )

    $detected = @()
    foreach ($platform in $platforms) {
        $skills = Join-Path (Join-Path $RepoRoot $platform.Directory) 'skills'
        if (Test-Path (Join-Path $skills 'private-project-context\SKILL.md')) {
            $detected += $platform.Private
        }
        elseif (Test-Path (Join-Path $skills 'mdd-workflow\SKILL.md')) {
            $detected += $platform.Spec
        }
    }

    return $detected
}

# The legacy sdd-workflow marker on its own never selects a kit nor feeds a template.
function Test-OnlyLegacyMarker {
    param([string]$RepoRoot, [string]$Platform)

    $skills = Join-Path (Join-Path $RepoRoot $Platform) 'skills'
    return (Test-Path (Join-Path $skills 'sdd-workflow\SKILL.md')) -and
        -not (Test-Path (Join-Path $skills 'mdd-workflow\SKILL.md'))
}

function Test-LegacySddReference {
    param([string]$Path)

    return [System.IO.File]::ReadAllText($Path) -match '(^|[^A-Za-z0-9_-])sdd[/\\]'
}

function Test-LinkedItem {
    param($Item)

    # LinkType, not the ReparsePoint attribute: cloud placeholders are reparse points too.
    return $Item.LinkType -eq 'Junction' -or $Item.LinkType -eq 'SymbolicLink'
}

# True when any segment of a satellite path is a symbolic link or junction.
function Test-LinkedPath {
    param([string]$Root, [string]$Relative)

    $current = $Root
    foreach ($part in $Relative.Split([char[]]@('\', '/'))) {
        $current = Join-Path $current $part
        if (Test-LinkedItem (Get-Item -LiteralPath $current -Force)) {
            return $true
        }
    }

    return $false
}

# Lists the files below a satellite folder without following links.
function Get-SatelliteFiles {
    param([string]$Path)

    foreach ($child in Get-ChildItem -LiteralPath $Path -Force) {
        if (Test-LinkedItem $child) {
            Write-Host "Skipped (link or junction, not followed): $($child.FullName)"
        }
        elseif ($child.PSIsContainer) {
            Get-SatelliteFiles -Path $child.FullName
        }
        else {
            $child
        }
    }
}

# True for a text file that is not valid UTF-8 and would need an alias rewritten.
function Test-UnsafeToRewrite {
    param([string]$Path)

    if (-not (Test-TextFile -Path $Path)) {
        return $false
    }

    $bytes = [System.IO.File]::ReadAllBytes($Path)
    try {
        $null = (New-Object System.Text.UTF8Encoding($false, $true)).GetString($bytes)
        return $false
    }
    catch {
        $raw = [System.Text.Encoding]::GetEncoding(28591).GetString($bytes)
        foreach ($mapping in $agentMappings) {
            if ($raw.Contains($mapping.Old)) {
                return $true
            }
        }
        return $false
    }
}

# A satellite agent profile is superseded by another one that feeds the same
# template file: any mdd-<role> beats sdd-<role>, and within one family the
# prefixed profile beats the unprefixed one.
function Get-SupersedingAgent {
    param([string]$Folder, [string]$FileName)

    if ($FileName -cnotmatch '^(.*-)?(mdd|sdd)-(coordinator|implementer|reviewer)((\.agent)?\.md)$') {
        return $null
    }

    $prefix = $Matches[1]
    $family = $Matches[2]
    $tail = $Matches[3] + $Matches[4]

    if ($family -ceq 'sdd') {
        $current = @(Get-ChildItem -LiteralPath $Folder -File -Force | Where-Object { $_.Name -ceq "mdd-$tail" -or $_.Name.EndsWith("-mdd-$tail") })
        if ($current.Count -gt 0) {
            return 'legacy profile, the current mdd profile wins'
        }
    }

    if (-not $prefix -and $detectedPrefix -and (Test-Path -LiteralPath (Join-Path $Folder "$detectedPrefix-$family-$tail"))) {
        return 'unprefixed profile, the prefixed profile wins'
    }

    return $null
}

# Returns why a satellite file must not feed the template ($null when it may).
# Sync-back only updates what the template already ships.
function Get-SkipReason {
    param(
        [string]$SourceRel,
        [string]$SourceRoot,
        [string]$RelativePath,
        [string]$TargetPath,
        [string]$EntryPath
    )

    $area = $SourceRel.Replace('\', '/')
    if ($area.EndsWith('/agents') -and $templateAgentFamily -eq 'mdd') {
        $superseded = Get-SupersedingAgent -Folder (Split-Path -Parent $EntryPath) -FileName (Split-Path -Leaf $EntryPath)
        if ($superseded) {
            return $superseded
        }
    }

    if (-not (Test-Path -LiteralPath $TargetPath -PathType Leaf)) {
        return 'only in the satellite, not in the template'
    }

    if (Test-UnsafeToRewrite -Path $EntryPath) {
        return 'not UTF-8 and has an agent alias to rewrite'
    }

    if ($area -in '.claude/settings.json', '.claude/hooks', '.github/hooks', 'scripts/hooks') {
        if (Test-LegacySddReference -Path $EntryPath) {
            return 'hook still points to legacy sdd/'
        }
    }

    return $null
}

# Spec-driven agent profiles: 'mdd' is the current family, 'sdd' the legacy one.
$agentRoles = @('coordinator', 'implementer', 'reviewer')

function Get-TemplateAgentFamily {
    param(
        [string]$TemplateRoot,
        [string]$AgentsDirectory,
        [string]$Extension
    )

    $agentsDir = Join-Path $TemplateRoot $AgentsDirectory
    foreach ($family in 'mdd', 'sdd') {
        $missing = @($agentRoles | Where-Object { -not (Test-Path -LiteralPath (Join-Path $agentsDir "$family-$_$Extension")) })
        if ($missing.Count -eq 0) {
            return $family
        }
    }

    throw "Agent profiles (mdd-* or sdd-*) not found in the template: $agentsDir. Nothing was written."
}

function Get-SatelliteAgentFamilies {
    param([string]$TemplateFamily)

    # Legacy sdd-* names are recognized only when the template ships mdd-*.
    if ($TemplateFamily -eq 'mdd') {
        return @('mdd', 'sdd')
    }

    return @($TemplateFamily)
}

function New-SpecAgentMetadata {
    param(
        [string]$Directory,
        [string]$Extension,
        [string]$TemplateFamily
    )

    $nameSets = @()
    foreach ($family in (Get-SatelliteAgentFamilies -TemplateFamily $TemplateFamily)) {
        $nameSets += @{
            BaseNames = @($agentRoles | ForEach-Object { "$family-$_" })
            CoordinatorSuffix = "-$family-coordinator"
            ImplementerSuffix = "-$family-implementer"
            ReviewerSuffix = "-$family-reviewer"
        }
    }

    return @{
        Directory = $Directory
        Extension = $Extension
        NameSets = $nameSets
    }
}

function Get-KitPlan {
    param(
        [string]$ResolvedKit
    )

    switch ($ResolvedKit) {
        'private-project-claude-kit' {
            return @(
                @{ Source = 'CLAUDE.md'; Destination = 'CLAUDE.md' },
                @{ Source = '.claude\settings.json'; Destination = '.claude\settings.json' },
                @{ Source = '.claude\rules'; Destination = '.claude\rules' },
                @{ Source = '.claude\output-styles'; Destination = '.claude\output-styles' },
                @{ Source = '.claude\hooks'; Destination = '.claude\hooks' },
                @{ Source = '.claude\agents'; Destination = '.claude\agents' },
                @{ Source = '.claude\skills'; Destination = '.claude\skills' },
                @{ Source = 'docs'; Destination = 'docs' }
            )
        }
        'private-project-copilot-kit' {
            return @(
                @{ Source = '.github\copilot-instructions.md'; Destination = '.github\copilot-instructions.md' },
                @{ Source = '.github\instructions'; Destination = '.github\instructions' },
                @{ Source = '.github\agents'; Destination = '.github\agents' },
                @{ Source = '.github\prompts'; Destination = '.github\prompts' },
                @{ Source = '.github\skills'; Destination = '.github\skills' },
                @{ Source = '.github\hooks'; Destination = '.github\hooks' },
                @{ Source = 'docs'; Destination = 'docs' },
                @{ Source = 'scripts\hooks'; Destination = 'scripts\hooks' }
            )
        }
        'spec-driven-project-claude-kit' {
            return @(
                @{ Source = 'CLAUDE.md'; Destination = 'CLAUDE.md' },
                @{ Source = '.claude\settings.json'; Destination = '.claude\settings.json' },
                @{ Source = '.claude\rules'; Destination = '.claude\rules' },
                @{ Source = '.claude\output-styles'; Destination = '.claude\output-styles' },
                @{ Source = '.claude\hooks'; Destination = '.claude\hooks' },
                @{ Source = '.claude\agents'; Destination = '.claude\agents' },
                @{ Source = '.claude\skills'; Destination = '.claude\skills' }
            )
        }
        'spec-driven-project-copilot-kit' {
            return @(
                @{ Source = '.github\copilot-instructions.md'; Destination = '.github\copilot-instructions.md' },
                @{ Source = '.github\instructions'; Destination = '.github\instructions' },
                @{ Source = '.github\agents'; Destination = '.github\agents' },
                @{ Source = '.github\prompts'; Destination = '.github\prompts' },
                @{ Source = '.github\skills'; Destination = '.github\skills' },
                @{ Source = '.github\hooks'; Destination = '.github\hooks' }
            )
        }
        default {
            throw "Unsupported kit name: $ResolvedKit"
        }
    }
}

function Get-AgentMetadata {
    param(
        [string]$ResolvedKit,
        [string]$TemplateFamily
    )

    $privateNameSets = @(
        @{
            BaseNames = @('private-project-coordinator', 'private-project-implementer', 'private-project-reviewer')
            CoordinatorSuffix = '-coordinator'
            ImplementerSuffix = '-implementer'
            ReviewerSuffix = '-reviewer'
        }
    )

    switch ($ResolvedKit) {
        'private-project-claude-kit' {
            return @{
                Directory = '.claude\agents'
                Extension = '.md'
                NameSets = $privateNameSets
            }
        }
        'private-project-copilot-kit' {
            return @{
                Directory = '.github\agents'
                Extension = '.agent.md'
                NameSets = $privateNameSets
            }
        }
        'spec-driven-project-claude-kit' {
            return New-SpecAgentMetadata -Directory '.claude\agents' -Extension '.md' -TemplateFamily $TemplateFamily
        }
        'spec-driven-project-copilot-kit' {
            return New-SpecAgentMetadata -Directory '.github\agents' -Extension '.agent.md' -TemplateFamily $TemplateFamily
        }
        default {
            return $null
        }
    }
}

function Resolve-AgentPrefix {
    param(
        [string]$RepoRoot,
        [string]$ResolvedKit,
        [string]$ExplicitPrefix,
        [string]$TemplateFamily
    )

    if (-not [string]::IsNullOrWhiteSpace($ExplicitPrefix)) {
        return $ExplicitPrefix
    }

    $metadata = Get-AgentMetadata -ResolvedKit $ResolvedKit -TemplateFamily $TemplateFamily
    if ($null -eq $metadata) {
        return ''
    }

    $agentsDir = Join-Path $RepoRoot $metadata.Directory
    if (-not (Test-Path $agentsDir)) {
        return ''
    }

    # Name sets come current family first: a prefixed current install wins over
    # unprefixed legacy leftovers.
    foreach ($nameSet in $metadata.NameSets) {
        $hasBaseAgents = $true
        foreach ($baseName in $nameSet.BaseNames) {
            $basePath = Join-Path $agentsDir ($baseName + $metadata.Extension)
            if (-not (Test-Path $basePath)) {
                $hasBaseAgents = $false
                break
            }
        }

        if ($hasBaseAgents) {
            return ''
        }

        $candidatePrefixes = @()
        foreach ($file in Get-ChildItem -LiteralPath $agentsDir -File) {
            if (-not $file.Name.EndsWith($metadata.Extension)) {
                continue
            }

            $baseFileName = $file.Name.Substring(0, $file.Name.Length - $metadata.Extension.Length)
            if (-not $baseFileName.EndsWith($nameSet.CoordinatorSuffix)) {
                continue
            }

            $candidatePrefix = $baseFileName.Substring(0, $baseFileName.Length - $nameSet.CoordinatorSuffix.Length)
            if ([string]::IsNullOrWhiteSpace($candidatePrefix)) {
                continue
            }

            $implementerPath = Join-Path $agentsDir ($candidatePrefix + $nameSet.ImplementerSuffix + $metadata.Extension)
            $reviewerPath = Join-Path $agentsDir ($candidatePrefix + $nameSet.ReviewerSuffix + $metadata.Extension)

            if ((Test-Path $implementerPath) -and (Test-Path $reviewerPath)) {
                $candidatePrefixes += $candidatePrefix
            }
        }

        $candidatePrefixes = @($candidatePrefixes | Sort-Object -Unique)
        if ($candidatePrefixes.Count -gt 1) {
            throw "Could not infer a single agent prefix for $ResolvedKit. Use -AgentPrefix explicitly."
        }

        if ($candidatePrefixes.Count -eq 1) {
            return $candidatePrefixes[0]
        }
    }

    return ''
}

function Get-AgentMappings {
    param(
        [string]$ResolvedKit,
        [string]$DetectedPrefix,
        [string]$TemplateFamily
    )

    if ($ResolvedKit -like 'spec-driven-project-*') {
        # Satellite names (prefixed or legacy) return to the template names.
        # Prefixed names are listed first so the unprefixed legacy mapping never
        # rewrites part of an already mapped name.
        $mappings = @()
        $families = Get-SatelliteAgentFamilies -TemplateFamily $TemplateFamily
        if (-not [string]::IsNullOrWhiteSpace($DetectedPrefix)) {
            foreach ($family in $families) {
                foreach ($role in $agentRoles) {
                    $mappings += @{ Old = "$DetectedPrefix-$family-$role"; New = "$TemplateFamily-$role" }
                }
            }
        }
        foreach ($family in $families) {
            if ($family -eq $TemplateFamily) { continue }
            foreach ($role in $agentRoles) {
                $mappings += @{ Old = "$family-$role"; New = "$TemplateFamily-$role" }
            }
        }
        return $mappings
    }

    if ([string]::IsNullOrWhiteSpace($DetectedPrefix)) {
        return @()
    }

    switch ($ResolvedKit) {
        'private-project-claude-kit' {
            return @(
                @{ Old = "$DetectedPrefix-coordinator"; New = 'private-project-coordinator' },
                @{ Old = "$DetectedPrefix-implementer"; New = 'private-project-implementer' },
                @{ Old = "$DetectedPrefix-reviewer"; New = 'private-project-reviewer' }
            )
        }
        'private-project-copilot-kit' {
            return @(
                @{ Old = "$DetectedPrefix-coordinator"; New = 'private-project-coordinator' },
                @{ Old = "$DetectedPrefix-implementer"; New = 'private-project-implementer' },
                @{ Old = "$DetectedPrefix-reviewer"; New = 'private-project-reviewer' }
            )
        }
        default {
            return @()
        }
    }
}

function Test-TextFile {
    param(
        [string]$Path
    )

    $extension = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
    return @('.md', '.json', '.ps1', '.sh') -contains $extension
}

function Normalize-Value {
    param(
        [string]$Value,
        [array]$Mappings
    )

    $updated = $Value
    foreach ($mapping in $Mappings) {
        $updated = $updated.Replace($mapping.Old, $mapping.New)
    }

    return $updated
}

function Write-Utf8 {
    param(
        [string]$Path,
        [string]$Content,
        [bool]$Bom
    )

    $encoding = New-Object System.Text.UTF8Encoding($Bom)
    [System.IO.File]::WriteAllText($Path, $Content, $encoding)
}

function Copy-TransformedFile {
    param(
        [string]$SourcePath,
        [string]$DestinationPath,
        [array]$Mappings
    )

    if (Test-TextFile -Path $SourcePath) {
        # Read as UTF-8: Windows PowerShell would decode BOM-less files as ANSI.
        $bytes = [System.IO.File]::ReadAllBytes($SourcePath)
        $hasBom = $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF
        $offset = if ($hasBom) { 3 } else { 0 }
        $content = (New-Object System.Text.UTF8Encoding($false)).GetString($bytes, $offset, $bytes.Length - $offset)
        $updated = Normalize-Value -Value $content -Mappings $Mappings
        if (-not [string]::Equals($updated, $content, [System.StringComparison]::Ordinal)) {
            Write-Utf8 -Path $DestinationPath -Content $updated -Bom $hasBom
            return
        }
    }

    Copy-Item -LiteralPath $SourcePath -Destination $DestinationPath -Force
}

function Sync-File {
    param(
        [string]$SourceRel,
        [string]$SourceRoot,
        [string]$DestinationRoot,
        [string]$RelativePath,
        [string]$EntryPath,
        [array]$Mappings
    )

    $targetPath = $DestinationRoot
    if ($RelativePath) {
        $targetPath = Join-Path $DestinationRoot (Normalize-Value -Value $RelativePath -Mappings $Mappings)
    }

    $skipReason = Get-SkipReason -SourceRel $SourceRel -SourceRoot $SourceRoot -RelativePath $RelativePath -TargetPath $targetPath -EntryPath $EntryPath
    if ($skipReason) {
        Write-Host "Skipped ($skipReason): $EntryPath"
        return
    }

    Copy-TransformedFile -SourcePath $EntryPath -DestinationPath $targetPath -Mappings $Mappings
    Write-Host "Synced: $EntryPath -> $targetPath"
}

function Sync-Path {
    param(
        [string]$SourceRel,
        [string]$DestinationPath,
        [array]$Mappings
    )

    $sourcePath = Join-Path $targetRoot $SourceRel
    if (-not (Test-Path $sourcePath)) {
        Write-Warning "Skipping missing source path: $sourcePath"
        return
    }

    if (Test-LinkedPath -Root $targetRoot -Relative $SourceRel) {
        Write-Host "Skipped (link or junction, not followed): $sourcePath"
        return
    }

    $sourceItem = Get-Item -LiteralPath $sourcePath -Force
    if (-not $sourceItem.PSIsContainer) {
        Sync-File -SourceRel $SourceRel -DestinationRoot $DestinationPath -EntryPath $sourcePath -Mappings $Mappings
        return
    }

    foreach ($file in Get-SatelliteFiles -Path $sourceItem.FullName) {
        $relativePath = $file.FullName.Substring($sourceItem.FullName.Length).TrimStart([char[]]@('\', '/'))
        Sync-File -SourceRel $SourceRel -SourceRoot $sourceItem.FullName -DestinationRoot $DestinationPath -RelativePath $relativePath -EntryPath $file.FullName -Mappings $Mappings
    }
}

foreach ($platform in '.claude', '.github') {
    if (Test-OnlyLegacyMarker -RepoRoot $targetRoot -Platform $platform) {
        Write-Warning "Legacy marker without mdd-workflow: $platform/skills/sdd-workflow. It is not used as a source; migrate the repo to mdd-workflow."
    }
}

$resolvedKit = $KitName
if ([string]::IsNullOrWhiteSpace($resolvedKit)) {
    $detectedKits = @(Get-DetectedKits -RepoRoot $targetRoot)
    if ($detectedKits.Count -eq 0) {
        throw 'Could not detect a supported kit in the target repo. Use -KitName explicitly.'
    }

    if ($detectedKits.Count -gt 1) {
        throw "Multiple supported kits were detected in the target repo ($($detectedKits -join ', ')). Use -KitName explicitly."
    }

    $resolvedKit = [string]$detectedKits[0]
}

$legacyPlatform = switch ($resolvedKit) {
    'spec-driven-project-claude-kit' { '.claude' }
    'spec-driven-project-copilot-kit' { '.github' }
    default { '' }
}
if ($legacyPlatform -and (Test-OnlyLegacyMarker -RepoRoot $targetRoot -Platform $legacyPlatform)) {
    throw "Sync-back refused: $resolvedKit only has the legacy marker. Nothing was written."
}

$templateRootPath = Join-Path (Join-Path $languageRoot 'templates') ([string]$resolvedKit)
$templateRoot = (Resolve-Path $templateRootPath).Path
$syncPlan = Get-KitPlan -ResolvedKit $resolvedKit
$templateAgentFamily = ''
if ($resolvedKit -eq 'spec-driven-project-claude-kit') {
    $templateAgentFamily = Get-TemplateAgentFamily -TemplateRoot $templateRoot -AgentsDirectory '.claude\agents' -Extension '.md'
}
elseif ($resolvedKit -eq 'spec-driven-project-copilot-kit') {
    $templateAgentFamily = Get-TemplateAgentFamily -TemplateRoot $templateRoot -AgentsDirectory '.github\agents' -Extension '.agent.md'
}
$detectedPrefix = Resolve-AgentPrefix -RepoRoot $targetRoot -ResolvedKit $resolvedKit -ExplicitPrefix $AgentPrefix -TemplateFamily $templateAgentFamily
$agentMappings = @(Get-AgentMappings -ResolvedKit $resolvedKit -DetectedPrefix $detectedPrefix -TemplateFamily $templateAgentFamily)

Write-Host "Detected kit: $resolvedKit"
if (-not [string]::IsNullOrWhiteSpace($templateAgentFamily)) {
    Write-Host "Template agent family: $templateAgentFamily"
}
if ([string]::IsNullOrWhiteSpace($detectedPrefix)) {
    Write-Host 'Detected agent prefix: <none>'
}
else {
    Write-Host "Detected agent prefix: $detectedPrefix"
}

if ($resolvedKit -eq 'spec-driven-project-copilot-kit' -and (Test-Path (Join-Path $targetRoot 'sdd\scripts\hooks'))) {
    Write-Host "Skipped (legacy location, hooks now live in .github/hooks/scripts): $(Join-Path $targetRoot 'sdd\scripts\hooks')"
}

foreach ($item in $syncPlan) {
    $destinationPath = Join-Path $templateRoot $item.Destination
    Sync-Path -SourceRel $item.Source -DestinationPath $destinationPath -Mappings $agentMappings
}

Write-Host 'Template sync-back finished.'