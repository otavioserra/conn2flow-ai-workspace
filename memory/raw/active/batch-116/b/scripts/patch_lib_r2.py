import re, sys, pathlib

P = pathlib.Path(r"C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace/scripts/lib/mdd-memory.ps1")
s = P.read_text(encoding="utf-8")


def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit(f"expected {count}, found {n}: {old[:90]!r}")
    s = s.replace(old, new)


def rep_block(start_marker, end_marker, new):
    global s
    a = s.index(start_marker)
    b = s.index(end_marker, a)
    s = s[:a] + new + s[b:]


# --- output helpers and token regexes (P4: add '=')
rep(r"""# Path token sdd/ preceded by line start, whitespace, quote, '(' or backtick, optionally through './' or '/'.""",
    r"""# Path token sdd/ (contract 4.5 and P4): at line start or after whitespace, quote, '(', backtick or '=',
# optionally written as ./sdd/ or /sdd/. project/sdd/, start-sdd-slice and SDD in prose are not tokens.""")
rep(r"""'(?<=(?:^|[ \t\r\n\f\v"''(`])(?:\.?/)?)sdd/',""", r"""'(?<=(?:^|[ \t\r\n\f\v"''(`=])(?:\.?/)?)sdd/',""")
rep(r"""'(^|[ \t\r\n\f\v"''(`])(?:\./|/)?sdd/scripts/hooks/',""", r"""'(^|[ \t\r\n\f\v"''(`=])(?:\./|/)?sdd/scripts/hooks/',""")
rep("""function Write-MddInfo {
    param([string]$Message)
    Write-Host "[mdd-memory] $Message"
}""", """function Write-MddInfo {
    param([string]$Message)
    Write-Host $Message
}

function Write-MddErr {
    param([string]$Message)
    [Console]::Error.WriteLine($Message)
}

# ASCII-only lowercase (same as tr 'A-Z' 'a-z').
function ConvertTo-MddAsciiLower {
    param([string]$Text)
    $chars = $Text.ToCharArray()
    for ($i = 0; $i -lt $chars.Length; $i++) {
        if ($chars[$i] -ge [char]'A' -and $chars[$i] -le [char]'Z') { $chars[$i] = [char]([int]$chars[$i] + 32) }
    }
    return (New-Object string (, $chars))
}""")

# --- unsafe target: messages of the Shell, names with tab/newline
rep_block("# Unsafe target check (exit 2). Returns a reason or ''.", "# Classification of sdd/ (+ memory/)", r"""# Unsafe target check (exit 2) for memory/, sdd/ or .mdd-migration. Prints the problems; returns $true when unsafe.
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

""")

# --- conflicts with the Shell wording; id conflict only between exclusive files
rep("""            } elseif ($rel -eq 'human-requests/CURRENT.md') {
                $conflicts.Add("CURRENT conflict: sdd/$rel and memory/$rel point to different active requests. Keep one pointer (move or rename the other side) and run again.")
            } else {
                $conflicts.Add("Content conflict: sdd/$rel and memory/$rel differ. Move or rename one side and run again.")
            }""", """            } elseif ($rel -eq 'human-requests/CURRENT.md') {
                $conflicts.Add("Conflict (CURRENT): human-requests/CURRENT.md differs between sdd/ ($($sddFile.Hash)) and memory/ ($($memFile.Hash)); the active request pointer is incompatible.")
            } else {
                $conflicts.Add("Conflict (content): $rel differs between sdd/ ($($sddFile.Hash)) and memory/ ($($memFile.Hash)).")
            }""")
rep_block("    # Paths that differ only by case (union of both trees).", "    $activeLinks = Get-MddActiveLinks $TargetRoot", r"""    # Paths that differ only by ASCII letter case (union of both trees).
    $union = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
    foreach ($rel in $sddInv.Keys) { [void]$union.Add($rel) }
    foreach ($rel in $memInv.Keys) { [void]$union.Add($rel) }
    $byLower = @{}
    foreach ($rel in (Sort-MddOrdinal -Items ([string[]]@($union)))) {
        $lower = ConvertTo-MddAsciiLower $rel
        if (-not $byLower.ContainsKey($lower)) { $byLower[$lower] = New-Object System.Collections.Generic.List[string] }
        $byLower[$lower].Add($rel)
    }
    foreach ($lower in (Sort-MddOrdinal -Items ([string[]]@($byLower.Keys)))) {
        if ($byLower[$lower].Count -gt 1) {
            $conflicts.Add("Conflict (case): paths differ only by letter case: $($byLower[$lower] -join ' ')")
        }
    }

    # Same frontmatter id in an sdd-only and a memory-only active .md file with different content.
    $ids = @{}
    foreach ($pair in @(@('sdd', $sddInv, $memInv), @('memory', $memInv, $sddInv))) {
        foreach ($rel in $pair[1].Keys) {
            if ($pair[2].ContainsKey($rel)) { continue }
            if (-not $rel.EndsWith('.md', [System.StringComparison]::OrdinalIgnoreCase)) { continue }
            if ("/$rel" -match '/archive/') { continue }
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

""")

# --- P2: entry points and skills warning
rep("""    foreach ($rel in @('CLAUDE.md', 'AGENTS.md', 'GEMINI.md', '.github/copilot-instructions.md', '.claude/settings.json', '.gemini/settings.json')) {""",
    """    foreach ($rel in @('CLAUDE.md', 'AGENTS.md', 'GEMINI.md', 'CODEX.md', '.cursorrules', '.github/copilot-instructions.md',
            '.claude/settings.json', '.gemini/settings.json', '.codex/hooks.json', '.gemini/hooks.json')) {""")
rep("""function Update-MddEntrypointTokens {""", """# Skills are never rewritten (P2); a remaining sdd/ token is only reported.
function Write-MddSkillTokenWarnings {
    param([string]$TargetRoot)
    foreach ($tree in @('.claude/skills', '.github/skills', '.codex/skills', '.cursor/skills', '.gemini/skills', '.agents/skills')) {
        $root = Join-MddPath $TargetRoot $tree
        if (-not [System.IO.Directory]::Exists($root) -or (Test-MddReparse (New-Object System.IO.DirectoryInfo($root)))) { continue }
        $hits = New-Object System.Collections.Generic.List[string]
        foreach ($entry in (Get-MddTreeEntries -Root $root)) {
            if ($entry.IsDir -or $entry.Unsafe) { continue }
            if (Test-MddHasToken $entry.Full) { $hits.Add("$tree/$($entry.Rel)") }
        }
        foreach ($rel in (Sort-MddOrdinal -Items $hits.ToArray())) {
            Write-MddInfo "Warning: skill not rewritten, it still references the sdd/ path: $rel"
        }
    }
}

function Update-MddEntrypointTokens {""")

# --- state and restore messages
rep("""    Write-MddText -Path (Join-Path $RecoveryDir 'state') -Text "$State`n"
    Write-MddInfo "state: $State"
    if ($env:MDD_MIGRATION_FAIL_AT -and $env:MDD_MIGRATION_FAIL_AT -eq $State) {
        throw "MDD_INDUCED_FAILURE: induced failure after state '$State' (MDD_MIGRATION_FAIL_AT)"
    }""", """    Write-MddText -Path (Join-Path $RecoveryDir 'state') -Text "$State`n"
    if ($env:MDD_MIGRATION_FAIL_AT -and $env:MDD_MIGRATION_FAIL_AT -eq $State) {
        throw "MDD_INDUCED_FAILURE: Induced failure after state '$State' (MDD_MIGRATION_FAIL_AT). Nothing was cleaned up; the next run restores from $RecoveryDir."
    }""")
rep("""    Write-MddInfo "Restoring interrupted migration $RecoveryDir (state: $state)"
""", "")
rep("""                if ([System.IO.Directory]::Exists($memRoot)) {
                    [System.IO.Directory]::Move($memRoot, (Get-MddUniquePath (Join-Path $RecoveryDir 'memory-failed')))
                }
                Copy-MddTree -Source $memBefore -Destination $memRoot
                Write-MddInfo 'memory/ restored from memory-before/'""", """                if ([System.IO.Directory]::Exists($memRoot)) {
                    $aside = Get-MddUniquePath (Join-Path $RecoveryDir 'memory-failed')
                    [System.IO.Directory]::Move($memRoot, $aside)
                    Write-MddInfo "Moved memory/ left by the failed attempt to: $aside"
                }
                Copy-MddTree -Source $memBefore -Destination $memRoot
                if (-not (Test-MddSameInventory (Get-MddInventory $memBefore) (Get-MddInventory $memRoot))) { throw 'restored memory/ does not match memory-before/' }""")
rep("""            [System.IO.Directory]::Move($memRoot, (Get-MddUniquePath (Join-Path $RecoveryDir 'memory-failed')))
            Write-MddInfo 'memory/ did not exist before the migration; moved aside to the recovery directory'""", """            $aside = Get-MddUniquePath (Join-Path $RecoveryDir 'memory-failed')
            [System.IO.Directory]::Move($memRoot, $aside)
            Write-MddInfo "Moved memory/ created by the failed attempt to: $aside\"""")
rep("""                Copy-MddTree -Source $recSdd -Destination $sddRoot
                Write-MddInfo 'sdd/ restored from the recovery copy'""", """                Copy-MddTree -Source $recSdd -Destination $sddRoot
                if (-not (Test-MddSameInventory (Get-MddInventory $recSdd) (Get-MddInventory $sddRoot))) { throw 'restored sdd/ does not match the recovery copy' }""")
rep("""                    [System.IO.File]::Copy($entry.Full, $target, $true)
                    Write-MddInfo "entry point restored: $($entry.Rel)"
""", """                    [System.IO.File]::Copy($entry.Full, $target, $true)
""")
rep("""    Write-MddInfo "Recovery finished; $RecoveryDir marked as restored\"""", """    Write-MddInfo "Restored the destination from $RecoveryDir (state was: $state; now: restored).\"""")
rep("""                Write-MddInfo "WARNING: link already unresolved before migration (kept as is): $($source[2])/$($source[1]) -> $link\"""",
    """                Write-MddInfo "Warning: link already unresolved before migration (kept as is): $($source[2])/$($source[1]) -> $link\"""")

# --- migration messages
rep("""    Write-MddInfo "Recovery directory: $rec\"""", """    Write-MddInfo "Recovery folder: $rec\"""")
rep("""throw 'backup of sdd/ does not match the inventory'""", """throw 'recovery copy of sdd/ does not match the inventory'""")
rep("""throw 'backup of memory/ does not match the inventory'""", """throw 'recovery copy of memory/ does not match the inventory'""")
rep("""            if (Update-MddEntrypointTokens -Path $path -Rel $rel) { Write-MddInfo "Updated sdd/ path tokens: $rel" }""",
    """            if (Update-MddEntrypointTokens -Path $path -Rel $rel) { Write-MddInfo "Updated path token sdd/ -> memory/: $rel" }""")
rep("""        foreach ($line in $Plan.Lines) {
            $rel = $line.Dest.Substring(7)
            if (-not $afterInv.ContainsKey($rel) -or $afterInv[$rel].Hash -ne $line.Hash) { throw "proof failed: memory/$rel missing or different" }
        }
        $broken = Test-MddLinks -TargetRoot $TargetRoot -ActiveLinks $Plan.ActiveLinks
        if ($broken.Count -gt 0) { throw ("proof failed: links that resolved before no longer resolve in memory/: " + ($broken -join '; ')) }
        $left = Get-MddEntrypointsWithToken $TargetRoot
        if ($left.Count -gt 0) { throw ("proof failed: entry points still reference sdd/: " + ($left -join ', ')) }
        Set-MddState $rec 'verified'""", """        $missingLines = @($Plan.Lines | Where-Object { $r = $_.Dest.Substring(7); -not $afterInv.ContainsKey($r) -or $afterInv[$r].Hash -ne $_.Hash })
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
        Write-MddInfo "Proof passed: $($Plan.Lines.Count) inventory lines found in memory/ with identical SHA-256; $($Plan.ActiveLinks.Count) active links resolve; no entry point references sdd/."
        Set-MddState $rec 'verified'""")
rep("""        Remove-Item -LiteralPath $sddRoot -Recurse -Force
        Set-MddState $rec 'retired'
        Set-MddState $rec 'completed'
        Write-MddInfo "Migration completed: memory/ is the single active memory; sdd/ preserved at $(Join-Path $rec 'sdd')\"""",
    """        Remove-Item -LiteralPath $sddRoot -Recurse -Force
        if ([System.IO.Directory]::Exists($sddRoot)) { throw 'sdd/ still exists after retirement' }
        Write-MddInfo "Retired sdd/ after proof. Recovery copy: $(Join-Path $rec 'sdd')"
        Set-MddState $rec 'retired'
        Set-MddState $rec 'completed'
        Write-MddInfo "MDD migration completed: single active memory at $memRoot\"""")
rep("""        if ($_.Exception.Message.StartsWith('MDD_INDUCED_FAILURE')) {
            Write-MddInfo "ERROR: $($_.Exception.Message). Recovery left at $rec; run the installer again to restore."
            return 5
        }
        Write-MddInfo "ERROR: migration failed: $($_.Exception.Message)"
        try {
            Restore-MddMigration -TargetRoot $TargetRoot -RecoveryDir $rec
        } catch {
            Write-MddInfo "ERROR: automatic restore failed: $($_.Exception.Message). Recovery data kept at $rec"
        }
        return 5""", """        if ($_.Exception.Message.StartsWith('MDD_INDUCED_FAILURE: ')) {
            Write-MddErr $_.Exception.Message.Substring(21)
            return 5
        }
        Write-MddErr "MDD migration failed: $($_.Exception.Message)"
        try {
            Restore-MddMigration -TargetRoot $TargetRoot -RecoveryDir $rec
            Write-MddErr "Destination restored to its previous state. Recovery kept at: $rec"
        } catch {
            Write-MddErr "Automatic restore failed. Recovery kept at: $rec"
        }
        return 5""")

# --- plan, core flow and remaining messages
rep_block("function Write-MddPlan {", "# Entry point for the installers.", r"""function Write-MddPlan {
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

function Invoke-MddMemoryCore {
    param([string]$TargetRoot, [string]$BoilerplateRoot, [bool]$DryRun, [bool]$MigrateSdd)
    $memRoot = Join-Path $TargetRoot 'memory'
    $sddRoot = Join-Path $TargetRoot 'sdd'

    if ([System.IO.File]::Exists($TargetRoot)) {
        Write-MddErr "Unsafe destination: target exists and is not a directory: $TargetRoot"
        return 2
    }

    $hasMemory = $false
    $hasSdd = $false
    if ([System.IO.Directory]::Exists($TargetRoot)) {
        if (Test-MddUnsafePath $TargetRoot '.mdd-migration') { Write-MddErr 'Nothing was written.'; return 2 }
        foreach ($pendingDir in (Get-MddPendingRecoveries $TargetRoot)) {
            $pendingState = Read-MddState $pendingDir
            if ($DryRun) {
                Write-MddInfo "Interrupted MDD migration found: $pendingDir (state: $pendingState). A real run restores it before planning; this dry run plans on the current tree."
                continue
            }
            Write-MddInfo "Interrupted MDD migration found: $pendingDir (state: $pendingState). Restoring the previous state..."
            try {
                Restore-MddMigration -TargetRoot $TargetRoot -RecoveryDir $pendingDir
            } catch {
                Write-MddErr "Restore from $pendingDir failed. Nothing else was changed; inspect $pendingDir manually."
                return 5
            }
        }
        $unsafeMemory = Test-MddUnsafePath $TargetRoot 'memory'
        $unsafeSdd = Test-MddUnsafePath $TargetRoot 'sdd'
        if ($unsafeMemory -or $unsafeSdd) { Write-MddErr 'Nothing was written.'; return 2 }
        $hasMemory = [System.IO.Directory]::Exists($memRoot)
        $hasSdd = [System.IO.Directory]::Exists($sddRoot)
    }

    if (-not $hasMemory -and -not $hasSdd) {
        if ($DryRun) {
            $count = @(Get-MddTreeEntries -Root $BoilerplateRoot | Where-Object { -not $_.IsDir }).Count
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
    $plan = Get-MddPlan $TargetRoot
    $entryPlan = Get-MddEntrypointsWithToken $TargetRoot
    Write-MddPlan -TargetRoot $TargetRoot -Plan $plan -EntryPlan $entryPlan
    Write-MddSkillTokenWarnings $TargetRoot
    if ($plan.Conflicts.Count -gt 0) {
        foreach ($conflict in $plan.Conflicts) { Write-MddErr $conflict }
        Write-MddErr 'How to resolve: move or rename one of the sides and run again. Both versions are kept until you decide; neither the newest file nor -Force decides.'
        Write-MddErr 'Nothing was written.'
        return 4
    }
    if ($DryRun) {
        if ($MigrateSdd) { Write-MddInfo 'Dry run: the plan is viable; a real run with -MigrateSdd applies it.' }
        else { Write-MddInfo 'Dry run: the plan is viable; applying it requires -MigrateSdd.' }
        return 0
    }
    if (-not $MigrateSdd) {
        Write-MddErr "sdd/ found at $sddRoot. The legacy installation was interrupted and nothing was written."
        Write-MddErr 'Run again with -MigrateSdd to merge sdd/ into memory/ and retire sdd/ after proof (a recovery copy is kept in .mdd-migration/).'
        return 3
    }
    return (Invoke-MddMigration -TargetRoot $TargetRoot -Plan $plan)
}

""")
rep("""                Write-MddInfo "WARNING: legacy structure found at $sub. It was not moved (no sdd/ is created). Move it to sdd/ and rerun with -MigrateSdd to merge it into memory/.\"""",
    """                Write-MddInfo "Legacy SDD structure detected and preserved (not migrated): $sub$([System.IO.Path]::DirectorySeparatorChar)\"""")
rep("""                Write-MddInfo "WARNING: hook in $(Get-MddRel -Root $TargetRoot -Full $file) points to a missing file: $rel (run again with -Force to update kit hook files)\"""",
    """                Write-MddInfo "Warning: hook in $(Get-MddRel -Root $TargetRoot -Full $file) points to a missing file: $rel (run again with -Force to update kit hook files)\"""")
# old Test-MddUnsafeTarget callers are gone; ToCopy unused but harmless
assert "Test-MddUnsafeTarget" not in s
assert not re.search(r"[^\x00-\x7f]", s)
P.write_text(s, encoding="utf-8", newline="\n")
print("lib patched")

# installers: dry-run message
for f in pathlib.Path(r"C:/Users/otavi/OneDrive/Documentos/GIT/conn2flow-ai-workspace/scripts").glob("install-*.ps1"):
    b = f.read_bytes().decode("ascii")
    old = 'Write-Host "Dry run: kit files would be installed from $templateRoot into $targetRoot (Force: $([bool]$Force)). Nothing was written."'
    new = "Write-Host 'Dry run finished: nothing was written (neither kit files nor memory).'"
    assert b.count(old) == 1, f
    f.write_bytes(b.replace(old, new).encode("ascii"))
    print("installer", f.name)
