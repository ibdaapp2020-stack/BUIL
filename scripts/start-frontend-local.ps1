$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location (Join-Path $Root "frontend")
$env:NEXT_PUBLIC_DATA_SOURCE = "local"
$env:NEXT_PUBLIC_API_BASE_URL = "http://127.0.0.1:4000/api"
$env:NEXT_DIST_DIR = ".next-local"
Write-Output "Starting frontend in LOCAL TEST mode on http://127.0.0.1:3010"
npx next dev --port 3010
