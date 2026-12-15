$ErrorActionPreference = 'Stop'

$backend = Join-Path $PSScriptRoot 'backend'
$frontend = Join-Path $PSScriptRoot 'frontend'

if (-not (Test-Path -LiteralPath (Join-Path $backend '.env'))) {
  throw 'backend/.env est absent. Configurez-le puis lancez setup-windows.ps1.'
}

if (-not (Test-Path -LiteralPath (Join-Path $backend 'node_modules'))) {
  throw 'Les dépendances ne sont pas installées. Lancez setup-windows.ps1.'
}

if (-not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules'))) {
  throw 'Les dépendances ne sont pas installées. Lancez setup-windows.ps1.'
}

$commandPrompt = $env:ComSpec
Start-Process -FilePath $commandPrompt -ArgumentList @('/k', 'npm run dev') -WorkingDirectory $backend
Start-Process -FilePath $commandPrompt -ArgumentList @('/k', 'npm run dev -- --host 127.0.0.1 --strictPort') -WorkingDirectory $frontend

Start-Sleep -Seconds 2
Start-Process 'http://localhost:5173'
