@echo off
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto packages
where py >nul 2>nul
if errorlevel 1 (python -m venv .venv) else (py -3 -m venv .venv)
if errorlevel 1 goto fail
:packages
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -m streamlit run app.py
if errorlevel 1 goto fail
exit /b
:fail
echo Check that Python 3.12 is installed and you are connected to the internet.
pause
