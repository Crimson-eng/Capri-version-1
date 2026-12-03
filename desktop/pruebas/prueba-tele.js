// Prueba de «Capri en la tele» (2.32) con teles simuladas: Roku, Samsung, LG, Chromecast y DLNA.
// Cada tele falsa vive en su propia IP de loopback (127.0.0.2…6) con sus puertos de verdad.
// Correr: node desktop/pruebas/prueba-tele.js   (necesita openssl para los certificados de prueba)
'use strict';
const http = require('http'), https = require('https'), tls = require('tls'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path');
const { execSync } = require('child_process');
const R = require('../tele/red');
const { crearTeles, PUERTO_LAN } = require('../tele/teles');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-tele-'));
execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${tmp}/k.pem -out ${tmp}/c.pem -days 2 -subj /CN=tele 2>/dev/null`);
const TLS = { key: fs.readFileSync(tmp + '/k.pem'), cert: fs.readFileSync(tmp + '/c.pem') };
const log = { roku: [], samsung: [], lg: [], lgptr: [], cast: [], dlna: [] };
let fallas = 0;
const ok = (c, m) => { console.log((c ? '  ✔ ' : '  ✘ ') + m); if (!c) fallas++; };
const servers = [];
const escucha = (srv, port, host) => new Promise((r) => { servers.push(srv); srv.listen(port, host, r); });

// ---- servidor WebSocket mínimo (para las teles falsas) ----
function wsServidor(srv, alConectar) {
  srv.on('upgrade', (req, sock) => {
    const acc = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acc}\r\n\r\n`);
    let buf = Buffer.alloc(0); const c = { url: req.url, send: (t) => { const p = Buffer.from(t); const h = p.length < 126 ? Buffer.from([0x81, p.length]) : Buffer.from([0x81, 126, p.length >> 8, p.length & 255]); sock.write(Buffer.concat([h, p])); }, on: null };
    sock.on('data', (d) => { buf = Buffer.concat([buf, d]);
      while (buf.length >= 6) { let len = buf[1] & 127, off = 2; if (len === 126) { len = buf.readUInt16BE(2); off = 4; } const mk = buf.subarray(off, off + 4); off += 4; if (buf.length < off + len) break;
        const p = Buffer.from(buf.subarray(off, off + len)); for (let i = 0; i < p.length; i++) p[i] ^= mk[i & 3]; const op = buf[0] & 15; buf = buf.subarray(off + len);
        if (op === 8) { sock.end(); return; } if (op === 1 && c.on) c.on(p.toString()); } });
    sock.on('error', () => {});
    alConectar(c, req);
  });
}

async function teles() {
  // ROKU 127.0.0.2:8060
  await escucha(http.createServer((q, s) => {
    if (q.url === '/query/device-info') return s.end('<device-info><vendor-name>TCL</vendor-name><user-device-name>Roku Sala</user-device-name><model-name>TCL Roku TV</model-name><is-tv>true</is-tv></device-info>');
    if (q.url === '/query/apps') return s.end('<apps><app id="12" type="appl">Netflix</app><app id="837" type="appl">YouTube</app></apps>');
    if (q.method === 'POST') { log.roku.push(q.url); return s.end(); } s.statusCode = 404; s.end();
  }), 8060, '127.0.0.2');
  // SAMSUNG 127.0.0.3:8001 (http) y 8002 (wss)
  await escucha(http.createServer((q, s) => {
    if (q.url === '/api/v2/') return s.end(JSON.stringify({ device: { name: '[TV] Samsung Q60', modelName: 'QN55Q60' }, name: '[TV] Samsung Q60' }));
    if (q.method === 'POST' && q.url.startsWith('/api/v2/applications/')) { log.samsung.push('REST ' + q.url); return s.end('true'); } s.statusCode = 404; s.end();
  }), 8001, '127.0.0.3');
  const ss = https.createServer(TLS, (q, s) => s.end()); wsServidor(ss, (c, req) => { log.samsung.push('WS ' + req.url); c.on = (t) => log.samsung.push(JSON.parse(t)); c.send(JSON.stringify({ event: 'ms.channel.connect', data: { token: 'TOK9' } })); });
  await escucha(ss, 8002, '127.0.0.3');
  // LG 127.0.0.4:3001 (wss)
  const ls = https.createServer(TLS, (q, s) => s.end()); wsServidor(ls, (c, req) => {
    if (req.url === '/pointer') { c.on = (t) => log.lgptr.push(t); return; }
    c.on = (t) => { const j = JSON.parse(t); log.lg.push(j);
      if (j.type === 'register') { c.send(JSON.stringify({ type: 'response', id: j.id, payload: { pairingType: 'PROMPT' } })); setTimeout(() => c.send(JSON.stringify({ type: 'registered', id: j.id, payload: { 'client-key': 'KEY1' } })), 50); return; }
      const p = j.uri.endsWith('getPointerInputSocket') ? { socketPath: 'wss://127.0.0.4:3001/pointer' } : j.uri.endsWith('listLaunchPoints') ? { launchPoints: [{ id: 'netflix', title: 'Netflix' }, { id: 'youtube.leanback.v4', title: 'YouTube' }] } : j.uri.endsWith('getStatus') ? { mute: false } : { returnValue: true };
      c.send(JSON.stringify({ type: 'response', id: j.id, payload: p })); };
  });
  await escucha(ls, 3001, '127.0.0.4');
  // CHROMECAST 127.0.0.5:8009 (TLS, Cast v2) y 8008 (http)
  await escucha(http.createServer((q, s) => s.end(JSON.stringify({ name: 'Tele de la sala', device_info: { model_name: 'Chromecast', manufacturer: 'Google' } }))), 8008, '127.0.0.5');
  let vol = { level: 0.5, muted: false }, apps = [];
  await escucha(tls.createServer(TLS, (sock) => {
    let buf = Buffer.alloc(0);
    const status = (rid) => ({ type: 'RECEIVER_STATUS', requestId: rid, status: { volume: vol, applications: apps } });
    sock.on('data', (d) => { buf = Buffer.concat([buf, d]);
      while (buf.length >= 4) { const n = buf.readUInt32BE(0); if (buf.length < 4 + n) break; const m = R.castDecodifica(buf.subarray(4, 4 + n)); buf = buf.subarray(4 + n);
        const responde = (datos) => sock.write(R.castCodifica(m.destino, m.origen, m.ns, datos));
        log.cast.push({ ns: m.ns, a: m.destino, ...m.datos });
        const t = m.datos?.type;
        if (t === 'GET_STATUS') responde(status(m.datos.requestId));
        if (t === 'SET_VOLUME') { vol = { ...vol, ...m.datos.volume }; responde(status(m.datos.requestId)); }
        if (t === 'LAUNCH') { apps = [{ appId: m.datos.appId, transportId: 'web-1', sessionId: 's1', displayName: 'x' }]; responde(status(m.datos.requestId)); }
        if (t === 'STOP') { apps = []; responde(status(m.datos.requestId)); } } });
    sock.on('error', () => {});
  }), 8009, '127.0.0.5');
  // DLNA 127.0.0.6:49152
  await escucha(http.createServer((q, s) => { let b = ''; q.on('data', (d) => b += d); q.on('end', () => {
    log.dlna.push({ accion: (q.headers.soapaction || '').split('#')[1]?.replace('"', ''), b });
    if (/GetVolume/.test(q.headers.soapaction)) return s.end('<s:Envelope><s:Body><u:GetVolumeResponse><CurrentVolume>20</CurrentVolume></u:GetVolumeResponse></s:Body></s:Envelope>');
    s.end('<ok/>'); }); }), 49152, '127.0.0.6');
}

(async () => {
  await teles();
  let guardado = null, avisos = [];
  const T = crearTeles({ cargar: () => null, guardar: (c) => { guardado = JSON.parse(JSON.stringify(c)); }, aviso: (t) => avisos.push(t),
    foto: async () => Buffer.from([0xff, 0xd8, 0xff, 0xd9]), webRoot: () => path.join(__dirname, '..', '..'), log: () => {} });

  console.log('Roku');
  const rk = await T.agregar('127.0.0.2'); ok(rk.tipos.includes('roku') && rk.nombre === 'Roku Sala', 'lo reconoce: ' + rk.nombre + ' · ' + rk.que);
  await T.control(rk.id, 'vol+'); await T.control(rk.id, 'app', 'netflix'); await T.control(rk.id, 'canal', '7'); await T.control(rk.id, 'apagar');
  ok(JSON.stringify(log.roku) === JSON.stringify(['/keypress/VolumeUp', '/launch/12', '/launch/tvinput.dtv?ch=7.1', '/keypress/PowerOff']), 'teclas: ' + log.roku.join(' '));
  try { await T.mostrar(rk.id); ok(false, 'Roku no debería poder mostrar'); } catch (e) { ok(/no tiene navegador/.test(e.message), 'Roku sin navegador: lo explica'); }

  console.log('Samsung');
  const sm = await T.agregar('127.0.0.3'); ok(sm.tipos.includes('samsung') && sm.nombre === 'Samsung Q60', 'la reconoce: ' + sm.nombre);
  await T.control(sm.id, 'vol-'); await T.control(sm.id, 'canal', '12'); await T.control(sm.id, 'app', 'youtube');
  await new Promise((r) => setTimeout(r, 1200));
  const teclas = log.samsung.filter((x) => x.method === 'ms.remote.control').map((x) => x.params.DataOfCmd);
  ok(teclas.join() === 'KEY_VOLDOWN,KEY_1,KEY_2,KEY_ENTER', 'teclas: ' + teclas.join(' '));
  ok(log.samsung.includes('REST /api/v2/applications/111299001912'), 'abre YouTube por REST');
  ok(guardado.samsung['127.0.0.3'] === 'TOK9', 'guarda el permiso (token) de la tele');
  const ms = await T.mostrar(sm.id); await new Promise((r) => setTimeout(r, 200));
  const lz = log.samsung.find((x) => x.params?.event === 'ed.apps.launch');
  ok(ms.como === 'navegador' && lz?.params.data.appId === 'org.tizen.browser' && /\/tele\/.+\/\?fuente=samsung$/.test(lz.params.data.metaTag), 'se muestra en el navegador de la tele: ' + lz?.params.data.metaTag);

  console.log('LG');
  const lgd = await T.agregar('127.0.0.4'); ok(lgd.tipos.includes('lg'), 'la reconoce (puerto 3001)');
  await T.control(lgd.id, 'vol+'); await T.control(lgd.id, 'mute'); await T.control(lgd.id, 'canal', '5'); await T.control(lgd.id, 'app', 'netflix');
  await T.control(lgd.id, 'mensaje', 'ya está la cena'); await T.control(lgd.id, 'arriba'); await T.control(lgd.id, 'ok');
  await new Promise((r) => setTimeout(r, 300));
  const uris = log.lg.filter((x) => x.type === 'request').map((x) => x.uri.replace('ssap://', '') + (x.payload ? JSON.stringify(x.payload) : ''));
  ok(avisos.some((a) => /Acepta a Capri en tu tele LG/.test(a)), 'avisa que aceptes en la tele');
  ok(guardado.lg['127.0.0.4'] === 'KEY1', 'guarda la llave de la LG');
  ok(uris.includes('audio/volumeUp') && uris.includes('audio/setMute{"mute":true}') && uris.includes('tv/openChannel{"channelNumber":"5"}') && uris.includes('system.launcher/launch{"id":"netflix"}') && uris.includes('system.notifications/createToast{"message":"ya está la cena"}'), 'órdenes: ' + uris.join(' · '));
  ok(log.lgptr.join('|') === 'type:button\nname:UP\n\n|type:button\nname:ENTER\n\n', 'flechas por el socket de botones');
  const ml = await T.mostrar(lgd.id); ok(ml.como === 'navegador' && log.lg.some((x) => x.uri === 'ssap://system.launcher/open' && /fuente=lg/.test(x.payload.target)), 'se muestra en el navegador de la LG');

  console.log('Chromecast');
  const cc = await T.agregar('127.0.0.5'); ok(cc.tipos.includes('cast') && cc.nombre === 'Tele de la sala', 'lo reconoce: ' + cc.nombre);
  await T.control(cc.id, 'vol+'); ok(Math.abs(log.cast.filter((x) => x.type === 'SET_VOLUME').pop().volume.level - 0.56) < 1e-9, 'sube el volumen (0.50 → 0.56)');
  await T.control(cc.id, 'mute'); ok(log.cast.filter((x) => x.type === 'SET_VOLUME').pop().volume.muted === true, 'silencia');
  const mc = await T.mostrar(cc.id); await new Promise((r) => setTimeout(r, 300)); const dash = log.cast.find((x) => x.ns === R.NS.dash);
  ok(mc.como === 'en vivo' && log.cast.some((x) => x.type === 'LAUNCH' && x.appId === '84912283') && dash?.a === 'web-1' && dash.force === true && /fuente=cast/.test(dash.url), 'abre la pantalla en vivo (DashCast): ' + dash?.url);
  await T.detener(cc.id); ok(log.cast.some((x) => x.type === 'STOP'), 'la quita de la tele');
  try { await T.control(cc.id, 'canal+'); ok(false, 'canal en Chromecast'); } catch (e) { ok(/no puedo/.test(e.message), 'Chromecast no cambia canales: lo dice'); }

  console.log('DLNA');
  const d = { id: '127.0.0.6', ip: '127.0.0.6', nombre: 'Sony DLNA', marca: 'Sony', modelo: '', tipos: ['dlna'], dlna: { av: 'http://127.0.0.6:49152/av', rc: 'http://127.0.0.6:49152/rc' }, visto: Date.now() };
  T._teles.set(d.id, d);
  ok((await T.control(d.id, 'vol+')) === 'volumen 24', 'sube el volumen por RenderingControl (20 → 24)');
  const md = await T.mostrar(d.id); const set = log.dlna.find((x) => x.accion === 'SetAVTransportURI');
  ok(md.como === 'foto' && /cara\.jpg\?n=\d+/.test(set?.b) && /imageItem/.test(set.b) && log.dlna.some((x) => x.accion === 'Play'), 'manda la foto de su cara y le da Play');

  console.log('Pantalla de Capri por la red');
  const en = await T.enlace(); const base = `http://127.0.0.1:${PUERTO_LAN}/tele/${en.codigo}/`;
  const h = await R.pedir(base); ok(h.status === 200 && /CAPRI \/\/ ESPERANDO SEÑAL/.test(h.text), 'sirve tele.html');
  ok((await R.pedir(base + 'assets/observando.webp')).status === 200, 'sirve las caras (assets)');
  ok((await R.pedir(`http://127.0.0.1:${PUERTO_LAN}/tele/otro/`)).status === 404, 'sin el código correcto: nada');
  ok((await R.pedir(base + '..%2F..%2Fdesktop%2Fmain.js')).status === 404 && (await R.pedir(base + 'index.html')).status === 404, 'no deja salir de tele.html y assets');
  const sse = await new Promise((res) => { http.get(base + 'eventos', (r) => { let b = ''; r.on('data', (c) => { b += c; if (/HABLANDO_PRUEBA/.test(b)) { r.destroy(); res(b); } }); setTimeout(() => T.ponEstado({ v: 1, estado: 'sonrisa_traviesa', capri: 'HABLANDO_PRUEBA' }), 200); setTimeout(() => res(b), 3000); }); });
  ok(/HABLANDO_PRUEBA/.test(sse), 'manda el estado en vivo (eventos)');
  const f = await R.pedir(base + 'cara.jpg'); ok(f.status === 200 && f.headers['content-type'] === 'image/jpeg', 'foto de la cara (para DLNA)');

  console.log('mDNS (Chromecast): leer una respuesta');
  const q = R.dnsPregunta('_googlecast._tcp.local'); ok(q.length === 12 + 1 + 11 + 1 + 4 + 1 + 5 + 1 + 4, 'arma la pregunta');
  ok(R.ipParaTele('127.0.0.9') !== undefined, 'elige una IP de la PC para la tele');

  T.cerrarTodo(); for (const s of servers) try { s.close(); } catch {}
  console.log(fallas ? `\n${fallas} prueba(s) fallaron` : '\nTodo bien ✔');
  process.exit(fallas ? 1 : 0);
})().catch((e) => { console.error('ERROR', e); process.exit(1); });
