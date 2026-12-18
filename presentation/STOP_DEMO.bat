@echo off
setlocal
cd /d "%~dp0.."
echo Stopping SCDS Journal and Live Citation AI Service...
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\stop-local-journal.ps1"
pause
