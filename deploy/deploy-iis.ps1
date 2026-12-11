<#
.SYNOPSIS
  Deploy de motomundi.cl (Nuxt 4) en IIS + iisnode sin romper paginas abiertas.

.DESCRIPTION
  Evita el error "Failed to load module script ... MIME type text/html".
  Ese error aparece porque "pnpm run build" en la carpeta en vivo borra .output
  mientras IIS sigue sirviendo, y el HTML ya entregado (o guardado en el cache
  SWR de Redis) apunta a chunks /_nuxt/*.js que ya no existen. Nuxt responde con
  su pagina 404 en HTML y el navegador rechaza el modulo.

  Este script:
    1. Copia el codigo a una carpeta de build aparte (nunca compila en la carpeta en vivo).
    2. pnpm install + pnpm run build ahi.
    3. Crea una release nueva: releases\<fecha>\ con .output, run.cjs y web.config.
    4. Copia a la release nueva los chunks /_nuxt de la release anterior (sin pisar los nuevos),
       asi el HTML viejo en cache o en pestanas abiertas sigue funcionando.
    5. Prueba la release arrancando Node en un puerto local antes de publicarla.
    6. Cambia la ruta fisica del sitio IIS a la release nueva y recicla el app pool (cambio atomico).
    7. Limpia el cache de paginas (/api/cache/clear) y verifica que el JS se sirva como JavaScript.
       Si la verificacion falla, vuelve a la release anterior.
    8. Borra releases viejas (deja las ultimas -KeepReleases).

  Rollback manual:  .\deploy-iis.ps1 -SiteName ... -AppPoolName ... -DeployRoot ... -Rollback

.EXAMPLE
  .\deploy-iis.ps1 -SiteName "motomundi.cl" -AppPoolName "motomundi.cl" -DeployRoot "C:\Sites\motomundi" -SourcePath "C:\Envs\Stable\Nuxt\motomundi.cl" -GitPull

.NOTES
  Ejecutar como Administrador en el servidor (usa el modulo WebAdministration).
  Compatible con Windows PowerShell 5.1 y PowerShell 7.
#>
[CmdletBinding()]
param(
  # Nombre del sitio en IIS (Administrador de IIS > Sitios)
  [Parameter(Mandatory = $true)] [string] $SiteName,

  # Nombre del grupo de aplicaciones (app pool) del sitio
  [Parameter(Mandatory = $true)] [string] $AppPoolName,

  # Carpeta base donde se guardan las releases y la carpeta de build. Ej: C:\Sites\motomundi
  [Parameter(Mandatory = $true)] [string] $DeployRoot,

  # Carpeta con el codigo fuente (repo git). Por defecto, la carpeta padre de este script.
  [string] $SourcePath = (Split-Path -Parent $PSScriptRoot),

  # URL publica para limpiar cache y verificar. Ej: https://www.motomundi.cl
  [string] $SiteUrl = 'https://www.motomundi.cl',

  # web.config a usar en la release. Por defecto se copia el de la carpeta en vivo actual.
  [string] $WebConfigPath = '',

  # Hace "git pull" en SourcePath antes de compilar
  [switch] $GitPull,

  # Cuantas releases guardar (la actual y la anterior nunca se borran)
  [int] $KeepReleases = 5,

  # Chunks /_nuxt viejos que se arrastran a la release nueva: solo los de los ultimos N dias
  [int] $KeepChunkDays = 7,

  # Puerto local para la prueba previa de la release
  [int] $SmokeTestPort = 3999,

  [switch] $SkipInstall,
  [switch] $SkipSmokeTest,
  [switch] $SkipCacheClear,
  [switch] $NoAutoRollback,

  # Ajusta el app pool para que node no se detenga por inactividad (idleTimeout=0, AlwaysRunning)
  [switch] $TuneAppPool,

  # Solo vuelve a la release anterior y termina
  [switch] $Rollback
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Write-Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "    OK  $msg" -ForegroundColor Green }
function Write-Warn2($msg){ Write-Host "    !!  $msg" -ForegroundColor Yellow }

function Invoke-Robocopy {
  param([string]$From, [string]$To, [string[]]$Extra)
  $rcArgs = @($From, $To) + $Extra + @('/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/R:2', '/W:2')
  & robocopy @rcArgs | Out-Null
  # robocopy: codigos 0-7 = exito, 8+ = error
  if ($LASTEXITCODE -ge 8) { throw "robocopy fallo ($LASTEXITCODE): $From -> $To" }
  $global:LASTEXITCODE = 0
}

function Invoke-Native {
  param([string]$Exe, [string[]]$Arguments, [string]$WorkDir)
  Push-Location $WorkDir
  try {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe $($Arguments -join ' ') termino con codigo $LASTEXITCODE" }
  } finally { Pop-Location }
}

function Get-SitePath {
  (Get-ItemProperty "IIS:\Sites\$SiteName" -Name physicalPath).ToString().TrimEnd('\')
}

function Switch-Site([string]$path) {
  Set-ItemProperty "IIS:\Sites\$SiteName" -Name physicalPath -Value $path
  $state = (Get-WebAppPoolState -Name $AppPoolName).Value
  if ($state -eq 'Started') { Restart-WebAppPool -Name $AppPoolName } else { Start-WebAppPool -Name $AppPoolName }
}

function Get-Releases {
  if (-not (Test-Path $ReleasesDir)) { return @() }
  @(Get-ChildItem $ReleasesDir -Directory | Sort-Object Name)
}

function Test-LiveSite {
  # Pide la home sin cache, busca un chunk /_nuxt/*.js y revisa que llegue como JavaScript
  $bust = [guid]::NewGuid().ToString('N')
  for ($i = 1; $i -le 6; $i++) {
    try {
      $page = Invoke-WebRequest -Uri "$SiteUrl/?_deploy=$bust" -UseBasicParsing -TimeoutSec 60 -Headers @{ 'Cache-Control' = 'no-cache' }
      $m = [regex]::Match($page.Content, '/_nuxt/[A-Za-z0-9._\-/]+\.js')
      if (-not $m.Success) { throw 'la home no referencia ningun /_nuxt/*.js' }
      $js = Invoke-WebRequest -Uri ($SiteUrl + $m.Value) -UseBasicParsing -TimeoutSec 60
      $ct = [string]$js.Headers['Content-Type']
      if ($ct -notmatch 'javascript') { throw "$($m.Value) llego con Content-Type '$ct'" }
      Write-Ok "Home 200 y $($m.Value) servido como $ct"
      return $true
    } catch {
      Write-Warn2 "Intento $i/6: $($_.Exception.Message)"
      Start-Sleep -Seconds 10
    }
  }
  return $false
}

Import-Module WebAdministration
$ReleasesDir = Join-Path $DeployRoot 'releases'
$BuildDir    = Join-Path $DeployRoot '_build'

if (-not (Test-Path "IIS:\Sites\$SiteName")) { throw "No existe el sitio IIS '$SiteName'" }
if (-not (Test-Path "IIS:\AppPools\$AppPoolName")) { throw "No existe el app pool '$AppPoolName'" }

$LivePath = Get-SitePath
Write-Host "Sitio '$SiteName' apunta hoy a: $LivePath"

# ---------------------------------------------------------------- Rollback
if ($Rollback) {
  Write-Step 'Rollback a la release anterior'
  $prevFile = Join-Path $DeployRoot 'previous-path.txt'
  if (-not (Test-Path $prevFile)) { throw "No existe ${prevFile}, no hay deploy anterior registrado" }
  $prev = (Get-Content $prevFile -Raw).Trim()
  if (-not (Test-Path (Join-Path $prev '.output\server\index.mjs'))) { throw "La carpeta anterior $prev ya no tiene .output" }
  Switch-Site $prev
  Set-Content -Path $prevFile -Value $LivePath -Encoding UTF8
  Write-Ok "Sitio apunta ahora a $prev"
  if (-not $SkipCacheClear) {
    try { Invoke-RestMethod -Uri "$SiteUrl/api/cache/clear" -TimeoutSec 120 | Out-Null; Write-Ok 'Cache limpiado' }
    catch { Write-Warn2 "No se pudo limpiar el cache: $($_.Exception.Message)" }
  }
  return
}

$stamp      = Get-Date -Format 'yyyyMMdd-HHmmss'
$ReleaseDir = Join-Path $ReleasesDir $stamp
New-Item -ItemType Directory -Force -Path $ReleasesDir, $BuildDir | Out-Null

# Permisos de lectura/escritura para el app pool (iisnode escribe logs en la carpeta de la app)
& icacls $ReleasesDir /grant "IIS AppPool\$($AppPoolName):(OI)(CI)M" /Q | Out-Null

# ---------------------------------------------------------------- 1. Codigo fuente
if ($GitPull) {
  Write-Step "git pull en $SourcePath"
  Invoke-Native git @('pull', '--ff-only') $SourcePath
}

if ((Resolve-Path $SourcePath).Path.TrimEnd('\') -eq $LivePath) {
  Write-Warn2 'SourcePath es la carpeta en vivo. No se compila ahi: se copia a la carpeta de build.'
}

Write-Step "Copiando codigo a la carpeta de build $BuildDir"
# /MIR deja la carpeta de build igual al codigo; node_modules se conserva para que el install sea rapido
Invoke-Robocopy $SourcePath $BuildDir @('/MIR', '/XD', 'node_modules', '.output', '.nuxt', '.git', '.idea', '.data', '.cache', 'iisnode', 'releases', '_build')
Write-Ok 'Codigo copiado'

# ---------------------------------------------------------------- 2. Install + build
if (-not $SkipInstall) {
  Write-Step 'pnpm install --frozen-lockfile'
  Invoke-Native pnpm @('install', '--frozen-lockfile') $BuildDir
}

Write-Step 'pnpm run build (fuera de la carpeta en vivo)'
Invoke-Native pnpm @('run', 'build') $BuildDir
if (-not (Test-Path (Join-Path $BuildDir '.output\server\index.mjs'))) { throw 'El build no genero .output\server\index.mjs' }
Write-Ok 'Build terminado'

# ---------------------------------------------------------------- 3. Armar la release
Write-Step "Creando release $ReleaseDir"
Invoke-Robocopy (Join-Path $BuildDir '.output') (Join-Path $ReleaseDir '.output') @('/E')
foreach ($f in @('run.cjs', 'entry.js', '.env')) {
  $src = Join-Path $SourcePath $f
  if (Test-Path $src) { Copy-Item $src $ReleaseDir -Force }
}

if (-not $WebConfigPath) { $WebConfigPath = Join-Path $LivePath 'web.config' }
if (-not (Test-Path $WebConfigPath)) { throw "No encuentro web.config en $WebConfigPath (usa -WebConfigPath)" }
Copy-Item $WebConfigPath (Join-Path $ReleaseDir 'web.config') -Force
# Carpetas de log (iisnode y run.cjs) con permiso de escritura para el app pool
foreach ($d in @('iisnode', 'logs')) {
  $p = Join-Path $ReleaseDir $d
  New-Item -ItemType Directory -Force -Path $p | Out-Null
  & icacls $p /grant "IIS AppPool\$($AppPoolName):(OI)(CI)M" /Q | Out-Null
}
$wc = Get-Content $WebConfigPath -Raw
if ($wc -notmatch 'logDirectory') {
  Write-Warn2 'El web.config no define logDirectory de iisnode. Revisa los ajustes de <iisnode> en deploy\web.config.example.'
}
if ((Get-Content $WebConfigPath -Raw) -notmatch '_nuxt') {
  Write-Warn2 'El web.config no tiene reglas para /_nuxt. Agrega las de deploy\web.config.example para que un chunk inexistente devuelva 404 y no HTML.'
}
Write-Ok 'Release armada'

# ---------------------------------------------------------------- 4. Arrastrar chunks viejos
$prevNuxt = Join-Path $LivePath '.output\public\_nuxt'
$newNuxt  = Join-Path $ReleaseDir '.output\public\_nuxt'
if (Test-Path $prevNuxt) {
  Write-Step "Copiando chunks /_nuxt de la release actual (ultimos $KeepChunkDays dias, sin pisar los nuevos)"
  # /XC /XN /XO = no sobreescribir nada que ya exista en la release nueva (ej. builds/latest.json)
  # /MAXAGE = no arrastrar chunks de hace mas de N dias, para que la carpeta no crezca sin fin
  Invoke-Robocopy $prevNuxt $newNuxt @('/E', '/XC', '/XN', '/XO', "/MAXAGE:$KeepChunkDays")
  Write-Ok 'Chunks anteriores disponibles en la release nueva'
} else {
  Write-Warn2 "No hay $prevNuxt (primer deploy?). Se sigue sin chunks anteriores."
}

# ---------------------------------------------------------------- 5. Prueba previa
if (-not $SkipSmokeTest) {
  Write-Step "Probando la release en http://127.0.0.1:$SmokeTestPort antes de publicarla"
  $env:PORT = "$SmokeTestPort"; $env:HOST = '127.0.0.1'; $env:NITRO_PORT = "$SmokeTestPort"; $env:NITRO_HOST = '127.0.0.1'
  $node = Start-Process node -ArgumentList '.output\server\index.mjs' -WorkingDirectory $ReleaseDir -PassThru -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $DeployRoot 'smoke-out.log') -RedirectStandardError (Join-Path $DeployRoot 'smoke-err.log')
  Remove-Item Env:PORT, Env:HOST, Env:NITRO_PORT, Env:NITRO_HOST -ErrorAction SilentlyContinue
  $ok = $false
  try {
    for ($i = 1; $i -le 20 -and -not $ok; $i++) {
      Start-Sleep -Seconds 3
      try {
        $r = Invoke-WebRequest -Uri "http://127.0.0.1:$SmokeTestPort/" -UseBasicParsing -TimeoutSec 60
        $ok = ($r.StatusCode -eq 200)
      } catch { }
    }
  } finally {
    if ($node -and -not $node.HasExited) { Stop-Process -Id $node.Id -Force }
  }
  if (-not $ok) {
    throw "La release nueva no respondio 200 en la prueba local. El sitio NO se cambio. Revisa $DeployRoot\smoke-err.log (o usa -SkipSmokeTest si la prueba necesita variables que solo estan en IIS)."
  }
  Write-Ok 'La release responde 200'
}

# ---------------------------------------------------------------- 6. Publicar
if ($TuneAppPool) {
  Write-Step "Ajustando app pool '$AppPoolName' (sin idle timeout, AlwaysRunning)"
  Set-ItemProperty "IIS:\AppPools\$AppPoolName" -Name processModel.idleTimeout -Value ([TimeSpan]::Zero)
  Set-ItemProperty "IIS:\AppPools\$AppPoolName" -Name startMode -Value 'AlwaysRunning'
  Write-Ok 'App pool ajustado'
}
Write-Step "Cambiando el sitio IIS a $ReleaseDir y reciclando '$AppPoolName'"
Set-Content -Path (Join-Path $DeployRoot 'previous-path.txt') -Value $LivePath -Encoding UTF8
Switch-Site $ReleaseDir
Write-Ok 'Sitio publicado'

# ---------------------------------------------------------------- 7. Limpiar cache y verificar
if (-not $SkipCacheClear) {
  Write-Step 'Limpiando cache de paginas (Redis SWR) via /api/cache/clear'
  Start-Sleep -Seconds 5
  try { Invoke-RestMethod -Uri "$SiteUrl/api/cache/clear" -TimeoutSec 120 | Out-Null; Write-Ok 'Cache limpiado' }
  catch { Write-Warn2 "No se pudo limpiar el cache: $($_.Exception.Message)" }
}

Write-Step "Verificando $SiteUrl"
if (-not (Test-LiveSite)) {
  if ($NoAutoRollback) { throw 'La verificacion fallo. El sitio quedo en la release nueva (NoAutoRollback).' }
  Write-Warn2 "La verificacion fallo. Volviendo a $LivePath"
  Switch-Site $LivePath
  if (-not $SkipCacheClear) { try { Invoke-RestMethod -Uri "$SiteUrl/api/cache/clear" -TimeoutSec 120 | Out-Null } catch { } }
  throw "Deploy revertido. La release fallida queda en $ReleaseDir para revisarla."
}

# ---------------------------------------------------------------- 8. Limpiar releases viejas
Write-Step "Dejando las ultimas $KeepReleases releases"
$keep = @($ReleaseDir.TrimEnd('\'), $LivePath)
$old = Get-Releases | Sort-Object Name -Descending | Select-Object -Skip $KeepReleases |
  Where-Object { $keep -notcontains $_.FullName.TrimEnd('\') }
foreach ($d in $old) {
  try { Remove-Item $d.FullName -Recurse -Force; Write-Ok "Borrada $($d.Name)" }
  catch { Write-Warn2 "No se pudo borrar $($d.Name): $($_.Exception.Message)" }
}

Write-Host "`nDeploy OK: $SiteName -> $ReleaseDir" -ForegroundColor Green
Write-Host "Para volver atras: .\deploy-iis.ps1 -SiteName '$SiteName' -AppPoolName '$AppPoolName' -DeployRoot '$DeployRoot' -Rollback"
