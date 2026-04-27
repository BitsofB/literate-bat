@echo off
chcp 65001 >nul
title Node.js Setup

cd /d "%~dp0"

:: Already installed?
if exist "%~dp0node\node.exe" (
    echo [OK] Node.js ready.
    "%~dp0node\node.exe" --version
    pause
    exit /b 0
)

where node >nul 2>nul
if %errorlevel% equ 0 (
    echo [OK] Node.js found in PATH.
    node --version
    pause
    exit /b 0
)

echo.
echo ============================================
echo  Node.js Offline Setup
echo ============================================
echo.
echo  This server has no internet access.
echo  Please copy the Node.js portable zip here.
echo.
echo  Step 1: On your PC (with internet), download:
echo          https://nodejs.org/dist/v20.18.1/node-v20.18.1-win-x64.zip
echo.
echo  Step 2: Copy the zip file to:
echo          %~dp0
echo.
echo  Step 3: Press any key to extract.
echo.

set "NODE_FOLDER=node-v20.18.1-win-x64"
set "NODE_ZIPFILE=%NODE_FOLDER%.zip"

if not exist "%~dp0%NODE_ZIPFILE%" (
    echo [WAITING] %NODE_ZIPFILE% not found in this folder.
    echo           Copy it here, then run this script again.
    echo.
    pause
    exit /b 1
)

echo [FOUND] %NODE_ZIPFILE%
echo Extracting...

powershell -Command "Expand-Archive -Path '%~dp0%NODE_ZIPFILE%' -DestinationPath '%~dp0' -Force"

if exist "%~dp0node" rmdir /s /q "%~dp0node"
ren "%~dp0%NODE_FOLDER%" node

del "%~dp0%NODE_ZIPFILE%" 2>nul

if exist "%~dp0node\node.exe" (
    echo.
    echo [OK] Setup complete!
    "%~dp0node\node.exe" --version
    echo.
    echo Run start.bat to launch.
) else (
    echo [ERROR] Extraction failed. Extract the zip manually
    echo         and rename the folder to \"node\".
)

pause
