[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repositoryRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location -LiteralPath $repositoryRoot

$codex = (Get-Command codex.cmd -CommandType Application -ErrorAction Stop).Source

$prompt = @'
Read `.codex/agents/ralph.toml` and follow its `developer_instructions` exactly.
Act as Ralph for exactly one run.
'@

& $codex exec --approve-for-me $prompt

exit $LASTEXITCODE