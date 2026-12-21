$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root
npx tsc --noEmit --pretty false
npx eslint . --max-warnings 0
npx vitest run
npx jest --runInBand
$env:NEXT_PUBLIC_DATA_SOURCE = "mock"
npx next build
npx playwright test e2e/stabilization.spec.ts
