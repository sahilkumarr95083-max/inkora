@echo off
title Inkora Web Application
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0"
echo ============================================
echo   Starting Inkora on http://localhost:3000
echo ============================================
echo Keep this window open while using Inkora.
echo Press Ctrl+C to stop the server.
echo.
start "" "http://localhost:3000"
call npm.cmd run start
pause
