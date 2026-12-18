param([switch]$ConceptOnly, [string]$ConfigPath = (Join-Path $PSScriptRoot '../.citation-ai/config.json'))
$ErrorActionPreference = 'Stop'
if ($ConceptOnly -or $env:CITATION_AI_MODE -eq 'concept') {
    Write-Output 'Citation auditing is running in concept mode. Unset CITATION_AI_MODE=concept to start live inference.'
    exit 0
}
if (-not (Test-Path -LiteralPath $ConfigPath)) {
    throw "Missing .citation-ai/config.json. Run 'npm run demo:setup' first."
}
$ConfigPath = (Resolve-Path -LiteralPath $ConfigPath).Path
$aiConfig = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$aiState = [IO.Path]::GetFullPath($aiConfig.CITATION_AI_STATE_DIR)
New-Item -ItemType Directory -Path $aiState -Force | Out-Null
$aiPidFile = Join-Path $aiState 'process.json'
if (Test-Path -LiteralPath $aiPidFile) {
    $aiOld = Get-Content -LiteralPath $aiPidFile -Raw | ConvertFrom-Json
    $aiProcess = Get-Process -Id $aiOld.pid -ErrorAction SilentlyContinue
    if ($aiProcess -and $aiProcess.StartTime.ToUniversalTime().Ticks -eq $aiOld.startedTicks) {
        Write-Output "Citation AI service is already running (PID $($aiOld.pid)). Status: http://127.0.0.1:$($aiConfig.port)/health"
        exit 0
    }
}
if (-not (Test-Path -LiteralPath $aiConfig.python)) {
    throw "Configured AI Python executable not found at $($aiConfig.python). Create .venv-ai or re-run setup."
}
$aiLauncher = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../services/citation-ai/run_local.py'))
$aiArguments = "-X utf8 -u `"$aiLauncher`" --config `"$ConfigPath`""
$aiStarted = Start-Process -FilePath $aiConfig.python -ArgumentList $aiArguments -WindowStyle Hidden -PassThru `
    -WorkingDirectory (Split-Path $aiLauncher) -RedirectStandardOutput (Join-Path $aiState 'service.log') `
    -RedirectStandardError (Join-Path $aiState 'service-error.log')
@{pid=$aiStarted.Id; startedTicks=$aiStarted.StartTime.ToUniversalTime().Ticks; config=$ConfigPath} | ConvertTo-Json | Set-Content -LiteralPath $aiPidFile
Write-Output "Citation AI service started (PID $($aiStarted.Id)). Status: http://127.0.0.1:$($aiConfig.port)/health"
