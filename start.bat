@echo off
chcp 65001 >nul
title MES Log Fetcher

cd /d "%~dp0"

set "NODE_CMD=node"
if exist "%~dp0node\node.exe" (
    set "NODE_CMD=%~dp0node\node.exe"
    set "PATH=%~dp0node;%PATH%"
)

"%NODE_CMD%" --version >nul 2>nul
if %errorlevel% neq 0 (
    echo.
    echo ============================================
    echo  Node.js not found.
    echo  Run install-node.bat first.
    echo ============================================
    echo.
    pause
    exit /b 1
)

echo.
echo ============================================
echo  MES Log Fetcher - Starting...
echo  Browser: http://localhost:5000
echo  Close this window to stop.
echo ============================================
echo.

"%NODE_CMD%" server.js

pause
