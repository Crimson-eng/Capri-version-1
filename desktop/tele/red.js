// Capri en la tele (2.32): lo de bajo nivel para hablar con las teles de tu red, sin librerías extra.
//   · ws()      cliente WebSocket chiquito (las teles LG y Samsung usan certificados propios, por eso no se verifican)
//   · Cast      protocolo Cast v2 (Chromecast, Google TV, teles con Chromecast integrado) por TLS en el puerto 8009
//   · ssdp()    busca aparatos UPnP/DLNA, Roku, LG y Samsung en la red (multicast 239.255.255.250:1900)
//   · mdns()    busca Chromecasts (_googlecast._tcp.local)
//   · pedir()   HTTP con tiempo límite
// Todo esto solo habla con aparatos de TU red local.
'use strict';
const http = require('http');
const https = require('https');
const tls = require('tls');
const net = require('net');
const dgram = require('dgram');
const crypto = require('crypto');
const os = require('os');
const { EventEmitter } = require('events');

// ---------------- HTTP ----------------
function pedir(url, { method = 'GET', headers = {}, body = null, timeout = 3000 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const mod = u.protocol === 'https:' ? https : http;
    const data = body == null ? null : Buffer.from(body);
    const req = mod.request({ host: u.hostname, port: u.port || (u.protocol === 'https:' ? 443 : 80), path: u.pathname + u.search, method,
      headers: { ...(data ? { 'Content-Length': data.length } : {}), ...headers }, rejectUnauthorized: false, timeout }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('sin respuesta')));
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}
// ¿hay algo escuchando en ese puerto?
function puertoAbierto(host, port, timeout = 900) {
  return new Promise((res) => {
    const s = net.connect({ host, port });
    const fin = (ok) => { s.destroy(); res(ok); };
    s.setTimeout(timeout, () => fin(false));
    s.once('connect', () => fin(true));
    s.once('error', () => fin(false));
  });
}

// ---------------- WebSocket (cliente) ----------------
// ws('wss://192.168.1.20:3001') → EventEmitter con send(texto), close(); eventos open, message (texto), close, error
function ws(url, { timeout = 6000, headers = {} } = {}) {
  const em = new EventEmitter();
  const u = new URL(url);
  const seguro = u.protocol === 'wss:';
  const key = crypto.randomBytes(16).toString('base64');
  const req = (seguro ? https : http).request({ host: u.hostname, port: u.port || (seguro ? 443 : 80), path: u.pathname + u.search,
    rejectUnauthorized: false, timeout,
    headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': key, 'Sec-WebSocket-Version': '13', ...headers } });
  let sock = null, buf = Buffer.alloc(0), partes = [], cerrado = false;
  const cerrar = (why) => { if (cerrado) return; cerrado = true; try { sock?.destroy(); } catch {} em.emit('close', why); };
  req.on('timeout', () => { req.destroy(new Error('la tele no contestó')); });
  req.on('error', (e) => { if (!sock) { em.emit('error', e); cerrar(e.message); } });
  req.on('response', (res) => { em.emit('error', new Error('la tele respondió ' + res.statusCode)); res.resume(); cerrar('http ' + res.statusCode); });
  req.on('upgrade', (res, s, head) => {
    sock = s; sock.setNoDelay(true); sock.setTimeout(0);
    sock.on('data', (d) => { buf = Buffer.concat([buf, d]); leer(); });
    sock.on('close', () => cerrar('cerrado'));
    sock.on('error', (e) => { em.emit('error', e); cerrar(e.message); });
    em.emit('open');
    if (head && head.length) { buf = Buffer.concat([buf, head]); leer(); }
  });
  req.end();
  function leer() {
    while (buf.length >= 2) {
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, mask = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      let mk = null; if (mask) { if (buf.length < off + 4) return; mk = buf.subarray(off, off + 4); off += 4; }
      if (buf.length < off + len) return;
      let p = Buffer.from(buf.subarray(off, off + len)); buf = buf.subarray(off + len);
      if (mk) for (let i = 0; i < p.length; i++) p[i] ^= mk[i & 3];
      if (op === 8) { trama(8, Buffer.alloc(0)); return cerrar('la tele cerró'); }
      if (op === 9) { trama(10, p); continue; }
      if (op === 10) continue;
      partes.push(p);
      if (fin) { const todo = Buffer.concat(partes); partes = []; em.emit('message', todo.toString('utf8')); }
    }
  }
  function trama(op, data) {
    if (!sock || cerrado) return;
    const n = data.length, mk = crypto.randomBytes(4);
    const h = n < 126 ? Buffer.from([0x80 | op, 0x80 | n]) : n < 65536 ? Buffer.from([0x80 | op, 0x80 | 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 0x80 | 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
    const p = Buffer.from(data); for (let i = 0; i < n; i++) p[i] ^= mk[i & 3];
    sock.write(Buffer.concat([h, mk, p]));
  }
  em.send = (t) => trama(1, Buffer.from(String(t), 'utf8'));
  em.close = () => { trama(8, Buffer.alloc(0)); setTimeout(() => cerrar('yo cerré'), 50); };
  em.abierto = () => !!sock && !cerrado;
  return em;
}
// espera el primer mensaje que cumpla la condición
function esperar(em, cond, ms, porque) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => { quita(); rej(new Error(porque || 'la tele no contestó a tiempo')); }, ms);
    const on = (m) => { let j; try { j = JSON.parse(m); } catch { return; } if (cond(j)) { quita(); res(j); } };
    const off = (why) => { quita(); rej(new Error(typeof why === 'string' ? why : 'se cortó la conexión')); };
    const quita = () => { clearTimeout(t); em.off('message', on); em.off('close', off); };
    em.on('message', on); em.on('close', off);
  });
}

// ---------------- Cast v2 (Chromecast) ----------------
// mensaje protobuf CastMessage: 1 versión, 2 origen, 3 destino, 4 namespace, 5 tipo (0 = texto), 6 texto
const varint = (n) => { const b = []; while (n > 127) { b.push((n & 127) | 128); n >>>= 7; } b.push(n); return Buffer.from(b); };
const campoTxt = (f, s) => { const v = Buffer.from(s, 'utf8'); return Buffer.concat([varint((f << 3) | 2), varint(v.length), v]); };
const campoNum = (f, n) => Buffer.concat([varint(f << 3), varint(n)]);
function castCodifica(origen, destino, ns, datos) {
  const m = Buffer.concat([campoNum(1, 0), campoTxt(2, origen), campoTxt(3, destino), campoTxt(4, ns), campoNum(5, 0), campoTxt(6, JSON.stringify(datos))]);
  const h = Buffer.alloc(4); h.writeUInt32BE(m.length); return Buffer.concat([h, m]);
}
function castDecodifica(b) {
  const r = {}; let i = 0;
  const lee = () => { let n = 0, s = 0, x; do { x = b[i++]; n += (x & 127) * 2 ** s; s += 7; } while (x & 128); return n; };
  while (i < b.length) {
    const k = lee(), f = k >> 3, t = k & 7;
    if (t === 0) r[f] = lee();
    else if (t === 2) { const n = lee(); r[f] = b.subarray(i, i + n); i += n; }
    else break;
  }
  return { origen: r[2]?.toString(), destino: r[3]?.toString(), ns: r[4]?.toString(), datos: r[6] ? (() => { try { return JSON.parse(r[6].toString()); } catch { return null; } })() : null };
}
const NS = { con: 'urn:x-cast:com.google.cast.tp.connection', latido: 'urn:x-cast:com.google.cast.tp.heartbeat',
  rec: 'urn:x-cast:com.google.cast.receiver', media: 'urn:x-cast:com.google.cast.media', dash: 'urn:x-cast:com.madmod.dashcast' };
class Cast extends EventEmitter {
  constructor(host, port = 8009) { super(); this.host = host; this.port = port; this.req = 1; this.esperas = {}; this.yo = 'capri-' + crypto.randomBytes(3).toString('hex'); this.conectados = new Set(); }
  conectar() {
    return new Promise((res, rej) => {
      const s = tls.connect({ host: this.host, port: this.port, rejectUnauthorized: false, timeout: 5000 }, () => {
        s.setTimeout(0); this.s = s; this.manda('receiver-0', NS.con, { type: 'CONNECT' }, 'sender-0');
        this.latido = setInterval(() => this.manda('receiver-0', NS.latido, { type: 'PING' }, 'sender-0'), 5000);
        res(this);
      });
      let buf = Buffer.alloc(0);
      s.on('data', (d) => { buf = Buffer.concat([buf, d]);
        while (buf.length >= 4) { const n = buf.readUInt32BE(0); if (buf.length < 4 + n) break; const m = castDecodifica(buf.subarray(4, 4 + n)); buf = buf.subarray(4 + n); this.llega(m); } });
      s.on('timeout', () => s.destroy(new Error('el Chromecast no contestó')));
      s.on('error', (e) => { this.emit('error', e); rej(e); });
      s.on('close', () => { clearInterval(this.latido); this.s = null; this.emit('close'); for (const k in this.esperas) this.esperas[k].rej(new Error('se cortó')); this.esperas = {}; });
    });
  }
  manda(destino, ns, datos, origen = this.yo) { if (this.s) this.s.write(castCodifica(origen, destino, ns, datos)); }
  llega(m) {
    if (!m.datos) return;
    if (m.ns === NS.latido && m.datos.type === 'PING') return this.manda(m.origen, NS.latido, { type: 'PONG' }, m.destino);
    const id = m.datos.requestId; if (id && this.esperas[id]) { this.esperas[id].res(m.datos); delete this.esperas[id]; }
    this.emit('mensaje', m);
  }
  pide(destino, ns, datos, ms = 8000) {
    const requestId = this.req++;
    return new Promise((res, rej) => {
      this.esperas[requestId] = { res, rej };
      setTimeout(() => { if (this.esperas[requestId]) { delete this.esperas[requestId]; rej(new Error('el Chromecast no contestó')); } }, ms);
      this.manda(destino, ns, { ...datos, requestId });
    });
  }
  conectaA(transporte) { if (this.conectados.has(transporte)) return; this.conectados.add(transporte); this.manda(transporte, NS.con, { type: 'CONNECT' }); }
  async estado() { if (!this.conectados.has('receiver-0')) this.conectaA('receiver-0'); return (await this.pide('receiver-0', NS.rec, { type: 'GET_STATUS' })).status || {}; }
  async lanzar(appId) {
    this.conectaA('receiver-0');
    const r = await this.pide('receiver-0', NS.rec, { type: 'LAUNCH', appId }, 20000);
    if (r.type === 'LAUNCH_ERROR') throw new Error('no se pudo abrir la app (' + (r.reason || 'error') + ')');
    const a = (r.status?.applications || []).find((x) => x.appId === appId);
    if (!a) throw new Error('la app no arrancó');
    this.conectaA(a.transportId);
    return a;
  }
  async volumen(v) { this.conectaA('receiver-0'); return this.pide('receiver-0', NS.rec, { type: 'SET_VOLUME', volume: v }); }
  async parar() { const st = await this.estado(); const a = (st.applications || []).find((x) => !x.isIdleScreen); if (a) await this.pide('receiver-0', NS.rec, { type: 'STOP', sessionId: a.sessionId }); return !!a; }
  cerrar() { clearInterval(this.latido); try { this.s?.end(); } catch {} this.s = null; }
}

// ---------------- buscar en la red ----------------
function ipsLocales() {
  const r = [];
  for (const [nombre, l] of Object.entries(os.networkInterfaces())) for (const a of l || [])
    if (a.family === 'IPv4' && !a.internal && !/^169\.254\./.test(a.address)) r.push({ nombre, ip: a.address, mascara: a.netmask });
  // primero las de casa (192.168 / 10 / 172.16-31), al final las de VPN o máquinas virtuales
  const peso = (x) => (/vEthernet|VirtualBox|VMware|WSL|docker|Hyper-V|tun|tap|utun|zt|tailscale/i.test(x.nombre) ? 2 : 0) + (/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(x.ip) ? 0 : 1);
  return r.sort((a, b) => peso(a) - peso(b));
}
// la IP de esta PC que la tele puede alcanzar (la de su misma red)
function ipParaTele(ipTele) {
  const l = ipsLocales();
  if (ipTele) { const t = ipTele.split('.').map(Number);
    const m = l.find((x) => { const a = x.ip.split('.').map(Number), k = x.mascara.split('.').map(Number); return a.every((v, i) => (v & k[i]) === (t[i] & k[i])); });
    if (m) return m.ip; }
  return l[0]?.ip || '127.0.0.1';
}

function ssdp(ms = 3000) {
  return new Promise((resolve) => {
    const vistos = new Map();
    const STS = ['ssdp:all', 'roku:ecp', 'urn:schemas-upnp-org:device:MediaRenderer:1', 'urn:lge-com:service:webos-second-screen:1',
      'urn:samsung.com:device:RemoteControlReceiver:1', 'urn:dial-multiscreen-org:service:dial:1'];
    const socks = [];
    const fin = () => { for (const s of socks) try { s.close(); } catch {} resolve([...vistos.values()]); };
    const ifs = ipsLocales(); if (!ifs.length) ifs.push({ ip: undefined });
    for (const inf of ifs) {
      const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      socks.push(s);
      s.on('error', () => {});
      s.on('message', (msg, rinfo) => {
        const t = msg.toString(), h = {};
        for (const l of t.split(/\r?\n/).slice(1)) { const i = l.indexOf(':'); if (i > 0) h[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); }
        const k = rinfo.address + '|' + (h.location || '') + '|' + (h.st || h.nt || '');
        if (!vistos.has(k)) vistos.set(k, { ip: rinfo.address, location: h.location || '', st: h.st || h.nt || '', server: h.server || '', usn: h.usn || '' });
      });
      s.bind(0, inf.ip, () => {
        try { if (inf.ip) s.setMulticastInterface(inf.ip); s.setMulticastTTL(2); } catch {}
        let n = 0;
        const manda = () => { for (const st of STS) {
          const m = Buffer.from(`M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\nUSER-AGENT: Capri/2.32 UPnP/1.1\r\n\r\n`);
          s.send(m, 1900, '239.255.255.250', () => {}); } if (++n < 2) setTimeout(manda, 700); };
        manda();
      });
    }
    setTimeout(fin, ms);
  });
}

// DNS mínimo para mDNS
function dnsPregunta(nombre, tipo = 12) {
  const partes = nombre.split('.').filter(Boolean).map((p) => { const b = Buffer.from(p); return Buffer.concat([Buffer.from([b.length]), b]); });
  const q = Buffer.concat([...partes, Buffer.from([0]), Buffer.from([0, tipo, 0, 1])]);
  return Buffer.concat([Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]), q]);
}
function dnsLee(b) {
  let i = 12;
  const nombre = (pos) => { const out = []; let salto = false, fin = pos, cuenta = 0;
    while (cuenta++ < 64) { const n = b[pos]; if (n === undefined) break;
      if (n === 0) { if (!salto) fin = pos + 1; break; }
      if ((n & 0xc0) === 0xc0) { if (!salto) fin = pos + 2; salto = true; pos = ((n & 0x3f) << 8) | b[pos + 1]; continue; }
      out.push(b.toString('utf8', pos + 1, pos + 1 + n)); pos += 1 + n; }
    return [out.join('.'), fin]; };
  const qd = b.readUInt16BE(4), an = b.readUInt16BE(6) + b.readUInt16BE(8) + b.readUInt16BE(10);
  for (let k = 0; k < qd; k++) { const [, f] = nombre(i); i = f + 4; }
  const rs = [];
  for (let k = 0; k < an && i < b.length; k++) {
    const [n, f] = nombre(i); i = f; const tipo = b.readUInt16BE(i), len = b.readUInt16BE(i + 8); i += 10; const d = i;
    const r = { nombre: n, tipo };
    if (tipo === 12) r.valor = nombre(d)[0];
    else if (tipo === 33) { r.puerto = b.readUInt16BE(d + 4); r.valor = nombre(d + 6)[0]; }
    else if (tipo === 1) r.valor = [...b.subarray(d, d + 4)].join('.');
    else if (tipo === 16) { r.txt = {}; let j = d; while (j < d + len) { const l = b[j]; const s = b.toString('utf8', j + 1, j + 1 + l); const e = s.indexOf('='); if (e > 0) r.txt[s.slice(0, e)] = s.slice(e + 1); j += 1 + l; } }
    rs.push(r); i = d + len;
  }
  return rs;
}
function mdns(servicio = '_googlecast._tcp.local', ms = 2500) {
  return new Promise((resolve) => {
    const recs = [], socks = [];
    const ifs = ipsLocales(); if (!ifs.length) ifs.push({ ip: undefined });
    for (const inf of ifs) {
      const s = dgram.createSocket({ type: 'udp4', reuseAddr: true }); socks.push(s);
      s.on('error', () => {});
      s.on('message', (m, rinfo) => { try { for (const r of dnsLee(m)) recs.push({ ...r, de: rinfo.address }); } catch {} });
      s.bind(0, inf.ip, () => { try { if (inf.ip) s.setMulticastInterface(inf.ip); } catch {}
        const q = dnsPregunta(servicio); s.send(q, 5353, '224.0.0.251', () => {}); setTimeout(() => s.send(q, 5353, '224.0.0.251', () => {}), 800); });
    }
    setTimeout(() => {
      for (const s of socks) try { s.close(); } catch {}
      const inst = new Map();
      for (const r of recs) if (r.tipo === 12 && r.nombre === servicio) inst.set(r.valor, { nombre: r.valor, ip: r.de });
      const out = [];
      for (const [n, x] of inst) {
        const srv = recs.find((r) => r.tipo === 33 && r.nombre === n), txt = recs.find((r) => r.tipo === 16 && r.nombre === n)?.txt || {};
        const a = srv && recs.find((r) => r.tipo === 1 && r.nombre === srv.valor);
        out.push({ ip: a?.valor || x.ip, puerto: srv?.puerto || 8009, nombre: txt.fn || n.split('._')[0], modelo: txt.md || '', id: txt.id || n });
      }
      resolve(out);
    }, ms);
  });
}

const xmlTag = (x, t) => { const m = String(x).match(new RegExp('<(?:\\w+:)?' + t + '[^>]*>([\\s\\S]*?)</(?:\\w+:)?' + t + '>', 'i')); return m ? m[1].trim() : ''; };
const xmlEsc = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

module.exports = { pedir, puertoAbierto, ws, esperar, Cast, NS, castCodifica, castDecodifica, ssdp, mdns, dnsPregunta, dnsLee, ipsLocales, ipParaTele, xmlTag, xmlEsc };
