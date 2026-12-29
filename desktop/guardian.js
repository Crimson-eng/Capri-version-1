// Guardián de Capri (2.41): busca virus y adware en la PC y en tu Android, y los arranca de raíz con tu permiso.
// La página solo manda «revisa» o el número de un caso. Qué se quita lo decide y lo comprueba este archivo, y te lo
// pregunta con una ventana de Windows: ni un nombre de archivo tramposo ni la IA pueden saltarse eso.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const M = (() => { try { return require('./web/guardian-motor.js'); } catch { return require('../guardian-motor.js'); } })();
const { crearAndroid } = require('./android');

function crearGuardian({ dir, exe, propias = [], psx, confirmar, abrir, ps1 = (n) => path.join(__dirname, n), pruebas = {} }) {
  const F = path.join(dir, 'guardian.json'), Q = path.join(dir, 'cuarentena');
  let g = { confiadas: [], malas: [], cuarentena: [] };
  try { g = { ...g, ...JSON.parse(fs.readFileSync(F, 'utf8')) }; } catch {}
  const guarda = () => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(F, JSON.stringify(g, null, 1)); };
  const mias = [...propias, path.dirname(exe)].filter((d) => d && d.split(/[\\/]/).filter(Boolean).length > 1 && !/[\\/](downloads|descargas|desktop|escritorio|documents|documentos)$/i.test(d));
  if (/\.exe$/i.test(exe)) mias.push(exe);
  const android = crearAndroid({ dir: path.join(dir, 'adb'), psx, adb: pruebas.adb });
  let pc = null, cel = null, corriendo = null, ocupado = false;

  const inventario = pruebas.inventario || (() => new Promise((res) => {
    let out = '', t = null;
    const c = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ps1('guardian.ps1')], { windowsHide: true });
    t = setTimeout(() => { try { c.kill(); } catch {} }, 240000);
    c.stdout.setEncoding('utf8'); c.stdout.on('data', (d) => { out += d; });
    const fin = () => { clearTimeout(t); try { res(JSON.parse(out.slice(out.indexOf('{')))); } catch { res(null); } };
    c.on('close', fin); c.on('error', fin);
  }));
  const publicoPC = () => pc && { ok: true, ts: pc.ts, casos: pc.casos, sinVer: pc.inv.sinVer || [], total: (pc.inv.piezas || []).length, defender: pc.inv.defender };
  function revisarPC() {
    if (process.platform !== 'win32' && !pruebas.inventario) return Promise.resolve({ ok: false, why: 'no-windows' });
    if (!corriendo) corriendo = inventario().then((inv) => {
      if (!inv) return { ok: false, why: 'error' };
      pc = { ts: Date.now(), inv, casos: M.analizaPC(inv, { propias: mias, confiadas: g.confiadas, malas: g.malas }) };
      return publicoPC();
    }).finally(() => { corriendo = null; });
    return corriendo;
  }
  // corre los pasos: primero los de administrador (un solo aviso de Windows) y luego los tuyos
  const ejecuta = pruebas.ejecuta || (async (pasos) => {
    const res = [];
    for (const admin of [true, false]) {
      const ps = pasos.filter((p) => !!p.admin === admin); if (!ps.length) continue;
      const t = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-guardian-')), a = path.join(t, 'plan.json'), b = path.join(t, 'res.json');
      fs.writeFileSync(a, JSON.stringify({ pasos: ps }), 'utf8');
      const orden = admin
        ? `try { Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',('"' + $env:CAPRI_S + '"'),('"' + $env:CAPRI_A + '"'),('"' + $env:CAPRI_B + '"') -ErrorAction Stop } catch { exit 5 }`
        : '& $env:CAPRI_S $env:CAPRI_A $env:CAPRI_B';
      const r = await psx(orden, { CAPRI_S: ps1('guardian-quitar.ps1'), CAPRI_A: a, CAPRI_B: b });
      let l = null; try { l = JSON.parse(fs.readFileSync(b, 'utf8').replace(/^\uFEFF/, '')); } catch {}
      fs.rm(t, { recursive: true, force: true }, () => {});
      if (admin && r.code === 5) return { why: 'uac', res };   // dijiste que no: no se sigue con lo demás
      for (const p of ps) res.push((Array.isArray(l) ? l : [l]).find((x) => x && x.n === p.n) || { n: p.n, ok: false, error: 'Windows no contestó' });
    }
    return { res };
  });
  const uno = (fn) => async (...a) => { if (ocupado) return { ok: false, why: 'ocupado' }; ocupado = true; try { return await fn(...a); } catch (e) { return { ok: false, why: 'error', msg: e.message }; } finally { ocupado = false; } };
  const nueva = (c, extra) => { const it = { id: Date.now().toString(36) + M.id(c.id).slice(0, 4), ts: Date.now(), nombre: c.nombre, razones: c.razones, ...extra }; g.cuarentena.unshift(it); guarda(); return it; };
  const pregunta = (titulo, texto, detalle, si) => confirmar({ titulo, texto, detalle, botones: [si, 'No'] }).then((r) => r === 0);

  const quitar = uno(async (id) => {
    const cp = pc?.casos.find((c) => c.id === id), ca = cel?.casos.find((c) => c.id === id), c = cp || ca;
    if (!c) return { ok: false, why: 'no-encontre' };
    if (!c.quitable) return { ok: false, why: 'a-mano', como: c.como };
    const carpeta = path.join(Q, Date.now().toString(36) + '-' + M.id(id).slice(0, 6));
    if (ca) {
      const si = await pregunta('Capri · Guardián', `¿Quitar «${c.paquete}» de ${cel.modelo}?`, c.razones.map((r) => '• ' + r).join('\n') + '\n\n' + (c.sistema ? 'Viene de fábrica: se apaga para tu usuario, no se borra del sistema.' : 'Se guarda copia de la app, pero los datos que tenía adentro se pierden.') +
        (c.espia || (c.acc.length && c.admins.length) ? '\n\nOJO: si crees que alguien cercano te la puso para vigilarte, al quitarla se puede dar cuenta. Si eso te pone en riesgo, busca ayuda y guarda pruebas antes.' : ''), 'Quitar');
      if (!si) return { ok: false, why: 'dijiste-no' };
      const r = await android.quitar(cel.serie, c, carpeta);
      if (r.ok) { nueva(c, { tipo: 'android', serie: cel.serie, modelo: cel.modelo, paquete: c.paquete, sistema: c.sistema, apks: r.apks, apagada: r.apagada }); g.malas.push({ paquete: c.paquete, n: c.nombre }); g.malas = g.malas.slice(-200); guarda(); }
      return { ...r, nombre: c.nombre, razones: c.razones };
    }
    const win = carpeta.replace(/\//g, '\\');
    const pasos = M.plan(c, win); if (!pasos.length) return { ok: false, why: 'a-mano', como: c.como };
    const si = await pregunta('Capri · Guardián', `¿Arrancar «${c.nombre}» de raíz?`, 'Por qué:\n' + c.razones.map((r) => '• ' + r).join('\n') + '\n\nQué se quita:\n' + pasos.slice(0, 18).map((p) => '• ' + p.t).join('\n') + (pasos.length > 18 ? `\n• y ${pasos.length - 18} más` : '') +
      (c.programa ? `\n\nTambién está instalado como «${c.programa}»: desinstálalo primero desde Configuración si puedes.` : '') + '\n\nTodo se guarda en cuarentena y se puede devolver' + (pasos.some((p) => p.hacer === 'wmi') ? ' (menos el disparador WMI).' : '.'), 'Arrancar de raíz');
    if (!si) return { ok: false, why: 'dijiste-no' };
    const { res, why } = await ejecuta(pasos);
    const bien = res.filter((r) => r.ok), mal = pasos.filter((p) => !bien.some((r) => r.n === p.n));
    if (bien.length) { nueva(c, { tipo: 'pc', pasos, res }); g.malas.push(...M.huella(c)); g.malas = g.malas.slice(-200); guarda(); }
    // de raíz = volver a mirar y comprobar que ya no está
    const rev = why ? null : await revisarPC();
    const queda = !!rev?.ok && rev.casos.some((x) => x.id === id || (c.familia && x.familia === c.familia));
    return { ok: !why && !mal.length && !queda, why: why || (mal.length ? 'parcial' : queda ? 'sigue' : ''), nombre: c.nombre, razones: c.razones, hecho: bien.map((r) => pasos.find((p) => p.n === r.n).t), falto: mal.map((p) => p.t + ': ' + (res.find((r) => r.n === p.n)?.error || 'no se hizo')) };
  });
  const devolver = uno(async (id) => {
    const it = g.cuarentena.find((x) => x.id === id); if (!it) return { ok: false, why: 'no-encontre' };
    if (!await pregunta('Capri · Guardián', `¿Devolver «${it.nombre}»?`, 'Regresa a donde estaba, tal como la encontré:\n' + (it.razones || []).map((r) => '• ' + r).join('\n'), 'Devolver')) return { ok: false, why: 'dijiste-no' };
    let r;
    if (it.tipo === 'android') r = await android.volver(it.serie, it);
    else {
      const pasos = M.planVolver(it.pasos, it.res); const e = await ejecuta(pasos); const mal = pasos.filter((p) => !e.res.some((x) => x.n === p.n && x.ok));
      r = { ok: !e.why && !mal.length, why: e.why || (mal.length ? 'parcial' : ''), falto: mal.map((p) => p.t) };
    }
    if (r.ok) { g.cuarentena = g.cuarentena.filter((x) => x.id !== id); g.malas = g.malas.filter((m) => m.n !== it.nombre); guarda(); }
    return { ...r, nombre: it.nombre };
  });
  const ESC = { rapido: ['Análisis rápido de Defender', 'Tarda unos minutos y puedes seguir usando la PC.'], completo: ['Análisis completo de Defender', 'Revisa todo el disco: puede tardar horas. Puedes seguir usando la PC.'],
    offline: ['Análisis sin conexión de Defender', '¡LA PC SE REINICIA EN CUANTO ACEPTES! Guarda tu trabajo antes. Revisa antes de que Windows arranque, y así encuentra lo que se esconde. Tarda unos 15 minutos.'], actualizar: ['Actualizar las firmas de Defender', ''],
    pua: ['Prender el bloqueo de adware de Defender', 'Bloquea programas potencialmente no deseados.'], limpiar: ['Que Defender quite las amenazas que encontró', 'Usa la limpieza del propio Defender. Lo que quita Defender lo guarda Defender, no la cuarentena de Capri.'] };
  const defender = uno(async (modo) => {
    if (!Object.prototype.hasOwnProperty.call(ESC, modo)) return { ok: false, why: 'nada' };
    if (!await pregunta('Capri · Guardián', '¿' + ESC[modo][0] + '?', ESC[modo][1], 'Sí')) return { ok: false, why: 'dijiste-no' };
    const e = await ejecuta([modo === 'pua' || modo === 'limpiar' ? { n: 0, hacer: modo, admin: true } : { n: 0, hacer: 'escaneo', modo, admin: true }]);
    const r = e.res[0]; if (r?.ok) await revisarPC();
    return { ok: !!r?.ok, why: e.why || (r?.ok ? '' : 'error'), msg: r?.error, que: ESC[modo][0], casos: pc?.casos };
  });
  return {
    estado: () => ({ pc: publicoPC(), cel, adb: android.hay(), confiadas: g.confiadas.length, cuarentena: g.cuarentena.map(({ id, ts, nombre, razones, tipo, modelo }) => ({ id, ts, nombre, razones, tipo, modelo })) }),
    revisarPC, quitar, devolver, defender,
    confiar: (id) => { const c = [...(pc?.casos || []), ...(cel?.casos || [])].find((x) => x.id === id); if (!c) return false; if (!g.confiadas.includes(id)) g.confiadas.push(id); guarda();
      if (pc) pc.casos = pc.casos.filter((x) => x.id !== id); if (cel) cel.casos = cel.casos.filter((x) => x.id !== id); return true; },
    olvidarConfiadas: () => { g.confiadas = []; guarda(); return true; },
    celulares: () => android.celulares(),
    revisarCelular: async (serie) => { const r = await android.revisar(serie ? String(serie) : '', { confiadas: g.confiadas, malas: g.malas }); if (r.ok) cel = { ts: Date.now(), ...r }; return r; },
    instalarAdb: uno(async () => { if (!await pregunta('Capri · Guardián', '¿Bajar la herramienta oficial de Google para Android?', 'Es «platform-tools» (adb), de dl.google.com. Se queda en la carpeta de Capri. Al bajarla aceptas los términos del SDK de Android:\nhttps://developer.android.com/studio/terms', 'Bajar')) return { ok: false, why: 'dijiste-no' }; return android.instalar(); }),
    ajustes: (que) => { const u = { programas: 'ms-settings:appsfeatures', seguridad: 'windowsdefender:' }[que]; if (u) abrir(u); return !!u; },
    cerrar: () => android.cerrar(),
  };
}
module.exports = { crearGuardian };
