# Rodada 4 (BATCH-116 B): cada correcao com um caso que falha antes e passa depois.
# Uso: provas.ps1 -Base <pasta nova> ; roda a versao 'antes' (copia em r4/antes) e a 'atual' (workspace).
param([string]$Base, [string[]]$Only = @(), [string[]]$Versions = @('antes', 'atual'))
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
function Mem0([string]$t) {
    W "$t\memory\README.md" "# memoria`n"
    W "$t\memory\human-requests\CURRENT.md" "# atual`n"
    W "$t\memory\so-memoria.md" "conteudo exclusivo da memoria`n"
}
function Sdd0([string]$t) {
    W "$t\sdd\README.md" "# memoria`n"
    W "$t\sdd\human-requests\CURRENT.md" "# atual`n"
    W "$t\sdd\so-sdd.md" "conteudo exclusivo do sdd`n"
}
function Run([string]$ver, [string]$case, [string]$t, [string[]]$extra) {
    $log = Join-Path $Base "$ver-$case.log"
    $inst = Join-Path $scripts[$ver] 'install-spec-driven-codex-kit.ps1'
    $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $inst $t @extra *> $log
    $rc = $LASTEXITCODE
    $ErrorActionPreference = $prev
    return $rc
}
function RunLib([string]$ver, [string]$case, [string]$t, [string]$override, [string]$flags) {
    $log = Join-Path $Base "$ver-$case.log"
    $drv = Join-Path $Base "$ver-$case-driver.ps1"
    $lib = Join-Path $scripts[$ver] 'lib\mdd-memory.ps1'
    $bp = Join-Path $ws 'templates\pt-br\mdd-boilerplate\memory'
    $code = ". '$lib'`n$override`n`$rc = Invoke-MddMemorySetup -TargetRoot '$t' -BoilerplateRoot '$bp' $flags`nexit `$rc`n"
    [System.IO.File]::WriteAllText($drv, $code, $utf8)
    $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $drv *> $log
    $rc = $LASTEXITCODE
    $ErrorActionPreference = $prev
    return $rc
}
function Add([string]$case, [string]$ver, [int]$rc, [string]$obs, [bool]$ok) {
    $rows.Add("$case`t$ver`t$rc`t$obs`t$(if ($ok) { 'sim' } else { 'nao' })")
    Write-Host ("{0,-10} {1,-6} rc={2} ok={3} {4}" -f $case, $ver, $rc, $ok, $obs)
}
function Want([string]$c) { return ($Only.Count -eq 0 -or $Only -contains $c) }
function Stamp([string]$t, [string]$name, [string]$state, [string]$had) {
    $r = Join-Path $t ".mdd-migration\$name"
    [void][System.IO.Directory]::CreateDirectory($r)
    if ($null -ne $state) { W "$r\state" $state }
    if ($had) { W "$r\had-memory" "$had`n" }
    return $r
}

foreach ($ver in $Versions) {
    $b = Join-Path $Base $ver
    # I1a (reproducao do D): falha ao gravar manifest-before.tsv, estado "ambas".
    if (Want 'I1a') {
        $t = "$b\I1a alvo"; Mem0 $t; Sdd0 $t
        $ov = 'function Write-MddText { param([string]$Path, [string]$Text) if ($Path.EndsWith("manifest-before.tsv")) { throw "falha simulada no manifest-before" }; [System.IO.File]::WriteAllText($Path, $Text, $script:MddUtf8NoBom) }'
        $rc = RunLib $ver 'I1a' $t $ov '-MigrateSdd'
        $memOk = [System.IO.File]::Exists("$t\memory\so-memoria.md")
        Add 'I1a' $ver $rc "memory/ na raiz=$memOk" ($rc -eq 5 -and $memOk)
    }
    # I1b: carimbo sem state (queda logo apos o mkdir); deve virar restored sem mover nada.
    if (Want 'I1b') {
        $t = "$b\I1b alvo"; Mem0 $t; Sdd0 $t
        $r = Stamp $t '20260101T000000Z' $null ''
        $rc = Run $ver 'I1b' $t @()
        $st = Ler "$r\state"; $memOk = [System.IO.File]::Exists("$t\memory\so-memoria.md")
        Add 'I1b' $ver $rc "state=$st memory=$memOk" ($rc -eq 3 -and $st -eq 'restored' -and $memOk)
    }
    # I1c: carimbo merged com had-memory=yes e sem memory-before/: memory/ nao e movida.
    if (Want 'I1c') {
        $t = "$b\I1c alvo"; Mem0 $t; Sdd0 $t
        $r = Stamp $t '20260101T000000Z' "merged`n" 'yes'
        $rc = Run $ver 'I1c' $t @()
        $memOk = [System.IO.File]::Exists("$t\memory\so-memoria.md")
        Add 'I1c' $ver $rc "memory/ na raiz=$memOk state=$(Ler "$r\state")" ($memOk)
    }
    # I2a: .github/prompts/** entra na etapa 5 e e reescrito na migracao.
    if (Want 'I2a') {
        $t = "$b\I2a alvo"; Sdd0 $t
        W "$t\.github\prompts\x.prompt.md" "leia sdd/README.md`n"
        $rc = Run $ver 'I2a' $t @('-MigrateSdd')
        $txt = Ler "$t\.github\prompts\x.prompt.md"
        Add 'I2a' $ver $rc "prompt='$txt'" ($rc -eq 0 -and $txt -eq 'leia memory/README.md')
    }
    # I2b: verificacao final depois da copia do kit (so aviso, exit 0).
    if (Want 'I2b') {
        $t = "$b\I2b alvo"; Mem0 $t
        W "$t\.gemini\styleguide.md" "veja sdd/README.md`n"
        $rc = Run $ver 'I2b' $t @()
        $warn = (Get-Content -LiteralPath (Join-Path $Base "$ver-I2b.log") -Raw) -match 'still references the sdd/ path after the kit copy: \.gemini/styleguide\.md'
        Add 'I2b' $ver $rc "aviso final=$warn" ($rc -eq 0 -and $warn)
    }
    # I3a (reproducao do D): .claude e juncao para pasta externa com settings.json citando sdd/.
    if (Want 'I3a') {
        $t = "$b\I3a alvo"; Sdd0 $t
        $ext = "$b\I3a externo"; W "$ext\settings.json" "leia sdd/README.md`n"
        New-Item -ItemType Junction -Path "$t\.claude" -Target $ext | Out-Null
        $rc = Run $ver 'I3a' $t @('-MigrateSdd')
        $txt = Ler "$ext\settings.json"
        Add 'I3a' $ver $rc "externo='$txt'" ($rc -eq 2 -and $txt -eq 'leia sdd/README.md')
    }
    # I3b: pasta do kit (.codex) como juncao num destino so com memory/.
    if (Want 'I3b') {
        $t = "$b\I3b alvo"; Mem0 $t
        $ext = "$b\I3b externo"; [void][System.IO.Directory]::CreateDirectory($ext)
        New-Item -ItemType Junction -Path "$t\.codex" -Target $ext | Out-Null
        $rc = Run $ver 'I3b' $t @()
        $n = @(Get-ChildItem -LiteralPath $ext -Recurse -Force -File).Count
        Add 'I3b' $ver $rc "arquivos no externo=$n" ($rc -eq 2 -and $n -eq 0)
    }
    # N6: carimbo pendente que e juncao para fora da raiz.
    if (Want 'N6') {
        $t = "$b\N6 alvo"; Mem0 $t; Sdd0 $t
        $ext = "$b\N6 externo"; W "$ext\state" "merged`n"; W "$ext\memory-before\fora.md" "de fora`n"
        [void][System.IO.Directory]::CreateDirectory("$t\.mdd-migration")
        New-Item -ItemType Junction -Path "$t\.mdd-migration\20260101T000000Z" -Target $ext | Out-Null
        $rc = Run $ver 'N6' $t @()
        $memOk = [System.IO.File]::Exists("$t\memory\so-memoria.md") -and -not [System.IO.File]::Exists("$t\memory\fora.md")
        Add 'N6' $ver $rc "memory intacta=$memOk state externo=$(Ler "$ext\state")" ($rc -eq 2 -and $memOk)
    }
    # M1: caixa nao ASCII (sdd/Ação.md x memory/AÇÃO.md).
    if (Want 'M1') {
        $t = "$b\M1 alvo"; Mem0 $t; Sdd0 $t
        W "$t\sdd\A$([char]0xE7)$([char]0xE3)o.md" "lado sdd`n"; W "$t\memory\A$([char]0xC7)$([char]0xC3)O.md" "lado memory`n"
        $rc = Run $ver 'M1' $t @('-DryRun', '-MigrateSdd')
        $fs = (Get-Content -LiteralPath (Join-Path $Base "$ver-M1.log") -Raw) -match 'on this file system'
        Add 'M1' $ver $rc "msg sistema de arquivos=$fs" ($rc -eq 4 -and $fs)
    }
    # M1b: ids que so diferem na caixa nao sao o mesmo id (Dictionary ordinal).
    if (Want 'M1b') {
        $t = "$b\M1b alvo"; Mem0 $t; Sdd0 $t
        W "$t\sdd\a.md" "---`nid: DEC-1`n---`nsdd`n"; W "$t\memory\b.md" "---`nid: dec-1`n---`nmemory`n"
        $rc = Run $ver 'M1b' $t @('-DryRun', '-MigrateSdd')
        Add 'M1b' $ver $rc 'DEC-1 x dec-1' ($rc -eq 0)
    }
    # M2a: chave ID: maiuscula nao e id.
    if (Want 'M2a') {
        $t = "$b\M2a alvo"; Mem0 $t; Sdd0 $t
        W "$t\sdd\x.md" "---`nID: DEC-7`n---`nsdd`n"; W "$t\memory\y.md" "---`nID: DEC-7`n---`nmemory`n"
        $rc = Run $ver 'M2a' $t @('-DryRun', '-MigrateSdd')
        Add 'M2a' $ver $rc 'ID: maiusculo' ($rc -eq 0)
    }
    # M2b: id depois da linha 200 do frontmatter nao conta.
    if (Want 'M2b') {
        $t = "$b\M2b alvo"; Mem0 $t; Sdd0 $t
        $pad = ('k: v' + "`n") * 250
        W "$t\sdd\x.md" "---`n${pad}id: DEC-8`n---`nsdd`n"; W "$t\memory\y.md" "---`nid: DEC-8`n---`nmemory`n"
        $rc = Run $ver 'M2b' $t @('-DryRun', '-MigrateSdd')
        Add 'M2b' $ver $rc 'id na linha 252' ($rc -eq 0)
    }
    # M2c: aspa de um lado so e retirada; BOM e CRLF aceitos.
    if (Want 'M2c') {
        $t = "$b\M2c alvo"; Mem0 $t; Sdd0 $t
        W "$t\sdd\x.md" "$([char]0xFEFF)---`r`nid: `"DEC-9 `r`n---`r`nsdd`r`n"; W "$t\memory\y.md" "---`nid: DEC-9`n---`nmemory`n"
        $rc = Run $ver 'M2c' $t @('-DryRun', '-MigrateSdd')
        Add 'M2c' $ver $rc 'id: "DEC-9 com BOM e CRLF' ($rc -eq 4)
    }
    # M2d: segmento Archive/ em outra caixa fica fora (sem mudanca no PowerShell; regressao).
    if (Want 'M2d') {
        $t = "$b\M2d alvo"; Mem0 $t; Sdd0 $t
        W "$t\sdd\Archive\a.md" "---`nid: DEC-5`n---`nsdd`n"; W "$t\memory\b.md" "---`nid: DEC-5`n---`nmemory`n"
        $rc = Run $ver 'M2d' $t @('-DryRun', '-MigrateSdd')
        Add 'M2d' $ver $rc 'Archive/ excluido' ($rc -eq 0)
    }
    # M3a: trava existente recusa com exit 2, mesmo no dry-run.
    if (Want 'M3a') {
        $t = "$b\M3a alvo"; Sdd0 $t
        W "$t\.mdd-migration\.lock" ''
        $rc = Run $ver 'M3a' $t @('-MigrateSdd')
        $sddOk = [System.IO.Directory]::Exists("$t\sdd") -and -not [System.IO.Directory]::Exists("$t\memory")
        Add 'M3a' $ver $rc "nada escrito=$sddOk" ($rc -eq 2 -and $sddOk)
    }
    # M3b: dois carimbos merged; restaurar do mais novo para o mais antigo devolve M0.
    if (Want 'M3b') {
        $t = "$b\M3b alvo"; Sdd0 $t
        W "$t\memory\m0.md" "m0`n"
        $r1 = Stamp $t '20260101T000000Z' "merged`n" 'yes'
        W "$r1\memory-before\m0.md" "m0`n"; Copy-Item -LiteralPath "$t\sdd" -Destination "$r1\sdd" -Recurse
        $r2 = Stamp $t '20260102T000000Z' "merged`n" 'yes'
        W "$r2\memory-before\m0.md" "m0`n"; W "$r2\memory-before\so-sdd.md" "conteudo exclusivo do sdd`n"
        Copy-Item -LiteralPath "$t\sdd" -Destination "$r2\sdd" -Recurse
        W "$t\memory\so-sdd.md" "conteudo exclusivo do sdd`n"; W "$t\memory\extra.md" "extra`n"
        $rc = Run $ver 'M3b' $t @()
        $names = (@(Get-ChildItem -LiteralPath "$t\memory" -File | ForEach-Object { $_.Name } | Sort-Object) -join ',')
        Add 'M3b' $ver $rc "memory=$names" ($rc -eq 3 -and $names -eq 'm0.md')
    }
    # M3c: falha na restauracao do mais novo; o mais antigo nao e tocado.
    if (Want 'M3c') {
        $t = "$b\M3c alvo"; Mem0 $t; Sdd0 $t
        $r1 = Stamp $t '20260101T000000Z' "backed-up`n" 'yes'
        $r2 = Stamp $t '20260102T000000Z' "backed-up`n" 'yes'
        W "$r2\entrypoints-before\CLAUDE.md" "x`n"
        [void][System.IO.Directory]::CreateDirectory("$t\CLAUDE.md")
        $rc = Run $ver 'M3c' $t @()
        $s1 = Ler "$r1\state"
        Add 'M3c' $ver $rc "state do antigo=$s1" ($rc -eq 5 -and $s1 -eq 'backed-up')
    }
    # Nits: depois de restaurar carimbo pendente, o exit 3 diz restored pending migration.
    if (Want 'Nit3') {
        $t = "$b\Nit3 alvo"; Mem0 $t; Sdd0 $t
        $r = Stamp $t '20260101T000000Z' "planned`n" 'yes'
        $rc = Run $ver 'Nit3' $t @()
        $m = (Get-Content -LiteralPath (Join-Path $Base "$ver-Nit3.log") -Raw) -match 'restored pending migration; nothing else was written'
        Add 'Nit3' $ver $rc "fecho novo=$m" ($rc -eq 3 -and $m)
    }
    # N5: erro de inventario (arquivo bloqueado) vira exit 2.
    if (Want 'N5') {
        $t = "$b\N5 alvo"; Mem0 $t; Sdd0 $t
        $fs = [System.IO.File]::Open("$t\sdd\so-sdd.md", 'Open', 'Read', 'None')
        try { $rc = Run $ver 'N5' $t @('-MigrateSdd') } finally { $fs.Dispose() }
        $sddOk = [System.IO.Directory]::Exists("$t\sdd") -and -not [System.IO.Directory]::Exists("$t\.mdd-migration")
        Add 'N5' $ver $rc "nada escrito=$sddOk" ($rc -eq 2 -and $sddOk)
    }
    # Limite de 260 do PowerShell 5.1: caminho previsto da migracao passa de 259.
    if (Want 'L260') {
        $pad = 'p' * [Math]::Max(1, 150 - "$b\L260 alvo\".Length)
        $t = "$b\L260 alvo\$pad"; Sdd0 $t
        W "$t\sdd\pasta-com-nome-longo-para-o-teste\arquivo-com-nome-bem-longo-para-o-limite.md" "x`n"
        $rc = Run $ver 'L260' $t @('-MigrateSdd')
        $m = (Get-Content -LiteralPath (Join-Path $Base "$ver-L260.log") -Raw) -match 'path too long for Windows PowerShell 5\.1 \(\d+ chars\)'
        $clean = -not [System.IO.Directory]::Exists("$t\.mdd-migration") -and -not [System.IO.Directory]::Exists("$t\memory")
        Add 'L260' $ver $rc "msg=$m nada escrito=$clean raiz=$($t.Length)" ($rc -eq 2 -and $m -and $clean)
    }
    # Arq: pastas archive/ x Archive/ (decisao do coordenador: conflito de caixa por prefixo de pasta, exit 4 sem escrita).
    if (Want 'Arq') {
        $t = "$b\Arq alvo"; Mem0 $t; Sdd0 $t
        W "$t\sdd\decisions\archive\DEC-904.md" "---`nid: DEC-904`n---`nsdd`n"; W "$t\memory\decisions\Archive\DEC-905.md" "---`nid: DEC-905`n---`nmemory`n"
        $rc = Run $ver 'Arq' $t @('-MigrateSdd')
        $ok = -not [System.IO.Directory]::Exists("$t\.mdd-migration") -and [System.IO.Directory]::Exists("$t\sdd") -and -not [System.IO.File]::Exists("$t\memory\decisions\Archive\DEC-904.md")
        $m = (Get-Content -LiteralPath (Join-Path $Base "$ver-Arq.log") -Raw) -match 'differ only by letter case: decisions/Archive/ decisions/archive/'
        Add 'Arq' $ver $rc "nada escrito=$ok msg pasta=$m" ($rc -eq 4 -and $ok -and $m)
    }
    # L260k: instalacao nova em que so a copia do kit passa de 259 caracteres.
    if (Want 'L260k') {
        $pad = 'k' * [Math]::Max(1, 200 - "$b\L260k alvo\".Length)
        $t = "$b\L260k alvo\$pad"; [void][System.IO.Directory]::CreateDirectory($t)
        $rc = Run $ver 'L260k' $t @()
        $m = (Get-Content -LiteralPath (Join-Path $Base "$ver-L260k.log") -Raw) -match 'path too long for Windows PowerShell 5\.1'
        $n = @(Get-ChildItem -LiteralPath $t -Force).Count
        Add 'L260k' $ver $rc "msg=$m itens criados=$n raiz=$($t.Length)" ($rc -eq 2 -and $m -and $n -eq 0)
    }
}
[System.IO.File]::WriteAllText((Join-Path $Base 'provas.tsv'), (($rows -join "`n") + "`n"), $utf8)
