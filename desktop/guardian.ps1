# Inventario del Guardian de Capri: SOLO LEE, no cambia nada. Imprime un JSON con los lugares donde los virus y el
# adware se cuelgan para volver a abrirse (inicio, tareas, servicios, WMI, navegador, proxy, hosts) y el estado de Defender.
# No lee documentos, historial, contrasenas ni cookies. Lo que pida administrador y no se pueda ver, va en "sinVer".
#   powershell -File guardian.ps1
$ErrorActionPreference = 'SilentlyContinue'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
try { (Get-Process -Id $PID).PriorityClass = 'BelowNormal' } catch {}   # que no se note
$sinVer = New-Object System.Collections.ArrayList
$firmas = @{}

# «"C:\x y\a.exe" -arg» -> C:\x y\a.exe
function RutaDe([string]$c) {
  if (-not $c) { return '' }
  $c = [Environment]::ExpandEnvironmentVariables($c).Trim() -replace '^\\\?\?\\', '' -replace '^\\SystemRoot\\', ($env:SystemRoot + '\')
  if ($c -match '^"([^"]+)"') { $p = $matches[1] }
  elseif ($c -match '^(.+?\.(?:exe|com|bat|cmd|ps1|vbs|vbe|js|jse|wsf|hta|scr|dll|sys|lnk|url))(?=\s|,|$)') { $p = $matches[1] }
  else { $p = ($c -split '\s+')[0] }
  if ($p -and $p -notmatch '[\\/]') { $g = Get-Command $p -CommandType Application | Select-Object -First 1; if ($g) { $p = $g.Source } }
  return $p
}
# firma digital, fecha y si esta oculto
function Archivo([string]$p) {
  if (-not $p) { return $null }
  if ($firmas.ContainsKey($p)) { return $firmas[$p] }
  $r = [ordered]@{ existe = $false; firma = ''; firmante = ''; oculto = $false; creado = '' }
  $f = Get-Item -LiteralPath $p -Force
  if ($f -and -not $f.PSIsContainer) {
    $r.existe = $true; $r.creado = $f.CreationTime.ToString('s'); $r.oculto = [bool]($f.Attributes -band [IO.FileAttributes]::Hidden)
    $s = Get-AuthenticodeSignature -LiteralPath $p
    $r.firma = [string]$s.Status
    if ($s.SignerCertificate) { $r.firmante = [string]$s.SignerCertificate.GetNameInfo('SimpleName', $false) }
  }
  $firmas[$p] = $r; return $r
}
function Pieza($tipo, $nombre, $donde, $cmd, $extra) {
  $ruta = RutaDe $cmd
  $o = [ordered]@{ tipo = $tipo; nombre = [string]$nombre; donde = [string]$donde; cmd = [string]$cmd; ruta = [string]$ruta; archivo = (Archivo $ruta) }
  if ($extra) { foreach ($k in $extra.Keys) { $o[$k] = $extra[$k] } }
  return [pscustomobject]$o
}
$piezas = New-Object System.Collections.ArrayList
function Mete($x) { if ($x) { [void]$piezas.Add($x) } }

# ---------- inicio: Run / RunOnce ----------
foreach ($h in 'HKCU:', 'HKLM:') { foreach ($s in 'Software\Microsoft\Windows\CurrentVersion', 'Software\WOW6432Node\Microsoft\Windows\CurrentVersion', 'Software\Microsoft\Windows\CurrentVersion\Policies\Explorer') { foreach ($n in 'Run', 'RunOnce') {
  $k = "$h\$s\$n"; $r = Get-Item -LiteralPath $k
  if ($r) { foreach ($v in $r.GetValueNames()) { if ($v) { Mete (Pieza 'run' $v $k ([string]$r.GetValue($v))) } } }
} } }
# ---------- carpetas de Inicio y accesos directos de navegadores ----------
$sh = New-Object -ComObject WScript.Shell
foreach ($d in [Environment]::GetFolderPath('Startup'), [Environment]::GetFolderPath('CommonStartup')) {
  if (-not $d) { continue }
  foreach ($f in (Get-ChildItem -LiteralPath $d -File -Force | Where-Object { $_.Name -ne 'desktop.ini' })) {
    if ($f.Extension -eq '.lnk') { $l = $sh.CreateShortcut($f.FullName); Mete (Pieza 'carpeta' $f.BaseName $f.FullName ('"' + $l.TargetPath + '" ' + $l.Arguments)) }
    else { Mete (Pieza 'carpeta' $f.BaseName $f.FullName ('"' + $f.FullName + '"')) }
  }
}
$lnk = @(); foreach ($d in [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('CommonDesktopDirectory'), "$env:APPDATA\Microsoft\Windows\Start Menu\Programs", "$env:ProgramData\Microsoft\Windows\Start Menu\Programs", "$env:APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar") {
  if ($d) { $lnk += @(Get-ChildItem -LiteralPath $d -Filter *.lnk -File -Force) + @(Get-ChildItem -LiteralPath $d -Directory | Get-ChildItem -Filter *.lnk -File -Force) } }
foreach ($f in $lnk) { $l = $sh.CreateShortcut($f.FullName)
  if ($l.Arguments -and $l.TargetPath -match '\\(chrome|msedge|firefox|brave|opera|launcher|vivaldi|iexplore)\.exe$') { Mete (Pieza 'acceso' $f.BaseName $f.FullName ('"' + $l.TargetPath + '" ' + $l.Arguments) @{ args = [string]$l.Arguments }) } }
# ---------- tareas programadas (las que no son de Windows) ----------
foreach ($t in (Get-ScheduledTask)) {
  foreach ($a in $t.Actions) { if (-not $a.Execute) { continue }
    $c = $a.Execute; if ($c -notmatch '^"') { $c = '"' + $c + '"' }; $c = $c + ' ' + $a.Arguments
    # en \Microsoft\ solo interesa lo que NO apunta a Windows, Program Files ni al propio Defender
    if ($t.TaskPath -like '\Microsoft\*' -and ([Environment]::ExpandEnvironmentVariables($a.Execute) -match '(?i)^"?([a-z]:\\windows\\|[a-z]:\\program files|[a-z]:\\programdata\\microsoft\\|[^\\]+$)') -and $c -notmatch '(?i)(powershell|pwsh|mshta|wscript|cscript)') { continue }
    $rep = @($t.Triggers | ForEach-Object { $_.Repetition.Interval } | Where-Object { $_ })
    Mete (Pieza 'tarea' $t.TaskName $t.TaskPath $c @{ autor = [string]$t.Author; estado = [string]$t.State; cada = [string]($rep -join ',') })
  }
}
# ---------- servicios que arrancan solos ----------
foreach ($s in (Get-CimInstance Win32_Service | Where-Object { $_.StartMode -eq 'Auto' -and $_.PathName -and $_.PathName -notmatch '(?i)^"?[a-z]:\\windows\\' })) { Mete (Pieza 'servicio' $s.Name $s.DisplayName $s.PathName @{ estado = [string]$s.State }) }
# ---------- trucos clasicos: IFEO, Winlogon, AppInit, WMI ----------
foreach ($b in 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows NT\CurrentVersion\Image File Execution Options') {
  foreach ($k in (Get-ChildItem -LiteralPath $b)) { $d = $k.GetValue('Debugger'); if ($d) { Mete (Pieza 'ifeo' $k.PSChildName "$b\$($k.PSChildName)" ([string]$d)) } } }
$wk = 'Software\Microsoft\Windows NT\CurrentVersion\Winlogon'
foreach ($h in 'HKLM:', 'HKCU:') { $w = Get-Item -LiteralPath "$h\$wk"; if ($w) {
  $v = [string]$w.GetValue('Shell'); if ($v -and $v.Trim() -notmatch '(?i)^(explorer\.exe|[a-z]:\\windows\\explorer\.exe)$') { Mete (Pieza 'winlogon' 'Shell' "$h\$wk" $v) }
  $v = [string]$w.GetValue('Userinit'); if ($v -and $v.Trim() -notmatch '(?i)^([a-z]:\\windows\\system32\\)?userinit(\.exe)?\s*,?$') { Mete (Pieza 'winlogon' 'Userinit' "$h\$wk" $v) } } }
foreach ($b in 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Windows', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows NT\CurrentVersion\Windows') { $w = Get-Item -LiteralPath $b; $v = [string]$w.GetValue('AppInit_DLLs'); if ($v.Trim()) { Mete (Pieza 'appinit' 'AppInit_DLLs' $b $v @{ activo = [bool]$w.GetValue('LoadAppInit_DLLs') }) } }
try { foreach ($c in (Get-CimInstance -Namespace root\subscription -ClassName __EventConsumer -ErrorAction Stop)) {
  $n = $c.CimClass.CimClassName; if ($n -notmatch 'CommandLine|ActiveScript') { continue }
  $q = [string]$c.CommandLineTemplate; if (-not $q) { $q = [string]$c.ExecutablePath }; if (-not $q) { $q = [string]$c.ScriptText }
  Mete (Pieza 'wmi' $c.Name $n $q) } } catch { [void]$sinVer.Add('suscripciones WMI') }

# ---------- navegador: extensiones forzadas, politicas, extensiones instaladas ----------
foreach ($h in 'HKLM:', 'HKCU:') { foreach ($b in @(@('Chrome', 'Google\Chrome'), @('Edge', 'Microsoft\Edge'), @('Brave', 'BraveSoftware\Brave'))) {
  $base = "$h\SOFTWARE\Policies\$($b[1])"
  $r = Get-Item -LiteralPath "$base\ExtensionInstallForcelist"
  if ($r) { foreach ($v in $r.GetValueNames()) { Mete ([pscustomobject][ordered]@{ tipo = 'extforzada'; nombre = [string]$r.GetValue($v); donde = "$base\ExtensionInstallForcelist"; valor = $v; cmd = ''; ruta = ''; nav = $b[0]; archivo = $null }) } }
  $r = Get-Item -LiteralPath $base
  if ($r) { foreach ($v in 'HomepageLocation', 'DefaultSearchProviderSearchURL', 'NewTabPageLocation', 'ProxyServer', 'ProxyPacUrl') { $x = $r.GetValue($v); if ($x) { Mete ([pscustomobject][ordered]@{ tipo = 'politica'; nombre = $v; donde = $base; valor = $v; cmd = [string]$x; ruta = ''; nav = $b[0]; archivo = $null }) } } }
} }
$ext = @(foreach ($b in @(@('Chrome', "$env:LOCALAPPDATA\Google\Chrome\User Data"), @('Edge', "$env:LOCALAPPDATA\Microsoft\Edge\User Data"), @('Brave', "$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\User Data"))) {
  foreach ($pf in (Get-ChildItem -LiteralPath $b[1] -Directory | Where-Object { $_.Name -match '^(Default|Profile \d+)$' })) {
    foreach ($e in (Get-ChildItem -LiteralPath (Join-Path $pf.FullName 'Extensions') -Directory | Where-Object { $_.Name -match '^[a-p]{32}$' })) {
      $ver = Get-ChildItem -LiteralPath $e.FullName -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1; if (-not $ver) { continue }
      $m = Get-Content -LiteralPath (Join-Path $ver.FullName 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json; if (-not $m) { continue }
      $n = [string]$m.name
      if ($n -match '^__MSG_(.+)__$') { $mk = $matches[1]; foreach ($lc in 'es', 'es_419', [string]$m.default_locale, 'en') { $j = Get-Content -LiteralPath (Join-Path $ver.FullName "_locales\$lc\messages.json") -Raw -Encoding UTF8 | ConvertFrom-Json; if ($j.$mk.message) { $n = [string]$j.$mk.message; break } } }
      [pscustomobject]@{ nav = $b[0]; perfil = $pf.Name; id = $e.Name; nombre = $n; tienda = ([string]$m.update_url -match 'google\.com|microsoft\.com'); permisos = @(@($m.permissions) + @($m.host_permissions) | Where-Object { $_ -is [string] } | Select-Object -First 40); creado = $e.CreationTime.ToString('s') }
    } } })
# ---------- red: proxy y hosts ----------
$i = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'
$proxy = [ordered]@{ activo = [bool]$i.ProxyEnable; servidor = [string]$i.ProxyServer; auto = [string]$i.AutoConfigURL }
$hosts = @(Get-Content -LiteralPath "$env:SystemRoot\System32\drivers\etc\hosts" | ForEach-Object { ($_ -replace '#.*$', '').Trim() } | Where-Object { $_ } | Select-Object -First 3000)
# ---------- programas instalados ----------
$prog = @(foreach ($k in 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*') {
  Get-ItemProperty $k | Where-Object { $_.DisplayName -and -not $_.SystemComponent } | ForEach-Object { [pscustomobject]@{ nombre = [string]$_.DisplayName; de = [string]$_.Publisher; fecha = [string]$_.InstallDate; carpeta = [string]$_.InstallLocation } } })
# ---------- Defender ----------
$s = Get-MpComputerStatus; $pr = Get-MpPreference
$exc = @(@($pr.ExclusionPath) + @($pr.ExclusionProcess) + @($pr.ExclusionExtension) | Where-Object { $_ } | ForEach-Object { [string]$_ })
if ($exc | Where-Object { $_ -match '^N/A' }) { $exc = @(); [void]$sinVer.Add('exclusiones de Defender') }
$nom = @{}; foreach ($t in (Get-MpThreat)) { $nom[[string]$t.ThreatID] = $t }
$am = @(foreach ($d in (Get-MpThreatDetection | Sort-Object InitialDetectionTime -Descending | Select-Object -First 25)) { $t = $nom[[string]$d.ThreatID]
  [pscustomobject]@{ id = [string]$d.ThreatID; nombre = [string]$t.ThreatName; activa = [bool]$t.IsActive; resuelta = [bool]$d.ActionSuccess; cuando = $d.InitialDetectionTime.ToString('s'); recursos = @($d.Resources | Select-Object -First 6 | ForEach-Object { [string]$_ }) } })
$otros = @(Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct | ForEach-Object { [string]$_.displayName })
$def = [ordered]@{ hay = [bool]$s; modo = [string]$s.AMRunningMode; tiempoReal = [bool]$s.RealTimeProtectionEnabled; antivirus = [bool]$s.AntivirusEnabled; manipulacion = [bool]$s.IsTamperProtected; firmasDias = [int]$s.AntivirusSignatureAge
  rapidoDias = [long]$s.QuickScanAge; pua = [int]$pr.PUAProtection; exclusiones = $exc; amenazas = $am; antivirusInstalados = $otros }

[ordered]@{ v = 1; ts = (Get-Date).ToString('s'); equipo = [ordered]@{ dominio = [bool](Get-CimInstance Win32_ComputerSystem).PartOfDomain; ejecucion = [string](Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\PowerShell\1\ShellIds\Microsoft.PowerShell').ExecutionPolicy }
  piezas = @($piezas); extensiones = $ext; proxy = $proxy; hosts = $hosts; programas = $prog; defender = $def; sinVer = @($sinVer) } | ConvertTo-Json -Depth 6 -Compress
