param([switch]$EnableInference, [string]$ConfigPath = (Join-Path $PSScriptRoot '../.citation-ai/config.json'))
$ErrorActionPreference = 'Stop'
if (-not $EnableInference) { Write-Output 'Citation auditing is presented as a research concept. The journal runs independently of GPU inference.'; exit 0 }
$ConfigPath = (Resolve-Path -LiteralPath $ConfigPath).Path
$aiConfig = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$aiState = [IO.Path]::GetFullPath($aiConfig.CITATION_AI_STATE_DIR)
New-Item -ItemType Directory -Path $aiState -Force | Out-Null
$aiPidFile = Join-Path $aiState 'process.json'
if (Test-Path -LiteralPath $aiPidFile) {
    $aiOld = Get-Content -LiteralPath $aiPidFile -Raw | ConvertFrom-Json
    $aiProcess = Get-Process -Id $aiOld.pid -ErrorAction SilentlyContinue
    if ($aiProcess -and $aiProcess.StartTime.ToUniversalTime().Ticks -eq $aiOld.startedTicks) {
        Write-Output "Citation AI service is already running (PID $($aiOld.pid))."
        exit 0
    }
}
$aiLauncher = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../services/citation-ai/run_local.py'))
$aiArguments = "-X utf8 -u `"$aiLauncher`" --config `"$ConfigPath`""
$aiStarted = Start-Process -FilePath $aiConfig.python -ArgumentList $aiArguments -WindowStyle Hidden -PassThru `
    -WorkingDirectory (Split-Path $aiLauncher) -RedirectStandardOutput (Join-Path $aiState 'service.log') `
    -RedirectStandardError (Join-Path $aiState 'service-error.log')
@{pid=$aiStarted.Id; startedTicks=$aiStarted.StartTime.ToUniversalTime().Ticks; config=$ConfigPath} | ConvertTo-Json | Set-Content -LiteralPath $aiPidFile
Write-Output "Citation AI service started (PID $($aiStarted.Id)). Status: http://127.0.0.1:$($aiConfig.port)/health"
