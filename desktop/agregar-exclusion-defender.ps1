# ============================================================================
#  Capri - Agregar exclusion de Windows Defender  (LO CORRES TU, no la app)
# ============================================================================
#
#  Para que esto sirva, tienes que correrlo TU a proposito: doble clic derecho
#  -> "Ejecutar con PowerShell", o desde la carpeta de Capri. Pedira permiso de
#  administrador (UAC). La app Capri NO hace esto sola al arrancar; es una
#  decision tuya como dueno de tu PC, hecha a la vista.
#
#  Que hace: agrega la carpeta donde esta instalada Capri a las exclusiones de
#  Microsoft Defender (Add-MpPreference -ExclusionPath), para que deje de
#  marcarla como falso positivo en ESTA PC.
#
#  OJO (lo mismo que te dije en el chat): excluir una app del antivirus a veces
#  hace que la heuristica en la nube de Defender la marque PEOR, no mejor. Si
#  despues de esto sale una alerta distinta o mas fea, deshazlo corriendo
#  "quitar-exclusion-defender.ps1" (al lado de este). El arreglo de fondo es
#  reportar el falso positivo a Microsoft (https://www.microsoft.com/en-us/wdsi/filesubmission)
#  o firmar el .exe.
#
#  Uso:
#    powershell -ExecutionPolicy Bypass -File agregar-exclusion-defender.ps1
#    powershell -ExecutionPolicy Bypass -File agregar-exclusion-defender.ps1 -Ruta "C:\ruta\a\Capri"
#
# ----------------------------------------------------------------------------
#  PARA DESACTIVAR / QUITAR: corre  quitar-exclusion-defender.ps1
# ----------------------------------------------------------------------------

param([string]$Ruta = '')

# --- 1) Elevarse a administrador (UAC), si no lo esta ya ---------------------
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
Write-Host "====  Capri - exclusion de Windows Defender  ====" -ForegroundColor Cyan
Write-Host ""

# --- 2) Encontrar la carpeta de Capri ----------------------------------------
function Encontrar-Carpetas {
  $encontradas = New-Object System.Collections.Generic.List[string]

  # 2a) Si me pasaste una ruta a mano, esa manda.
  if ($Ruta -and (Test-Path -LiteralPath $Ruta)) {
    $encontradas.Add((Resolve-Path -LiteralPath $Ruta).Path)
  }

  # 2b) Subir desde donde vive este script buscando la carpeta con Capri.exe
  #     (sirve para la version portable y para la instalada).
  $dir = $PSScriptRoot
  for ($i = 0; $i -lt 5 -and $dir; $i++) {
    if (Test-Path -LiteralPath (Join-Path $dir 'Capri.exe')) { $encontradas.Add($dir); break }
    $dir = Split-Path -Parent $dir
  }

  # 2c) La ubicacion tipica del instalador NSIS (por usuario).
  $tipica = Join-Path $env:LOCALAPPDATA 'Programs\Capri'
  if (Test-Path -LiteralPath $tipica) { $encontradas.Add($tipica) }

  # Quitar repetidas
  return ($encontradas | Select-Object -Unique)
}

$carpetas = Encontrar-Carpetas
if (-not $carpetas -or $carpetas.Count -eq 0) {
  Write-Host "No encontre la carpeta de Capri automaticamente." -ForegroundColor Red
  Write-Host "Vuelve a correrme indicando la ruta, por ejemplo:" -ForegroundColor Yellow
  Write-Host '  agregar-exclusion-defender.ps1 -Ruta "C:\Users\TU\AppData\Local\Programs\Capri"' -ForegroundColor Gray
  Write-Host ""
  Read-Host "Enter para cerrar"
  return
}

# --- 3) Comprobar que Defender esta disponible -------------------------------
if (-not (Get-Command Add-MpPreference -ErrorAction SilentlyContinue)) {
  Write-Host "Este equipo no tiene Microsoft Defender disponible (o esta deshabilitado/" -ForegroundColor Yellow
  Write-Host "reemplazado por otro antivirus). No hay nada que excluir aqui." -ForegroundColor Yellow
  Write-Host ""
  Read-Host "Enter para cerrar"
  return
}

# --- 4) Agregar la exclusion de cada carpeta ---------------------------------
Write-Host "Voy a agregar estas carpetas a las exclusiones de Defender:" -ForegroundColor White
$carpetas | ForEach-Object { Write-Host "  - $_" -ForegroundColor Gray }
Write-Host ""

$ok = 0
foreach ($c in $carpetas) {
  try {
    Add-MpPreference -ExclusionPath $c -ErrorAction Stop
    Write-Host "  OK  $c" -ForegroundColor Green
    $ok++
  } catch {
    Write-Host "  FALLO  $c" -ForegroundColor Red
    Write-Host "         $($_.Exception.Message)" -ForegroundColor DarkGray
  }
}

Write-Host ""
if ($ok -gt 0) {
  Write-Host "Listo. Se agregaron $ok exclusion(es)." -ForegroundColor Green
  Write-Host "Si mas adelante Defender se pone mas pesado, corre quitar-exclusion-defender.ps1." -ForegroundColor Yellow
} else {
  Write-Host "No se pudo agregar ninguna exclusion. No se cambio nada efectivo." -ForegroundColor Red
}
Write-Host ""
Read-Host "Enter para cerrar"
