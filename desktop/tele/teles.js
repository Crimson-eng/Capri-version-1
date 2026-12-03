// Capri en la tele (2.32): las teles de tu red.
//  · buscar()            encuentra Chromecast / Google TV, LG webOS, Samsung Tizen, Roku y teles DLNA
//  · mostrar(id)         pone la cara de Capri en esa tele (Chromecast: página en vivo · LG/Samsung: su navegador · DLNA: foto que se actualiza)
//  · control(id, acción) volumen, canales, flechas, apps, apagar, mensajes en pantalla
//  · servidor LAN        http://<tu PC>:47825/tele/<código>/ — la pantalla de Capri para cualquier tele con navegador
// No depende de Electron: main.js le pasa cómo guardar, cómo avisar y cómo tomar la foto de la cara.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const R = require('./red');

const PUERTO_LAN = 47825;
const LG_PAIRING = require('./lg-pairing.json');

// apps conocidas por marca (si la tele da su lista, se busca por nombre primero)
const APPS = {
  youtube: { cast: '233637DE', lg: 'youtube.leanback.v4', samsung: '111299001912', roku: '837', nombre: 'YouTube' },
  netflix: { cast: 'CA5E8412', lg: 'netflix', samsung: '3201907018807', roku: '12', nombre: 'Netflix' },
  prime: { lg: 'amazon', samsung: '3201910019365', roku: '13', nombre: 'Prime Video' },
  disney: { lg: 'com.disney.disneyplus-prod', samsung: '3201901017640', roku: '291097', nombre: 'Disney+' },
  spotify: { cast: 'CC32E753', lg: 'spotify-beehive', samsung: '3201606009684', roku: '22297', nombre: 'Spotify' },
  max: { nombre: 'Max' }, plex: { roku: '13535', lg: 'cdp-30', nombre: 'Plex' }, twitch: { nombre: 'Twitch' }, crunchyroll: { nombre: 'Crunchyroll' },
  vix: { nombre: 'ViX' }, apple: { nombre: 'Apple TV' }, navegador: { lg: 'com.webos.app.browser', samsung: 'org.tizen.browser', nombre: 'Navegador' },
};
const ROKU = { 'vol+': 'VolumeUp', 'vol-': 'VolumeDown', mute: 'VolumeMute', 'canal+': 'ChannelUp', 'canal-': 'ChannelDown', apagar: 'PowerOff', encender: 'PowerOn',
  arriba: 'Up', abajo: 'Down', izq: 'Left', der: 'Right', ok: 'Select', atras: 'Back', inicio: 'Home', play: 'Play', pausa: 'Play' };
const SAMS = { 'vol+': 'KEY_VOLUP', 'vol-': 'KEY_VOLDOWN', mute: 'KEY_MUTE', 'canal+': 'KEY_CHUP', 'canal-': 'KEY_CHDOWN', apagar: 'KEY_POWER',
  arriba: 'KEY_UP', abajo: 'KEY_DOWN', izq: 'KEY_LEFT', der: 'KEY_RIGHT', ok: 'KEY_ENTER', atras: 'KEY_RETURN', inicio: 'KEY_HOME', play: 'KEY_PLAY', pausa: 'KEY_PAUSE' };
const LGB = { arriba: 'UP', abajo: 'DOWN', izq: 'LEFT', der: 'RIGHT', ok: 'ENTER', atras: 'BACK', inicio: 'HOME' };
const LGS = { 'vol+': 'ssap://audio/volumeUp', 'vol-': 'ssap://audio/volumeDown', 'canal+': 'ssap://tv/channelUp', 'canal-': 'ssap://tv/channelDown',
  apagar: 'ssap://system/turnOff', play: 'ssap://media.controls/play', pausa: 'ssap://media.controls/pause' };
const ACCIONES = ['encender', 'apagar', 'vol+', 'vol-', 'mute', 'volumen', 'canal+', 'canal-', 'canal', 'arriba', 'abajo', 'izq', 'der', 'ok', 'atras', 'inicio', 'play', 'pausa', 'app', 'mensaje', 'abrir', 'detener'];
const MARCAS = { cast: 'Chromecast / Google TV', lg: 'LG webOS', samsung: 'Samsung', roku: 'Roku', dlna: 'DLNA' };

function crearTeles({ cargar, guardar, aviso = () => {}, foto = null, webRoot, log = console.log }) {
  let cfg = Object.assign({ manuales: {}, samsung: {}, lg: {}, codigo: '' }, cargar() || {});
  if (!cfg.codigo) { cfg.codigo = crypto.randomBytes(9).toString('base64url'); guardar(cfg); }
  const teles = new Map();   // ip → aparato
  const cx = {};             // conexiones vivas: 'lg:ip', 'samsung:ip', 'cast:ip'
  const mostrando = new Map(); // ip → { como, timer }
  let estado = null, servidor = null, clientes = new Set(), versionFoto = 0;

  const guarda = () => guardar(cfg);
  const aparato = (ip) => { if (!teles.has(ip)) teles.set(ip, { id: ip, ip, nombre: '', marca: '', modelo: '', tipos: [], visto: Date.now() }); return teles.get(ip); };
  const pon = (d, tipo, extra) => { if (!d.tipos.includes(tipo)) d.tipos.push(tipo); if (extra) d[tipo] = { ...(d[tipo] || {}), ...extra }; d.visto = Date.now(); };
  const nombre = (d, n) => { if (n && (!d.nombre || /^(DMR|MediaRenderer|\[TV\])/i.test(d.nombre))) d.nombre = String(n).replace(/^\[TV\]\s*/, '').slice(0, 60); };

  // ---------------- buscar ----------------
  async function describir(loc) {
    try {
      const r = await R.pedir(loc, { timeout: 2500 }); if (r.status !== 200) return null;
      const x = r.text, base = R.xmlTag(x, 'URLBase') || new URL(loc).origin;
      const servicios = []; const re = /<service>([\s\S]*?)<\/service>/gi; let m;
      while ((m = re.exec(x))) servicios.push({ tipo: R.xmlTag(m[1], 'serviceType'), control: new URL(R.xmlTag(m[1], 'controlURL') || '/', base.endsWith('/') ? base : base + '/').href });
      return { nombre: R.xmlTag(x, 'friendlyName'), marca: R.xmlTag(x, 'manufacturer'), modelo: R.xmlTag(x, 'modelName') || R.xmlTag(x, 'modelNumber'), tipo: R.xmlTag(x, 'deviceType'), servicios };
    } catch { return null; }
  }
  async function probarSamsung(d) {
    try { const r = await R.pedir(`http://${d.ip}:8001/api/v2/`, { timeout: 2000 }); const j = JSON.parse(r.text);
      if (j && j.device) { pon(d, 'samsung'); d.marca = 'Samsung'; nombre(d, j.device.name || j.name); d.modelo = d.modelo || j.device.modelName || ''; return true; } } catch {}
    return false;
  }
  async function probarRoku(d) {
    try { const r = await R.pedir(`http://${d.ip}:8060/query/device-info`, { timeout: 2000 }); if (r.status !== 200 || !/device-info/.test(r.text)) return false;
      pon(d, 'roku'); d.marca = d.marca || R.xmlTag(r.text, 'vendor-name') || 'Roku';
      nombre(d, R.xmlTag(r.text, 'user-device-name') || R.xmlTag(r.text, 'friendly-device-name') || R.xmlTag(r.text, 'default-device-name'));
      d.modelo = d.modelo || R.xmlTag(r.text, 'model-name'); d.roku = { ...(d.roku || {}), tv: R.xmlTag(r.text, 'is-tv') === 'true' }; return true; } catch { return false; }
  }
  async function probarLG(d) {
    if (await R.puertoAbierto(d.ip, 3001) || await R.puertoAbierto(d.ip, 3000)) { pon(d, 'lg'); d.marca = 'LG'; return true; }
    return false;
  }
  async function probarCast(d) {
    if (!(await R.puertoAbierto(d.ip, 8009))) return false;
    pon(d, 'cast', { puerto: 8009 });
    try { const r = await R.pedir(`http://${d.ip}:8008/setup/eureka_info?params=name,device_info`, { timeout: 2000 }); const j = JSON.parse(r.text);
      nombre(d, j.name); d.modelo = d.modelo || j.device_info?.model_name || ''; d.marca = d.marca || j.device_info?.manufacturer || ''; } catch {}
    return true;
  }

  async function buscar() {
    const [ups, casts] = await Promise.all([R.ssdp(3200), R.mdns('_googlecast._tcp.local', 2600)]);
    for (const c of casts) { const d = aparato(c.ip); pon(d, 'cast', { puerto: c.puerto }); nombre(d, c.nombre); d.modelo = d.modelo || c.modelo; }
    const locs = new Map();
    for (const u of ups) {
      const d = aparato(u.ip), st = (u.st + ' ' + u.usn).toLowerCase(), srv = u.server.toLowerCase();
      if (st.includes('roku:ecp') || /roku/.test(srv)) pon(d, 'roku');
      if (st.includes('webos-second-screen') || /webos/.test(srv)) { pon(d, 'lg'); d.marca = 'LG'; }
      if (st.includes('samsung.com:device:remotecontrolreceiver')) d._samsung = true;
      if (u.location && !locs.has(u.location)) locs.set(u.location, d);
    }
    await Promise.all([...locs].slice(0, 40).map(async ([loc, d]) => {
      const x = await describir(loc); if (!x) return;
      nombre(d, x.nombre); if (!d.marca && x.marca) d.marca = x.marca.replace(/ Electronics.*| Corporation.*|, ?Inc\.?/i, '').trim(); if (!d.modelo) d.modelo = x.modelo;
      const av = x.servicios.find((s) => /AVTransport:1/.test(s.tipo)), rc = x.servicios.find((s) => /RenderingControl:1/.test(s.tipo));
      if (av || rc) pon(d, 'dlna', { ...(av ? { av: av.control } : {}), ...(rc ? { rc: rc.control } : {}) });
      if (/samsung/i.test(x.marca)) d._samsung = true;
      if (/^LG/i.test(x.marca) && /TV|webOS/i.test(x.nombre + x.modelo)) d._lg = true;
    }));
    await Promise.all([...teles.values()].map(async (d) => {
      if (d._samsung && !d.tipos.includes('samsung')) await probarSamsung(d);
      if (d._lg && !d.tipos.includes('lg')) await probarLG(d);
      if (d.tipos.includes('roku')) await probarRoku(d);
    }));
    for (const ip of Object.keys(cfg.manuales)) if (!teles.has(ip)) await agregar(ip, true).catch(() => {});
    return lista();
  }
  async function agregar(ip, callado) {
    ip = String(ip || '').trim();
    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) throw new Error('Escribe la IP de la tele, por ejemplo 192.168.1.50 (en la tele: Configuración → Red → Estado).');
    const d = aparato(ip);
    await Promise.all([probarRoku(d), probarSamsung(d), probarCast(d)]);
    if (!d.tipos.includes('samsung') && !d.tipos.includes('roku')) await probarLG(d);
    if (!d.tipos.length) { teles.delete(ip); if (!callado) throw new Error('En ' + ip + ' no encontré una tele que yo sepa manejar (Chromecast, LG, Samsung o Roku). ¿Está prendida y en el mismo Wi-Fi?'); return null; }
    nombre(d, (MARCAS[d.tipos[0]] || 'Tele') + ' ' + ip);
    cfg.manuales[ip] = { tipos: d.tipos }; guarda();
    return ficha(d);
  }
  function olvidar(id) { delete cfg.manuales[id]; delete cfg.samsung[id]; delete cfg.lg[id]; guarda(); detener(id).catch(() => {}); teles.delete(id); return true; }

  function puede(d) {
    const t = d.tipos, c = new Set();
    if (t.includes('roku')) ['encender', 'apagar', 'vol+', 'vol-', 'mute', 'canal+', 'canal-', 'arriba', 'abajo', 'izq', 'der', 'ok', 'atras', 'inicio', 'play', 'pausa', 'app'].forEach((a) => c.add(a));
    if (d.roku?.tv) c.add('canal');
    if (t.includes('samsung')) ['apagar', 'vol+', 'vol-', 'mute', 'canal+', 'canal-', 'canal', 'arriba', 'abajo', 'izq', 'der', 'ok', 'atras', 'inicio', 'play', 'pausa', 'app', 'abrir'].forEach((a) => c.add(a));
    if (t.includes('lg')) ['apagar', 'vol+', 'vol-', 'mute', 'volumen', 'canal+', 'canal-', 'canal', 'arriba', 'abajo', 'izq', 'der', 'ok', 'atras', 'inicio', 'play', 'pausa', 'app', 'mensaje', 'abrir'].forEach((a) => c.add(a));
    if (t.includes('cast')) ['vol+', 'vol-', 'mute', 'volumen', 'app', 'detener'].forEach((a) => c.add(a));
    if (d.dlna?.rc) ['vol+', 'vol-', 'mute', 'volumen'].forEach((a) => c.add(a));
    return [...c];
  }
  const mostrable = (d) => d.tipos.some((t) => t === 'cast' || t === 'lg' || t === 'samsung' || (t === 'dlna' && d.dlna?.av));
  function ficha(d) {
    return { id: d.id, ip: d.ip, nombre: d.nombre || d.ip, marca: d.marca || '', modelo: d.modelo || '', tipos: d.tipos.slice(), que: d.tipos.map((t) => MARCAS[t]).join(' · '),
      control: puede(d), mostrar: mostrable(d), mostrando: mostrando.has(d.id) ? mostrando.get(d.id).como : '', manual: !!cfg.manuales[d.id] };
  }
  const lista = () => [...teles.values()].filter((d) => d.tipos.length).map(ficha).sort((a, b) => b.control.length - a.control.length);
  function tele(id) { const d = teles.get(id); if (!d) throw new Error('Ya no veo esa tele. Dale «Buscar» otra vez.'); return d; }

  // ---------------- LG webOS ----------------
  async function lg(d) {
    const k = 'lg:' + d.ip; if (cx[k]?.s.abierto()) return cx[k];
    let s, ult;
    for (const u of [`wss://${d.ip}:3001/`, `ws://${d.ip}:3000/`]) {
      s = R.ws(u); try { await new Promise((ok, no) => { s.once('open', ok); s.once('error', no); s.once('close', () => no(new Error('cerró'))); }); break; } catch (e) { ult = e; s = null; }
    }
    if (!s) throw new Error('No pude conectarme con la LG (' + (ult?.message || 'sin respuesta') + '). Revisa que esté prendida y que «LG Connect Apps» / «Control móvil» esté activado.');
    s.on('error', () => {});
    let n = 0; const c = { s, req: null, boton: null };
    c.req = async (uri, payload) => { const id = 'c' + (++n); s.send(JSON.stringify({ type: 'request', id, uri, payload })); const r = await R.esperar(s, (j) => j.id === id, 8000);
      if (r.type === 'error') throw new Error(r.error || 'la tele dijo que no'); return r.payload || {}; };
    const registra = async (pairing) => {
      const p = JSON.parse(JSON.stringify(pairing)); if (cfg.lg[d.ip]) p['client-key'] = cfg.lg[d.ip];
      s.send(JSON.stringify({ type: 'register', id: 'reg0', payload: p }));
      const onP = (m) => { try { const j = JSON.parse(m); if (j.id === 'reg0' && j.payload?.pairingType === 'PROMPT') aviso('📺 Acepta a Capri en tu tele LG (sale un aviso en la pantalla).'); } catch {} };
      s.on('message', onP);
      try { return await R.esperar(s, (j) => j.id === 'reg0' && (j.type === 'registered' || j.type === 'error'), 60000, 'No aceptaste a Capri en la tele a tiempo.'); } finally { s.off('message', onP); }
    };
    let r = await registra(LG_PAIRING);
    if (r.type === 'error' && /blacklisted|certificate/i.test(r.error || '')) { const u = JSON.parse(JSON.stringify(LG_PAIRING)); delete u.manifest.signed; u.manifest.appVersion = '1.0'; r = await registra(u); }
    if (r.type !== 'registered') { s.close(); throw new Error('La LG no dejó entrar a Capri (' + (r.error || 'rechazado') + ').'); }
    if (r.payload?.['client-key'] && r.payload['client-key'] !== cfg.lg[d.ip]) { cfg.lg[d.ip] = r.payload['client-key']; guarda(); }
    c.boton = async (nombreB) => {
      if (!c.ptr?.abierto()) { const p = await c.req('ssap://com.webos.service.networkinput/getPointerInputSocket'); c.ptr = R.ws(p.socketPath);
        c.ptr.on('error', () => {}); await new Promise((ok, no) => { c.ptr.once('open', ok); c.ptr.once('error', no); }); }
      c.ptr.send(`type:button\nname:${nombreB}\n\n`);
    };
    cx[k] = c; s.on('close', () => { if (cx[k] === c) delete cx[k]; try { c.ptr?.close(); } catch {} });
    return c;
  }
  async function lgApp(c, app) {
    const a = APPS[app]; let id = a?.lg;
    try { const l = await c.req('ssap://com.webos.applicationManager/listLaunchPoints'); const q = String(a?.nombre || app).toLowerCase();
      const f = (l.launchPoints || []).find((x) => String(x.title || '').toLowerCase() === q) || (l.launchPoints || []).find((x) => String(x.title || '').toLowerCase().includes(q));
      if (f) id = f.id; } catch {}
    if (!id) throw new Error('No encontré «' + app + '» en tu LG.');
    await c.req('ssap://system.launcher/launch', { id });
  }

  // ---------------- Samsung Tizen ----------------
  async function samsung(d) {
    const k = 'samsung:' + d.ip; if (cx[k]?.s.abierto()) return cx[k];
    const nom = Buffer.from('Capri').toString('base64');
    let s = null, ult;
    for (const u of [`wss://${d.ip}:8002/api/v2/channels/samsung.remote.control?name=${nom}${cfg.samsung[d.ip] ? '&token=' + cfg.samsung[d.ip] : ''}`,
      `ws://${d.ip}:8001/api/v2/channels/samsung.remote.control?name=${nom}`]) {
      const t = R.ws(u); t.on('error', () => {});
      const av = setTimeout(() => aviso('📺 Si tu Samsung pregunta, dale «Permitir» a Capri.'), 2500);
      try { const r = await R.esperar(t, (j) => /^ms\.channel\.(connect|unauthorized|timeOut)$/.test(j.event), 40000, 'No aceptaste a Capri en la tele a tiempo.');
        clearTimeout(av);
        if (r.event !== 'ms.channel.connect') { t.close(); throw new Error('La Samsung no dejó entrar a Capri. En la tele: Configuración → General → Administrador de dispositivos externos → Administrador de conexión de dispositivos: permite a «Capri».'); }
        if (r.data?.token && r.data.token !== cfg.samsung[d.ip]) { cfg.samsung[d.ip] = r.data.token; guarda(); }
        s = t; break; }
      catch (e) { clearTimeout(av); ult = e; try { t.close(); } catch {} if (/no dejó|a tiempo/.test(e.message)) throw e; }
    }
    if (!s) throw new Error('No pude conectarme con la Samsung (' + (ult?.message || 'sin respuesta') + ').');
    const c = { s, tecla: (key) => s.send(JSON.stringify({ method: 'ms.remote.control', params: { Cmd: 'Click', DataOfCmd: key, Option: 'false', TypeOfRemote: 'SendRemoteKey' } })),
      lanza: (appId, tipo = 'DEEP_LINK', meta) => s.send(JSON.stringify({ method: 'ms.channel.emit', params: { event: 'ed.apps.launch', to: 'host', data: { appId, action_type: tipo, ...(meta ? { metaTag: meta } : {}) } } })) };
    cx[k] = c; s.on('close', () => { if (cx[k] === c) delete cx[k]; });
    return c;
  }
  async function samsungApp(d, app) {
    const id = APPS[app]?.samsung; if (!id) throw new Error('No sé abrir «' + app + '» en Samsung todavía.');
    try { const r = await R.pedir(`http://${d.ip}:8001/api/v2/applications/${id}`, { method: 'POST', timeout: 4000 }); if (r.status < 300) return; } catch {}
    (await samsung(d)).lanza(id, id.includes('.') ? 'NATIVE_LAUNCH' : 'DEEP_LINK');
  }

  // ---------------- Roku ----------------
  const roku = (d, ruta) => R.pedir(`http://${d.ip}:8060${ruta}`, { method: 'POST', body: '', timeout: 4000 }).then((r) => {
    if (r.status === 403) throw new Error('El Roku no deja que lo controlen. En el Roku: Configuración → Sistema → Configuración avanzada → Control por apps móviles → Acceso de red: «Permisivo».');
    if (r.status >= 300) throw new Error('el Roku contestó ' + r.status); });
  async function rokuApp(d, app) {
    let id = APPS[app]?.roku;
    try { const r = await R.pedir(`http://${d.ip}:8060/query/apps`, { timeout: 3000 }); const q = String(APPS[app]?.nombre || app).toLowerCase(); const re = /<app id="([^"]+)"[^>]*>([^<]*)<\/app>/g; let m;
      while ((m = re.exec(r.text))) if (m[2].toLowerCase() === q || (!id && m[2].toLowerCase().includes(q))) id = m[1]; } catch {}
    if (!id) throw new Error('No encontré «' + app + '» en tu Roku.');
    await roku(d, '/launch/' + encodeURIComponent(id));
  }

  // ---------------- Chromecast ----------------
  async function cast(d) {
    const k = 'cast:' + d.ip; if (cx[k]?.s) return cx[k];
    const c = new R.Cast(d.ip, d.cast?.puerto || 8009); c.on('error', () => {});
    await c.conectar(); cx[k] = c; c.on('close', () => { if (cx[k] === c) delete cx[k]; });
    return c;
  }

  // ---------------- DLNA ----------------
  async function soap(url, servicio, accion, args) {
    const cuerpo = Object.entries(args).map(([k, v]) => `<${k}>${R.xmlEsc(v)}</${k}>`).join('');
    const xml = `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${accion} xmlns:u="urn:schemas-upnp-org:service:${servicio}:1">${cuerpo}</u:${accion}></s:Body></s:Envelope>`;
    const r = await R.pedir(url, { method: 'POST', body: xml, timeout: 5000, headers: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPACTION: `"urn:schemas-upnp-org:service:${servicio}:1#${accion}"` } });
    if (r.status >= 300) throw new Error('la tele (DLNA) no aceptó ' + accion + ' (' + (R.xmlTag(r.text, 'errorDescription') || r.status) + ')');
    return r.text;
  }
  async function dlnaVol(d, delta, abs) {
    const rc = d.dlna.rc; let v = abs;
    if (abs == null) { const x = await soap(rc, 'RenderingControl', 'GetVolume', { InstanceID: 0, Channel: 'Master' }); v = Math.max(0, Math.min(100, (+R.xmlTag(x, 'CurrentVolume') || 0) + delta)); }
    await soap(rc, 'RenderingControl', 'SetVolume', { InstanceID: 0, Channel: 'Master', DesiredVolume: v }); return v;
  }
  async function dlnaFoto(d, url) {
    const didl = `<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/"><item id="capri" parentID="0" restricted="1"><dc:title>Capri</dc:title><upnp:class>object.item.imageItem.photo</upnp:class><res protocolInfo="http-get:*:image/jpeg:DLNA.ORG_PN=JPEG_LRG;DLNA.ORG_OP=01;DLNA.ORG_FLAGS=00f00000000000000000000000000000">${R.xmlEsc(url)}</res></item></DIDL-Lite>`;
    await soap(d.dlna.av, 'AVTransport', 'SetAVTransportURI', { InstanceID: 0, CurrentURI: url, CurrentURIMetaData: didl });
    await soap(d.dlna.av, 'AVTransport', 'Play', { InstanceID: 0, Speed: 1 }).catch(() => {});
  }

  // ---------------- control ----------------
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  async function control(id, accion, arg) {
    const d = tele(id), t = d.tipos;
    if (!ACCIONES.includes(accion)) throw new Error('No conozco esa orden: ' + accion);
    if (!puede(d).includes(accion)) {
      if (accion === 'encender') throw new Error('Por red solo puedo prender una tele Roku. Las demás se apagan por completo y dejan de escuchar; préndela con el control o con la voz de la tele, y de ahí ya la manejo yo.');
      throw new Error('Con «' + (d.nombre || d.ip) + '» (' + t.map((x) => MARCAS[x]).join(', ') + ') no puedo «' + accion + '».');
    }
    const app = accion === 'app' ? String(arg || '').toLowerCase().replace(/[^a-z0-9+ ]/g, '').replace('disney+', 'disney').replace(/^(amazon|prime video)$/, 'prime').replace(/^(hbo|hbo max)$/, 'max').trim() : '';
    if (t.includes('lg')) { const c = await lg(d);
      if (LGB[accion]) return await c.boton(LGB[accion]), 'ok';
      if (LGS[accion]) return await c.req(LGS[accion]), 'ok';
      if (accion === 'mute') { const s = await c.req('ssap://audio/getStatus').catch(() => ({})); await c.req('ssap://audio/setMute', { mute: !s.mute }); return s.mute ? 'con sonido' : 'en silencio'; }
      if (accion === 'volumen') { await c.req('ssap://audio/setVolume', { volume: Math.max(0, Math.min(100, +arg || 0)) }); return 'volumen ' + arg; }
      if (accion === 'canal') { await c.req('ssap://tv/openChannel', { channelNumber: String(arg) }); return 'canal ' + arg; }
      if (accion === 'app') return await lgApp(c, app), 'abrí ' + (APPS[app]?.nombre || app);
      if (accion === 'mensaje') return await c.req('ssap://system.notifications/createToast', { message: String(arg || '').slice(0, 200) }), 'mensaje en pantalla';
      if (accion === 'abrir') return await c.req('ssap://system.launcher/open', { target: String(arg) }), 'ok';
    }
    if (t.includes('samsung')) {
      if (accion === 'app') return await samsungApp(d, app), 'abrí ' + (APPS[app]?.nombre || app);
      const c = await samsung(d);
      if (SAMS[accion]) return c.tecla(SAMS[accion]), 'ok';
      if (accion === 'canal') { for (const ch of String(arg).replace(/\D/g, '')) { c.tecla('KEY_' + ch); await espera(350); } c.tecla('KEY_ENTER'); return 'canal ' + arg; }
      if (accion === 'abrir') return c.lanza('org.tizen.browser', 'NATIVE_LAUNCH', String(arg)), 'ok';
    }
    if (t.includes('roku')) {
      if (ROKU[accion]) return await roku(d, '/keypress/' + ROKU[accion]), 'ok';
      if (accion === 'canal') return await roku(d, '/launch/tvinput.dtv?ch=' + encodeURIComponent(String(arg).includes('.') ? arg : arg + '.1')), 'canal ' + arg;
      if (accion === 'app') return await rokuApp(d, app), 'abrí ' + (APPS[app]?.nombre || app);
    }
    if (t.includes('cast') && ['vol+', 'vol-', 'mute', 'volumen', 'app', 'detener'].includes(accion)) {
      const c = await cast(d);
      if (accion === 'detener') return (await c.parar()) ? 'listo, cerré lo que estaba puesto' : 'no había nada puesto';
      if (accion === 'app') { const a = APPS[app]?.cast; if (!a) throw new Error('En Chromecast solo sé abrir YouTube, Netflix y Spotify.'); await c.lanzar(a); return 'abrí ' + APPS[app].nombre; }
      const v = (await c.estado()).volume || {};
      if (accion === 'mute') { await c.volumen({ muted: !v.muted }); return v.muted ? 'con sonido' : 'en silencio'; }
      const nv = accion === 'volumen' ? (+arg || 0) / 100 : Math.max(0, Math.min(1, (v.level || 0) + (accion === 'vol+' ? 0.06 : -0.06)));
      await c.volumen({ level: Math.round(nv * 100) / 100 }); return 'volumen ' + Math.round(nv * 100);
    }
    if (d.dlna?.rc) {
      if (accion === 'mute') { const x = await soap(d.dlna.rc, 'RenderingControl', 'GetMute', { InstanceID: 0, Channel: 'Master' }); const m = /^(1|true)$/i.test(R.xmlTag(x, 'CurrentMute'));
        await soap(d.dlna.rc, 'RenderingControl', 'SetMute', { InstanceID: 0, Channel: 'Master', DesiredMute: m ? 0 : 1 }); return m ? 'con sonido' : 'en silencio'; }
      return 'volumen ' + await dlnaVol(d, accion === 'vol+' ? 4 : -4, accion === 'volumen' ? Math.max(0, Math.min(100, +arg || 0)) : null);
    }
    throw new Error('No pude hacer eso con esa tele.');
  }

  // ---------------- poner a Capri en la tele ----------------
  function urlTele(ip) { return `http://${R.ipParaTele(ip)}:${PUERTO_LAN}/tele/${cfg.codigo}/`; }
  async function mostrar(id) {
    const d = tele(id); await servir(); await detener(id).catch(() => {});
    const url = urlTele(d.ip), t = d.tipos; let errores = [];
    if (t.includes('cast')) {
      try { const c = await cast(d); const a = await c.lanzar('84912283');   // DashCast: la tele abre la página de Capri en vivo
        c.manda(a.transportId, R.NS.dash, { url: url + '?fuente=cast', force: true, reload: false, reload_time: 0 });
        mostrando.set(id, { como: 'en vivo (Chromecast)' }); return { ok: true, como: 'en vivo', url }; }
      catch (e) { errores.push('Chromecast: ' + e.message); }
      if (foto) try { const c = await cast(d); const a = await c.lanzar('CC1AD845');
        const carga = () => c.manda(a.transportId, R.NS.media, { type: 'LOAD', requestId: Date.now() % 1e9, autoplay: true,
          media: { contentId: url + 'cara.jpg?n=' + (++versionFoto), contentType: 'image/jpeg', streamType: 'NONE', metadata: { metadataType: 0, title: 'Capri' } } });
        carga(); mostrando.set(id, { como: 'foto (Chromecast)', refresca: carga }); return { ok: true, como: 'foto', url }; }
      catch (e) { errores.push('Chromecast (foto): ' + e.message); }
    }
    if (t.includes('lg')) { try { const c = await lg(d); await c.req('ssap://system.launcher/open', { target: url + '?fuente=lg' }); mostrando.set(id, { como: 'navegador de la LG' }); return { ok: true, como: 'navegador', url }; } catch (e) { errores.push('LG: ' + e.message); } }
    if (t.includes('samsung')) { try { (await samsung(d)).lanza('org.tizen.browser', 'NATIVE_LAUNCH', url + '?fuente=samsung'); mostrando.set(id, { como: 'navegador de la Samsung' }); return { ok: true, como: 'navegador', url }; } catch (e) { errores.push('Samsung: ' + e.message); } }
    if (d.dlna?.av && foto) {
      try { const carga = () => dlnaFoto(d, url + 'cara.jpg?n=' + (++versionFoto)); await carga(); mostrando.set(id, { como: 'foto (DLNA)', refresca: carga }); return { ok: true, como: 'foto', url }; }
      catch (e) { errores.push('DLNA: ' + e.message); }
    }
    if (t.includes('roku') && !errores.length) throw new Error('Roku no tiene navegador, así que no puedo meterme en él por red. Sí lo puedo controlar. Para verme ahí: cable HDMI o «Duplicar pantalla» (Win+K).');
    throw new Error(errores.join(' · ') || 'Esa tele no me deja mostrarme por red.');
  }
  async function detener(id) {
    const m = mostrando.get(id); mostrando.delete(id); const d = teles.get(id); if (!d || !m) return false;
    if (d.tipos.includes('cast')) { try { await (await cast(d)).parar(); } catch {} }
    else if (d.dlna?.av && /DLNA/.test(m.como)) { try { await soap(d.dlna.av, 'AVTransport', 'Stop', { InstanceID: 0 }); } catch {} }
    else if (d.tipos.includes('lg')) { try { (await lg(d)).boton('EXIT'); } catch {} }
    else if (d.tipos.includes('samsung')) { try { (await samsung(d)).tecla('KEY_EXIT'); } catch {} }
    return true;
  }

  // ---------------- la pantalla de Capri para la red (http://<PC>:47825/tele/<código>/) ----------------
  const TIPOS = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2' };
  function servir() {
    if (servidor) return Promise.resolve(true);
    return new Promise((res, rej) => {
      const s = http.createServer(async (req, resp) => {
        const u = new URL(req.url, 'http://x'), pre = `/tele/${cfg.codigo}/`;
        if (!u.pathname.startsWith(pre)) { resp.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return resp.end('Capri no está aquí. Usa el enlace del panel 📺 TELE.'); }
        const rel = decodeURIComponent(u.pathname.slice(pre.length));
        const h = { 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' };
        if (rel === 'eventos') {
          resp.writeHead(200, { ...h, 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
          resp.write('retry: 3000\n\n'); if (estado) resp.write('data: ' + JSON.stringify(estado) + '\n\n');
          const c = { resp, t: setInterval(() => resp.write(': latido\n\n'), 20000) }; clientes.add(c);
          req.on('close', () => { clearInterval(c.t); clientes.delete(c); }); return;
        }
        if (rel === 'cara.jpg') {
          if (!foto) { resp.writeHead(503); return resp.end(); }
          try { const b = await foto(); resp.writeHead(200, { ...h, 'Content-Type': 'image/jpeg', 'Content-Length': b.length, 'transferMode.dlna.org': 'Interactive', 'contentFeatures.dlna.org': 'DLNA.ORG_PN=JPEG_LRG;DLNA.ORG_OP=01;DLNA.ORG_FLAGS=00f00000000000000000000000000000' });
            return resp.end(req.method === 'HEAD' ? undefined : b); } catch (e) { resp.writeHead(503); return resp.end(); }
        }
        const archivo = rel === '' ? 'tele.html' : rel;
        if (!(archivo === 'tele.html' || /^assets\/[\w./-]+$/.test(archivo)) || archivo.includes('..')) { resp.writeHead(404); return resp.end(); }
        const f = path.join(webRoot(), archivo);
        fs.readFile(f, (err, data) => { if (err) { resp.writeHead(404); return resp.end(); }
          resp.writeHead(200, { ...h, 'Content-Type': TIPOS[path.extname(f).toLowerCase()] || 'application/octet-stream' }); resp.end(data); });
      });
      s.once('error', (e) => rej(new Error(e.code === 'EADDRINUSE' ? 'El puerto ' + PUERTO_LAN + ' está ocupado por otro programa.' : e.message)));
      s.listen(PUERTO_LAN, '0.0.0.0', () => { servidor = s; log('[tele] pantalla de Capri en la red: puerto ' + PUERTO_LAN); res(true); });
    });
  }
  function apagarServidor() { for (const c of clientes) { clearInterval(c.t); try { c.resp.end(); } catch {} } clientes.clear(); try { servidor?.close(); } catch {} servidor = null; }
  async function enlace() { await servir(); const ips = R.ipsLocales(); return { url: urlTele(null), ips: ips.map((x) => x.ip), codigo: cfg.codigo }; }
  function nuevoCodigo() { cfg.codigo = crypto.randomBytes(9).toString('base64url'); guarda(); apagarServidor(); return cfg.codigo; }

  // lo que pasa en Capri (lo manda la página): a las pantallas en vivo y, si cambió la cara, una foto nueva a las teles DLNA
  let ultCara = '', refrescoT = 0, ultRefresco = 0;
  function ponEstado(e) {
    if (!e || typeof e !== 'object') return;
    estado = e; const j = 'data: ' + JSON.stringify(e) + '\n\n';
    for (const c of clientes) try { c.resp.write(j); } catch {}
    const cara = [e.estado, e.mood, e.core, (e.capri || '').slice(0, 300)].join('|');
    if (cara !== ultCara && [...mostrando.values()].some((m) => m.refresca)) {
      ultCara = cara; clearTimeout(refrescoT);
      refrescoT = setTimeout(() => { ultRefresco = Date.now(); for (const m of mostrando.values()) if (m.refresca) Promise.resolve().then(m.refresca).catch(() => {}); }, Math.max(1500, 9000 - (Date.now() - ultRefresco)));
    }
  }
  function cerrarTodo() { for (const k in cx) { try { cx[k].s?.close?.(); cx[k].cerrar?.(); } catch {} } apagarServidor(); }

  return { buscar, agregar, olvidar, lista, control, mostrar, detener, enlace, nuevoCodigo, ponEstado, cerrarTodo, servir, ACCIONES, APPS: Object.fromEntries(Object.entries(APPS).map(([k, v]) => [k, v.nombre])),
    _teles: teles, _cfg: () => cfg };
}

module.exports = { crearTeles, PUERTO_LAN };
