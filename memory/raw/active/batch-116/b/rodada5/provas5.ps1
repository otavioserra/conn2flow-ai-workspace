# Rodada 5 (BATCH-116 B): M-R1, M-R3 e entrypoints-before no limite de 260; antes (codigo da rodada 4) x atual.
param([string]$Base, [string[]]$Versions = @('antes', 'atual'))
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ws = 'C:\Users\otavi\OneDrive\Documentos\GIT\conn2flow-ai-workspace'
$scripts = @{ antes = (Join-Path $here 'antes\scripts'); atual = (Join-Path $ws 'scripts') }
$utf8 = New-Object System.Text.UTF8Encoding($false)
New-Item -ItemType Directory -Force -Path $Base | Out-Null
$rows = New-Object System.Collections.Generic.List[string]
$rows.Add("caso`tversao`trc`tobservado`tok")

function W([string]$path, [string]$text) {
    [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($path))
    [System.IO.File]::WriteAllText($path, $text, $utf8)
}
function Ler([string]$path) { if ([System.IO.File]::Exists($path)) { [System.IO.File]::ReadAllText($path).Trim() } else { '<ausente>' } }
function Mem0([string]$t) { W "$t\memory\README.md" "# memoria`n"; W "$t\memory\human-requests\CURRENT.md" "# atual`n" }
function Sdd0([string]$t) { W "$t\sdd\README.md" "# memoria`n"; W "$t\sdd\human-requests\CURRENT.md" "# atual`n" }
function Run([string]$ver, [string]$case, [string]$t, [string[]]$extra) {
    $log = Join-Path $Base "$ver-$case.log"
    $inst = Join-Path $scripts[$ver] 'install-spec-driven-codex-kit.ps1'
    $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $inst $t @extra *> $log
    $rc = $LASTEXITCODE
    $ErrorActionPreference = $prev
    return $rc
}
function LogHas([string]$ver, [string]$case, [string]$pattern) {
    return ((Get-Content -LiteralPath (Join-Path $Base "$ver-$case.log") -Raw) -match $pattern)
}
function Add([string]$case, [string]$ver, [int]$rc, [string]$obs, [bool]$ok) {
    $rows.Add("$case`t$ver`t$rc`t$obs`t$(if ($ok) { 'sim' } else { 'nao' })")
    Write-Host ("{0,-6} {1,-6} rc={2} ok={3} {4}" -f $case, $ver, $rc, $ok, $obs)
}

foreach ($ver in $Versions) {
    $b = Join-Path $Base $ver
    # R1a (reproducao do D, M-R1): so memory/ e .claude como juncao; o kit Codex nao escreve em .claude.
    $t = "$b\R1a alvo"; Mem0 $t
    $ext = "$b\R1a externo"; W "$ext\settings.json" "leia sdd/README.md`n"
    New-Item -ItemType Junction -Path "$t\.claude" -Target $ext | Out-Null
    $rcDry = Run $ver 'R1a-dry' $t @('-DryRun')
    $rc = Run $ver 'R1a' $t @()
    $txt = Ler "$ext\settings.json"
    Add 'R1a' $ver $rc "dry-run rc=$rcDry externo='$txt'" ($rc -eq 0 -and $rcDry -eq 0 -and $txt -eq 'leia sdd/README.md')
    # R1b (regressao do I3): com sdd/ a migrar, a mesma juncao continua recusada.
    $t = "$b\R1b alvo"; Sdd0 $t
    $ext = "$b\R1b externo"; W "$ext\settings.json" "leia sdd/README.md`n"
    New-Item -ItemType Junction -Path "$t\.claude" -Target $ext | Out-Null
    $rc = Run $ver 'R1b' $t @('-MigrateSdd')
    $txt = Ler "$ext\settings.json"
    Add 'R1b' $ver $rc "externo='$txt'" ($rc -eq 2 -and $txt -eq 'leia sdd/README.md')
    # R3a (M-R3): trava presente -> exit 2, fecho "Nothing was written." e a trava fica.
    $t = "$b\R3a alvo"; Sdd0 $t
    W "$t\.mdd-migration\.lock" "pid=1`ntime=2026-01-01T00:00:00Z`n"
    $rc = Run $ver 'R3a' $t @('-MigrateSdd')
    $closing = LogHas $ver 'R3a' 'Nothing was written\.'
    $kept = [System.IO.File]::Exists("$t\.mdd-migration\.lock") -and -not [System.IO.Directory]::Exists("$t\memory")
    Add 'R3a' $ver $rc "fecho=$closing trava mantida=$kept" ($rc -eq 2 -and $closing -and $kept)
    # R3b (M-R3): conteudo da trava tomada (pid e hora UTC ISO), lido enquanto ela existe.
    $t = "$b\R3b alvo"; [void][System.IO.Directory]::CreateDirectory($t)
    $lib = Join-Path $scripts[$ver] 'lib\mdd-memory.ps1'
    $drv = Join-Path $Base "$ver-R3b-driver.ps1"
    [System.IO.File]::WriteAllText($drv, ". '$lib'`n`$script:MddLockPath = ''`n[void](Enter-MddLock '$t')`n[System.IO.File]::ReadAllText('$t\.mdd-migration\.lock')`nExit-MddLock`n", $utf8)
    $content = (& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $drv) -join '|'
    $released = -not [System.IO.File]::Exists("$t\.mdd-migration\.lock")
    $okR3b = ($content -match '^pid=\d+\|time=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ') -and $released
    Add 'R3b' $ver 0 "conteudo='$content' liberada=$released" $okR3b
    # R3c: depois de uma migracao normal nao sobra trava.
    $t = "$b\R3c alvo"; Mem0 $t; Sdd0 $t; W "$t\sdd\so.md" "s`n"
    $rc = Run $ver 'R3c' $t @('-MigrateSdd')
    $noLock = -not (Test-Path -LiteralPath "$t\.mdd-migration\.lock")
    Add 'R3c' $ver $rc "sem trava=$noLock" ($rc -eq 0 -and $noLock)
    # L260e: so a copia de um ponto de entrada em entrypoints-before passa de 259.
    $pad = 'e' * [Math]::Max(1, 140 - "$b\L260e\".Length)
    $t = "$b\L260e\$pad"; Sdd0 $t
    $name = ('i' * 70) + '.md'
    W "$t\.github\instructions\$name" "leia sdd/README.md`n"
    $rc = Run $ver 'L260e' $t @('-MigrateSdd')
    $msg = LogHas $ver 'L260e' 'path too long for Windows PowerShell 5\.1'
    $clean = -not [System.IO.Directory]::Exists("$t\.mdd-migration") -and -not [System.IO.Directory]::Exists("$t\memory")
    Add 'L260e' $ver $rc "msg=$msg nada escrito=$clean raiz=$($t.Length)" ($rc -eq 2 -and $msg -and $clean)
}
[System.IO.File]::WriteAllText((Join-Path $Base 'provas5.tsv'), (($rows -join "`n") + "`n"), $utf8)
