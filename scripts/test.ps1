$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent

Set-Location (Join-Path $Root "shared")
npm run build

Set-Location (Join-Path $Root "backend")
npx tsc --noEmit --pretty false
npx jest --runInBand
$env:KAMMUT_LOCAL_INTEGRATION = "1"
npx jest src/services/__tests__/localDatabase.integration.test.ts --runInBand --forceExit
Remove-Item Env:KAMMUT_LOCAL_INTEGRATION

Set-Location (Join-Path $Root "frontend")
npx tsc --noEmit --pretty false
npx eslint . --max-warnings 0
npx vitest run
$env:NEXT_PUBLIC_DATA_SOURCE = "mock"
npx next build
npx playwright test e2e/stabilization.spec.ts
$env:NEXT_PUBLIC_DATA_SOURCE = "local"
$env:NEXT_PUBLIC_API_BASE_URL = "http://127.0.0.1:4000/api"
$env:NEXT_DIST_DIR = ".next-local"
npx playwright test --config=playwright.local.config.ts
