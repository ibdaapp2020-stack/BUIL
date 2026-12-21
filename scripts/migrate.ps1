$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location (Join-Path $Root "backend")
node scripts/ensure-local-env.mjs
node scripts/migrate-local.mjs
node scripts/migrate-local.mjs
