@echo off
title KnotSpot - Next.js Dev Server
cd /d "%~dp0"

echo ==========================================
echo   Starting KnotSpot (Next.js App Router)
echo ==========================================

if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo Failed to install dependencies.
        pause
        exit /b 1
    )
)

echo Launching dev server on http://localhost:3000 ...
call npm run dev

if errorlevel 1 (
    echo.
    echo Server exited with an error.
    pause
)
