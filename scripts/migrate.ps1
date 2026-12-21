$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root
node scripts/local/ensure-local-env.mjs
node scripts/local/migrate-local.mjs
node scripts/local/migrate-local.mjs
