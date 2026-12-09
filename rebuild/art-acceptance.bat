@echo off
cd /d "%~dp0"
where node >nul 2>&1 || goto fail
where python >nul 2>&1 || goto fail
if not exist config.json (echo Configure config.json first & goto fail)
python -c "import PIL" || goto fail
set /p INPUT=ComfyUI input folder full path: 
if not exist "%INPUT%\" goto fail
python scripts\pose-gen.py "%INPUT%" || goto fail
node --test scripts\workflow.test.mjs scripts\art-gpu.test.mjs scripts\png-alpha.test.mjs || goto fail
node scripts\art-batch.mjs config.json || goto fail
echo Preflight passed. Review configuration before generation.
call art-start.bat
exit /b %errorlevel%
:fail
echo Acceptance preflight failed. No automatic import performed.
pause
exit /b 1
