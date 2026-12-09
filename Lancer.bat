@echo off
cd /d "%~dp0"
start "Face B" http://localhost:8000
python -m http.server 8000 --directory dist
pause
