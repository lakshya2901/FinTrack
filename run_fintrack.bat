@echo off
TITLE FinTrack Professional
echo Starting FinTrack Services...
cd /d "%~dp0"
start /min npm run dev:full
echo.
echo Waiting for services to start...
timeout /t 5 /nobreak > nul
echo Opening FinTrack...
start http://localhost:5173
exit
