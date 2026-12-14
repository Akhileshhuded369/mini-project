@echo off
echo ============================================
echo   AquaPredict AI - Windows Setup Script
echo ============================================

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH. Please install Node.js 18+.
    exit /b 1
)

where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in PATH. Please install Python 3.10+.
    exit /b 1
)

echo [1/4] Preparing directories...
if not exist datasets mkdir datasets
if not exist geodata mkdir geodata
if not exist models mkdir models
if not exist database mkdir database
if not exist reports mkdir reports

echo [2/4] Setting up Python virtual environment...
cd backend
if not exist .venv (
    python -m venv .venv
)
call .venv\Scripts\activate.bat
pip install --upgrade pip
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo [ERROR] Backend dependency installation failed.
    cd ..
    exit /b 1
)

echo [3/4] Initializing SQLite database...
python -c "from app.database import init_db; init_db()"
cd ..

echo [4/4] Installing frontend dependencies...
cd frontend
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Frontend dependency installation failed.
    cd ..
    exit /b 1
)
cd ..

echo ============================================
echo   Setup Complete! Run start.bat to launch.
echo ============================================

