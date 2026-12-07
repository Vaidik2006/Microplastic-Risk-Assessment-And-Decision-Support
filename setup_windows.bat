@echo off
cd /d "%~dp0"
where python >nul 2>nul || (echo Python 3.12 or 3.13 is required. Install Python and enable PATH. & pause & exit /b 1)
if not exist .venv\Scripts\python.exe python -m venv .venv
if errorlevel 1 goto error
.venv\Scripts\python.exe -m pip install --upgrade pip
if errorlevel 1 goto error
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto error
.venv\Scripts\python.exe tests\smoke.py
if errorlevel 1 goto error
.venv\Scripts\python.exe tests\v3.py
if errorlevel 1 goto error
echo Setup and API checks completed. Double-click start_windows.bat to launch.
pause
exit /b 0
:error
echo Setup failed. Review the error above.
pause
exit /b 1
