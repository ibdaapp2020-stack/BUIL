$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location (Join-Path $Root "backend")
node scripts/ensure-local-env.mjs
if (-not (Test-Path "node_modules\@kammut\shared")) { npm install }
if (-not (Test-Path "..\shared\dist\index.js")) { npm run build --prefix ..\shared }
Write-Output "Starting API on http://127.0.0.1:4000 with VISION_TEST_MODE"
npm start
