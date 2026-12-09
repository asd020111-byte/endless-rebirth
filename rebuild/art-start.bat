@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 first & pause & exit /b 1)
if not exist config.json copy art-workflows\config.example.json config.json >nul
node scripts/art-batch.mjs config.json
if errorlevel 1 (echo Check ComfyUI and config.json & pause & exit /b 1)
choice /M "Start local GPU generation"
if errorlevel 2 exit /b 0
node scripts/art-batch.mjs config.json --run
pause
