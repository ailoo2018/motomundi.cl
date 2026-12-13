<#
.SYNOPSIS
  Deploy de motomundi.cl (Nuxt 4) como servicio de Windows (NSSM) detrás de IIS (proxy inverso ARR),
  con dos slots (azul / verde) para publicar sin caídas y volver atrás al instante.

.DESCRIPTION
  Reemplaza a deploy-iis.ps1 (iisnode). Mantiene sus protecciones: nunca compila en la carpeta en vivo,
  arrastra los chunks /_nuxt de la release anterior, prueba antes de publicar y revierte si falla.

  Modelo:
    - Dos servicios NSSM:  <ServicePrefix>-blue (127.0.0.1:3101)  y  <ServicePrefix>-green (127.0.0.1:3102).
    - Cada deploy usa el slot que NO está activo:
        1. build en DeployRoot\_build  →  release nueva DeployRoot\releases\<fecha>
        2. el slot inactivo se apunta a la release nueva y se reinicia
        3. prueba http://127.0.0.1:<puerto> (con las variables reales del servicio)
        4. web.config de la release = plantilla con el puerto del slot
        5. el sitio IIS cambia su ruta física a la release nueva  →  IIS empieza a usar ese puerto (instantáneo)
        6. limpia caché Redis y verifica la home + un chunk JS; si falla, vuelve al slot anterior
    - El slot anterior queda corriendo con la release anterior: -Rollback vuelve en segundos.
    - Variables de entorno de producción: DeployRoot\shared\.env (no se copian en las releases).

.EXAMPLE
  # Una sola vez (crea servicios y carpetas):
  .\deploy-service.ps1 -Setup -SiteName "motomundi.cl" -DeployRoot "C:\Sites\motomundi"

  # Cada deploy:
  .\deploy-service.ps1 -SiteName "motomundi.cl" -DeployRoot "C:\Sites\motomundi" -SourcePath "C:\Envs\Stable\Nuxt\motomundi.cl" -SvnUpdate

  # Volver atrás:
  .\deploy-service.ps1 -SiteName "motomundi.cl" -DeployRoot "C:\Sites\motomundi" -Rollback

.NOTES
  Ejecutar como Administrador. Requiere nssm.exe (https://nssm.cc) en el PATH o -NssmPath.
  Compatible con Windows PowerShell 5.1 y PowerShell 7.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)] [string] $SiteName,
  [Parameter(Mandatory = $true)] [string] $DeployRoot,
  [string] $SourcePath = (Split-Path -Parent $PSScriptRoot),
  [string] $SiteUrl = 'https://www.motomundi.cl',

  [string] $ServicePrefix = 'motomundi',
  [int] $BluePort = 3101,
  [int] $GreenPort = 3102,
  [string] $NodePath = '',
  [string] $NssmPath = 'nssm',
  [int] $MaxOldSpaceMB = 4096,

  [switch] $SvnUpdate,
  [switch] $GitPull,
  [int] $KeepReleases = 5,
  [int] $KeepChunkDays = 7,

  [switch] $SkipInstall,
  [switch] $SkipCacheClear,
  [switch] $NoAutoRollback,
  # Deja el slot anterior detenido después de un deploy exitoso (ahorra memoria, pero -Rollback tarda unos segundos más)
  [switch] $StopPreviousSlot,

  [switch] $Setup,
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

function Invoke-Nssm { param([Parameter(ValueFromRemainingArguments = $true)][string[]]$a)
  $out = & $NssmPath @a 2>&1
  if ($LASTEXITCODE -ne 0) { throw "nssm $($a -join ' ') -> $out" }
  $global:LASTEXITCODE = 0
  return $out
}

function Get-SitePath { (Get-ItemProperty "IIS:\Sites\$SiteName" -Name physicalPath).ToString().TrimEnd('\') }
function Set-SitePath([string]$path) { Set-ItemProperty "IIS:\Sites\$SiteName" -Name physicalPath -Value $path }

function Slot-Info([string]$slot) {
  if ($slot -eq 'blue') { return @{ Name = 'blue'; Service = "$ServicePrefix-blue"; Port = $BluePort } }
  return @{ Name = 'green'; Service = "$ServicePrefix-green"; Port = $GreenPort }
}
function Other-Slot([string]$slot) { if ($slot -eq 'blue') { 'green' } else { 'blue' } }

function Get-State {
  $f = Join-Path $DeployRoot 'state.json'
  if (Test-Path $f) { return (Get-Content $f -Raw | ConvertFrom-Json) }
  return $null
}
function Save-State($activeSlot, $activeRelease, $prevSlot, $prevRelease) {
  [ordered]@{ activeSlot = $activeSlot; activeRelease = $activeRelease; previousSlot = $prevSlot; previousRelease = $prevRelease; updated = (Get-Date).ToString('s') } |
    ConvertTo-Json | Set-Content -Path (Join-Path $DeployRoot 'state.json') -Encoding UTF8
}

function Configure-Slot($info, [string]$releaseDir) {
  $envFile = Join-Path $DeployRoot 'shared\.env'
  $logDir = Join-Path $DeployRoot 'logs'
  $params = "--max-old-space-size=$MaxOldSpaceMB --env-file=`"$envFile`" run-service.cjs"
  Invoke-Nssm set $info.Service AppDirectory $releaseDir | Out-Null
  Invoke-Nssm set $info.Service AppParameters $params | Out-Null
  Invoke-Nssm set $info.Service AppEnvironmentExtra "PORT=$($info.Port)" 'HOST=127.0.0.1' 'NODE_ENV=production' "APP_SLOT=$($info.Name)" "APP_LOG_DIR=$logDir" | Out-Null
}

function Restart-Slot($info) {
  # Get-Service en vez de "nssm status" (la salida de nssm viene en UTF-16 y se lee mal en PowerShell)
  if ((Get-Service -Name $info.Service).Status -eq 'Running') { Invoke-Nssm restart $info.Service | Out-Null } else { Invoke-Nssm start $info.Service | Out-Null }
}

function Test-Local([int]$port) {
  for ($i = 1; $i -le 30; $i++) {
    Start-Sleep -Seconds 2
    try {
      $r = Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -UseBasicParsing -TimeoutSec 60
      if ($r.StatusCode -eq 200) { return $true }
    } catch { }
  }
  return $false
}

function Test-LiveSite {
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
      Start-Sleep -Seconds 5
    }
  }
  return $false
}

function Clear-SiteCache {
  if ($SkipCacheClear) { return }
  try { Invoke-RestMethod -Uri "$SiteUrl/api/cache/clear" -TimeoutSec 120 | Out-Null; Write-Ok 'Cache de paginas (Redis) limpiado' }
  catch { Write-Warn2 "No se pudo limpiar el cache: $($_.Exception.Message)" }
}

# ================================================================= Inicio
Import-Module WebAdministration
if (-not (Test-Path "IIS:\Sites\$SiteName")) { throw "No existe el sitio IIS '$SiteName'" }
if (-not (Get-Command $NssmPath -ErrorAction SilentlyContinue)) { throw "No encuentro nssm ($NssmPath). Instalalo (https://nssm.cc) o usa -NssmPath." }
if (-not $NodePath) { $NodePath = (Get-Command node -ErrorAction Stop).Source }

$ReleasesDir = Join-Path $DeployRoot 'releases'
$BuildDir    = Join-Path $DeployRoot '_build'
$SharedDir   = Join-Path $DeployRoot 'shared'
$LogsDir     = Join-Path $DeployRoot 'logs'

# ================================================================= Setup (una vez)
if ($Setup) {
  Write-Step "Preparando $DeployRoot y servicios NSSM"
  New-Item -ItemType Directory -Force -Path $ReleasesDir, $BuildDir, $SharedDir, $LogsDir | Out-Null

  $envFile = Join-Path $SharedDir '.env'
  if (-not (Test-Path $envFile)) {
    @(
      '# Variables de entorno de PRODUCCION de motomundi.cl (las lee run-service.cjs via --env-file).',
      '# Copia aqui las que hoy estan en el web.config del sitio (<appSettings>) o en el .env del servidor.',
      '# NO poner PORT, HOST ni NODE_ENV: los define cada servicio.',
      ''
    ) | Set-Content -Path $envFile -Encoding UTF8
    Write-Warn2 "Creado $envFile vacio: completalo con las variables de produccion antes del primer deploy."
  }

  foreach ($slot in @('blue', 'green')) {
    $info = Slot-Info $slot
    $exists = Get-Service -Name $info.Service -ErrorAction SilentlyContinue
    if (-not $exists) {
      Invoke-Nssm install $info.Service $NodePath | Out-Null
      Write-Ok "Servicio $($info.Service) creado"
    } else {
      Write-Ok "Servicio $($info.Service) ya existe"
    }
    Invoke-Nssm set $info.Service DisplayName "motomundi.cl Nuxt ($slot, puerto $($info.Port))" | Out-Null
    Invoke-Nssm set $info.Service Start SERVICE_AUTO_START | Out-Null
    Invoke-Nssm set $info.Service AppExit Default Restart | Out-Null
    Invoke-Nssm set $info.Service AppRestartDelay 3000 | Out-Null
    Invoke-Nssm set $info.Service AppStopMethodConsole 15000 | Out-Null
    Invoke-Nssm set $info.Service AppStdout (Join-Path $LogsDir "$($info.Service)-out.log") | Out-Null
    Invoke-Nssm set $info.Service AppStderr (Join-Path $LogsDir "$($info.Service)-err.log") | Out-Null
    Invoke-Nssm set $info.Service AppRotateFiles 1 | Out-Null
    Invoke-Nssm set $info.Service AppRotateOnline 1 | Out-Null
    Invoke-Nssm set $info.Service AppRotateBytes 10485760 | Out-Null
  }

  Write-Step 'Ajustes globales de ARR (proxy)'
  $appcmd = Join-Path $env:windir 'System32\inetsrv\appcmd.exe'
  & $appcmd set config -section:system.webServer/proxy /enabled:"True" /preserveHostHeader:"True" /reverseRewriteHostInResponseHeaders:"False" /timeout:"00:02:00" /commit:apphost | Out-Null
  foreach ($v in @('HTTP_X_FORWARDED_PROTO', 'HTTP_X_FORWARDED_HOST')) {
    & $appcmd set config "$SiteName" -section:system.webServer/rewrite/allowedServerVariables /+"[name='$v']" /commit:apphost 2>$null | Out-Null
  }
  Write-Ok 'ARR: proxy activo, preserveHostHeader, timeout 2 min; variables X-Forwarded-* permitidas para el sitio'

  Write-Host "`nSetup listo. Siguiente paso: completar $envFile y ejecutar el primer deploy (sin -Setup)." -ForegroundColor Green
  return
}

if (-not (Test-Path (Join-Path $SharedDir '.env'))) { throw "Falta $SharedDir\.env. Ejecuta primero con -Setup." }
$state = Get-State
$LivePath = Get-SitePath

# ================================================================= Rollback
if ($Rollback) {
  Write-Step 'Rollback al slot anterior'
  if (-not $state -or -not $state.previousRelease) { throw 'No hay deploy anterior registrado en state.json' }
  $prev = Slot-Info $state.previousSlot
  if (-not (Test-Path (Join-Path $state.previousRelease '.output\server\index.mjs'))) { throw "La release anterior $($state.previousRelease) ya no existe" }

  # Release anterior de iisnode (sin run-service.cjs): basta con volver a apuntar IIS ahi
  if (-not (Test-Path (Join-Path $state.previousRelease 'run-service.cjs'))) {
    Set-SitePath $state.previousRelease
    Save-State $null $state.previousRelease $state.activeSlot $state.activeRelease
    Write-Ok "IIS apunta a $($state.previousRelease) (iisnode, como antes de la migracion)"
    Clear-SiteCache
    return
  }

  if ((Get-Service -Name $prev.Service).Status -ne 'Running') {
    Write-Warn2 "$($prev.Service) estaba detenido: lo levanto con $($state.previousRelease)"
    Configure-Slot $prev $state.previousRelease
    Restart-Slot $prev
    if (-not (Test-Local $prev.Port)) { throw "$($prev.Service) no responde en el puerto $($prev.Port)" }
  }
  Set-SitePath $state.previousRelease
  Save-State $state.previousSlot $state.previousRelease $state.activeSlot $state.activeRelease
  Write-Ok "IIS apunta a $($state.previousRelease) (slot $($state.previousSlot), puerto $($prev.Port))"
  Clear-SiteCache
  return
}

# ================================================================= Deploy
$activeSlot = if ($state -and $state.activeSlot) { $state.activeSlot } else { 'green' }   # primer deploy usa 'blue'
$target = Slot-Info (Other-Slot $activeSlot)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$ReleaseDir = Join-Path $ReleasesDir $stamp
Write-Host "Sitio '$SiteName' apunta hoy a: $LivePath (slot activo: $activeSlot). Deploy al slot $($target.Name) (puerto $($target.Port))."

# ---------------------------------------------------------------- 1. Codigo fuente
if ($SvnUpdate) { Write-Step "svn update en $SourcePath"; Invoke-Native svn @('update') $SourcePath }
if ($GitPull)   { Write-Step "git pull en $SourcePath";   Invoke-Native git @('pull', '--ff-only') $SourcePath }

Write-Step "Copiando codigo a $BuildDir"
Invoke-Robocopy $SourcePath $BuildDir @('/MIR', '/XD', 'node_modules', '.output', '.nuxt', '.git', '.svn', '.idea', '.data', '.cache', 'iisnode', 'logs', 'releases', '_build', '/XF', '.env')
# nuxt.config lee process.env al compilar (runtimeConfig): compilar con las variables de produccion
Copy-Item (Join-Path $SharedDir '.env') (Join-Path $BuildDir '.env') -Force
Write-Ok 'Codigo copiado (con shared\.env para el build)'

# ---------------------------------------------------------------- 2. Install + build
if (-not $SkipInstall) {
  Write-Step 'pnpm install --frozen-lockfile'
  Invoke-Native pnpm @('install', '--frozen-lockfile') $BuildDir
}
Write-Step 'pnpm run build'
Invoke-Native pnpm @('run', 'build') $BuildDir
if (-not (Test-Path (Join-Path $BuildDir '.output\server\index.mjs'))) { throw 'El build no genero .output\server\index.mjs' }
Write-Ok 'Build terminado'

# ---------------------------------------------------------------- 3. Release
Write-Step "Creando release $ReleaseDir"
Invoke-Robocopy (Join-Path $BuildDir '.output') (Join-Path $ReleaseDir '.output') @('/E')
$runner = Join-Path $SourcePath 'run-service.cjs'
if (-not (Test-Path $runner)) { throw "Falta $runner" }
Copy-Item $runner $ReleaseDir -Force

$template = Join-Path $SourcePath 'deploy\web.config.proxy.template'
if (-not (Test-Path $template)) { throw "Falta $template" }
(Get-Content $template -Raw).Replace('__PORT__', "$($target.Port)") | Set-Content -Path (Join-Path $ReleaseDir 'web.config') -Encoding UTF8

# El app pool de IIS solo necesita LEER la release (sirve /_nuxt); Node corre como el servicio
$pool = (Get-ItemProperty "IIS:\Sites\$SiteName" -Name applicationPool).ToString()
& icacls $ReleaseDir /grant "IIS AppPool\$($pool):(OI)(CI)RX" /Q | Out-Null
Write-Ok "Release armada (web.config -> 127.0.0.1:$($target.Port))"

# ---------------------------------------------------------------- 4. Chunks anteriores
$prevNuxt = Join-Path $LivePath '.output\public\_nuxt'
if (Test-Path $prevNuxt) {
  Write-Step "Copiando chunks /_nuxt de la release actual (ultimos $KeepChunkDays dias)"
  Invoke-Robocopy $prevNuxt (Join-Path $ReleaseDir '.output\public\_nuxt') @('/E', '/XC', '/XN', '/XO', "/MAXAGE:$KeepChunkDays")
  Write-Ok 'Chunks anteriores disponibles'
}

# ---------------------------------------------------------------- 5. Levantar slot y probar
Write-Step "Levantando $($target.Service) con la release nueva"
Configure-Slot $target $ReleaseDir
Restart-Slot $target
if (-not (Test-Local $target.Port)) {
  throw "La release nueva no respondio 200 en http://127.0.0.1:$($target.Port). El sitio NO se cambio. Revisa $LogsDir\$($target.Service)-err.log y $LogsDir\node-*.log"
}
Write-Ok "Slot $($target.Name) responde 200"

# ---------------------------------------------------------------- 6. Publicar
Write-Step "Cambiando el sitio IIS a $ReleaseDir"
Set-SitePath $ReleaseDir
$prevRelease = $LivePath
Save-State $target.Name $ReleaseDir $activeSlot $prevRelease
Write-Ok 'Sitio publicado'

Start-Sleep -Seconds 3
Clear-SiteCache

Write-Step "Verificando $SiteUrl"
if (-not (Test-LiveSite)) {
  if ($NoAutoRollback) { throw 'La verificacion fallo. El sitio quedo en la release nueva (NoAutoRollback).' }
  Write-Warn2 "La verificacion fallo. Volviendo a $LivePath"
  Set-SitePath $LivePath
  if ($state) { Save-State $state.activeSlot $state.activeRelease $state.previousSlot $state.previousRelease }
  else { Remove-Item (Join-Path $DeployRoot 'state.json') -ErrorAction SilentlyContinue }
  Clear-SiteCache
  throw "Deploy revertido. La release fallida queda en $ReleaseDir (slot $($target.Name) sigue corriendo para revisarla)."
}

if ($StopPreviousSlot -and $state -and $state.activeSlot) {
  $old = Slot-Info $activeSlot
  Write-Step "Deteniendo $($old.Service)"
  Invoke-Nssm stop $old.Service | Out-Null
}

# ---------------------------------------------------------------- 7. Limpiar releases viejas
Write-Step "Dejando las ultimas $KeepReleases releases"
$keep = @($ReleaseDir.TrimEnd('\'), "$prevRelease".TrimEnd('\'))
Get-ChildItem $ReleasesDir -Directory | Sort-Object Name -Descending | Select-Object -Skip $KeepReleases |
  Where-Object { $keep -notcontains $_.FullName.TrimEnd('\') } |
  ForEach-Object {
    try { Remove-Item $_.FullName -Recurse -Force; Write-Ok "Borrada $($_.Name)" }
    catch { Write-Warn2 "No se pudo borrar $($_.Name): $($_.Exception.Message)" }
  }

Write-Host "`nDeploy OK: $SiteName -> $ReleaseDir (slot $($target.Name), puerto $($target.Port))" -ForegroundColor Green
Write-Host "Volver atras: .\deploy-service.ps1 -SiteName '$SiteName' -DeployRoot '$DeployRoot' -Rollback"
