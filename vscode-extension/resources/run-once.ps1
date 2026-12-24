# Runs one accepted command, once. PowerShell version of run-once.php, for scripts that do not need PHP.
param([string]$Ticket, [string]$Refusal)

$data = $null
try {
    $claimed = "$Ticket.$PID"
    [IO.File]::Move($Ticket, $claimed)
    $data = [IO.File]::ReadAllText($claimed) | ConvertFrom-Json
    [IO.File]::Delete($claimed)
    [IO.Directory]::Delete([IO.Path]::GetDirectoryName($claimed))
} catch { }
if (-not $data -or [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() -gt $data.expires) {
    [Console]::Error.WriteLine($Refusal)
    exit 1
}

foreach ($item in $data.env.PSObject.Properties) {
    [Environment]::SetEnvironmentVariable($item.Name, $item.Value)
}
Write-Host "> $($data.command)`n"

$LASTEXITCODE = 1
$arguments = [string[]]$data.args
& $data.file @arguments
exit $LASTEXITCODE
