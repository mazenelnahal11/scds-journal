param([string]$ConfigPath = (Join-Path $PSScriptRoot '../.citation-ai/config.json'))
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $ConfigPath -PathType Leaf)) {
    throw 'Run services/citation-ai/configure.py with the verified Instruction_Citation_Service_Frozen_FP32.zip bundle first.'
}
$ConfigPath = (Resolve-Path -LiteralPath $ConfigPath).Path
$aiConfig = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
foreach ($aiFile in @($aiConfig.python, $aiConfig.CITATION_MODEL_BUNDLE)) {
    if (-not $aiFile -or -not (Test-Path -LiteralPath $aiFile)) {
        throw 'The citation model bundle or configured Python environment has moved. Run configure.py against the current paths.'
    }
}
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
