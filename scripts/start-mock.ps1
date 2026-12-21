$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root
$env:NEXT_PUBLIC_DATA_SOURCE = "mock"
Remove-Item Env:NEXT_PUBLIC_API_BASE_URL -ErrorAction SilentlyContinue
Write-Output "Starting Kammut AI in MOCK mode on http://127.0.0.1:3000"
npm run dev
