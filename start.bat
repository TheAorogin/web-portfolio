@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo.
echo   ==========================================
echo    Maison Ade / SEIZE / Forge Athletic
echo    Three sites, one backend
echo   ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js was not found on this machine.
  echo   Install the LTS build from https://nodejs.org and run this again.
  echo.
  pause
  exit /b 1
)

if "%PORT%"=="" set PORT=3000
if "%ADMIN_TOKEN%"=="" set ADMIN_TOKEN=demo2026

echo   Node    : 
node -v
echo   Port    : %PORT%
echo   Token   : %ADMIN_TOKEN%
echo.
echo   Hub          http://localhost:%PORT%/
echo   Hotel        http://localhost:%PORT%/hotel/
echo   Restaurant   http://localhost:%PORT%/restaurant/
echo   Gym          http://localhost:%PORT%/gym/
echo   Admin inbox  http://localhost:%PORT%/admin.html
echo.
echo   Ctrl+C stops the server.
echo.

node server/server.js

echo.
echo   Server stopped.
pause
