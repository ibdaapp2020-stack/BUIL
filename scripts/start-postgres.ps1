$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
$docker = Get-Command docker -ErrorAction SilentlyContinue
if (-not $docker) {
  $candidate = "C:\Program Files\Docker\Docker\resources\bin\docker.exe"
  if (Test-Path $candidate) { $env:Path = "$(Split-Path $candidate);$env:Path" }
}
Set-Location (Join-Path $Root "backend")
$engine = $false
if (Get-Command docker -ErrorAction SilentlyContinue) {
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  docker info *> $null
  $engine = $LASTEXITCODE -eq 0
  $ErrorActionPreference = $previous
}
if ($engine) {
  docker compose up -d postgres redis
  docker compose ps postgres redis
} else {
  Write-Output "Docker engine is not running. Starting local PostgreSQL on 5469 and Redis on 6369."
  node scripts/start-local-engines.mjs
}
