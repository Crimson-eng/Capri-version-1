# ============================================================================
#  Capri - QUITAR la exclusion de Windows Defender  (deshacer)
# ============================================================================
#
#  Corre esto si "agregar-exclusion-defender.ps1" empeoro las cosas (alertas
#  nuevas o mas feas), o si simplemente ya no quieres la exclusion. Pide
#  permiso de administrador (UAC) y usa Remove-MpPreference -ExclusionPath.
#
#  Uso:
#    powershell -ExecutionPolicy Bypass -File quitar-exclusion-defender.ps1
#    powershell -ExecutionPolicy Bypass -File quitar-exclusion-defender.ps1 -Ruta "C:\ruta\a\Capri"

param([string]$Ruta = '')

$soyAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $soyAdmin) {
  Write-Host "Pidiendo permiso de administrador (UAC)..." -ForegroundColor Yellow
  $argLista = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  if ($Ruta) { $argLista += " -Ruta `"$Ruta`"" }
  try {
    Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argLista
  } catch {
    Write-Host "No diste permiso de administrador. No se hizo ningun cambio." -ForegroundColor Red
  }
  return
}

$ErrorActionPreference = 'Stop'
Write-Host ""
Write-Host "====  Capri - quitar exclusion de Windows Defender  ====" -ForegroundColor Cyan
Write-Host ""

if (-not (Get-Command Remove-MpPreference -ErrorAction SilentlyContinue)) {
  Write-Host "Este equipo no tiene Microsoft Defender disponible. No hay nada que quitar." -ForegroundColor Yellow
  Read-Host "Enter para cerrar"
  return
}

# Reunir las rutas candidatas (las mismas que pudo haber agregado el otro script)
$carpetas = New-Object System.Collections.Generic.List[string]
if ($Ruta -and (Test-Path -LiteralPath $Ruta)) { $carpetas.Add((Resolve-Path -LiteralPath $Ruta).Path) }
$dir = $PSScriptRoot
for ($i = 0; $i -lt 5 -and $dir; $i++) {
  if (Test-Path -LiteralPath (Join-Path $dir 'Capri.exe')) { $carpetas.Add($dir); break }
  $dir = Split-Path -Parent $dir
}
$tipica = Join-Path $env:LOCALAPPDATA 'Programs\Capri'
$carpetas.Add($tipica)

# Tambien quitar cualquier exclusion existente que apunte a una carpeta "Capri"
try {
  $actuales = (Get-MpPreference).ExclusionPath
  foreach ($e in $actuales) { if ($e -match '(?i)\\Capri(\\|$)') { $carpetas.Add($e) } }
} catch {}

$carpetas = $carpetas | Select-Object -Unique
$ok = 0
foreach ($c in $carpetas) {
  try {
    Remove-MpPreference -ExclusionPath $c -ErrorAction Stop
    Write-Host "  Quitada  $c" -ForegroundColor Green
    $ok++
  } catch {
    # Si no existia esa exclusion, Defender no se queja; lo ignoramos en silencio.
  }
}

Write-Host ""
if ($ok -gt 0) { Write-Host "Listo. Se quitaron $ok exclusion(es)." -ForegroundColor Green }
else { Write-Host "No habia exclusiones de Capri que quitar (o ya estaban fuera)." -ForegroundColor Yellow }
Write-Host ""
Read-Host "Enter para cerrar"
