// Prueba en un Windows DE VERDAD (corre en GitHub Actions; no la corras en tu PC): planta un «adware» inofensivo que no
// hace nada, y comprueba que el Guardián lo encuentra, lo arranca con todas sus piezas y lo puede devolver.
const fs = require('fs'), path = require('path'), assert = require('assert'); const { spawnSync } = require('child_process');
if (process.platform !== 'win32' || !process.env.CI) { console.log('solo en Windows de CI'); process.exit(0); }
const { crearGuardian } = require('../guardian');
const ps = (s, env = {}) => { const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', s], { encoding: 'utf8', env: { ...process.env, ...env } }); return { code: r.status, out: (r.stdout || '').trim(), err: r.stderr }; };
const dir = path.join(process.env.LOCALAPPDATA, 'BarraFalsaCapri'), RUN = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'actualiza.ps1'), '"no hago nada"'); fs.writeFileSync(path.join(dir, 'barra.exe'), 'MZ no soy un programa');
const p = ps(`$ErrorActionPreference='Stop'
if (-not (Test-Path '${RUN}')) { New-Item '${RUN}' -Force | Out-Null }
Set-ItemProperty '${RUN}' -Name BarraFalsa -Value '"${dir}\\barra.exe" -x'
$a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-WindowStyle Hidden -File "${dir}\\actualiza.ps1"'
$t = New-ScheduledTaskTrigger -Once -At (Get-Date).AddDays(2) -RepetitionInterval (New-TimeSpan -Hours 4)
Register-ScheduledTask -TaskName BarraFalsaUpdater -Action $a -Trigger $t | Out-Null
$k='HKLM:\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallForcelist'; New-Item $k -Force | Out-Null; Set-ItemProperty $k -Name 1 -Value 'abcdefghijklmnopabcdefghijklmnop;https://x.invalid/u'
$l=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\\Edge falso.lnk'); $l.TargetPath='C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'; $l.Arguments='https://busca.invalid'; $l.Save()
Add-Content "$env:SystemRoot\\System32\\drivers\\etc\\hosts" "\`r\`n0.0.0.0 update.microsoft.com"`);
assert.equal(p.code, 0, p.err);
const mira = () => ps(`[bool](Get-ItemProperty '${RUN}').BarraFalsa; [bool](Get-ScheduledTask BarraFalsaUpdater -ErrorAction SilentlyContinue); Test-Path -LiteralPath '${dir}'`).out.split(/\s+/).join();
(async () => {
  const g = crearGuardian({ dir: path.join(process.env.RUNNER_TEMP, 'guardian prueba ñ'), exe: 'C:\\Capri\\Capri.exe', psx: async (s, e) => ps(s, e), abrir: () => {}, confirmar: async (q) => { console.log(q.texto + '\n' + q.detalle + '\n'); return 0; } });
  const t = Date.now(); let r = await g.revisarPC(); assert.ok(r.ok, JSON.stringify(r)); console.log('revisión:', Date.now() - t, 'ms ·', r.total, 'piezas · sin ver:', r.sinVer, '· defender:', JSON.stringify(r.defender).slice(0, 500));
  console.log(r.casos.map((c) => c.nivel + ' ' + c.nombre + ': ' + c.razones.join('; ')).join('\n'));
  assert.ok(!r.casos.some((c) => /MsMpEng|MpDefender/i.test(c.nombre)), 'no acusa a Defender');
  const de = (re) => g.estado().pc.casos.find((c) => re.test(c.nombre));
  assert.equal(de(/BarraFalsa/).nivel, 'alto'); assert.equal(de(/BarraFalsa/).piezas.length, 2); assert.equal(mira(), 'True,True,True');
  r = await g.quitar(de(/BarraFalsa/).id); assert.ok(r.ok, JSON.stringify(r)); assert.equal(mira(), 'False,False,False');
  r = await g.devolver(g.estado().cuarentena[0].id); assert.ok(r.ok, JSON.stringify(r)); assert.equal(mira(), 'True,True,True');
  await g.revisarPC(); for (const re of [/BarraFalsa/, /^abcdef/, /Edge falso/, /hosts/]) { r = await g.quitar(de(re).id); assert.ok(r.ok, re + JSON.stringify(r)); }
  r = await g.revisarPC(); assert.ok(!r.casos.some((c) => /BarraFalsa|^abcdef|Edge falso|hosts/.test(c.nombre)));
  assert.equal(g.estado().cuarentena.length, 4);
  console.log('guardián en Windows: todo bien');
})().catch((e) => { console.error(e); process.exit(1); });
