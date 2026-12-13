$ErrorActionPreference = 'Stop'
$journalPidFile = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../.local-data/web-processes.json'))
if (Test-Path -LiteralPath $journalPidFile) {
    $journalSaved = Get-Content -LiteralPath $journalPidFile -Raw | ConvertFrom-Json
    foreach ($journalEntry in @($journalSaved.web, $journalSaved.mail)) {
        $journalProcess = Get-Process -Id $journalEntry.pid -ErrorAction SilentlyContinue
        if ($journalProcess -and $journalProcess.StartTime.ToUniversalTime().Ticks -eq $journalEntry.startedTicks) { Stop-Process -Id $journalProcess.Id }
    }
}
if (Test-Path -LiteralPath (Join-Path $PSScriptRoot '../.citation-ai/config.json')) { & (Join-Path $PSScriptRoot 'stop-citation-ai.ps1') }
Write-Output 'Local journal and AI processes stopped.'
