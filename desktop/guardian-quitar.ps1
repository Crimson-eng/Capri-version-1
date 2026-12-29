# Quita (o devuelve) las piezas que Kiga aprobo en la ventana de Windows. Lo llama guardian.js con un plan ya comprobado.
# Nada se borra para siempre: cada cosa se guarda antes en la carpeta de cuarentena para poder devolverla.
#   powershell -File guardian-quitar.ps1 <plan.json> <resultado.json>
param([string]$Plan, [string]$Salida)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$pl = Get-Content -LiteralPath $Plan -Raw -Encoding UTF8 | ConvertFrom-Json
$res = New-Object System.Collections.ArrayList
function Lnk($p) { (New-Object -ComObject WScript.Shell).CreateShortcut($p) }
function Paso($p) {
  switch ($p.hacer) {
    'matar' { Get-Process | Where-Object { $_.Path -and $_.Path -eq $p.ruta } | ForEach-Object { $_ | Stop-Process -Force -ErrorAction SilentlyContinue }; Start-Sleep -Milliseconds 400; return @{} }
    'valor' { $k = Get-Item -LiteralPath $p.llave; if ($k.GetValueNames() -notcontains $p.valor) { return @{ yano = $true } }
      $r = @{ dato = $k.GetValue($p.valor, $null, 'DoNotExpandEnvironmentNames'); clase = [string]$k.GetValueKind($p.valor) }; Remove-ItemProperty -LiteralPath $p.llave -Name $p.valor; return $r }
    'poner' { if (-not (Test-Path -LiteralPath $p.llave)) { New-Item -Path $p.llave -Force | Out-Null }
      New-ItemProperty -LiteralPath $p.llave -Name $p.valor -Value $p.dato -PropertyType $p.clase -Force | Out-Null; return @{} }
    'cambiar' { $k = Get-Item -LiteralPath $p.llave; $r = @{ dato = $k.GetValue($p.valor); clase = [string]$k.GetValueKind($p.valor) }; Set-ItemProperty -LiteralPath $p.llave -Name $p.valor -Value $p.nuevo; return $r }
    'tarea' { $x = Export-ScheduledTask -TaskName $p.nombre -TaskPath $p.donde; Stop-ScheduledTask -TaskName $p.nombre -TaskPath $p.donde -ErrorAction SilentlyContinue
      Unregister-ScheduledTask -TaskName $p.nombre -TaskPath $p.donde -Confirm:$false; return @{ xml = [string]$x } }
    'tarea-volver' { Register-ScheduledTask -TaskName $p.nombre -TaskPath $p.donde -Xml $p.xml -Force | Out-Null; return @{} }
    'servicio' { $s = Get-CimInstance Win32_Service | Where-Object { $_.Name -eq $p.nombre }; if (-not $s) { return @{ yano = $true } }
      Stop-Service -Name $p.nombre -Force -ErrorAction SilentlyContinue; Set-Service -Name $p.nombre -StartupType Disabled; return @{ modo = 'Automatic' } }
    'servicio-volver' { Set-Service -Name $p.nombre -StartupType Automatic; return @{} }
    'wmi' { $c = Get-CimInstance -Namespace root\subscription -ClassName $p.donde | Where-Object { $_.Name -eq $p.nombre }; if (-not $c) { return @{ yano = $true } }
      $t = $c | ConvertTo-Json -Depth 4 -Compress
      Get-CimInstance -Namespace root\subscription -ClassName __FilterToConsumerBinding | Where-Object { $_.Consumer.Name -eq $p.nombre } | Remove-CimInstance; $c | Remove-CimInstance; return @{ copia = [string]$t } }
    'mover' { if (-not (Test-Path -LiteralPath $p.de)) { return @{ yano = $true } }
      if (Test-Path -LiteralPath $p.a) { throw 'ya hay algo en el destino' }
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $p.a) | Out-Null; Move-Item -LiteralPath $p.de -Destination $p.a -Force; return @{ a = $p.a } }
    'acceso' { $l = Lnk $p.ruta; $r = @{ args = [string]$l.Arguments }; $l.Arguments = [string]$p.args; $l.Save(); return $r }
    'hosts' { $h = "$env:SystemRoot\System32\drivers\etc\hosts"; $todo = [IO.File]::ReadAllLines($h); $fuera = @($p.lineas)
      $q = @($todo | Where-Object { $fuera -notcontains (($_ -replace '#.*$', '').Trim()) }); [IO.File]::WriteAllLines($h, [string[]]$q); Clear-DnsClientCache; return @{ antes = ($todo -join "`n") } }
    'hosts-volver' { $h = "$env:SystemRoot\System32\drivers\etc\hosts"; [IO.File]::AppendAllText($h, "`r`n" + (@($p.lineas) -join "`r`n") + "`r`n"); return @{} }
    'pua' { Set-MpPreference -PUAProtection Enabled; return @{} }
    'escaneo' { if ($p.modo -eq 'actualizar') { Update-MpSignature } elseif ($p.modo -eq 'offline') { Start-MpWDOScan } elseif ($p.modo -eq 'completo') { Start-MpScan -ScanType FullScan } else { Start-MpScan -ScanType QuickScan }; return @{} }
    'limpiar' { Remove-MpThreat; return @{} }
  }
  throw ('no se hacer ' + $p.hacer)
}
foreach ($p in $pl.pasos) {
  try { $r = Paso $p; [void]$res.Add([pscustomobject]@{ n = $p.n; ok = $true; dato = $r }) }
  catch { [void]$res.Add([pscustomobject]@{ n = $p.n; ok = $false; error = [string]$_.Exception.Message }) }
}
[IO.File]::WriteAllText($Salida, (ConvertTo-Json -InputObject @($res) -Depth 6 -Compress), (New-Object Text.UTF8Encoding $false))
