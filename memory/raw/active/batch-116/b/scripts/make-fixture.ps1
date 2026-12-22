# Builds disposable fixtures. Kind: sdd | both | memory | none | conflict-content | conflict-case | conflict-id | conflict-current | junction | memfile
param([string]$Path, [string]$Kind)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
function W([string]$rel, [string]$text) {
    $p = Join-Path $Path $rel
    [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($p))
    [System.IO.File]::WriteAllText($p, $text, $utf8)
}
function B([string]$rel, [byte[]]$bytes) {
    $p = Join-Path $Path $rel
    [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($p))
    [System.IO.File]::WriteAllBytes($p, $bytes)
}
if (Test-Path -LiteralPath $Path) { Remove-Item -LiteralPath $Path -Recurse -Force }
[void][System.IO.Directory]::CreateDirectory($Path)

function Sdd-Base {
    W 'sdd/README.md' "# legado`r`nSENTINELA-SDD-README`r`n"
    W 'sdd/SPEC.md' "SPEC legado acentua" + [char]0x00E7 + [char]0x00E3 + "o`n"
    W 'sdd/human-requests/CURRENT.md' "# CURRENT`n`n* Ponteiro: [req-001](req-001.md)`n"
    W 'sdd/human-requests/req-001.md' "---`nid: `"REQ-001`"`n---`n# REQ-001`n[lote](../implementation/batch-001.md)`n"
    W 'sdd/implementation/batch-001.md' "---`nid: BATCH-001`n---`n# lote`n"
    W 'sdd/.hidden-note' "oculto`n"
    B 'sdd/raw/blob.bin' ([byte[]](0,1,2,255,13,10,128,0xEF,0xBB,0xBF))
    [System.IO.File]::SetAttributes((Join-Path $Path 'sdd/.hidden-note'), 'Hidden')
    [void][System.IO.Directory]::CreateDirectory((Join-Path $Path 'sdd/empty-dir'))
    W 'CLAUDE.md' "Leia sdd/README.md e ``sdd/SPEC.md`` e (sdd/human-requests/CURRENT.md).`r`nSkill start-sdd-slice e sdd-workflow; SDD em prosa; x/sdd/y; ./sdd/a`r`n"
    W '.github/hooks/session.json' "{ `"cmd`": `"bash ./sdd/scripts/hooks/a.sh`" }`n"
    W '.claude/rules/custom.md' "regra local: sdd/decisions`n"
    W '.claude/skills/local-skill/SKILL.md' "skill local sdd/ preservada`n"
    W 'CODEX.md' "root=sdd/README.md e project/sdd/legado e ./sdd/x`n"
    W '.cursorrules' "Leia sdd/SPEC.md`n"
    W '.codex/hooks.json' "{ `"cmd`": `"./sdd/scripts/hooks/a.ps1`" }`n"
}

switch ($Kind) {
    'none' { }
    'memory' { W 'memory/README.md' "SENTINELA-MEM`n"; W 'memory/human-requests/CURRENT.md' "x`n" }
    'memempty' { [void][System.IO.Directory]::CreateDirectory((Join-Path $Path 'memory')) }
    'sdd' { Sdd-Base }
    'both' {
        Sdd-Base
        W 'memory/README.md' "# legado`r`nSENTINELA-SDD-README`r`n"   # identical to sdd/README.md
        W 'memory/only-memory.md' "so na memory`n"
    }
    'conflict-content' { Sdd-Base; W 'memory/SPEC.md' "outro conteudo`n" }
    'conflict-case' { Sdd-Base; W 'memory/Readme.md' "caixa diferente`n" }
    'conflict-id' { Sdd-Base; W 'memory/human-requests/req-001-outro.md' "---`nid: REQ-001`n---`noutro`n" }
    'conflict-current' { Sdd-Base; W 'memory/human-requests/CURRENT.md' "# outro CURRENT`n" }
    'junction' {
        Sdd-Base
        [void][System.IO.Directory]::CreateDirectory((Join-Path $Path 'outside'))
        cmd /c mklink /J "$(Join-Path $Path 'sdd\link')" "$(Join-Path $Path 'outside')" | Out-Null
    }
    'memfile' { W 'memory' "sou um arquivo`n" }
    'sddlink' { Sdd-Base; W 'sdd/human-requests/CURRENT.md' "# CURRENT`n[req](req-001.md) [raiz](../../sdd/README.md)`n" }
    'brokenlink' { Sdd-Base; W 'sdd/human-requests/CURRENT.md' "# CURRENT`n[req](req-404.md)`n" }
    'custom' {
        W 'memory/README.md' "SENTINELA-MEM`n"; W 'memory/human-requests/CURRENT.md' "x`n"
        W '.claude/rules/regra-local.md' "regra personalizada`n"; W '.claude/skills/skill-local/SKILL.md' "skill local`n"
        W '.github/instructions/local.instructions.md' "instrucao local`n"; W '.cursor/rules/local.mdc' "local`n"
        W '.gemini/rules/local.md' "local`n"; W '.codex/skills/skill-local/SKILL.md' "local`n"
    }
    'migfile' { Sdd-Base; W '.mdd-migration' "arquivo`n" }
    default { throw "unknown kind $Kind" }
}
