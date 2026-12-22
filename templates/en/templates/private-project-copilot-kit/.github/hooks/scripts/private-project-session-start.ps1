$payload = @{
    systemMessage = 'Conn2Flow private project: prioritize the private repository, touch conn2flow only for generic changes, and if the user changed files manually, reread the cited files before continuing; the project memory lives in memory/ (read memory/README.md and memory/human-requests/CURRENT.md).'
} | ConvertTo-Json -Compress

Write-Output $payload