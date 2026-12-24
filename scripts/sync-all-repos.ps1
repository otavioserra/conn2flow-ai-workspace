<#
.SYNOPSIS
    Sincroniza instantaneamente todas as 36 skills e kits de IA para todos os repositorios alvo.
.DESCRIPTION
    Atualiza com -Force os templates nos repositorios:
    - conn2flow
    - lumix
    - transformamp
    - conn2flow-site
#>

[CmdletBinding()]
param(
    [switch]$Force = $false,
    [switch]$CommitAndPush = $false,
    [ValidateSet('pt-br', 'en')]
    [string]$Language = 'pt-br'
)

$ErrorActionPreference = "Stop"
$WorkspaceRoot = Split-Path -Parent $PSScriptRoot
$RepositoriesRoot = Split-Path -Parent $WorkspaceRoot

Write-Host "Iniciando sincronizacao 1-Click de Skills do Workspace..." -ForegroundColor Cyan

$Targets = @(
    (Join-Path $RepositoriesRoot 'conn2flow'),
    (Join-Path $RepositoriesRoot 'lumix'),
    (Join-Path $RepositoriesRoot 'transformamp'),
    (Join-Path $RepositoriesRoot 'conn2flow-site')
)

$Installers = @(
    "install-spec-driven-claude-kit.ps1",
    "install-spec-driven-cursor-kit.ps1",
    "install-spec-driven-copilot-kit.ps1",
    "install-spec-driven-gemini-kit.ps1",
    "install-spec-driven-codex-kit.ps1"
)

foreach ($target in $Targets) {
    if (Test-Path $target) {
        $repoName = Split-Path -Leaf $target
        Write-Host "`nSincronizando repositorio: $repoName" -ForegroundColor Yellow

        foreach ($installer in $Installers) {
            $scriptPath = Join-Path $WorkspaceRoot "scripts\$installer"
            if (Test-Path $scriptPath) {
                if ($Force) {
                    & powershell -NoProfile -ExecutionPolicy Bypass -File $scriptPath -TargetRepoPath $target -Language $Language -Force | Out-Null
                } else {
                    & powershell -NoProfile -ExecutionPolicy Bypass -File $scriptPath -TargetRepoPath $target -Language $Language | Out-Null
                }
                if ($LASTEXITCODE -ne 0) {
                    throw "Installer $installer failed for $repoName with exit code $LASTEXITCODE."
                }
            }
        }
        Write-Host "   36 Skills atualizadas nos 5 kits de $repoName" -ForegroundColor Green

        if ($CommitAndPush) {
            Push-Location $target
            try {
                $syncPaths = @(".claude", ".cursor", ".github", ".gemini", ".codex")
                if ($repoName -eq "conn2flow") {
                    $syncPaths += "cli/src/Commands/AiSyncCommand.php"
                }
                # .agents/: only the hook registration the Gemini kit delivers. Other files there
                # (mcp_config.json) hold paths of the machine and stay out of the commit.
                if (Test-Path -LiteralPath ".agents/hooks.json") { $syncPaths += ".agents/hooks.json" }
                git add -- $syncPaths
                $tailwindSkillPaths = @(
                    ".claude/skills/c2f-tailwind-css-architecture/SKILL.md",
                    ".cursor/skills/c2f-tailwind-css-architecture/SKILL.md",
                    ".github/skills/c2f-tailwind-css-architecture/SKILL.md",
                    ".gemini/skills/c2f-tailwind-css-architecture/SKILL.md"
                )
                git add -f -- $tailwindSkillPaths
                git diff --cached --quiet
                if ($LASTEXITCODE -ne 0) {
                    git commit -m "feat(skills): implement c2f-tailwind-css-architecture skill and sync across all repositories"
                    if ($LASTEXITCODE -ne 0) {
                        throw "Commit failed in $repoName with exit code $LASTEXITCODE."
                    }
                    git push origin (git branch --show-current)
                    if ($LASTEXITCODE -ne 0) {
                        throw "Push failed in $repoName with exit code $LASTEXITCODE."
                    }
                    Write-Host "   Commit e push realizados em $repoName" -ForegroundColor Cyan
                } else {
                    Write-Host "   Nenhuma alteracao de skills pendente em $repoName" -ForegroundColor Gray
                }
            } finally {
                Pop-Location
            }
        }
    } else {
        Write-Host "Repositorio nao encontrado: $target" -ForegroundColor Red
    }
}

Write-Host "`nSincronizacao 1-Click concluida com sucesso em todos os repositorios!" -ForegroundColor Green
