$ErrorActionPreference = 'Stop'
$journalRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$journalState = Join-Path $journalRoot '.local-data'
if (-not (Test-Path -LiteralPath (Join-Path $journalRoot '.next/BUILD_ID'))) { throw 'Build the journal first with npm run build.' }
if (-not (Test-Path -LiteralPath (Join-Path $journalState 'local-accounts.json'))) { throw 'Prepare the local profile first with npm run local:setup.' }
$journalNode = (Get-Command node -CommandType Application | Select-Object -First 1).Source
$journalSettings = & $journalNode -e "require('@next/env').loadEnvConfig(process.cwd()); console.log(JSON.stringify({ citation: process.env.CITATION_AI_MODE, origin: process.env.NEXT_PUBLIC_APP_URL }))" | ConvertFrom-Json
if ($journalSettings.citation -eq 'live') { & (Join-Path $PSScriptRoot 'start-citation-ai.ps1') }
$journalUri = [Uri]$journalSettings.origin
if ($journalUri.Scheme -ne 'http' -or $journalUri.Host -notin @('127.0.0.1', 'localhost')) { throw 'Set NEXT_PUBLIC_APP_URL to a local HTTP address before using local:start.' }
$journalPidFile = Join-Path $journalState 'web-processes.json'
if (Test-Path -LiteralPath $journalPidFile) {
    $journalOld = Get-Content -LiteralPath $journalPidFile -Raw | ConvertFrom-Json
    $journalExisting = Get-Process -Id $journalOld.web.pid -ErrorAction SilentlyContinue
    if ($journalExisting -and $journalExisting.StartTime.ToUniversalTime().Ticks -eq $journalOld.web.startedTicks) { Write-Output "Journal is already running at $journalUri"; exit 0 }
}
$journalNext = Join-Path $journalRoot 'node_modules/next/dist/bin/next'
$journalWeb = Start-Process -FilePath $journalNode -ArgumentList "`"$journalNext`" start -H 127.0.0.1 -p $($journalUri.Port)" -WorkingDirectory $journalRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $journalState 'web.log') -RedirectStandardError (Join-Path $journalState 'web-error.log')
$journalWorkerScript = Join-Path $PSScriptRoot 'mail-worker.ts'
$journalMail = Start-Process -FilePath $journalNode -ArgumentList "--import tsx `"$journalWorkerScript`"" -WorkingDirectory $journalRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $journalState 'mail-worker.log') -RedirectStandardError (Join-Path $journalState 'mail-worker-error.log')
@{web=@{pid=$journalWeb.Id;startedTicks=$journalWeb.StartTime.ToUniversalTime().Ticks};mail=@{pid=$journalMail.Id;startedTicks=$journalMail.StartTime.ToUniversalTime().Ticks}} | ConvertTo-Json | Set-Content -LiteralPath $journalPidFile
$journalReady = $false
for ($journalAttempt = 0; $journalAttempt -lt 12; $journalAttempt++) {
    try { $journalResponse = Invoke-WebRequest -Uri ([Uri]::new($journalUri, '/api/health')) -UseBasicParsing -TimeoutSec 2; if ($journalResponse.StatusCode -eq 200) { $journalReady = $true; break } } catch { }
    Start-Sleep -Milliseconds 500
}
if (-not $journalReady) { throw 'The journal health check needs attention. Review .local-data/web-error.log before presenting.' }
Write-Output "Journal started at $journalUri. Local account credentials are in .local-data/local-accounts.json."
