@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 -m marketmind_v3.server --open
) else (
  python -m marketmind_v3.server --open
)
pause
