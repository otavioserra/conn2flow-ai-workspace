# mdd-memory.ps1 - single memory/ selection and authorized sdd/ migration (CR-002 R2, BATCH-116).
# Dot-sourced by every scripts/install-*.ps1. Windows PowerShell 5.1 and pwsh, no external modules.
# Contract: memory/raw/active/batch-116/contrato-comum.md (same semantics as scripts/lib/mdd-memory.sh).
#
# Exit codes: 0 ok, 1 usage, 2 unsafe target, 3 sdd/ without -MigrateSdd, 4 conflict,
# 5 migration failure (target restored from .mdd-migration/<stamp>/).
# Test only: MDD_MIGRATION_FAIL_AT=<state> aborts right after that state is written, without cleanup.

$script:MddUtf8NoBom = New-Object System.Text.UTF8Encoding($false)
$script:MddLatin1 = [System.Text.Encoding]::GetEncoding(28591)
$script:MddStates = @('planned', 'backed-up', 'merged', 'verified', 'retired', 'completed')
$script:MddTerminalStates = @('completed', 'restored')
$script:MddExitCode = 0
$script:MddLockPath = ''

# The loose files that used to land in sdd/ (03/04, archive and backlog READMEs) are part of
# mdd-boilerplate/memory and arrive only with a new memory/; an existing memory/ is never modified.

# Path token sdd/ (contract 4.5 and P4): at line start or after whitespace, quote, '(', backtick or '=',
# optionally written as ./sdd/. /sdd/, project/sdd/, start-sdd-slice and SDD in prose are not tokens.
# Bytes are handled as Latin-1 so that only ASCII tokens change and every other byte is preserved.
$script:MddTokenRegex = New-Object System.Text.RegularExpressions.Regex(
    '(?<=(?:^|[ \t\r\n\f\v"''(`=])(?:\./)?)sdd/',
    [System.Text.RegularExpressions.RegexOptions]::Multiline)
# Hook scripts under the old sdd/scripts/hooks/ now live in .github/hooks/scripts/ (contract section 5).
$script:MddHooksRegex = New-Object System.Text.RegularExpressions.Regex(
    '(^|[ \t\r\n\f\v"''(`=])(?:\./)?sdd/scripts/hooks/',
    [System.Text.RegularExpressions.RegexOptions]::Multiline)

function Write-MddInfo {
    param([string]$Message)
    Write-Host $Message
}

function Write-MddErr {
    param([string]$Message)
    [Console]::Error.WriteLine($Message)
}

function New-MddOrdinalDictionary {
    return , (New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal))
}

function Resolve-MddTargetRoot {
    param([string]$Path)
    $full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
    $full = [System.IO.Path]::GetFullPath($full)
    $root = [System.IO.Path]::GetPathRoot($full)
    if ($full.Length -gt $root.Length) {
        $full = $full.TrimEnd([char[]]@('\', '/'))
    }
    return $full
}

function Test-MddReparse {
    param([System.IO.FileSystemInfo]$Item)
    return (($Item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
}

function Get-MddRel {
    param([string]$Root, [string]$Full)
    return $Full.Substring($Root.Length).TrimStart([char[]]@('\', '/')).Replace('\', '/')
}

function Join-MddPath {
    param([string]$Root, [string]$Rel)
    return [System.IO.Path]::Combine($Root, $Rel.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
}

# Walks a tree without following reparse points. Returns entries with Rel, Full, IsDir, Unsafe.
function Get-MddTreeEntries {
    param([string]$Root)
    $entries = New-Object System.Collections.Generic.List[object]
    $stack = New-Object System.Collections.Generic.Stack[string]
    $stack.Push($Root)
    while ($stack.Count -gt 0) {
        $dir = $stack.Pop()
        $info = New-Object System.IO.DirectoryInfo($dir)
        try {
            $children = $info.GetFileSystemInfos()
        } catch {
            # Windows PowerShell 5.1 (MAX_PATH): a folder path of 248+ characters cannot be listed.
            if ($dir.Length -ge 248 -or $_.Exception.InnerException -is [System.IO.PathTooLongException]) {
                throw (New-Object System.IO.PathTooLongException("MDD_PATH_TOO_LONG|$dir"))
            }
            throw
        }
        foreach ($child in $children) {
            $isDir = (($child.Attributes -band [System.IO.FileAttributes]::Directory) -ne 0)
            $unsafe = Test-MddReparse $child
            $entries.Add([pscustomobject]@{
                Rel = (Get-MddRel -Root $Root -Full $child.FullName)
                Full = $child.FullName
                IsDir = $isDir
                Unsafe = $unsafe
                Size = $(if ($isDir) { 0 } else { [long]$child.Length })
            })
            if ($isDir -and -not $unsafe) { $stack.Push($child.FullName) }
        }
    }
    return , $entries
}

function Get-MddHash {
    param([string]$Path)
    # .NET, not Get-FileHash: a powershell.exe 5.1 started from pwsh 7 through another process inherits
    # its PSModulePath, loads the wrong Microsoft.PowerShell.Utility and loses that function.
    $stream = [System.IO.File]::OpenRead($Path)
    try {
        $sha = [System.Security.Cryptography.SHA256]::Create()
        try { return [System.BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
        finally { $sha.Dispose() }
    }
    finally { $stream.Dispose() }
}

# Files of a tree as an ordinal dictionary rel -> @{ Hash; Size; Full }.
function Get-MddInventory {
    param([string]$Root)
    $inventory = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
    if (-not [System.IO.Directory]::Exists($Root)) { return , $inventory }
    foreach ($entry in (Get-MddTreeEntries -Root $Root)) {
        if ($entry.IsDir) { continue }
        $inventory[$entry.Rel] = [pscustomobject]@{ Hash = (Get-MddHash $entry.Full); Size = $entry.Size; Full = $entry.Full }
    }
    return , $inventory
}

function ConvertTo-MddHex {
    param([string]$Text)
    return [System.BitConverter]::ToString($script:MddUtf8NoBom.GetBytes($Text)).Replace('-', '').ToLowerInvariant()
}

# TSV: header, lines ordered by dest_rel_path in UTF-8 byte order (ties by the whole line), LF, no BOM.
function ConvertTo-MddManifest {
    param([object[]]$Lines)
    $texts = New-Object System.Collections.Generic.List[string]
    $keys = New-Object System.Collections.Generic.List[string]
    foreach ($line in $Lines) {
        $text = "$($line.Hash)`t$($line.Size)`t$($line.Origin)`t$($line.Rel)`t$($line.Dest)"
        $texts.Add($text)
        $keys.Add((ConvertTo-MddHex $line.Dest) + "`t" + (ConvertTo-MddHex $text))
    }
    $keyArray = $keys.ToArray()
    $textArray = $texts.ToArray()
    [System.Array]::Sort($keyArray, $textArray, [System.StringComparer]::Ordinal)
    $builder = New-Object System.Text.StringBuilder
    [void]$builder.Append("sha256`tsize`torigin`trel_path`tdest_rel_path`n")
    foreach ($text in $textArray) { [void]$builder.Append($text).Append("`n") }
    return $builder.ToString()
}

function Write-MddText {
    param([string]$Path, [string]$Text)
    [System.IO.File]::WriteAllText($Path, $Text, $script:MddUtf8NoBom)
}

function Get-MddFrontmatterId {
    param([string]$Path)
    # Single rule (contract section 9, M2): first line '---' (BOM and CRLF accepted); key exactly 'id:'
    # in lower case; the block ends only at '---'; at most 200 lines after the opening one; the value
    # loses surrounding spaces, one leading and one trailing quote (" or '), then spaces again.
    $text = [System.IO.File]::ReadAllText($Path, $script:MddUtf8NoBom)
    if ($text.Length -gt 0 -and $text[0] -eq [char]0xFEFF) { $text = $text.Substring(1) }
    $lines = $text -split "`n"
    if ($lines.Count -lt 2 -or $lines[0].TrimEnd("`r") -ne '---') { return '' }
    $last = [Math]::Min($lines.Count - 1, 200)
    for ($index = 1; $index -le $last; $index++) {
        $line = $lines[$index]
        if ($line.EndsWith("`r")) { $line = $line.Substring(0, $line.Length - 1) }
        if ($line -ceq '---') { break }
        if ($line -cmatch '^id:[ \t]*(.*)$') {
            $value = $Matches[1].Trim()
            if ($value.StartsWith('"') -or $value.StartsWith("'")) { $value = $value.Substring(1) }
            if ($value.EndsWith('"') -or $value.EndsWith("'")) { $value = $value.Substring(0, $value.Length - 1) }
            return $value.Trim()
        }
    }
    return ''
}

# Unsafe target check (exit 2) for memory/, sdd/ or .mdd-migration. Prints the problems; returns $true when unsafe.
function Test-MddUnsafePath {
    param([string]$TargetRoot, [string]$Name)
    $path = Join-Path $TargetRoot $Name
    $rootPrefix = $TargetRoot.TrimEnd([char[]]@('\', '/')) + [System.IO.Path]::DirectorySeparatorChar
    if (-not ([System.IO.Path]::GetFullPath($path)).StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        Write-MddErr "Unsafe destination: $Name escapes the target root: $path"
        return $true
    }
    if ([System.IO.File]::Exists($path)) {
        $info = New-Object System.IO.FileInfo($path)
        if (Test-MddReparse $info) { Write-MddErr "Unsafe destination: $Name is a symbolic link or junction: $path" }
        else { Write-MddErr "Unsafe destination: $Name exists and is not a directory: $path" }
        return $true
    }
    if (-not [System.IO.Directory]::Exists($path)) { return $false }
    if (Test-MddReparse (New-Object System.IO.DirectoryInfo($path))) {
        Write-MddErr "Unsafe destination: $Name is a symbolic link or junction: $path"
        return $true
    }
    if ($Name -eq '.mdd-migration') { return $false }
    $unsafe = $false
    foreach ($entry in (Get-MddTreeEntries -Root $path)) {
        $full = Join-Path $path $entry.Rel
        if ($entry.Unsafe) {
            Write-MddErr "Unsafe destination: symbolic link or junction inside $Name/: $full"
            $unsafe = $true
        } elseif ($entry.Rel -match "[`t`r`n]") {
            Write-MddErr "Unsafe destination: file name with tab, newline or backslash inside $Name/: $full"
            $unsafe = $true
        }
    }
    return $unsafe
}

# Classification of sdd/ (+ memory/) into manifest lines and conflicts.
function Get-MddPlan {
    param([string]$TargetRoot)
    $sddRoot = Join-Path $TargetRoot 'sdd'
    $memRoot = Join-Path $TargetRoot 'memory'
    $sddInv = Get-MddInventory $sddRoot
    $memInv = Get-MddInventory $memRoot
    $lines = New-Object System.Collections.Generic.List[object]
    $conflicts = New-Object System.Collections.Generic.List[string]
    $toCopy = New-Object System.Collections.Generic.List[string]

    foreach ($rel in $sddInv.Keys) {
        $sddFile = $sddInv[$rel]
        if ($memInv.ContainsKey($rel)) {
            $memFile = $memInv[$rel]
            if ($memFile.Hash -eq $sddFile.Hash) {
                $lines.Add([pscustomobject]@{ Hash = $sddFile.Hash; Size = $sddFile.Size; Origin = 'sdd+memory'; Rel = $rel; Dest = "memory/$rel" })
            } elseif ($rel -eq 'human-requests/CURRENT.md') {
                $conflicts.Add("Conflict (CURRENT): human-requests/CURRENT.md differs between sdd/ ($($sddFile.Hash)) and memory/ ($($memFile.Hash)); the active request pointer is incompatible.")
            } else {
                $conflicts.Add("Conflict (content): $rel differs between sdd/ ($($sddFile.Hash)) and memory/ ($($memFile.Hash)).")
            }
        } else {
            $lines.Add([pscustomobject]@{ Hash = $sddFile.Hash; Size = $sddFile.Size; Origin = 'sdd'; Rel = $rel; Dest = "memory/$rel" })
            $toCopy.Add($rel)
        }
    }
    foreach ($rel in $memInv.Keys) {
        if (-not $sddInv.ContainsKey($rel)) {
            $memFile = $memInv[$rel]
            $lines.Add([pscustomobject]@{ Hash = $memFile.Hash; Size = $memFile.Size; Origin = 'memory'; Rel = $rel; Dest = "memory/$rel" })
        }
    }

    # Paths and folders that differ only by letter case (union of both trees).
    $union = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
    # Folders count too (section 9, decision on M1): sdd/Foo/a.md and memory/foo/b.md would share a
    # folder, so every folder prefix enters the union as "<prefix>/", like mdd-memory.sh.
    foreach ($inventory in @($sddInv, $memInv)) {
        foreach ($rel in $inventory.Keys) {
            [void]$union.Add($rel)
            $cut = $rel.LastIndexOf('/')
            while ($cut -gt 0) {
                [void]$union.Add($rel.Substring(0, $cut) + '/')
                $cut = $rel.LastIndexOf('/', $cut - 1)
            }
        }
    }
    # Simple Unicode lower case (M1): ToLowerInvariant, then ordinal comparison only.
    $byLower = New-MddOrdinalDictionary
    foreach ($rel in (Sort-MddOrdinal -Items ([string[]]@($union)))) {
        $lower = $rel.ToLowerInvariant()
        if (-not $byLower.ContainsKey($lower)) { $byLower[$lower] = New-Object System.Collections.Generic.List[string] }
        $byLower[$lower].Add($rel)
    }
    foreach ($lower in (Sort-MddOrdinal -Items ([string[]]@($byLower.Keys)))) {
        if ($byLower[$lower].Count -gt 1) {
            $conflicts.Add("Conflict (case): paths differ only by letter case: $($byLower[$lower] -join ' ')")
        }
    }
    # Collisions that the file system itself sees (an sdd-only path that already resolves inside memory/).
    foreach ($rel in (Sort-MddOrdinal -Items ([string[]]@($sddInv.Keys)))) {
        if ($memInv.ContainsKey($rel)) { continue }
        $inMemory = Join-MddPath $memRoot $rel
        if ([System.IO.File]::Exists($inMemory) -or [System.IO.Directory]::Exists($inMemory)) {
            $conflicts.Add("Conflict (case): sdd/$rel collides with an existing path in memory/ on this file system.")
        }
    }

    # Same frontmatter id in an sdd-only and a memory-only active .md file with different content.
    $ids = New-MddOrdinalDictionary
    foreach ($pair in @(@('sdd', $sddInv, $memInv), @('memory', $memInv, $sddInv))) {
        foreach ($rel in $pair[1].Keys) {
            if ($pair[2].ContainsKey($rel)) { continue }
            if (-not $rel.EndsWith('.md', [System.StringComparison]::OrdinalIgnoreCase)) { continue }
            if (@($rel.Split('/') | Where-Object { $_.Equals('archive', [System.StringComparison]::OrdinalIgnoreCase) }).Count -gt 0) { continue }
            $id = Get-MddFrontmatterId $pair[1][$rel].Full
            if ([string]::IsNullOrWhiteSpace($id)) { continue }
            if (-not $ids.ContainsKey($id)) { $ids[$id] = New-Object System.Collections.Generic.List[object] }
            $ids[$id].Add([pscustomobject]@{ Origin = $pair[0]; Rel = $rel; Hash = $pair[1][$rel].Hash })
        }
    }
    foreach ($id in (Sort-MddOrdinal -Items ([string[]]@($ids.Keys)))) {
        foreach ($left in @($ids[$id] | Where-Object { $_.Origin -eq 'sdd' })) {
            foreach ($right in @($ids[$id] | Where-Object { $_.Origin -eq 'memory' })) {
                if ($left.Hash -ne $right.Hash) {
                    $conflicts.Add("Conflict (id): id `"$id`" is used by sdd/$($left.Rel) and memory/$($right.Rel) with different content.")
                }
            }
        }
    }

    $activeLinks = Get-MddActiveLinks $TargetRoot

    return [pscustomobject]@{
        ActiveLinks = $activeLinks
        SddInventory = $sddInv
        MemoryInventory = $memInv
        Lines = $lines
        Conflicts = $conflicts
        ToCopy = $toCopy
    }
}

# Entry points of step 5 (contract 4.5, P2 and section 9 I2): files and trees whose sdd/ path tokens move to memory/.
$script:MddEntrySingles = @('CLAUDE.md', 'AGENTS.md', 'GEMINI.md', 'CODEX.md', '.cursorrules', '.github/copilot-instructions.md',
    '.claude/settings.json', '.gemini/settings.json', '.codex/hooks.json', '.gemini/hooks.json', '.gemini/styleguide.md')
$script:MddEntryTrees = @('.claude/rules', '.cursor/rules', '.gemini/rules', '.github/instructions', '.github/hooks', '.codex',
    '.github/prompts', '.github/agents', '.gemini/agents', '.claude/agents', '.cursor/agents')

function Get-MddEntrypoints {
    param([string]$TargetRoot)
    $result = New-Object System.Collections.Generic.List[string]
    foreach ($rel in $script:MddEntrySingles) {
        $path = Join-MddPath $TargetRoot $rel
        if ([System.IO.File]::Exists($path) -and -not (Test-MddReparse (New-Object System.IO.FileInfo($path)))) { $result.Add($rel) }
    }
    foreach ($tree in $script:MddEntryTrees) {
        $root = Join-MddPath $TargetRoot $tree
        if (-not [System.IO.Directory]::Exists($root)) { continue }
        if (Test-MddReparse (New-Object System.IO.DirectoryInfo($root))) { continue }
        foreach ($entry in (Get-MddTreeEntries -Root $root)) {
            if ($entry.IsDir -or $entry.Unsafe) { continue }
            if ($tree -eq '.codex') {
                # Kit rules only: skills keep their text (they are not entry points).
                if (-not $entry.Rel.EndsWith('.md', [System.StringComparison]::OrdinalIgnoreCase)) { continue }
                if ($entry.Rel -match '^skills/') { continue }
            }
            $result.Add("$tree/$($entry.Rel)")
        }
    }
    return , $result
}

# Orders relative paths by their UTF-8 bytes (same order as LC_ALL=C sort).
function Sort-MddOrdinal {
    param([string[]]$Items)
    if (-not $Items -or $Items.Count -eq 0) { return , @() }
    [string[]]$keys = @($Items | ForEach-Object { ConvertTo-MddHex $_ })
    [string[]]$values = @($Items)
    [System.Array]::Sort($keys, $values, [System.StringComparer]::Ordinal)
    return , $values
}

function Test-MddHasToken {
    param([string]$Path)
    $text = $script:MddLatin1.GetString([System.IO.File]::ReadAllBytes($Path))
    return $script:MddTokenRegex.IsMatch($text)
}

function Get-MddEntrypointsWithToken {
    param([string]$TargetRoot)
    $list = Get-MddEntrypoints $TargetRoot
    $withToken = @($list | Where-Object { Test-MddHasToken (Join-MddPath $TargetRoot $_) })
    return , (Sort-MddOrdinal -Items $withToken)
}

# Skills are never rewritten (P2); a remaining sdd/ token is only reported.
function Write-MddSkillTokenWarnings {
    param([string]$TargetRoot)
    $hits = New-Object System.Collections.Generic.List[string]
    foreach ($tree in @('.claude/skills', '.github/skills', '.codex/skills', '.cursor/skills', '.gemini/skills', '.agents/skills')) {
        $root = Join-MddPath $TargetRoot $tree
        if (-not [System.IO.Directory]::Exists($root) -or (Test-MddReparse (New-Object System.IO.DirectoryInfo($root)))) { continue }
        foreach ($entry in (Get-MddTreeEntries -Root $root)) {
            if ($entry.IsDir -or $entry.Unsafe) { continue }
            if (Test-MddHasToken $entry.Full) { $hits.Add("$tree/$($entry.Rel)") }
        }
    }
    foreach ($rel in (Sort-MddOrdinal -Items $hits.ToArray())) {
        Write-MddInfo "Warning: skill keeps the sdd/ path token (skills are not rewritten): $rel"
    }
}

function Update-MddEntrypointTokens {
    param([string]$Path, [string]$Rel)
    $bytes = [System.IO.File]::ReadAllBytes($Path)
    $text = $script:MddLatin1.GetString($bytes)
    $updated = $text
    if ($Rel.StartsWith('.github/hooks/', [System.StringComparison]::Ordinal)) {
        $updated = $script:MddHooksRegex.Replace($updated, '$1./.github/hooks/scripts/')
    }
    $updated = $script:MddTokenRegex.Replace($updated, 'memory/')
    if ($updated -ne $text) {
        [System.IO.File]::WriteAllBytes($Path, $script:MddLatin1.GetBytes($updated))
        return $true
    }
    return $false
}

# Binary copy of a tree, including empty directories. -SkipExisting keeps files already present.
function Copy-MddTree {
    param([string]$Source, [string]$Destination, [switch]$SkipExisting)
    [void][System.IO.Directory]::CreateDirectory($Destination)
    foreach ($entry in (Get-MddTreeEntries -Root $Source)) {
        $target = Join-MddPath $Destination $entry.Rel
        if ($entry.IsDir) {
            [void][System.IO.Directory]::CreateDirectory($target)
            continue
        }
        if ($SkipExisting -and [System.IO.File]::Exists($target)) { continue }
        [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($target))
        [System.IO.File]::Copy($entry.Full, $target, $false)
    }
}

function Test-MddSameInventory {
    param($Left, $Right)
    if ($Left.Count -ne $Right.Count) { return $false }
    foreach ($rel in $Left.Keys) {
        if (-not $Right.ContainsKey($rel)) { return $false }
        if ($Right[$rel].Hash -ne $Left[$rel].Hash) { return $false }
    }
    return $true
}

function Get-MddUniquePath {
    param([string]$Base)
    $candidate = $Base
    $counter = 2
    while ((Test-Path -LiteralPath $candidate)) {
        $candidate = "$Base.$counter"
        $counter++
    }
    return $candidate
}

function Set-MddState {
    param([string]$RecoveryDir, [string]$State)
    Write-MddText -Path (Join-Path $RecoveryDir 'state') -Text "$State`n"
    if ($env:MDD_MIGRATION_FAIL_AT -and $env:MDD_MIGRATION_FAIL_AT -eq $State) {
        throw "MDD_INDUCED_FAILURE: Induced failure after state '$State' (MDD_MIGRATION_FAIL_AT). Nothing was cleaned up; the next run restores from $RecoveryDir."
    }
}

function Read-MddState {
    param([string]$RecoveryDir)
    $path = Join-Path $RecoveryDir 'state'
    if (-not [System.IO.File]::Exists($path)) { return '' }
    return ([System.IO.File]::ReadAllText($path)).Trim()
}

function Read-MddHadMemory {
    param([string]$RecoveryDir)
    $path = Join-Path $RecoveryDir 'had-memory'
    if (-not [System.IO.File]::Exists($path)) { return '' }
    return ([System.IO.File]::ReadAllText($path)).Trim()
}

# Recovery directories (stamps) inside .mdd-migration/, newest first; the .lock entry is not a stamp.
function Get-MddStampDirs {
    param([string]$TargetRoot)
    $migRoot = Join-Path $TargetRoot '.mdd-migration'
    if (-not [System.IO.Directory]::Exists($migRoot)) { return , ([string[]]@()) }
    [string[]]$dirs = @([System.IO.Directory]::GetDirectories($migRoot) | Where-Object { [System.IO.Path]::GetFileName($_) -ne '.lock' })
    [string[]]$names = @($dirs | ForEach-Object { [System.IO.Path]::GetFileName($_) })
    [System.Array]::Sort($names, $dirs, [System.StringComparer]::Ordinal)
    [System.Array]::Reverse($dirs)
    return , $dirs
}

# Recovery directories whose state is not terminal (missing or empty state counts as planned), newest first.
function Get-MddPendingRecoveries {
    param([string]$TargetRoot)
    $pending = New-Object System.Collections.Generic.List[string]
    foreach ($dir in (Get-MddStampDirs $TargetRoot)) {
        $state = Read-MddState $dir
        if ($script:MddTerminalStates -notcontains $state) { $pending.Add($dir) }
    }
    return , $pending
}

# Brings memory/, sdd/ and entry points back to the snapshot of a recovery directory.
# A missing, empty or unknown state counts as planned: nothing was moved yet, so nothing is moved back.
function Restore-MddMigration {
    param([string]$TargetRoot, [string]$RecoveryDir)
    $state = Read-MddState $RecoveryDir
    $stateLabel = $(if ($state) { $state } else { 'empty' })
    $moved = @('backed-up', 'merged', 'verified', 'retired') -contains $state
    if ($moved) {
        $memRoot = Join-Path $TargetRoot 'memory'
        $sddRoot = Join-Path $TargetRoot 'sdd'
        $memBefore = Join-Path $RecoveryDir 'memory-before'
        $recSdd = Join-Path $RecoveryDir 'sdd'
        $hadMemory = Read-MddHadMemory $RecoveryDir

        if ([System.IO.Directory]::Exists($memBefore)) {
            $same = [System.IO.Directory]::Exists($memRoot) -and (Test-MddSameInventory (Get-MddInventory $memBefore) (Get-MddInventory $memRoot))
            if (-not $same) {
                if ([System.IO.Directory]::Exists($memRoot)) {
                    $aside = Get-MddUniquePath (Join-Path $RecoveryDir 'memory-failed')
                    [System.IO.Directory]::Move($memRoot, $aside)
                    Write-MddInfo "Moved memory/ left by the failed attempt to: $aside"
                }
                Copy-MddTree -Source $memBefore -Destination $memRoot
                if (-not (Test-MddSameInventory (Get-MddInventory $memBefore) (Get-MddInventory $memRoot))) { throw 'restored memory/ does not match memory-before/' }
            }
        } elseif ($hadMemory -ne 'no') {
            # had-memory = yes without memory-before/, or a stamp older than had-memory: memory/ stays.
            if ([System.IO.Directory]::Exists($memRoot)) {
                Write-MddInfo 'Kept memory/ in place: it existed before the migration and no memory-before copy was made.'
            }
        } elseif ([System.IO.Directory]::Exists($memRoot)) {
            $aside = Get-MddUniquePath (Join-Path $RecoveryDir 'memory-failed')
            [System.IO.Directory]::Move($memRoot, $aside)
            Write-MddInfo "Moved memory/ created by the failed attempt to: $aside"
        }

        if ([System.IO.Directory]::Exists($recSdd)) {
            $same = [System.IO.Directory]::Exists($sddRoot) -and (Test-MddSameInventory (Get-MddInventory $recSdd) (Get-MddInventory $sddRoot))
            if (-not $same) {
                if ([System.IO.Directory]::Exists($sddRoot)) {
                    [System.IO.Directory]::Move($sddRoot, (Get-MddUniquePath (Join-Path $RecoveryDir 'sdd-failed')))
                }
                Copy-MddTree -Source $recSdd -Destination $sddRoot
                if (-not (Test-MddSameInventory (Get-MddInventory $recSdd) (Get-MddInventory $sddRoot))) { throw 'restored sdd/ does not match the recovery copy' }
            }
        }

        $entryBefore = Join-Path $RecoveryDir 'entrypoints-before'
        if ([System.IO.Directory]::Exists($entryBefore)) {
            foreach ($entry in (Get-MddTreeEntries -Root $entryBefore)) {
                if ($entry.IsDir) { continue }
                $target = Join-MddPath $TargetRoot $entry.Rel
                if (-not [System.IO.File]::Exists($target) -or (Get-MddHash $target) -ne (Get-MddHash $entry.Full)) {
                    [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($target))
                    [System.IO.File]::Copy($entry.Full, $target, $true)
                }
            }
        }
    }
    Write-MddText -Path (Join-Path $RecoveryDir 'state') -Text "restored`n"
    Write-MddInfo "Restored the destination from $RecoveryDir (state was: $stateLabel; now: restored)."
}

# Relative Markdown link targets of a file (same filtering as mdd-memory.sh).
function Get-MddLinks {
    param([string]$Path)
    $links = New-Object System.Collections.Generic.List[string]
    if (-not [System.IO.File]::Exists($Path)) { return , $links }
    $text = [System.IO.File]::ReadAllText($Path)
    foreach ($match in [regex]::Matches($text, '\]\(([^)]+)\)')) {
        $link = $match.Groups[1].Value.TrimEnd("`r")
        $space = $link.IndexOf(' ')
        if ($space -ge 0) { $link = $link.Substring(0, $space) }
        if ($link.StartsWith('<')) { $link = $link.Substring(1) }
        if ($link.EndsWith('>')) { $link = $link.Substring(0, $link.Length - 1) }
        if ($link -eq '' -or $link.StartsWith('#') -or $link.StartsWith('/') -or $link.Contains('://') -or
            $link -match '^(mailto|tel|data):' -or $link -match '^[A-Za-z]:') { continue }
        $link = $link.Split('#')[0].Split('?')[0]
        if (-not $link) { continue }
        $links.Add($link.Replace('%20', ' '))
    }
    return , $links
}

function Resolve-MddLink {
    param([string]$BaseDir, [string]$Link)
    $full = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($BaseDir, $Link.Replace('/', [System.IO.Path]::DirectorySeparatorChar)))
    if ([System.IO.File]::Exists($full) -or [System.IO.Directory]::Exists($full)) { return $full.TrimEnd([char[]]@('\', '/')) }
    return ''
}

# Links of CURRENT.md (and of the REQ/BATCH files it points to) that resolve before the migration.
# Each entry is "rel-inside-memory<TAB>link"; links already broken are reported and kept as they are.
function Get-MddActiveLinks {
    param([string]$TargetRoot)
    $active = New-Object 'System.Collections.Generic.SortedSet[string]' ([System.StringComparer]::Ordinal)
    $sddRoot = Join-Path $TargetRoot 'sdd'
    $memRoot = Join-Path $TargetRoot 'memory'
    if ([System.IO.File]::Exists((Join-MddPath $sddRoot 'human-requests/CURRENT.md'))) { $root = $sddRoot; $label = 'sdd' }
    elseif ([System.IO.File]::Exists((Join-MddPath $memRoot 'human-requests/CURRENT.md'))) { $root = $memRoot; $label = 'memory' }
    else { return , $active }
    $sources = New-Object System.Collections.Generic.List[object]
    $sources.Add(@($root, 'human-requests/CURRENT.md', $label))
    $currentDir = Join-MddPath $root 'human-requests'
    foreach ($link in (Get-MddLinks (Join-MddPath $root 'human-requests/CURRENT.md'))) {
        $name = [System.IO.Path]::GetFileName($link).ToLowerInvariant()
        if ($name -notlike 'req-*.md' -and $name -notlike 'batch-*.md') { continue }
        $resolved = Resolve-MddLink -BaseDir $currentDir -Link $link
        if (-not $resolved) { continue }
        foreach ($pair in @(@($sddRoot, 'sdd'), @($memRoot, 'memory'))) {
            $prefix = $pair[0] + [System.IO.Path]::DirectorySeparatorChar
            if ($resolved.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)) {
                $sources.Add(@($pair[0], (Get-MddRel -Root $pair[0] -Full $resolved), $pair[1]))
            }
        }
    }
    foreach ($source in $sources) {
        $file = Join-MddPath $source[0] $source[1]
        foreach ($link in (Get-MddLinks $file)) {
            if (Resolve-MddLink -BaseDir ([System.IO.Path]::GetDirectoryName($file)) -Link $link) {
                [void]$active.Add("$($source[1])`t$link")
            } else {
                Write-MddInfo "Warning: link already unresolved before migration (kept as is): $($source[2])/$($source[1]) -> $link"
            }
        }
    }
    return , $active
}

# After the swap, every active link must resolve from memory/ and not into sdd/.
function Test-MddLinks {
    param([string]$TargetRoot, $ActiveLinks)
    $memRoot = Join-Path $TargetRoot 'memory'
    $sddRoot = Join-Path $TargetRoot 'sdd'
    $broken = New-Object System.Collections.Generic.List[string]
    foreach ($entry in $ActiveLinks) {
        $parts = $entry.Split("`t")
        $file = Join-MddPath $memRoot $parts[0]
        $resolved = Resolve-MddLink -BaseDir ([System.IO.Path]::GetDirectoryName($file)) -Link $parts[1]
        if (-not $resolved -or $resolved -eq $sddRoot -or $resolved.StartsWith($sddRoot + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
            $broken.Add("memory/$($parts[0]) -> $($parts[1])")
        }
    }
    return , $broken
}

function Invoke-MddMigration {
    param([string]$TargetRoot, $Plan)
    $memRoot = Join-Path $TargetRoot 'memory'
    $sddRoot = Join-Path $TargetRoot 'sdd'
    $migRoot = Join-Path $TargetRoot '.mdd-migration'
    $hadMemory = [System.IO.Directory]::Exists($memRoot)
    $rec = ''

    try {
        # First act (section 9, I1): a new stamp (never reused) with state = planned and had-memory.
        # The lock is held, so no other installer creates a stamp between the check and the creation.
        $stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
        while ([System.IO.Directory]::Exists((Join-Path $migRoot $stamp)) -or [System.IO.File]::Exists((Join-Path $migRoot $stamp))) {
            Start-Sleep -Seconds 1
            $stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
        }
        $candidate = Join-Path $migRoot $stamp
        [void][System.IO.Directory]::CreateDirectory($candidate)
        $rec = $candidate
        Write-MddInfo "Recovery folder: $rec"
        Write-MddText -Path (Join-Path $rec 'had-memory') -Text "$(if ($hadMemory) { 'yes' } else { 'no' })`n"
        Set-MddState $rec 'planned'
        Write-MddText -Path (Join-Path $rec 'manifest-before.tsv') -Text (ConvertTo-MddManifest -Lines $Plan.Lines.ToArray())

        # Backup: sdd/, memory/ and entry points, verified against the inventory.
        Copy-MddTree -Source $sddRoot -Destination (Join-Path $rec 'sdd')
        if (-not (Test-MddSameInventory $Plan.SddInventory (Get-MddInventory (Join-Path $rec 'sdd')))) { throw 'recovery copy of sdd/ does not match the inventory' }
        if ($hadMemory) {
            Copy-MddTree -Source $memRoot -Destination (Join-Path $rec 'memory-before')
            if (-not (Test-MddSameInventory $Plan.MemoryInventory (Get-MddInventory (Join-Path $rec 'memory-before')))) { throw 'recovery copy of memory/ does not match the inventory' }
        }
        $entrypoints = Get-MddEntrypointsWithToken $TargetRoot
        $entryBefore = Join-Path $rec 'entrypoints-before'
        [void][System.IO.Directory]::CreateDirectory($entryBefore)
        foreach ($rel in $entrypoints) {
            $copy = Join-MddPath $entryBefore $rel
            [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($copy))
            [System.IO.File]::Copy((Join-MddPath $TargetRoot $rel), $copy, $false)
        }
        Set-MddState $rec 'backed-up'

        # Union in memory-new/, then swap by rename.
        $memNew = Join-Path $rec 'memory-new'
        if ($hadMemory) { Copy-MddTree -Source $memRoot -Destination $memNew }
        Copy-MddTree -Source $sddRoot -Destination $memNew -SkipExisting
        $newInv = Get-MddInventory $memNew
        foreach ($line in $Plan.Lines) {
            $rel = $line.Dest.Substring(7)
            if (-not $newInv.ContainsKey($rel) -or $newInv[$rel].Hash -ne $line.Hash) { throw "union is missing memory/$rel" }
        }
        if ($hadMemory) { [System.IO.Directory]::Move($memRoot, (Join-Path $rec 'memory-replaced')) }
        [System.IO.Directory]::Move($memNew, $memRoot)
        Set-MddState $rec 'merged'

        # Entry points: sdd/ path tokens become memory/.
        $tsv = New-Object System.Text.StringBuilder
        [void]$tsv.Append("rel_path`tsha256_before`tsha256_after`n")
        foreach ($rel in $entrypoints) {
            $path = Join-MddPath $TargetRoot $rel
            $before = Get-MddHash $path
            if (Update-MddEntrypointTokens -Path $path -Rel $rel) { Write-MddInfo "Updated path token sdd/ -> memory/: $rel" }
            [void]$tsv.Append("$rel`t$before`t$(Get-MddHash $path)`n")
        }
        Write-MddText -Path (Join-Path $rec 'entrypoints.tsv') -Text $tsv.ToString()

        # Proof.
        $afterInv = Get-MddInventory $memRoot
        $afterLines = New-Object System.Collections.Generic.List[object]
        foreach ($rel in $afterInv.Keys) {
            $afterLines.Add([pscustomobject]@{ Hash = $afterInv[$rel].Hash; Size = $afterInv[$rel].Size; Origin = 'memory'; Rel = $rel; Dest = "memory/$rel" })
        }
        Write-MddText -Path (Join-Path $rec 'manifest-after.tsv') -Text (ConvertTo-MddManifest -Lines $afterLines.ToArray())
        $missingLines = @($Plan.Lines | Where-Object { $r = $_.Dest.Substring(7); -not $afterInv.ContainsKey($r) -or $afterInv[$r].Hash -ne $_.Hash })
        if ($missingLines.Count -gt 0) {
            Write-MddErr 'Proof failed: inventory lines missing from memory/:'
            foreach ($line in $missingLines) { Write-MddErr "$($line.Hash)`t$($line.Dest)" }
            throw 'proof of equivalence failed'
        }
        $broken = Test-MddLinks -TargetRoot $TargetRoot -ActiveLinks $Plan.ActiveLinks
        if ($broken.Count -gt 0) {
            Write-MddErr 'Proof failed: links that resolved before no longer resolve in memory/:'
            foreach ($item in $broken) { Write-MddErr $item }
            throw 'link proof failed'
        }
        $left = Get-MddEntrypointsWithToken $TargetRoot
        if ($left.Count -gt 0) {
            Write-MddErr 'Proof failed: entry points still reference the sdd/ path:'
            foreach ($item in $left) { Write-MddErr $item }
            throw 'entry point proof failed'
        }
        Write-MddInfo "Proof passed: $($Plan.Lines.Count) inventory lines found in memory/ with identical SHA-256; $($Plan.ActiveLinks.Count) active links resolve; no existing entry point references sdd/ (installed kit files are checked after the copy)."
        Set-MddState $rec 'verified'

        # Retirement of sdd/ (copy kept in the recovery directory).
        Remove-Item -LiteralPath $sddRoot -Recurse -Force
        if ([System.IO.Directory]::Exists($sddRoot)) { throw 'sdd/ still exists after retirement' }
        Write-MddInfo "Retired sdd/ after proof. Recovery copy: $(Join-Path $rec 'sdd')"
        Set-MddState $rec 'retired'
        Set-MddState $rec 'completed'
        Write-MddInfo "MDD migration completed: single active memory at $memRoot"
        return 0
    } catch {
        if ($_.Exception.Message.StartsWith('MDD_INDUCED_FAILURE: ')) {
            Write-MddErr $_.Exception.Message.Substring(21)
            return 5
        }
        Write-MddErr "MDD migration failed: $($_.Exception.Message)"
        if (-not $rec) {
            Write-MddErr 'Nothing was written: the recovery folder could not be created.'
            return 5
        }
        try {
            Restore-MddMigration -TargetRoot $TargetRoot -RecoveryDir $rec
            Write-MddErr "Destination restored to its previous state. Recovery kept at: $rec"
        } catch {
            Write-MddErr "Automatic restore failed. Recovery kept at: $rec"
        }
        return 5
    }
}

function Write-MddPlan {
    param([string]$TargetRoot, $Plan, $EntryPlan)
    $copy = @($Plan.Lines | Where-Object { $_.Origin -eq 'sdd' }).Count
    $dup = @($Plan.Lines | Where-Object { $_.Origin -eq 'sdd+memory' }).Count
    $keep = @($Plan.Lines | Where-Object { $_.Origin -eq 'memory' }).Count
    Write-MddInfo "MDD memory plan for $TargetRoot"
    Write-MddInfo "  sdd/ files: $($Plan.SddInventory.Count); memory/ files: $($Plan.MemoryInventory.Count)"
    Write-MddInfo "  copy from sdd/ to memory/: $copy"
    Write-MddInfo "  identical in both, one copy kept (origin sdd+memory): $dup"
    Write-MddInfo "  kept from memory/: $keep"
    Write-MddInfo "  conflicts: $($Plan.Conflicts.Count)"
    Write-MddInfo "  entry points to update (sdd/ -> memory/): $($EntryPlan.Count)"
    foreach ($rel in $EntryPlan) { Write-MddInfo "    $rel" }
    Write-MddInfo "  active links to prove: $($Plan.ActiveLinks.Count)"
}

# Relative paths the installer writes (section 9, I3): memory, sdd, .mdd-migration and every kit path
# (each root the installer passes, expanded through its template tree). The step-5 entry points of all
# families are written only by a migration or a restore, so they count only then (round 5, M-R1).
function Get-MddWritePaths {
    param([string]$TargetRoot, [string]$KitTemplateRoot, [string[]]$KitPaths, [bool]$IncludeEntrypoints)
    $paths = New-Object System.Collections.Generic.List[string]
    foreach ($rel in @('memory', 'sdd', '.mdd-migration')) { $paths.Add($rel) }
    if ($IncludeEntrypoints) {
        foreach ($rel in $script:MddEntrySingles) { $paths.Add($rel) }
        foreach ($rel in $script:MddEntryTrees) { $paths.Add($rel) }
    }
    foreach ($kitPath in @($KitPaths)) {
        if (-not $kitPath) { continue }
        $rel = $kitPath.Replace('\', '/').Trim('/')
        $paths.Add($rel)
        if (-not $KitTemplateRoot) { continue }
        $source = Join-MddPath $KitTemplateRoot $rel
        if (-not [System.IO.Directory]::Exists($source)) { continue }
        foreach ($entry in (Get-MddTreeEntries -Root $source)) { $paths.Add("$rel/$($entry.Rel)") }
    }
    return , $paths
}

# Unsafe components (section 9, I3 and N6; round 5): one line per written path whose first existing
# component between the target root and the path is a symbolic link or junction ("<abs> (for <rel>)"),
# and one per recovery folder that is a link ("<abs> (recovery folder)"). Same order as mdd-memory.sh:
# memory, sdd, .mdd-migration, entry points (only when they are written), stamps, kit roots and the
# entries of each kit root that are links themselves.
function Get-MddReparseState {
    param($Cache, [string]$Path)
    if (-not $Cache.ContainsKey($Path)) {
        # GetAttributes does not follow the link, so a dangling link is still seen.
        $state = 'missing'
        if ([System.IO.File]::Exists($Path) -or [System.IO.Directory]::Exists($Path)) {
            $attributes = [System.IO.File]::GetAttributes($Path)
            $state = $(if (($attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { 'reparse' } else { 'plain' })
        }
        $Cache[$Path] = $state
    }
    return $Cache[$Path]
}

function Get-MddLinkComponent {
    param($Cache, [string]$TargetRoot, [string]$Rel)
    $current = $TargetRoot
    foreach ($part in $Rel.Split('/')) {
        if (-not $part -or $part -eq '.') { continue }
        $current = [System.IO.Path]::Combine($current, $part)
        $state = Get-MddReparseState $Cache $current
        if ($state -eq 'reparse') { return $current }
        if ($state -eq 'missing') { return '' }
    }
    return ''
}

function Get-MddUnsafeWriteLines {
    param([string]$TargetRoot, [string]$KitTemplateRoot, [string[]]$KitPaths, [bool]$IncludeEntrypoints)
    $cache = New-MddOrdinalDictionary
    $lines = New-Object System.Collections.Generic.List[string]
    $base = New-Object System.Collections.Generic.List[string]
    foreach ($rel in @('memory', 'sdd', '.mdd-migration')) { $base.Add($rel) }
    if ($IncludeEntrypoints) {
        foreach ($rel in $script:MddEntrySingles) { $base.Add($rel) }
        foreach ($rel in $script:MddEntryTrees) { $base.Add($rel) }
    }
    foreach ($rel in $base) {
        $link = Get-MddLinkComponent $cache $TargetRoot $rel
        if ($link) { $lines.Add("$link (for $rel)") }
    }
    $migRoot = Join-Path $TargetRoot '.mdd-migration'
    if ([System.IO.Directory]::Exists($migRoot) -and (Get-MddReparseState $cache $migRoot) -ne 'reparse') {
        $children = @([System.IO.Directory]::GetDirectories($migRoot)) + @([System.IO.Directory]::GetFiles($migRoot) | Where-Object { [System.IO.Path]::GetFileName($_) -eq '.lock' })
        [string[]]$sorted = Sort-MddOrdinal -Items ([string[]]$children)
        foreach ($child in $sorted) {
            if ((Get-MddReparseState $cache $child) -eq 'reparse') { $lines.Add("$child (recovery folder)") }
        }
    }
    foreach ($kitPath in @($KitPaths)) {
        if (-not $kitPath) { continue }
        $root = $kitPath.Replace('\', '/').Trim('/')
        $link = Get-MddLinkComponent $cache $TargetRoot $root
        if ($link) { $lines.Add("$link (for $root)"); continue }
        if (-not $KitTemplateRoot) { continue }
        $source = Join-MddPath $KitTemplateRoot $root
        if (-not [System.IO.Directory]::Exists($source)) { continue }
        foreach ($entry in (Get-MddTreeEntries -Root $source)) {
            $path = Join-MddPath $TargetRoot "$root/$($entry.Rel)"
            if ((Get-MddReparseState $cache $path) -eq 'reparse') { $lines.Add("$path (for $root/$($entry.Rel))") }
        }
    }
    return , $lines
}

function Get-MddLockPath {
    param([string]$TargetRoot)
    return (Join-Path (Join-Path $TargetRoot '.mdd-migration') '.lock')
}

function Test-MddLockPresent {
    param([string]$TargetRoot)
    $lock = Get-MddLockPath $TargetRoot
    return ([System.IO.File]::Exists($lock) -or [System.IO.Directory]::Exists($lock))
}

# Owner of a lock found on disk: the PowerShell lock is a file; the Shell lock is a folder with "owner".
function Read-MddLockOwner {
    param([string]$TargetRoot)
    $lock = Get-MddLockPath $TargetRoot
    $owner = @{ pid = 'unknown'; time = 'unknown' }
    $file = $(if ([System.IO.Directory]::Exists($lock)) { Join-Path $lock 'owner' } else { $lock })
    try {
        if ([System.IO.File]::Exists($file)) {
            foreach ($line in ([System.IO.File]::ReadAllText($file) -split "`n")) {
                $line = $line.TrimEnd("`r")
                if ($line -cmatch '^pid=(.+)$') { $owner.pid = $Matches[1] }
                elseif ($line -cmatch '^time=(.+)$') { $owner.time = $Matches[1] }
            }
        }
    } catch { }
    return $owner
}

# Lock present (round 5, M-R3): one line, exit 2. The installer never removes a lock by itself.
function Write-MddLockMessage {
    param([string]$TargetRoot)
    $owner = Read-MddLockOwner $TargetRoot
    Write-MddErr "Migration lock present (pid=$($owner.pid), time=$($owner.time)): another migration is running or the lock is orphaned. If no installer is running, remove .mdd-migration/.lock and run again. Nothing was written."
}

# Exclusive lock (section 9, M3): FileMode.CreateNew fails when .lock already exists. Taken only
# before a write in .mdd-migration/ (restore or migration); released by Invoke-MddMemorySetup.
function Enter-MddLock {
    param([string]$TargetRoot)
    if ($script:MddLockPath) { return $true }
    $lock = Get-MddLockPath $TargetRoot
    try {
        [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($lock))
        if ([System.IO.Directory]::Exists($lock)) { throw 'lock directory exists' }
        $stream = New-Object System.IO.FileStream($lock, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
        try {
            # Owner of the lock (round 5, M-R3): process id and UTC time. A lock found later is never removed here.
            $owner = "pid=$PID`ntime=$((Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'))`n"
            $bytes = $script:MddUtf8NoBom.GetBytes($owner)
            $stream.Write($bytes, 0, $bytes.Length)
        } finally {
            $stream.Dispose()
        }
    } catch {
        Write-MddLockMessage $TargetRoot
        return $false
    }
    $script:MddLockPath = $lock
    return $true
}

function Exit-MddLock {
    if (-not $script:MddLockPath) { return }
    try { [System.IO.File]::Delete($script:MddLockPath) } catch { Write-MddErr "Warning: could not remove the lock $($script:MddLockPath)" }
    $script:MddLockPath = ''
}

# Windows PowerShell 5.1 stops at 259 characters (MAX_PATH). The longest path a migration writes is
# <t>\.mdd-migration\<stamp>\<memory-replaced|memory-failed.N>\<rel_path>; pwsh has no such limit.
function Get-MddMigrationPathLength {
    param([string]$TargetRoot, [int]$RelLength, [string]$Folder = 'memory-replaced')
    return ($TargetRoot.Length + '\.mdd-migration\'.Length + 'yyyyMMddTHHmmssZ'.Length + 2 + $Folder.Length + $RelLength)
}

function Test-MddPathLimit {
    return ($PSVersionTable.PSVersion.Major -lt 6)
}

function Write-MddPathTooLong {
    param([int]$Length)
    Write-MddErr "path too long for Windows PowerShell 5.1 ($Length chars); use a shorter target path or pwsh"
}

# When a walk stopped at MAX_PATH, prints the message with the predicted length and returns $true.
function Write-MddPathTooLongFromError {
    param([string]$TargetRoot, [string]$Message)
    $marker = $Message.IndexOf('MDD_PATH_TOO_LONG|')
    if ($marker -lt 0) { return $false }
    # The walk cannot even reach this folder: the migration copies would be longer still.
    $dir = $Message.Substring($marker + 18).TrimEnd([char[]]@('"', '.', ' '))
    $relLength = [Math]::Max(0, $dir.Length - $TargetRoot.Length - '\memory\'.Length) + 1
    Write-MddPathTooLong (Get-MddMigrationPathLength -TargetRoot $TargetRoot -RelLength $relLength)
    return $true
}

function Invoke-MddMemoryCore {
    param([string]$TargetRoot, [string]$BoilerplateRoot, [bool]$DryRun, [bool]$MigrateSdd, [string]$KitTemplateRoot, [string[]]$KitPaths)
    $memRoot = Join-Path $TargetRoot 'memory'
    $sddRoot = Join-Path $TargetRoot 'sdd'

    if ([System.IO.File]::Exists($TargetRoot)) {
        Write-MddErr "Unsafe destination: target exists and is not a directory: $TargetRoot"
        return 2
    }

    $hasMemory = $false
    $hasSdd = $false
    $restoredPending = $false
    $closing = 'Nothing was written.'
    if (Test-MddPathLimit) {
        # Kit files and a new memory/ (MAX_PATH of Windows PowerShell 5.1), before any write.
        $longest = 0
        foreach ($rel in (Get-MddWritePaths -TargetRoot $TargetRoot -KitTemplateRoot $KitTemplateRoot -KitPaths $KitPaths)) {
            if ($rel.Length -gt $longest) { $longest = $rel.Length }
        }
        $longest = $TargetRoot.Length + 1 + $longest
        if (-not [System.IO.Directory]::Exists($memRoot) -and [System.IO.Directory]::Exists($BoilerplateRoot)) {
            foreach ($entry in (Get-MddTreeEntries -Root $BoilerplateRoot)) {
                $length = $TargetRoot.Length + '\memory\'.Length + $entry.Rel.Length
                if ($length -gt $longest) { $longest = $length }
            }
        }
        if ($longest -gt 259) { Write-MddPathTooLong $longest; Write-MddErr $closing; return 2 }
    }
    if ([System.IO.Directory]::Exists($TargetRoot)) {
        # Before any write, restore and lock included (section 9, I3, N6 and M3).
        # Entry points are written only when sdd/ is migrated or a pending stamp is restored.
        $writesEntrypoints = [System.IO.Directory]::Exists($sddRoot) -or [System.IO.File]::Exists($sddRoot) -or ((Get-MddPendingRecoveries $TargetRoot).Count -gt 0)
        $unsafeLines = Get-MddUnsafeWriteLines -TargetRoot $TargetRoot -KitTemplateRoot $KitTemplateRoot -KitPaths $KitPaths -IncludeEntrypoints $writesEntrypoints
        if ($unsafeLines.Count -gt 0) {
            Write-MddErr 'Unsafe destination: symbolic link or junction on paths the installer writes:'
            foreach ($line in $unsafeLines) { Write-MddErr "  $line" }
            Write-MddErr $closing
            return 2
        }
        if (Test-MddUnsafePath $TargetRoot '.mdd-migration') { Write-MddErr $closing; return 2 }
        if (Test-MddLockPresent $TargetRoot) { Write-MddLockMessage $TargetRoot; return 2 }

        $pending = Get-MddPendingRecoveries $TargetRoot
        if ($pending.Count -gt 0 -and -not $DryRun) {
            if (-not (Enter-MddLock $TargetRoot)) { return 2 }
        }
        foreach ($pendingDir in $pending) {
            $pendingState = Read-MddState $pendingDir
            if (-not $pendingState) { $pendingState = 'empty' }
            if ($DryRun) {
                Write-MddInfo "Interrupted MDD migration found: $pendingDir (state: $pendingState). A real run restores it before planning; this dry run plans on the current tree."
                continue
            }
            Write-MddInfo "Interrupted MDD migration found: $pendingDir (state: $pendingState). Restoring the previous state..."
            try {
                Restore-MddMigration -TargetRoot $TargetRoot -RecoveryDir $pendingDir
            } catch {
                Write-MddErr "Restore from $pendingDir failed; older pending migrations were not touched. Inspect $pendingDir manually."
                return 5
            }
            $restoredPending = $true
        }
        if ($restoredPending) { $closing = 'Restored pending migration; nothing else was written.' }
        $unsafeMemory = Test-MddUnsafePath $TargetRoot 'memory'
        $unsafeSdd = Test-MddUnsafePath $TargetRoot 'sdd'
        if ($unsafeMemory -or $unsafeSdd) { Write-MddErr $closing; return 2 }
        $hasMemory = [System.IO.Directory]::Exists($memRoot)
        $hasSdd = [System.IO.Directory]::Exists($sddRoot)
    }

    if (-not $hasMemory -and -not $hasSdd) {
        if ($DryRun) {
            $boilerplateEntries = Get-MddTreeEntries -Root $BoilerplateRoot
            $count = @($boilerplateEntries | Where-Object { -not $_.IsDir }).Count
            Write-MddInfo "MDD memory plan for $TargetRoot"
            Write-MddInfo "  state: none; would create memory/ from $BoilerplateRoot ($count files). sdd/ is never created."
            return 0
        }
        try {
            Copy-MddTree -Source $BoilerplateRoot -Destination $memRoot
        } catch {
            Remove-Item -LiteralPath $memRoot -Recurse -Force -ErrorAction SilentlyContinue
            Write-MddErr 'MDD memory installation failed while copying the boilerplate; memory/ was removed again.'
            return 5
        }
        foreach ($rel in @('human-requests/CURRENT.md', 'human-requests/req-000.md')) {
            if (-not [System.IO.File]::Exists((Join-MddPath $memRoot $rel))) {
                Remove-Item -LiteralPath $memRoot -Recurse -Force
                Write-MddErr "MDD memory installation failed: memory/$rel is missing after the copy; memory/ was removed again."
                return 5
            }
        }
        Write-MddInfo "Installed MDD memory: $memRoot"
        return 0
    }

    if (-not $hasSdd) {
        Write-MddInfo "Preserving existing MDD memory directory (not modified): $memRoot"
        $missing = ''
        foreach ($rel in @('README.md', 'human-requests/CURRENT.md')) {
            if (-not [System.IO.File]::Exists((Join-MddPath $memRoot $rel))) { $missing += " memory/$rel" }
        }
        if ($missing) { Write-MddInfo "Warning: incomplete MDD memory, missing:$missing" }
        return 0
    }

    if ($hasMemory) { Write-MddInfo "State: both memory/ and sdd/ exist at $TargetRoot" } else { Write-MddInfo "State: only sdd/ exists at $TargetRoot" }
    try {
        $plan = Get-MddPlan $TargetRoot
        $entryPlan = Get-MddEntrypointsWithToken $TargetRoot
    } catch {
        if (Write-MddPathTooLongFromError -TargetRoot $TargetRoot -Message "$($_.Exception.Message)") {
            Write-MddErr $closing
            return 2
        }
        # Inventory error (nits of section 9): unsafe destination, nothing is written.
        Write-MddErr "Inventory failed: $($_.Exception.Message)"
        Write-MddErr $closing
        return 2
    }
    Write-MddPlan -TargetRoot $TargetRoot -Plan $plan -EntryPlan $entryPlan
    if (Test-MddPathLimit) {
        $longestRel = 0
        foreach ($inventory in @($plan.SddInventory, $plan.MemoryInventory)) {
            foreach ($rel in $inventory.Keys) { if ($rel.Length -gt $longestRel) { $longestRel = $rel.Length } }
        }
        $longest = Get-MddMigrationPathLength -TargetRoot $TargetRoot -RelLength $longestRel
        # Copies of the entry points that will be rewritten: <stamp>\entrypoints-before\<rel> (round 5).
        foreach ($rel in $entryPlan) {
            $length = Get-MddMigrationPathLength -TargetRoot $TargetRoot -RelLength $rel.Length -Folder 'entrypoints-before'
            if ($length -gt $longest) { $longest = $length }
        }
        if ($longest -gt 259) {
            Write-MddPathTooLong $longest
            Write-MddErr $closing
            return 2
        }
    }
    Write-MddSkillTokenWarnings $TargetRoot
    if ($plan.Conflicts.Count -gt 0) {
        foreach ($conflict in $plan.Conflicts) { Write-MddErr $conflict }
        Write-MddErr 'How to resolve: move or rename one of the sides and run again. Both versions are kept until you decide; neither the newest file nor -Force decides.'
        Write-MddErr $closing
        return 4
    }
    if ($DryRun) {
        if ($MigrateSdd) { Write-MddInfo 'Dry run: the plan is viable; a real run with -MigrateSdd applies it.' }
        else { Write-MddInfo 'Dry run: the plan is viable; applying it requires -MigrateSdd.' }
        return 0
    }
    if (-not $MigrateSdd) {
        if ($restoredPending) { Write-MddErr "sdd/ found at $sddRoot. The legacy installation was interrupted; restored pending migration; nothing else was written." }
        else { Write-MddErr "sdd/ found at $sddRoot. The legacy installation was interrupted and nothing was written." }
        Write-MddErr 'Run again with -MigrateSdd to merge sdd/ into memory/ and retire sdd/ after proof (a recovery copy is kept in .mdd-migration/).'
        return 3
    }
    if (-not (Enter-MddLock $TargetRoot)) { return 2 }
    return (Invoke-MddMigration -TargetRoot $TargetRoot -Plan $plan)
}

# Entry point for the installers. Returns the contract exit code (0-5).
function Invoke-MddMemorySetup {
    # KitTemplateRoot and KitPaths: the template folder and the relative roots the installer copies (I3).
    param([string]$TargetRoot, [string]$BoilerplateRoot, [switch]$DryRun, [switch]$MigrateSdd,
        [string]$KitTemplateRoot = '', [string[]]$KitPaths = @())
    $script:MddLockPath = ''
    try {
        $output = @(Invoke-MddMemoryCore -TargetRoot $TargetRoot -BoilerplateRoot $BoilerplateRoot -DryRun ([bool]$DryRun) -MigrateSdd ([bool]$MigrateSdd) -KitTemplateRoot $KitTemplateRoot -KitPaths $KitPaths)
        $script:MddExitCode = [int]$output[-1]
    } catch {
        if (Write-MddPathTooLongFromError -TargetRoot $TargetRoot -Message "$($_.Exception.Message)") {
            Write-MddErr 'Nothing was written.'
        } else {
            Write-MddErr "Unsafe destination: $($_.Exception.Message)"
            Write-MddErr 'Nothing else was written.'
        }
        $script:MddExitCode = 2
    } finally {
        Exit-MddLock
    }
    return $script:MddExitCode
}

# Warns about the old project/<front> layout; it is no longer moved into sdd/.
function Write-MddLegacyProjectWarning {
    param([string]$TargetRoot)
    $projectDir = Join-Path $TargetRoot 'project'
    if (-not [System.IO.Directory]::Exists($projectDir)) { return }
    foreach ($sub in [System.IO.Directory]::GetDirectories($projectDir)) {
        foreach ($marker in @('00-START-HERE.md', 'README.md', 'SPEC.md')) {
            if ([System.IO.File]::Exists((Join-Path $sub $marker))) {
                Write-MddInfo "Legacy SDD structure detected and preserved (not migrated): $sub$([System.IO.Path]::DirectorySeparatorChar)"
                return
            }
        }
    }
}

# Warns (never fails) when a hook command in the given JSON files points to a script missing from the target.
function Write-MddHookTargetWarnings {
    param([string]$TargetRoot, [string[]]$JsonFiles)
    $bad = $false
    foreach ($file in $JsonFiles) {
        if (-not [System.IO.File]::Exists($file)) { continue }
        $text = [System.IO.File]::ReadAllText($file)
        $seen = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
        foreach ($match in [regex]::Matches($text, '(\./)?[A-Za-z0-9._/-]+\.(ps1|sh)')) {
            $rel = $match.Value
            if ($rel.StartsWith('./')) { $rel = $rel.Substring(2) }
            if (-not $seen.Add($rel)) { continue }
            if (-not [System.IO.File]::Exists((Join-MddPath $TargetRoot $rel))) {
                Write-MddInfo "Warning: hook in $(Get-MddRel -Root $TargetRoot -Full $file) points to a missing file: $rel (run again with -Force to update kit hook files)"
                $bad = $true
            }
        }
    }
    return (-not $bad)
}

# Hook registration (REQ-149, REQ-158): the kit block is inserted as text, so every byte of the user stays.
# Same scanner and rules as install-spec-driven-gemini-kit.sh.
$script:MddJsonToken = [regex]'\G(?:(?<s>"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]))*")|(?<n>-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][-+]?[0-9]+)?)|(?<l>true|false|null)|(?<p>[{}\[\]:,]))'

function Read-MddJsonToken($j) {
    while ($j.P -lt $j.S.Length -and " `t`r`n".IndexOf($j.S[$j.P]) -ge 0) { $j.P++ }
    $j.TS = $j.P
    if ($j.P -ge $j.S.Length) { $j.T = 'eof'; return }
    $m = $script:MddJsonToken.Match($j.S, $j.P)
    if (-not $m.Success) { throw 'invalid JSON' }
    $j.P += $m.Length
    $j.T = if ($m.Groups['p'].Success) { $m.Value } elseif ($m.Groups['s'].Success) { 's' } else { 'v' }
}
function Get-MddJsonTokenText($j) { return $j.S.Substring($j.TS, $j.P - $j.TS) }

# Id: r = root, c = container, e = event array. Records where each one starts, ends and accepts members.
function Read-MddJsonValue($j, [int]$Depth, [string]$Id, [string]$Key) {
    if ($j.T -ceq 's' -or $j.T -ceq 'v') {
        if ($j.T -ceq 's' -and $Key -ceq '"command"' -and $j.K[2] -ceq $j.Event -and ($j.AnyContainer -or $j.K[1] -ceq $j.Container)) {
            $text = Get-MddJsonTokenText $j
            if ($text.Contains('pre-tool-guard.')) { $j.Commands.Add($text) }
        }
        return
    }
    if (($j.T -cne '{' -and $j.T -cne '[') -or $Depth -gt 60) { throw 'invalid JSON' }
    $open = $j.T
    $close = if ($open -ceq '{') { '}' } else { ']' }
    if ($Id) { $j.Type[$Id] = $open; $j.Open[$Id] = $j.P }
    Read-MddJsonToken $j
    if ($j.T -ceq $close) { return }
    while ($true) {
        $child = ''; $name = ''; $start = $j.TS
        if ($open -ceq '{') {
            if ($j.T -cne 's') { throw 'invalid JSON' }
            $name = Get-MddJsonTokenText $j
            if ($Depth -le 1 -and $name.Contains('\')) { throw 'escaped key' }
            Read-MddJsonToken $j
            if ($j.T -cne ':') { throw 'invalid JSON' }
            Read-MddJsonToken $j
            if ($Depth -eq 0 -and $name -ceq $j.Container) { $child = 'c' } elseif ($Id -ceq 'c' -and $name -ceq $j.Event) { $child = 'e' }
        }
        if ($Depth -lt 2) { $j.K[$Depth + 1] = $name }
        if ($child) {
            if ($j.Start.ContainsKey($child)) { throw 'duplicate key' }
            $j.Start[$child] = $start
        }
        Read-MddJsonValue $j ($Depth + 1) $child $name
        if ($child) { $j.End[$child] = $j.P }
        if ($Id) { $j.Last[$Id] = $j.P }
        if ($Id -ceq 'e' -and -not $j.Start.ContainsKey('i')) { $j.Start['i'] = $start; $j.End['i'] = $j.P }
        Read-MddJsonToken $j
        if ($j.T -ceq $close) { return }
        if ($j.T -cne ',') { throw 'invalid JSON' }
        Read-MddJsonToken $j
    }
}
function Read-MddHookJson([string]$Text, [string]$Container, [string]$EventName, [bool]$AnyContainer) {
    $j = @{ S = $Text; P = 0; TS = 0; T = ''; K = @('', '', ''); Container = "`"$Container`""; Event = "`"$EventName`""; AnyContainer = $AnyContainer
        Type = @{}; Open = @{}; Last = @{}; Start = @{}; End = @{}; Commands = [System.Collections.Generic.List[string]]::new() }
    if ($Text.StartsWith([string][char]239 + [char]187 + [char]191, [StringComparison]::Ordinal)) { $j.P = 3 }
    Read-MddJsonToken $j
    if ($j.T -cne '{') { throw 'not an object' }
    Read-MddJsonValue $j 0 'r' ''
    Read-MddJsonToken $j
    if ($j.T -cne 'eof') { throw 'invalid JSON' }
    if (($j.Start.ContainsKey('c') -and $j.Type['c'] -cne '{') -or ($j.Start.ContainsKey('e') -and $j.Type['e'] -cne '[')) { throw 'unexpected type' }
    return $j
}

# Returns Status = registered | different | merged and, for merged, the new Bytes. Never writes. Throws when
# the user file is not plain JSON or its hooks have an unexpected format. Only the given event is inserted.
function Get-MddHookMerge {
    param([byte[]]$KitBytes, [byte[]]$UserBytes, [string]$Container, [string]$EventName, [switch]$AnyContainer)

    # Latin-1 maps each byte to one character: nothing outside the inserted block changes.
    $kitText = $script:MddLatin1.GetString($KitBytes).Replace("`r", '')
    $userText = $script:MddLatin1.GetString($UserBytes)
    $kit = Read-MddHookJson $kitText $Container $EventName ([bool]$AnyContainer)
    $user = Read-MddHookJson $userText $Container $EventName ([bool]$AnyContainer)
    if ($user.Commands.Count -gt 0) {
        $status = $(if ($user.Commands.Contains($kit.Commands[0])) { 'registered' } else { 'different' })
        return [pscustomobject]@{ Status = $status; Bytes = $null }
    }
    # Deepest level that already exists: r gets the container, c gets the event, e gets the item.
    $at = 'r'; $piece = 'e'; $indent = ''
    if ($user.Start.ContainsKey('e')) { $at = 'e'; $piece = 'i'; $indent = '    ' } elseif ($user.Start.ContainsKey('c')) { $at = 'c'; $indent = '  ' }
    $block = $kitText.Substring($kit.Start[$piece], $kit.End[$piece] - $kit.Start[$piece])
    if ($at -ceq 'r') { $block = "`"$Container`": {`n    $block`n  }" }
    $block = "`n$indent  " + $block
    if ($user.Last.ContainsKey($at)) { $position = $user.Last[$at]; $block = ',' + $block }
    else { $position = $user.Open[$at]; $block += "`n$indent" }
    if ($userText.Contains("`r`n")) { $block = $block.Replace("`n", "`r`n") }
    $merged = $userText.Insert($position, $block)
    if (-not (Read-MddHookJson $merged $Container $EventName ([bool]$AnyContainer)).Commands.Contains($kit.Commands[0])) { throw 'merge check failed' }
    return [pscustomobject]@{ Status = 'merged'; Bytes = $script:MddLatin1.GetBytes($merged) }
}

# Final check after the kit copy (section 9, I2): warning only, the exit code does not change.
function Write-MddFinalEntrypointCheck {
    param([string]$TargetRoot)
    $left = Get-MddEntrypointsWithToken $TargetRoot
    foreach ($rel in $left) { Write-MddInfo "Warning: entry point still references the sdd/ path after the kit copy: $rel" }
    if ($left.Count -eq 0) { Write-MddInfo 'Final check: no entry point references sdd/.' }
}
