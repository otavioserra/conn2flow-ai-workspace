# Checkpoint 1 (BATCH-116 B): contract scenarios through a real installer, disposable targets only.
param([string]$Installer = 'install-spec-driven-codex-kit.ps1', [string]$Out = 'checkpoint1-results.tsv')
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ws = 'C:\Users\otavi\OneDrive\Documentos\GIT\conn2flow-ai-workspace'
$inst = Join-Path $ws "scripts\$Installer"
$base = Join-Path $here 'cp1 com espacos'
if (Test-Path -LiteralPath $base) { Remove-Item -LiteralPath $base -Recurse -Force }
New-Item -ItemType Directory -Path $base | Out-Null
$rows = New-Object System.Collections.Generic.List[string]
$rows.Add("case`texpected`trc`tresult`tnote")
$logDir = Join-Path $here 'cp1-logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Fixture([string]$name, [string]$kind) {
    $p = Join-Path $base $name
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $here 'make-fixture.ps1') -Path $p -Kind $kind | Out-Null
    return $p
}
function TreeHash([string]$p, [string]$exclude = '') {
    $h = if ($exclude) { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $here 'treehash.ps1') -Path $p -Exclude $exclude }
         else { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $here 'treehash.ps1') -Path $p }
    if (-not $h -or $h -notmatch '^[0-9a-f]{64} files=') { throw "treehash failed for $p" }
    return $h
}
function Run([string]$case, [string]$target, [string[]]$extra) {
    $log = Join-Path $logDir "$case.log"
    $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $inst, $target) + $extra
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    & powershell.exe @argList *> $log
    $code = $LASTEXITCODE
    $ErrorActionPreference = $previous
    return $code
}
function Record([string]$case, [int]$expected, [int]$rc, [bool]$extraOk, [string]$note) {
    $result = if ($rc -eq $expected -and $extraOk) { 'PASS' } else { 'FAIL' }
    $rows.Add("$case`t$expected`t$rc`t$result`t$note")
    Write-Host "$result $case rc=$rc (expected $expected) $note"
}
function NoSdd([string]$p) { return -not (Test-Path -LiteralPath (Join-Path $p 'sdd')) }

# 1. none
$t = Join-Path $base 'nova sem pastas'
$rc = Run 'none-dryrun' $t @('-DryRun'); Record 'none-dryrun' 0 $rc (-not (Test-Path -LiteralPath $t)) 'target not created'
$rc = Run 'none' $t @(); $ok = (Test-Path (Join-Path $t 'memory\human-requests\CURRENT.md')) -and (Test-Path (Join-Path $t 'memory\human-requests\req-000.md')) -and (NoSdd $t)
Record 'none' 0 $rc $ok 'memory/ from mdd-boilerplate, no sdd/'
$h1 = TreeHash (Join-Path $t 'memory')
$rc = Run 'none-rerun' $t @(); $h2 = TreeHash (Join-Path $t 'memory'); Record 'none-rerun' 0 $rc ($h1 -eq $h2 -and (NoSdd $t)) "memory hash $h1 -> $h2"

# 2. memory only (sentinels) and empty memory
$t = Fixture 'so memory' 'memory'
$s1 = (Get-FileHash -LiteralPath (Join-Path $t 'memory\README.md')).Hash; $c1 = (Get-FileHash -LiteralPath (Join-Path $t 'memory\human-requests\CURRENT.md')).Hash
$rc = Run 'memory' $t @(); $ok = ((Get-FileHash -LiteralPath (Join-Path $t 'memory\README.md')).Hash -eq $s1) -and ((Get-FileHash -LiteralPath (Join-Path $t 'memory\human-requests\CURRENT.md')).Hash -eq $c1) -and (NoSdd $t)
Record 'memory' 0 $rc $ok 'sentinels intact, no sdd/'
$h1 = TreeHash (Join-Path $t 'memory'); $rc = Run 'memory-force' $t @('-Force'); $h2 = TreeHash (Join-Path $t 'memory')
Record 'memory-force' 0 $rc ($h1 -eq $h2 -and (NoSdd $t)) '-Force does not touch memory/'
$t = Fixture 'memory vazia' 'memempty'
$rc = Run 'memory-empty' $t @(); $w = Select-String -LiteralPath (Join-Path $logDir 'memory-empty.log') -Pattern 'Warning: incomplete MDD memory' -Quiet
Record 'memory-empty' 0 $rc ($w -and (NoSdd $t)) 'warning printed, exit 0'
$t = Fixture 'custom' 'custom'
$rc = Run 'custom' $t @('-Force')
$ok = (Test-Path (Join-Path $t '.claude\rules\regra-local.md')) -and (Test-Path (Join-Path $t '.claude\skills\skill-local\SKILL.md')) -and (Test-Path (Join-Path $t '.codex\skills\skill-local\SKILL.md'))
Record 'custom-force' 0 $rc $ok 'local rules/skills preserved with -Force'

# 3. sdd only and both: dry-run, refusal, migration, rerun
foreach ($kind in @('sdd', 'both')) {
    $t = Fixture "estado $kind" $kind
    $h0 = TreeHash $t
    $rc = Run "$kind-dryrun" $t @('-DryRun'); Record "$kind-dryrun" 0 $rc ((TreeHash $t) -eq $h0) "tree hash unchanged $h0"
    $rc = Run "$kind-dryrun-migrate" $t @('-DryRun', '-MigrateSdd'); Record "$kind-dryrun-migrate" 0 $rc ((TreeHash $t) -eq $h0) 'tree hash unchanged'
    $rc = Run "$kind-refuse" $t @(); Record "$kind-refuse" 3 $rc ((TreeHash $t) -eq $h0) 'no -MigrateSdd: tree hash unchanged'
    $rc = Run "$kind-refuse-force" $t @('-Force'); Record "$kind-refuse-force" 3 $rc ((TreeHash $t) -eq $h0) '-Force does not authorize'
    $rc = Run "$kind-migrate" $t @('-MigrateSdd')
    $rec = @(Get-ChildItem -LiteralPath (Join-Path $t '.mdd-migration') -Directory)[0].FullName
    $state = (Get-Content -LiteralPath (Join-Path $rec 'state') -Raw).Trim()
    $ok = (NoSdd $t) -and $state -eq 'completed' -and (Test-Path (Join-Path $t 'memory\raw\blob.bin')) -and (Test-Path (Join-Path $t 'memory\.hidden-note'))
    Record "$kind-migrate" 0 $rc $ok "state=$state, sdd/ retired"
    $codex = [System.IO.File]::ReadAllText((Join-Path $t 'CODEX.md'))
    $p2 = ($codex -eq "root=memory/README.md e project/sdd/legado e ./memory/x`n") -and
          ([System.IO.File]::ReadAllText((Join-Path $t '.cursorrules')) -eq "Leia memory/SPEC.md`n") -and
          ([System.IO.File]::ReadAllText((Join-Path $t '.codex/hooks.json')) -eq "{ `"cmd`": `"./memory/scripts/hooks/a.ps1`" }`n") -and
          ([System.IO.File]::ReadAllText((Join-Path $t '.claude/skills/local-skill/SKILL.md')) -eq "skill local sdd/ preservada`n") -and
          (Select-String -LiteralPath (Join-Path $logDir "$kind-migrate.log") -Pattern 'skill keeps the sdd/ path token.*local-skill' -Quiet)
    Record "$kind-p2-p4" 0 0 $p2 'CODEX.md (=sdd/ rewritten, project/sdd/ kept), .cursorrules, .codex/hooks.json rewritten; skill kept with warning'
    Copy-Item -LiteralPath (Join-Path $rec 'manifest-before.tsv') -Destination (Join-Path $here "equiv-ps1-$kind-manifest-before.tsv") -Force
    Copy-Item -LiteralPath (Join-Path $rec 'manifest-after.tsv') -Destination (Join-Path $here "equiv-ps1-$kind-manifest-after.tsv") -Force
    $h1 = TreeHash (Join-Path $t 'memory')
    $rc = Run "$kind-rerun" $t @('-MigrateSdd'); Record "$kind-rerun" 0 $rc (((TreeHash (Join-Path $t 'memory')) -eq $h1) -and (NoSdd $t)) 'idempotent: memory unchanged'
}

# 4. conflicts (with and without dry-run): exit 4, nothing written
foreach ($kind in @('conflict-content', 'conflict-case', 'conflict-id', 'conflict-current')) {
    $t = Fixture $kind $kind
    $h0 = TreeHash $t
    $rc = Run "$kind-dryrun" $t @('-DryRun', '-MigrateSdd'); Record "$kind-dryrun" 4 $rc ((TreeHash $t) -eq $h0) 'unchanged'
    $rc = Run $kind $t @('-MigrateSdd', '-Force'); Record $kind 4 $rc ((TreeHash $t) -eq $h0) 'unchanged (with -Force)'
}

# 5. unsafe targets: exit 2, nothing written
foreach ($kind in @('junction', 'memfile', 'migfile')) {
    $t = Fixture "inseguro $kind" $kind
    $h0 = TreeHash $t
    $rc = Run "unsafe-$kind-dryrun" $t @('-DryRun'); Record "unsafe-$kind-dryrun" 2 $rc ((TreeHash $t) -eq $h0) 'unchanged'
    $rc = Run "unsafe-$kind" $t @('-MigrateSdd'); Record "unsafe-$kind" 2 $rc ((TreeHash $t) -eq $h0) 'unchanged'
}

# 6. induced failure at each state (simulated crash, exit 5 without restore), then the next run restores and completes
foreach ($state in @('planned', 'backed-up', 'merged', 'verified', 'retired', 'completed')) {
    $t = Fixture "falha $state" 'both'
    $h0 = TreeHash $t
    $env:MDD_MIGRATION_FAIL_AT = $state
    $rc = Run "fail-$state" $t @('-MigrateSdd')
    Remove-Item Env:\MDD_MIGRATION_FAIL_AT
    $rec = @(Get-ChildItem -LiteralPath (Join-Path $t '.mdd-migration') -Directory)[0].FullName
    $left = (Get-Content -LiteralPath (Join-Path $rec 'state') -Raw).Trim()
    Record "fail-$state" 5 $rc ($left -eq $state) "no restore, state left=$left"
    if ($state -eq 'merged') {
        $rc = Run "fail-$state-restore-only" $t @()
        $restored = (TreeHash $t '.mdd-migration') -eq $h0
        $mark = (Get-Content -LiteralPath (Join-Path $rec 'state') -Raw).Trim()
        Record "fail-$state-restore-only" 3 $rc ($restored -and $mark -eq 'restored') "without -MigrateSdd: restored to original=$restored, state=$mark"
    }
    $hm = if ($state -eq 'completed') { TreeHash (Join-Path $t 'memory') } else { '' }
    $rc = Run "fail-$state-next" $t @('-MigrateSdd')
    $states = @(Get-ChildItem -LiteralPath (Join-Path $t '.mdd-migration') -Directory | Sort-Object Name | ForEach-Object { (Get-Content -LiteralPath (Join-Path $_.FullName 'state') -Raw).Trim() }) -join ','
    if ($state -eq 'completed') {
        $intact = $true
        foreach ($line in (Get-Content -LiteralPath (Join-Path $rec 'manifest-after.tsv') | Select-Object -Skip 1)) {
            $f = $line.Split("`t")
            $p = Join-Path $t ($f[4].Replace('/', '\'))
            if (-not (Test-Path -LiteralPath $p) -or (Get-FileHash -LiteralPath $p).Hash.ToLower() -ne $f[0]) { $intact = $false }
        }
        Record "fail-$state-next" 0 $rc ((NoSdd $t) -and $intact -and $states -eq 'completed') "migration no-op (states=$states), manifest-after intact=$intact; only missing loose files added"
    } else {
        $first = (Get-Content -LiteralPath (Join-Path $rec 'state') -Raw).Trim()
        Record "fail-$state-next" 0 $rc ((NoSdd $t) -and ($first -eq 'restored') -and ($states -match 'completed$')) "restored then completed, states=$states"
    }
}

# 7. links: an already broken link is reported and kept (exit 0); a link that only resolves through sdd/ fails the proof (exit 5, automatic restore)
$t = Fixture 'link quebrado' 'brokenlink'
$rc = Run 'link-already-broken' $t @('-MigrateSdd')
$w = Select-String -LiteralPath (Join-Path $logDir 'link-already-broken.log') -Pattern 'already unresolved before migration' -Quiet
Record 'link-already-broken' 0 $rc ($w -and (NoSdd $t)) 'warning, migration completes'
$t = Fixture 'link para sdd' 'sddlink'
$h0 = TreeHash $t
$rc = Run 'proof-fail' $t @('-MigrateSdd')
$restored = (TreeHash $t '.mdd-migration') -eq $h0
Record 'proof-fail' 5 $rc $restored "link into sdd/ fails the proof; automatic restore, tree equal to original=$restored"
$rc = Run 'proof-fail-rerun' $t @(); Record 'proof-fail-rerun' 3 $rc ((TreeHash $t '.mdd-migration') -eq $h0) 'no pending recovery, refusal'

# 8. usage error
$rc = Run 'usage' (Join-Path $base 'x') @('-Language', 'fr'); Record 'usage' 1 $rc $true 'invalid -Language'

[System.IO.File]::WriteAllText((Join-Path $here $Out), (($rows -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding($false)))
$fails = @($rows | Where-Object { $_ -match "`tFAIL`t" }).Count
Write-Host "TOTAL $($rows.Count - 1) cases, $fails FAIL"
