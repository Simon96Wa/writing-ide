$ErrorActionPreference = 'Stop'
$codex = (Get-Command codex.cmd).Source

while ($true) {
    $p = New-Object Diagnostics.Process
    $p.StartInfo = New-Object Diagnostics.ProcessStartInfo
    $p.StartInfo.FileName = $codex
    $p.StartInfo.Arguments = 'app-server --stdio'
    $p.StartInfo.UseShellExecute = $false
    $p.StartInfo.RedirectStandardInput = $true
    $p.StartInfo.RedirectStandardOutput = $true
    $p.StartInfo.CreateNoWindow = $true
    $p.Start() | Out-Null

    $p.StandardInput.WriteLine('{"method":"initialize","id":1,"params":{"clientInfo":{"name":"ralph","version":"1"},"capabilities":{}}}')
    $p.StandardInput.WriteLine('{"method":"initialized"}')
    $p.StandardInput.WriteLine('{"method":"account/rateLimits/read","id":2}')

    do {
        $r = $p.StandardOutput.ReadLine() | ConvertFrom-Json
    } until ($r.id -eq 2)

    $p.Kill()

    $limit = @($r.result.rateLimits.primary, $r.result.rateLimits.secondary) |
        Where-Object { $_.windowDurationMins -eq 300 } |
        Select-Object -First 1

    if (-not $limit) {
        throw 'Codex 5h limit not available.'
    }

    Write-Host "Codex 5h usage: $($limit.usedPercent)%"

    if ($limit.usedPercent -lt 75) {
        exit 0
    }

    $reset = [DateTimeOffset]::FromUnixTimeSeconds($limit.resetsAt)
    $seconds = [Math]::Max(60, [int]($reset - [DateTimeOffset]::Now).TotalSeconds + 60)

    Write-Host "75% reached. Waiting until $($reset.LocalDateTime)..."
    Start-Sleep -Seconds $seconds
}