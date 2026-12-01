@echo off
setlocal
cd /d "%~dp0"
title Catania Arcade Night - GTA Web

echo ===================================================
echo             CATANIA ARCADE NIGHT
echo ===================================================
echo.

:: 1. Verifica Node.js
where npm >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERRORE] Node.js/npm non sembra essere installato o presente nel PATH.
    echo Installa Node.js da https://nodejs.org/ e riprova.
    pause
    exit /b 1
)

:: 2. Verifica se i binari di vite o node_modules sono presenti
if not exist "node_modules\.bin\vite.cmd" (
    echo [INFO] Pacchetti non trovati o incompleti. Installazione in corso...
    call npm install
    if %ERRORLEVEL% neq 0 (
        echo [ERRORE] Fallita l'installazione dei moduli npm.
        pause
        exit /b %ERRORLEVEL%
    )
)

echo [INFO] Avvio del server di gioco...
echo [INFO] Apertura browser su http://localhost:5173
echo.

:: Avvia il browser dopo 2 secondi
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:5173"

:: Avvia Vite
call npm run dev

if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERRORE] Il server si e' interrotto con codice di errore %ERRORLEVEL%.
    pause
)
