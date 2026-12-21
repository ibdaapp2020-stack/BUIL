$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
$docker = Get-Command docker -ErrorAction SilentlyContinue
if (-not $docker) {
  $candidate = "C:\Program Files\Docker\Docker\resources\bin\docker.exe"
  if (Test-Path $candidate) { $env:Path = "$(Split-Path $candidate);$env:Path" }
}
if (Get-Command docker -ErrorAction SilentlyContinue) {
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  docker info *> $null
  $engineReady = $LASTEXITCODE -eq 0
  $ErrorActionPreference = $previous
  if ($engineReady) {
    Set-Location $Root
    docker compose stop postgres redis
    Write-Output "Postgres and Redis containers stopped. Volumes were kept."
  }
}
Get-CimInstance Win32_Process -Filter "Name = 'memurai.exe'" | Where-Object { $_.ExecutablePath -like "*BULDING*" } | ForEach-Object { Stop-Process -Id $_.ProcessId }
$pgctlCandidates = @(
  (Join-Path $Root "node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe"),
  (Join-Path $Root "backend\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe")
)
$pgdataCandidates = @(
  (Join-Path $Root ".local\pgdata"),
  (Join-Path $Root "backend\.local\pgdata")
)
$pgctl = $pgctlCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
$pgdata = $pgdataCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($pgctl -and $pgdata) {
  & $pgctl -D $pgdata stop -m fast
  Write-Output "Local PostgreSQL stopped. The data directory was kept."
}
Write-Output "Stop the Next.js window with Ctrl+C. This script does not delete databases, volumes, or uploads."
