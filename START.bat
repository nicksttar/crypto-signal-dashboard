@echo off
title Crypto Signal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it at https://nodejs.org and run this file again.
  pause
  exit /b 1
)
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo npm install failed. See the message above.
  pause
  exit /b 1
)
echo.
echo Open http://localhost:3200   Stop: Ctrl+C
call npm start
pause
