$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root
$env:NEXT_PUBLIC_DATA_SOURCE = "local"
$env:NEXT_PUBLIC_API_BASE_URL = "/api"
$env:NEXT_DIST_DIR = ".next-local"
$env:VISION_TEST_MODE = "true"
Write-Output "Starting Kammut AI in LOCAL TEST mode on http://127.0.0.1:3010"
npx next dev --port 3010
