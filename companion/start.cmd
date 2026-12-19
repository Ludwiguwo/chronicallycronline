@echo off
cd /d "%~dp0" || exit /b 1
call npm start
exit /b %errorlevel%
