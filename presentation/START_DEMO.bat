@echo off
setlocal
cd /d "%~dp0.."
echo ======================================================
echo   SCDS Journal - Starting Local Platform + Live AI
echo ======================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\start-local-journal.ps1"
if errorlevel 1 (
    echo.
    echo Startup failed. Check .local-data\web-error.log or .citation-ai\state\service-error.log
    pause
    exit /b 1
)
echo.
echo Opening http://127.0.0.1:3000 in your default browser...
start "" "http://127.0.0.1:3000"
echo.
echo Demo credentials: presentation\CREDENTIALS.md
echo Demo script:      presentation\DEMO_SCRIPT.md
echo To stop servers:  double-click presentation\STOP_DEMO.bat
pause
