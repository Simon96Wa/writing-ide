[CmdletBinding()]
param(
  [ValidateRange(1, 100)]
  [int]$MaxIterations = 10
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$onceScript = Join-Path $PSScriptRoot 'ralph-once.ps1'
$waitScript = Join-Path $PSScriptRoot 'wait-for-codex.ps1'

try {
  for ($iteration = 1; $iteration -le $MaxIterations; $iteration++) {

    & powershell.exe `
      -NoProfile `
      -ExecutionPolicy Bypass `
      -File $waitScript

    Write-Host "Ralph iteration $iteration of $MaxIterations"

    & powershell.exe `
      -NoProfile `
      -ExecutionPolicy Bypass `
      -File $onceScript

    if ($LASTEXITCODE -ne 0) {
      Write-Warning "Ralph failed with exit code $LASTEXITCODE."
      exit $LASTEXITCODE
    }
  }
} finally {
  shutdown.exe /h
}
