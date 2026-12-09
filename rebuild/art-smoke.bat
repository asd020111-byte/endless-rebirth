@echo off
cd /d "%~dp0"
if not exist smoke-male.json copy art-workflows\smoke-male.json smoke-male.json >nul
if not exist smoke-female.json copy art-workflows\smoke-female.json smoke-female.json >nul
echo Edit both smoke configs: checkpoint, controlnet, poseRoot and reference.
node --check scripts/art-batch.mjs || goto fail
node --test scripts/art-align.test.mjs scripts/art-gpu.test.mjs scripts/png-alpha.test.mjs scripts/workflow.test.mjs || goto fail
node scripts/art-batch.mjs smoke-male.json || goto fail
node scripts/art-batch.mjs smoke-female.json || goto fail
choice /M "Generate 24 smoke-test layers (no automatic import)"
if errorlevel 2 exit /b 0
node scripts/art-batch.mjs smoke-male.json --run || goto fail
node scripts/art-batch.mjs smoke-female.json --run || goto fail
echo Review images and offsets before importing.
pause
exit /b 0
:fail
echo Smoke test failed. Existing assets unchanged.
pause
exit /b 1
