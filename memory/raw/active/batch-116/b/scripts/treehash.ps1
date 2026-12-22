# Prints a single SHA-256 over (relative path, file hash, attributes-hidden) of every file and dir under Path.
param([string]$Path, [string]$Exclude = '')
$entries = Get-ChildItem -LiteralPath $Path -Recurse -Force | ForEach-Object {
    $rel = $_.FullName.Substring($Path.Length)
    if ($Exclude -and ($rel -like "\$Exclude*")) { return }
    if ($_.PSIsContainer) { "D`t$rel" } else { "F`t$rel`t$((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash)" }
} | Sort-Object
$sha = [System.Security.Cryptography.SHA256]::Create()
$bytes = [System.Text.Encoding]::UTF8.GetBytes(($entries -join "`n"))
([System.BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '').ToLower()) + " files=$(@($entries).Count)"
