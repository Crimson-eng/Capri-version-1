// Prueba del Guardián sin Windows ni celular: inventarios inventados y un adb de mentira. node desktop/pruebas/prueba-guardian.js
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const M = require('../../guardian-motor.js');
const { crearGuardian } = require('../guardian');
const buena = { existe: true, firma: 'Valid', firmante: 'Spotify AB' }, mala = { existe: true, firma: 'NotSigned' };
const L = 'C:\\Users\\Kiga\\AppData\\Local', RUN = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const pz = (tipo, nombre, donde, ruta, cmd, archivo = mala, x = {}) => ({ tipo, nombre, donde, ruta, cmd: cmd || '"' + ruta + '"', archivo, ...x });
const inv = () => ({ equipo: { dominio: false }, piezas: [
  pz('run', 'Spotify', RUN, L + '\\Spotify\\Spotify.exe', '', buena),
  pz('run', 'MiPrograma', RUN, 'C:\\Program Files\\Mio\\mio.exe'),
  pz('run', 'Capri', RUN, 'D:\\Capri\\Capri-portable.exe'),
  pz('run', 'SearchBar', RUN, L + '\\SearchBar\\bar.exe'),
  pz('tarea', 'WindowsUpdater1', '\\', 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', '"powershell.exe" -WindowStyle Hidden -File "' + L + '\\SearchBar\\WindowsUpdater1.ps1"', buena, { cada: 'PT4H' }),
  { tipo: 'extforzada', nombre: 'abcdefghijklmnopabcdefghijklmnop;https://x.test/u', donde: 'HKLM:\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallForcelist', valor: '1', nav: 'Chrome', cmd: '', ruta: '' },
  pz('acceso', 'Google Chrome', 'C:\\Users\\Kiga\\Desktop\\Google Chrome.lnk', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" http://busca.test', buena, { args: 'http://busca.test' }),
  pz('acceso', 'Mi app', 'C:\\Users\\Kiga\\Desktop\\App.lnk', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'x', buena, { args: '--app=https://app.test' }),
], extensiones: [], proxy: {}, hosts: ['127.0.0.1 localhost', '0.0.0.0 ads.test', '192.168.1.5 mi-nas', '0.0.0.0 update.microsoft.com'], programas: [], sinVer: [],
defender: { hay: true, tiempoReal: true, firmasDias: 0, pua: 1, exclusiones: ['D:\\Capri'], amenazas: [], antivirusInstalados: ['Windows Defender'] } });

(async () => {
  // ---- motor PC
  let c = M.analizaPC(inv(), { propias: ['D:\\Capri'] });
  const n = (x) => c.find((k) => k.nombre === x);
  assert.deepEqual(c.map((x) => x.nombre).sort(), ['Archivo hosts', 'Google Chrome', 'SearchBar', 'abcdefghijklmnopabcdefghijklmnop;https://x.test/u'].sort());
  assert.equal(n('SearchBar').nivel, 'alto'); assert.equal(n('SearchBar').piezas.length, 2, 'junta la tarea y el arranque');
  assert.deepEqual(n('Archivo hosts').lineas, ['0.0.0.0 update.microsoft.com']);
  const plan = M.plan(n('SearchBar'), 'Q:\\c');
  assert.equal(plan[0].hacer, 'tarea', 'primero lo que lo reinstala');
  assert.deepEqual(plan.map((p) => p.hacer), ['tarea', 'matar', 'valor', 'mover']);
  assert.equal(plan[3].de, L + '\\SearchBar');
  // nunca planea mover cosas de Windows ni de programas firmados
  for (const x of c) for (const p of M.plan(x, 'Q:\\c')) if (p.hacer === 'mover') assert.ok(!/windows|chrome\.exe|Google/i.test(p.de), p.de);
  for (const r of ['C:\\', 'C:\\Windows\\System32\\x.exe', 'C:\\a\\..\\Windows\\x.exe', 'C:\\Users\\*\\x.exe', '\\\\srv\\x\\y.exe', 'C:\\x.exe']) assert.ok(!M.movible(r), r);
  assert.equal(M.familia(L + '\\Programs\\x.exe'), ''); assert.equal(M.familia(L + '\\Programs\\Mal\\x.exe'), L + '\\Programs\\Mal');
  for (const f of ['Microsoft', 'Google', 'Temp', 'Packages']) assert.equal(M.familia(L + '\\' + f + '\\a\\b.exe'), '', f);
  const uno = (p, op) => { const i = inv(); i.piezas = [p]; i.hosts = []; return M.analizaPC(i, op)[0]; };
  assert.equal(uno(pz('run', 'x', RUN, 'C:\\Users\\Public\\svchost.exe')).nivel, 'alto');
  assert.equal(uno(pz('run', 'x', RUN, 'C:\\W\\powershell.exe', 'powershell.exe -enc SQBFAFgAIAAoAE4AZQB3AC0A', buena)).nivel, 'alto');
  assert.equal(uno(pz('tarea', 'x', '\\', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" https://ads.test', buena)).nivel, 'alto');
  assert.equal(uno(pz('run', 'MiApp', RUN, L + '\\MiApp\\a.exe')).nivel, 'info', 'sin firma nada más no asusta');
  assert.equal(uno(pz('run', 'MiApp', RUN, L + '\\MiApp\\a.exe'), { malas: [{ familia: L + '\\MiApp' }] }).nivel, 'alto', 'reconoce lo que vuelve');
  assert.equal(uno(pz('ifeo', 'sethc.exe', 'HKLM:\\x', 'C:\\Windows\\System32\\cmd.exe', 'C:\\Windows\\System32\\cmd.exe', buena)).nivel, 'alto');
  // lo que Windows no deja leer (como el propio Defender) no se acusa ni se ofrece quitar
  assert.equal(uno(pz('servicio', 'WinDefend', 'Defender', 'C:\\ProgramData\\Microsoft\\Windows Defender\\Platform\\4.18\\MsMpEng.exe')), undefined);
  assert.equal(uno(pz('run', 'x', RUN, L + '\\Cosa\\a.exe', '', { existe: true, firma: 'UnknownError' })), undefined);
  assert.ok(!M.movible('C:\\ProgramData\\Microsoft\\Windows Defender\\x.exe') && !M.movible('C:\\Program Files\\Windows Defender\\x.exe'));
  assert.equal(uno(pz('run', 'MiApp', RUN, L + '\\MiApp\\a.exe')).quitable, false, 'sin riesgo claro no se ofrece quitar');
  const apagado = inv(); apagado.defender.tiempoReal = false; apagado.defender.exclusiones = ['C:\\']; const da = M.analizaPC(apagado);
  assert.ok(da.some((x) => x.nombre === 'Defender apagado') && da.some((x) => /Exclusiones/.test(x.nombre)));
  assert.deepEqual(M.analizaPC({}), []); assert.deepEqual(M.analizaPC(null), []);

  // ---- app: confirma, ejecuta, comprueba, cuarentena y devuelve
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gd-')); let actual = inv(), dice = 1, hechos = [], preguntas = 0;
  const g = crearGuardian({ dir, exe: 'D:\\Capri\\Capri-portable.exe', propias: ['D:\\Capri'], psx: async () => ({ code: 0, out: '' }), abrir: () => {},
    confirmar: async (q) => { preguntas++; assert.ok(q.detalle); return dice; },
    pruebas: { inventario: async () => actual, adb: path.join(__dirname, 'adb-falso.js'), ejecuta: async (ps) => { hechos.push(ps); return { res: ps.map((p) => ({ n: p.n, ok: true, dato: p.hacer === 'tarea' ? { xml: '<t/>' } : { dato: 'x', clase: 'String' } })) }; } } });
  let r = await g.revisarPC(); assert.ok(r.ok); const sb = r.casos.find((x) => x.nombre === 'SearchBar');
  assert.equal((await g.quitar('inventado')).why, 'no-encontre'); assert.equal(preguntas, 0);
  assert.equal((await g.quitar(sb.id)).why, 'dijiste-no'); assert.equal(hechos.length, 0, 'sin permiso no toca nada');
  dice = 0; assert.equal((await g.quitar(sb.id)).why, 'sigue', 'si sigue ahí no presume');
  actual = inv(); actual.piezas = actual.piezas.filter((p) => !/SearchBar/.test(p.cmd)); await g.revisarPC(); actual = inv(); await g.revisarPC();
  const quitarBien = g.quitar(g.estado().pc.casos.find((x) => x.nombre === 'SearchBar').id); actual = inv(); actual.piezas = actual.piezas.filter((p) => !/SearchBar/.test(p.cmd));
  r = await quitarBien; assert.ok(r.ok, JSON.stringify(r)); assert.ok(r.hecho.length === 4);
  r = await g.devolver(g.estado().cuarentena[0].id); assert.ok(r.ok);
  assert.deepEqual(hechos.at(-1).map((p) => p.hacer), ['mover', 'poner', 'tarea-volver']); assert.equal(hechos.at(-1)[2].xml, '<t/>');
  await g.revisarPC(); const ch = g.estado().pc.casos.find((x) => x.nombre === 'Google Chrome'); assert.ok(g.confiar(ch.id)); r = await g.revisarPC(); assert.ok(!r.casos.some((x) => x.id === ch.id));
  assert.equal((await g.defender('__proto__')).why, 'nada');

  // ---- Android
  assert.equal(M.paqueteOk('com.x;rm -rf /'), false); assert.equal(M.paqueteOk('--user'), false);
  assert.deepEqual(M.parseIoc("- name: EspiaX\n  names:\n  - Otro\n  packages:\n  - com.espia.x\n  certificates:\n  - AB12\n- name: 'B'\n  packages:\n    - com.b.c\n"), { 'com.espia.x': 'EspiaX', 'com.b.c': 'B' });
  fs.mkdirSync(path.join(dir, 'adb'), { recursive: true }); fs.writeFileSync(path.join(dir, 'adb', 'apps-espia.json'), JSON.stringify({ ts: Date.now(), m: { 'com.espia.x': 'EspiaX' } }));
  const est = path.join(dir, 'fon.json'); process.env.ADB_FALSO = est; fs.writeFileSync(est, JSON.stringify({ quitadas: [], ordenes: [] }));
  assert.equal((await g.revisarCelular('')).ok, true);
  r = await g.revisarCelular('SER1'); assert.ok(r.ok, JSON.stringify(r)); assert.equal(r.modelo, 'Pixel 9');
  const de = (p) => r.casos.find((x) => x.nombre === p);
  assert.equal(de('com.flash.light.pro').nivel, 'alto'); assert.equal(de('com.espia.x').nivel, 'alto');
  assert.ok(!de('com.whatsapp') && !de('com.fdroid.app') && !de('com.lector.tb'), r.casos.map((x) => x.nombre + x.razones).join('\n'));
  assert.ok(!r.casos.some((x) => x.nombre === 'DNS privado' || x.nombre === 'Proxy del celular'));
  const q = await g.quitar(de('com.flash.light.pro').id); assert.ok(q.ok, JSON.stringify(q));
  const o = JSON.parse(fs.readFileSync(est)).ordenes;
  assert.ok(o.some((x) => x.includes("enabled_accessibility_services 'com.lector.tb/com.lector.tb.S'")), 'respeta la accesibilidad de las demás');
  const i = (s) => o.findIndex((x) => x.includes(s)); assert.ok(i('pm path') < i('settings put') && i('settings put') < i('pm uninstall') && i('dpm remove') < i('pm uninstall'));
  const cu = g.estado().cuarentena[0]; assert.equal(cu.tipo, 'android'); assert.ok((await g.devolver(cu.id)).ok);
  r = await g.revisarCelular('SER1'); const e = await g.quitar(r.casos.find((x) => x.nombre === 'com.espia.x').id); assert.equal(e.why, 'admin', 'una administradora que no se deja no se da por quitada');
  assert.equal((await g.revisarCelular('SER2')).why, 'sin-permiso');
  console.log('guardián: todo bien');
})().catch((e) => { console.error(e); process.exit(1); });
