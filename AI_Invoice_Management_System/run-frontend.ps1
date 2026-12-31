$ErrorActionPreference = "Stop"
$frontendDir = Join-Path $PSScriptRoot "frontend"

Push-Location $frontendDir
try {
    Write-Host "Starting AIMS Frontend (Vite dev server) ..." -ForegroundColor Cyan
    npm run dev
} finally {
    Pop-Location -ErrorAction SilentlyContinue
}
