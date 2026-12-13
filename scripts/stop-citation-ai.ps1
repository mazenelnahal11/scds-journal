param([string]$ConfigPath = (Join-Path $PSScriptRoot '../.citation-ai/config.json'))
$ErrorActionPreference = 'Stop'
$aiConfig = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$aiPidFile = Join-Path $aiConfig.CITATION_AI_STATE_DIR 'process.json'
if (-not (Test-Path -LiteralPath $aiPidFile)) { Write-Output 'Citation AI service is stopped.'; exit 0 }
$aiSaved = Get-Content -LiteralPath $aiPidFile -Raw | ConvertFrom-Json
$aiProcess = Get-Process -Id $aiSaved.pid -ErrorAction SilentlyContinue
if ($aiProcess -and $aiProcess.StartTime.ToUniversalTime().Ticks -eq $aiSaved.startedTicks) {
    Stop-Process -Id $aiProcess.Id
    Write-Output 'Citation AI service stopped. Interrupted checks resume when it restarts.'
} else { Write-Output 'The recorded service process has ended.' }
