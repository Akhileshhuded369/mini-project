@echo off
echo ============================================
echo   Starting AquaPredict AI...
echo ============================================

echo Starting FastAPI Backend on http://localhost:8000 ...
start "AquaPredict-Backend" cmd /k "cd /d %~dp0backend && call .venv\Scripts\activate.bat && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

echo Starting React Frontend on http://localhost:5173 ...
start "AquaPredict-Frontend" cmd /k "cd /d %~dp0frontend && npm run dev -- --port 5173"

timeout /t 4 >nul
start http://localhost:5173

echo Frontend: http://localhost:5173
echo Backend API Docs: http://localhost:8000/docs

