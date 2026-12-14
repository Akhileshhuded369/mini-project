@echo off
echo Stopping AquaPredict AI development servers...
taskkill /FI "WINDOWTITLE eq AquaPredict-Backend*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq AquaPredict-Frontend*" /T /F >nul 2>nul
echo Stopped AquaPredict AI processes.

