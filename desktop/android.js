// Android por cable para el Guardián de Capri: usa adb, la herramienta oficial de Google. Solo funciona si en el
// celular prendiste «Depuración por USB» y aceptaste esta PC. Revisar solo lee; quitar pide permiso en ventana de Windows.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const M = (() => { try { return require('./web/guardian-motor.js'); } catch { return require('../guardian-motor.js'); } })();
const ZIP = 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip';
const IOC = 'https://raw.githubusercontent.com/AssoEchap/stalkerware-indicators/master/ioc.yaml';   // CC-BY, Echap

function crearAndroid({ dir, psx, adb: fijo }) {
  const casa = path.join(dir, 'platform-tools'), exe = process.platform === 'win32' ? 'adb.exe' : 'adb';
  const donde = () => {
    if (fijo) return fijo;
    const l = [path.join(casa, exe), path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk', 'platform-tools', exe),
      ...String(process.env.PATH || '').split(path.delimiter).filter((d) => path.isAbsolute(d)).map((d) => path.join(d, exe))];
    return l.find((p) => path.isAbsolute(p) && fs.existsSync(p)) || '';
  };
  let usado = false;
  const corre = (args, ms = 25000) => new Promise((res) => {
    const a = donde(); if (!a) return res({ ok: false, out: '', err: 'sin-adb' });
    usado = true;
    execFile(a, args, { windowsHide: true, timeout: ms, maxBuffer: 24 * 1024 * 1024 }, (e, out, err) => res({ ok: !e, out: String(out || ''), err: String(err || (e && e.message) || '').trim() }));
  });
  // el celular vuelve a partir la orden con su propia consola: por eso aquí solo entran textos fijos o paquetes ya comprobados
  const sh = (s, orden, ms) => corre(['-s', s, 'shell', orden], ms);
  async function instalar() {
    if (process.platform !== 'win32') return { ok: false, why: 'no-windows' };
    fs.mkdirSync(dir, { recursive: true });
    const z = path.join(dir, 'platform-tools.zip');
    try {
      const r = await fetch(ZIP, { signal: AbortSignal.timeout(180000) });
      if (!r.ok) return { ok: false, why: 'red', msg: 'HTTP ' + r.status };
      fs.writeFileSync(z, Buffer.from(await r.arrayBuffer()));
    } catch (e) { return { ok: false, why: 'red', msg: e.message }; }
    const r = await psx('$ErrorActionPreference="Stop"; Expand-Archive -LiteralPath $env:CAPRI_Z -DestinationPath $env:CAPRI_D -Force', { CAPRI_Z: z, CAPRI_D: dir });
    try { fs.unlinkSync(z); } catch {}
    return donde() ? { ok: true } : { ok: false, why: 'descomprimir', msg: r.out };
  }
  async function celulares() {
    const r = await corre(['devices', '-l'], 15000);
    if (!r.ok) return { ok: false, why: r.err === 'sin-adb' ? 'sin-adb' : 'adb', msg: r.err };
    const l = r.out.split(/\r?\n/).map((x) => x.match(/^(\S+)\s+(device|unauthorized|offline|no permissions)\b(.*)$/)).filter(Boolean)
      .map((m) => ({ serie: m[1], estado: m[2], modelo: ((m[3].match(/model:(\S+)/) || [])[1] || '').replace(/_/g, ' ') }))
      .filter((x) => /^[\w.:-]+$/.test(x.serie) && !x.serie.startsWith('-') && !/^emulator-/.test(x.serie));
    return { ok: true, lista: l };
  }
  let ioc = null;
  async function espias() {   // se guarda y se renueva cada semana; sin internet sirve la última
    const f = path.join(dir, 'apps-espia.json');
    let g = null; try { g = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
    if (g && Date.now() - g.ts < 7 * 864e5) return (ioc = g);
    try {
      const r = await fetch(IOC, { signal: AbortSignal.timeout(15000) });
      const m = r.ok ? M.parseIoc(await r.text()) : {};
      if (Object.keys(m).length > 50) { g = { ts: Date.now(), m }; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, JSON.stringify(g)); }
    } catch {}
    return (ioc = g || { ts: 0, m: {} });
  }
  async function revisar(serie, op = {}) {
    const c = await celulares(); if (!c.ok) return c;
    const d = c.lista.find((x) => x.serie === serie) || (serie ? null : c.lista[0]);
    if (!d) return { ok: false, why: 'sin-celular' };
    if (d.estado !== 'device') return { ok: false, why: d.estado === 'unauthorized' ? 'sin-permiso' : 'sin-conexion' };
    const Q = { terceros: 'pm list packages -3 -i', sistema: 'pm list packages -s', apagados: 'pm list packages -d',
      lanzador: 'cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER',
      accesibilidad: 'settings get secure enabled_accessibility_services', notificaciones: 'settings get secure enabled_notification_listeners',
      admins: 'dumpsys device_policy', encima: 'cmd appops query-op SYSTEM_ALERT_WINDOW allow', instala: 'cmd appops query-op REQUEST_INSTALL_PACKAGES allow',
      teclado: 'settings get secure default_input_method', proxy: 'settings get global http_proxy', dns: 'settings get global private_dns_specifier',
      protect: 'settings get global package_verifier_user_consent', parche: 'getprop ro.build.version.security_patch', version: 'getprop ro.build.version.release', modelo: 'getprop ro.product.model' };
    const x = {}, sinVer = [];
    for (const [k, o] of Object.entries(Q)) { const r = await sh(d.serie, o); x[k] = r.ok ? r.out : ''; if (!r.ok) sinVer.push(k); }
    if (!M.parsePaquetes(x.terceros).size && !M.parsePaquetes(x.sistema).size) return { ok: false, why: 'sin-lista' };
    // si el lanzador casi no trajo nada, esa versión de Android no lo contesta: mejor no acusar a todas de «sin ícono»
    if (M.parseComponentes(x.lanzador).length < 5) { x.lanzador = ''; if (!sinVer.includes('lanzador')) sinVer.push('lanzador'); }
    const e = await espias();
    return { ok: true, serie: d.serie, modelo: x.modelo.trim() || d.modelo, android: x.version.trim(), apps: M.parsePaquetes(x.terceros).size,
      casos: M.analizaAndroid(x, { ...op, ioc: e.m }), sinVer, espias: Object.keys(e.m).length };
  }
  // de raíz: respaldo del APK → quitarle los permisos con los que se defiende → cerrarla → desinstalarla → comprobar
  async function quitar(serie, caso, carpeta) {
    const p = caso.paquete, hecho = [];
    if (!M.paqueteOk(p) || !/^[\w.:-]+$/.test(serie) || serie.startsWith('-')) return { ok: false, why: 'nombre' };
    const apks = [];
    if (!caso.sistema) {
      const r = await sh(serie, 'pm path ' + p);
      fs.mkdirSync(carpeta, { recursive: true });
      for (const l of r.out.split(/\r?\n/)) { const m = l.match(/^package:(\/data\/app\/[\w./=~+-]+\.apk)$/); if (!m || m[1].includes('..')) continue;
        const a = path.join(carpeta, apks.length + '-' + path.posix.basename(m[1]) + '.cuarentena'); if ((await corre(['-s', serie, 'pull', m[1], a], 180000)).ok) apks.push(a); }
      hecho.push(apks.length ? 'copia del APK en cuarentena' : 'no pude copiar su APK');
    }
    const comp = (c) => /^[\w.]+\/[\w.$]+$/.test(c) && c.startsWith(p + '/');
    if (caso.acc?.length) {
      const antes = (await sh(serie, 'settings get secure enabled_accessibility_services')).out.trim();
      const queda = antes.split(':').filter((c) => c && c !== 'null' && !c.startsWith(p + '/'));
      if (queda.every((c) => /^[\w.]+\/[\w.$]+$/.test(c))) { const r = await sh(serie, queda.length ? "settings put secure enabled_accessibility_services '" + queda.join(':') + "'" : 'settings delete secure enabled_accessibility_services'); if (r.ok) hecho.push('sin accesibilidad'); }
    }
    for (const c of (caso.admins || []).filter(comp)) { const r = await sh(serie, "dpm remove-active-admin --user 0 '" + c + "'"); if (r.ok && /success/i.test(r.out)) hecho.push('ya no es administradora'); }
    await sh(serie, 'cmd appops set ' + p + ' SYSTEM_ALERT_WINDOW deny');
    await sh(serie, 'am force-stop ' + p);
    let r = await sh(serie, 'pm uninstall --user 0 ' + p, 60000), fin = 'desinstalada';
    const esta = async () => M.parsePaquetes((await sh(serie, 'pm list packages')).out).has(p);
    if (await esta()) {
      // Android no deja quitar administradoras por cable: se apaga y se te abre la pantalla donde se desmarca
      const q = await sh(serie, 'pm disable-user --user 0 ' + p);
      if (/disabled/i.test(q.out)) fin = 'apagada (no se dejó desinstalar)';
      else { await sh(serie, "am start -a android.settings.SECURITY_SETTINGS"); return { ok: false, why: caso.admins?.length ? 'admin' : 'no-dejo', msg: (r.out + ' ' + r.err).trim().slice(0, 300), hecho, apks }; }
    }
    hecho.push(fin);
    return { ok: true, hecho, apks, apagada: fin !== 'desinstalada' };
  }
  async function volver(serie, item) {
    const p = item.paquete; if (!M.paqueteOk(p) || !/^[\w.:-]+$/.test(serie)) return { ok: false, why: 'nombre' };
    let r;
    if (item.apagada) r = await sh(serie, 'pm enable --user 0 ' + p);
    else if (item.sistema) r = await sh(serie, 'cmd package install-existing --user 0 ' + p);
    else {
      const tmp = item.apks.filter((a) => fs.existsSync(a)).map((a) => { const b = a.replace(/\.cuarentena$/, ''); fs.copyFileSync(a, b); return b; });
      if (!tmp.length) return { ok: false, why: 'sin-copia' };
      r = await corre(['-s', serie, tmp.length > 1 ? 'install-multiple' : 'install', ...tmp], 180000);
      for (const b of tmp) try { fs.unlinkSync(b); } catch {}
    }
    return { ok: r.ok, msg: (r.out + ' ' + r.err).trim().slice(0, 300) };
  }
  // el servidor de adb se queda abierto; al salir se cierra solo si es el que bajó Capri
  const cerrar = () => { if (usado && donde().startsWith(casa)) try { execFile(donde(), ['kill-server'], { windowsHide: true }, () => {}); } catch {} };
  return { hay: () => !!donde(), instalar, celulares, revisar, quitar, volver, cerrar, espias };
}
module.exports = { crearAndroid };
