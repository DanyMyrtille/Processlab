$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$backendEnv = Join-Path $backend '.env'
$frontendEnv = Join-Path $frontend '.env'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js 24 ou une version plus récente est requis. Installez-le puis relancez ce script.'
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw 'npm est introuvable. Réinstallez Node.js en activant son ajout au PATH.'
}

if (-not (Test-Path -LiteralPath $backendEnv)) {
  Copy-Item (Join-Path $backend '.env.example') $backendEnv
  if (-not (Test-Path -LiteralPath $frontendEnv)) {
    Copy-Item (Join-Path $frontend '.env.example') $frontendEnv
  }
  Write-Host 'backend/.env a été créé. Configurez DATABASE_URL, JWT_SECRET et ADMIN_PASSWORD, puis relancez setup-windows.ps1.'
  exit 1
}

if (-not (Test-Path -LiteralPath $frontendEnv)) {
  Copy-Item (Join-Path $frontend '.env.example') $frontendEnv
}

function Invoke-NpmCommand {
  param(
    [Parameter(Mandatory = $true)][string]$WorkingDirectory,
    [Parameter(Mandatory = $true)][string[]]$NpmArgs
  )

  Push-Location $WorkingDirectory
  try {
    & npm @NpmArgs
    if ($LASTEXITCODE -ne 0) {
      throw "Échec de npm $($NpmArgs -join ' ') dans $WorkingDirectory."
    }
  }
  finally {
    Pop-Location
  }
}

Write-Host "Installation des dépendances de l'API..."
Invoke-NpmCommand -WorkingDirectory $backend -NpmArgs @('ci')
Invoke-NpmCommand -WorkingDirectory $backend -NpmArgs @('run', 'prisma:generate')
Invoke-NpmCommand -WorkingDirectory $backend -NpmArgs @('run', 'migrate')
Invoke-NpmCommand -WorkingDirectory $backend -NpmArgs @('run', 'seed')

Write-Host "Installation des dépendances de l'interface..."
Invoke-NpmCommand -WorkingDirectory $frontend -NpmArgs @('ci')

Write-Host 'Configuration terminée. Lancez start-windows.bat pour démarrer ProcessLab.'
