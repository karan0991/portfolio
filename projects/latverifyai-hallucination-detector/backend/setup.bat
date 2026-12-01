@echo off
echo ============================================================
echo LLM Hallucination Detector - Setup
echo ============================================================

echo.
echo Checking Python version (requires 3.12+)...
python --version
for /f "tokens=2" %%i in ('python --version 2^>^&1') do set PYTHON_VERSION=%%i
python -c "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)"
if errorlevel 1 (
    echo ERROR: Python 3.12+ is required
    exit /b 1
)

echo.
echo [1/2] Creating virtual environment...
python -m venv venv
echo ^✓ Virtual environment created

echo.
echo [2/2] Installing requirements...
call venv\Scripts\activate.bat
pip install -r requirements.txt
echo ^✓ Requirements installed

echo.
echo ============================================================
echo Setup Complete!
echo ============================================================
echo.
echo To activate the environment, run:
echo   venv\Scripts\activate.bat
echo.
echo To deactivate, run:
echo   deactivate
echo ============================================================
exit /b 0
