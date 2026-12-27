# Starts PDF Studio backend (FastAPI + PyMuPDF) and frontend (Vite) together on Windows.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting PDF Studio Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"

Write-Host "Starting PDF Studio Frontend on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"
