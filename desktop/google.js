// 2.37 · Capri conectada a tu cuenta de Google (Gmail, Calendar, Tasks, Drive y Contactos).
// Entras una vez con tu cuenta en el navegador (OAuth para apps de escritorio, con PKCE y regreso a 127.0.0.1).
// Tu Client ID / secreto (de tu propio proyecto de Google Cloud) y la llave para renovar el acceso se guardan
// cifrados con la protección de Windows (safeStorage) en la carpeta de datos de Capri; nunca van al repo.
// La página solo pide acciones con nombre (gmail.buscar, cal.crear…): los tokens no salen de este proceso.
// Mandar un correo, invitar gente a un evento o borrar algo SIEMPRE pasa por una ventana de Windows que
// pregunta «¿Lo hago?» aquí mismo, para que ni un correo con instrucciones escondidas ni un error de Capri
// puedan saltársela.
const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const path = require('path');

const SCOPES = [
  'openid', 'email', 'profile',
  'https://www.googleapis.com/auth/gmail.modify',          // leer, etiquetar, borradores y enviar (no puede borrar para siempre)
  'https://www.googleapis.com/auth/calendar',              // tus calendarios y eventos
  'https://www.googleapis.com/auth/tasks',                 // Google Tasks
  'https://www.googleapis.com/auth/drive.readonly',        // buscar y leer tus archivos
  'https://www.googleapis.com/auth/drive.file',            // crear Docs/Sheets nuevos (solo toca los que ella crea)
  'https://www.googleapis.com/auth/contacts.readonly',     // a quién le escribes («mándale a mi mamá»)
  'https://www.googleapis.com/auth/contacts.other.readonly',
];
const SERVICIO = { gmail: 'gmail.modify', cal: '/auth/calendar', tasks: '/auth/tasks', drive: 'drive.readonly', contactos: 'contacts.readonly' };

// direcciones de Google (las pruebas las cambian por un Google de mentira)
const BASE = {
  auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
  revoke: 'https://oauth2.googleapis.com/revoke', userinfo: 'https://openidconnect.googleapis.com/v1/userinfo',
  gmail: 'https://gmail.googleapis.com/gmail/v1/users/me', cal: 'https://www.googleapis.com/calendar/v3',
  tasks: 'https://tasks.googleapis.com/tasks/v1', drive: 'https://www.googleapis.com/drive/v3',
  upload: 'https://www.googleapis.com/upload/drive/v3', people: 'https://people.googleapis.com/v1',
};

const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64url = (s) => Buffer.from(String(s || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const corta = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; };

// HTML de un correo → texto legible
function htmlATexto(h) {
  return String(h || '').replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ').replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (m, u, t) => { t = t.replace(/<[^>]+>/g, '').trim(); return t && !/^https?:/.test(t) ? `${t} (${u})` : u; })
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
// encabezado con acentos (RFC 2047)
const hdr = (s) => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Buffer.from(s, 'utf8').toString('base64') + '?=';
const correoOk = (s) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s);
function listaCorreos(x) {
  const out = []; for (const p of [].concat(x || []).join(',').split(/[,;]/)) { const t = p.trim(); if (!t) continue;
    const m = t.match(/<([^>]+)>/); const dir = (m ? m[1] : t).trim(); if (!correoOk(dir)) throw new Error(`«${t}» no parece un correo válido`); out.push(t); }
  return out;
}
// el día de hoy en la zona de la PC, como 2026-12-13
const hoyLocal = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
// suma minutos a una hora «sin zona» (2026-12-14T10:00) sin cambiarla de zona
const sumaMin = (local, min) => new Date(new Date(local.slice(0, 16) + ':00Z').getTime() + min * 60000).toISOString().slice(0, 16);
const sumaDia = (dia, n = 1) => new Date(new Date(dia.slice(0, 10) + 'T00:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);
const tieneZona = (s) => /([zZ]|[+-]\d\d:?\d\d)$/.test(s);

/**
 * opts: dir (carpeta donde guardar google.json), cifra/descifra (Buffer↔string, safeStorage), protegido() (¿se puede cifrar?),
 *       abrir(url) (navegador), confirmar({titulo, texto, detalle, botones}) → índice del botón, zona (IANA), base (para pruebas)
 */
function crearGoogle(opts) {
  const B = Object.assign({}, BASE, opts.base || {});
  const archivo = path.join(opts.dir, 'google.json');
  const zona = opts.zona || Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City';
  let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch {}
  let acceso = null;       // { token, vence }
  let refreshMem = null;   // si Windows no deja cifrar, la llave vive solo mientras Capri está abierta
  let conectando = null;
  const creados = new Map();   // lo que Capri hizo en esta sesión y se puede deshacer sin preguntar (botón Deshacer)
  const marca = (tipo, id, extra) => { if (id) { creados.set(tipo + ':' + id, extra || {}); if (creados.size > 200) creados.delete(creados.keys().next().value); } };

  const guarda = () => { try { fs.mkdirSync(opts.dir, { recursive: true }); fs.writeFileSync(archivo, JSON.stringify(cfg, null, 1)); } catch (e) { console.error('[google] no se guardó:', e.message); } };
  const sella = (s) => opts.protegido() ? opts.cifra(s).toString('base64') : null;
  const abre = (s) => { try { return s ? opts.descifra(Buffer.from(s, 'base64')) : null; } catch { return null; } };
  const secreto = () => abre(cfg.secreto);
  const refresh = () => refreshMem || abre(cfg.refresh);

  function estado() {
    const scopes = cfg.scopes || '';
    return {
      cliente: !!cfg.clientId, clientId: cfg.clientId ? cfg.clientId.replace(/^(.{8}).*(.{26})$/, '$1…$2') : '',
      conectada: !!refresh(), email: cfg.email || '', nombre: cfg.nombre || '', desde: cfg.desde || 0,
      caduco: !!cfg.caduco, cifrado: opts.protegido(), zona,
      servicios: Object.fromEntries(Object.entries(SERVICIO).map(([k, s]) => [k, !!refresh() && scopes.includes(s)])),
    };
  }

  // ---------- tu proyecto de Google Cloud ----------
  function configurar({ clientId, secreto: sec, json } = {}) {
    if (json) {
      let j; try { j = JSON.parse(json); } catch { throw new Error('Ese archivo no es el JSON que descarga Google Cloud.'); }
      const c = j.installed || j.web; if (!c) throw new Error('El JSON no trae «installed»: crea el cliente como «App de escritorio».');
      if (j.web) throw new Error('Ese cliente es de tipo «Aplicación web». Crea uno de tipo «App de escritorio».');
      clientId = c.client_id; sec = c.client_secret;
    }
    clientId = String(clientId || '').trim(); sec = String(sec || '').trim();
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) throw new Error('El Client ID termina en .apps.googleusercontent.com');
    if (!sec) throw new Error('Falta el secreto del cliente (client secret).');
    if (!opts.protegido()) throw new Error('Windows no me deja cifrar aquí, así que no guardo tu secreto. Abre Capri en tu sesión normal de Windows.');
    if (cfg.clientId && cfg.clientId !== clientId) { cfg.refresh = null; refreshMem = null; acceso = null; cfg.email = ''; }
    cfg.clientId = clientId; cfg.secreto = sella(sec); guarda(); return estado();
  }

  // ---------- entrar con tu cuenta ----------
  function conectar() {
    if (conectando) return conectando;
    if (!cfg.clientId || !secreto()) return Promise.reject(new Error('Primero pega tu Client ID y secreto (o carga el JSON) en Ajustes → Google.'));
    conectando = new Promise((resolve, reject) => {
      const verifier = b64url(crypto.randomBytes(32)), state = b64url(crypto.randomBytes(16));
      const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
      let redirect = '', listo = false;
      const fin = (err, val) => { if (listo) return; listo = true; clearTimeout(t); setTimeout(() => srv.close(), 1500); conectando = null; err ? reject(err) : resolve(val); };
      const pagina = (ok, msg) => `<!doctype html><meta charset="utf-8"><title>Capri · Google</title><body style="background:#05040a;color:#ffd0d4;font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0"><div style="border:1px solid #ff4d5e;padding:28px 36px;max-width:460px;box-shadow:0 0 30px #ff4d5e55"><div style="font:700 12px monospace;letter-spacing:.2em;color:#5ef6ff">CAPRI // ENLACE GOOGLE</div><h2 style="color:${ok ? '#5effa0' : '#ff4d5e'}">${ok ? 'Listo, choom.' : 'No se pudo.'}</h2><p>${msg}</p></div>`;
      const srv = http.createServer(async (req, res) => {
        const u = new URL(req.url, redirect);
        if (u.pathname !== '/') { res.writeHead(404); return res.end(); }
        const err = u.searchParams.get('error'), code = u.searchParams.get('code');
        if (!err && !code) { res.writeHead(404); return res.end(); }
        if (u.searchParams.get('state') !== state) { res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' }); return res.end(pagina(false, 'La respuesta no coincide con lo que pedí. Vuelve a darle Conectar en Capri.')); }
        if (err) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(pagina(false, err === 'access_denied' ? 'Le diste «Cancelar». Cuando quieras, vuelve a darle Conectar.' : 'Google dijo: ' + err)); return fin(new Error(err === 'access_denied' ? 'Cancelaste la entrada.' : 'Google dijo: ' + err)); }
        try {
          const tk = await post(B.token, { code, client_id: cfg.clientId, client_secret: secreto(), redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verifier });
          if (!tk.refresh_token) throw new Error('Google no me dio llave para quedarme conectada. Quita a Capri en myaccount.google.com/permissions y vuelve a conectar.');
          acceso = { token: tk.access_token, vence: Date.now() + (tk.expires_in || 3600) * 1000 };
          if (opts.protegido()) { cfg.refresh = sella(tk.refresh_token); refreshMem = null; } else { cfg.refresh = null; refreshMem = tk.refresh_token; }
          cfg.scopes = tk.scope || SCOPES.join(' '); cfg.caduco = false; cfg.desde = Date.now();
          try { const yo = await pide('GET', B.userinfo); cfg.email = yo.email || ''; cfg.nombre = yo.given_name || yo.name || ''; } catch {}
          guarda();
          const e = estado(), faltan = Object.entries(e.servicios).filter(([, v]) => !v).map(([k]) => k);
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
          res.end(pagina(true, `Ya estoy conectada a ${cfg.email || 'tu cuenta'}.${faltan.length ? ' Ojo: no me diste permiso para ' + faltan.join(', ') + '.' : ''} Cierra esta pestaña y vuelve conmigo~`));
          fin(null, e);
        } catch (x) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(pagina(false, String(x.message))); fin(x); }
      });
      const t = setTimeout(() => fin(new Error('Pasaron 5 minutos sin que entraras. Vuelve a darle Conectar.')), 5 * 60000);
      srv.on('error', (e) => fin(e));
      srv.listen(0, '127.0.0.1', () => {
        redirect = `http://127.0.0.1:${srv.address().port}/`;
        const q = new URLSearchParams({ client_id: cfg.clientId, redirect_uri: redirect, response_type: 'code', scope: SCOPES.join(' '), state,
          code_challenge: challenge, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' });
        if (cfg.email) q.set('login_hint', cfg.email);
        Promise.resolve(opts.abrir(B.auth + '?' + q)).catch((e) => fin(e));
      });
    });
    return conectando;
  }

  async function desconectar() {
    const r = refresh();
    if (r) { try { await fetch(B.revoke, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: r }) }); } catch {} }
    cfg.refresh = null; refreshMem = null; acceso = null; cfg.scopes = ''; cfg.caduco = false; guarda(); return estado();
  }
  function olvidarTodo() { cfg = {}; acceso = null; refreshMem = null; try { fs.rmSync(archivo, { force: true }); } catch {} return estado(); }

  // ---------- pedirle cosas a Google ----------
  async function post(url, form) {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error_description || j.error || 'HTTP ' + r.status); e.codigo = j.error; throw e; }
    return j;
  }
  async function token() {
    if (acceso && acceso.vence - Date.now() > 60000) return acceso.token;
    const r = refresh(); if (!r) { const e = new Error('No estoy conectada a tu Google. Ajustes → Google → Conectar.'); e.codigo = 'SIN_CUENTA'; throw e; }
    try {
      const tk = await post(B.token, { client_id: cfg.clientId, client_secret: secreto(), refresh_token: r, grant_type: 'refresh_token' });
      acceso = { token: tk.access_token, vence: Date.now() + (tk.expires_in || 3600) * 1000 };
      if (cfg.caduco) { cfg.caduco = false; guarda(); }
      return acceso.token;
    } catch (e) {
      if (e.codigo === 'invalid_grant') {
        cfg.refresh = null; refreshMem = null; acceso = null; cfg.caduco = true; guarda();
        const x = new Error('Google me desconectó (si tu proyecto sigue «En prueba», eso pasa cada 7 días). Dale Reconectar en Ajustes → Google.'); x.codigo = 'RECONECTAR'; throw x;
      }
      throw e;
    }
  }
  async function pide(metodo, url, { query, json, cuerpo, tipo, crudo } = {}, otra = true) {
    if (query) { const q = new URLSearchParams(); for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') [].concat(v).forEach((x) => q.append(k, x)); url += (url.includes('?') ? '&' : '?') + q; }
    const headers = { authorization: 'Bearer ' + await token() };
    let body; if (json !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); } else if (cuerpo !== undefined) { headers['content-type'] = tipo; body = cuerpo; }
    const r = await fetch(url, { method: metodo, headers, body });
    if (r.status === 401 && otra) { acceso = null; return pide(metodo, url, { json, cuerpo, tipo, crudo }, false); }
    if (r.status === 204) return {};
    if (!r.ok) {
      const j = await r.json().catch(() => ({})); const m = j.error?.message || j.error_description || 'HTTP ' + r.status;
      const act = m.match(/https:\/\/console\.(developers|cloud)\.google\.com\/[^\s"]+/);
      const e = new Error(/has not been used|is disabled/i.test(m) ? `Falta activar esa API en tu proyecto de Google Cloud${act ? ': ' + act[0] : ''} (luego espera un par de minutos).`
        : r.status === 403 && /insufficient/i.test(m) ? 'No me diste ese permiso al conectar. Dale Reconectar en Ajustes → Google y deja marcadas todas las casillas.' : m);
      e.status = r.status; throw e;
    }
    return crudo ? Buffer.from(await r.arrayBuffer()) : r.json();
  }
  const necesita = (srv) => { if (!estado().servicios[srv]) { const e = new Error(`No tengo permiso para ${{ gmail: 'Gmail', cal: 'Calendar', tasks: 'Tasks', drive: 'Drive', contactos: 'Contactos' }[srv]}. Dale Reconectar en Ajustes → Google y deja todas las casillas marcadas.`); e.codigo = 'PERMISO'; throw e; } };

  // ---------- Gmail ----------
  const cab = (m, n) => (m.payload?.headers || []).find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || '';
  async function gmailBuscar({ q = 'in:inbox is:unread', max = 10 } = {}) {
    necesita('gmail'); max = Math.min(Math.max(+max || 10, 1), 25);
    const l = await pide('GET', B.gmail + '/messages', { query: { q, maxResults: max } });
    const ms = await Promise.all((l.messages || []).map((m) => pide('GET', B.gmail + '/messages/' + m.id, { query: { format: 'metadata', metadataHeaders: ['From', 'Subject', 'Date'] } })));
    return { q, total: l.resultSizeEstimate || ms.length, correos: ms.map((m) => ({ id: m.id, de: cab(m, 'From'), asunto: cab(m, 'Subject') || '(sin asunto)', fecha: cab(m, 'Date'),
      extracto: corta(htmlATexto(m.snippet), 200), noLeido: (m.labelIds || []).includes('UNREAD'), importante: (m.labelIds || []).includes('IMPORTANT') })) };
  }
  function partes(p, out = { plano: '', html: '', adjuntos: [] }) {
    if (!p) return out;
    if (p.filename && p.body?.attachmentId) out.adjuntos.push(p.filename);
    else if (p.mimeType === 'text/plain' && p.body?.data && !out.plano) out.plano = deB64url(p.body.data).toString('utf8');
    else if (p.mimeType === 'text/html' && p.body?.data && !out.html) out.html = deB64url(p.body.data).toString('utf8');
    for (const s of p.parts || []) partes(s, out);
    return out;
  }
  async function gmailLeer({ id }) {
    necesita('gmail'); if (!id) throw new Error('¿Cuál correo? (falta id)');
    const m = await pide('GET', B.gmail + '/messages/' + encodeURIComponent(id), { query: { format: 'full' } });
    const p = partes(m.payload); const texto = (p.plano || htmlATexto(p.html) || m.snippet || '').replace(/\r/g, '');
    return { id: m.id, hilo: m.threadId, de: cab(m, 'From'), para: cab(m, 'To'), cc: cab(m, 'Cc'), asunto: cab(m, 'Subject'), fecha: cab(m, 'Date'),
      texto: corta(texto, 12000), adjuntos: p.adjuntos, noLeido: (m.labelIds || []).includes('UNREAD') };
  }
  async function armaCorreo({ para, cc, asunto, cuerpo, responderA }) {
    let hilo, extra = [];
    if (responderA) {
      const o = await pide('GET', B.gmail + '/messages/' + encodeURIComponent(responderA), { query: { format: 'metadata', metadataHeaders: ['From', 'Reply-To', 'Subject', 'Message-ID', 'References'] } });
      hilo = o.threadId; const mid = cab(o, 'Message-ID');
      if (!para) para = cab(o, 'Reply-To') || cab(o, 'From');
      if (!asunto) { const s = cab(o, 'Subject'); asunto = /^re:/i.test(s) ? s : 'Re: ' + s; }
      if (mid) extra = ['In-Reply-To: ' + mid, 'References: ' + ((cab(o, 'References') + ' ' + mid).trim())];
    }
    const to = listaCorreos(para), ccs = listaCorreos(cc);
    if (!to.length) throw new Error('¿A quién se lo mando? (falta «para»)');
    const lineas = ['To: ' + to.map(hdr).join(', '), ...(ccs.length ? ['Cc: ' + ccs.map(hdr).join(', ')] : []), 'Subject: ' + hdr(asunto || '(sin asunto)'), ...extra,
      'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
      Buffer.from(String(cuerpo || ''), 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n')];
    return { raw: b64url(lineas.join('\r\n')), hilo, to, ccs, asunto: asunto || '(sin asunto)', cuerpo: String(cuerpo || '') };
  }
  async function gmailBorrador(a) {
    necesita('gmail'); const c = await armaCorreo(a);
    const d = await pide('POST', B.gmail + '/drafts', { json: { message: { raw: c.raw, threadId: c.hilo } } }); marca('borrador', d.id);
    return { hecho: 'borrador', id: d.id, para: c.to.join(', '), asunto: c.asunto, enlace: 'https://mail.google.com/mail/u/0/#drafts' };
  }
  async function gmailEnviar(a) {
    necesita('gmail'); const c = await armaCorreo(a);
    const r = await opts.confirmar({ titulo: 'Capri quiere mandar un correo', texto: `¿Mando este correo a ${c.to.join(', ')}?`,
      detalle: `Para: ${c.to.join(', ')}${c.ccs.length ? '\nCC: ' + c.ccs.join(', ') : ''}\nAsunto: ${c.asunto}\n\n${corta(c.cuerpo, 1500)}`,
      botones: ['Enviar', 'Dejarlo en borradores', 'No'] });
    if (r === 1) { const d = await pide('POST', B.gmail + '/drafts', { json: { message: { raw: c.raw, threadId: c.hilo } } }); return { hecho: 'borrador', id: d.id, para: c.to.join(', '), asunto: c.asunto, nota: 'Kiga prefirió dejarlo en borradores.' }; }
    if (r !== 0) return { hecho: 'cancelado', nota: 'Kiga dijo que no lo mandara.' };
    const s = await pide('POST', B.gmail + '/messages/send', { json: { raw: c.raw, threadId: c.hilo } });
    return { hecho: 'enviado', id: s.id, para: c.to.join(', '), asunto: c.asunto };
  }
  async function gmailEtiquetas(id, quitar, poner) { necesita('gmail'); if (!id) throw new Error('¿Cuál correo? (falta id)'); await pide('POST', B.gmail + '/messages/' + encodeURIComponent(id) + '/modify', { json: { removeLabelIds: quitar, addLabelIds: poner } }); return { hecho: 'ok', id }; }

  // ---------- Calendar ----------
  const cuando = (e) => e.start?.dateTime ? { inicio: e.start.dateTime, fin: e.end?.dateTime } : { inicio: e.start?.date, fin: e.end?.date, todoElDia: true };
  async function calAgenda({ desde, hasta, dias, q } = {}) {
    necesita('cal');
    const ini = desde ? (desde.length <= 10 ? new Date(desde + 'T00:00:00') : new Date(desde)) : new Date();
    const fin = hasta ? (hasta.length <= 10 ? new Date(hasta + 'T23:59:59') : new Date(hasta)) : new Date(ini.getTime() + Math.min(+dias || 7, 60) * 86400000);
    const cals = (await pide('GET', B.cal + '/users/me/calendarList', { query: { minAccessRole: 'reader' } })).items || [];
    const ver = cals.filter((c) => c.selected || c.primary).slice(0, 12);
    const listas = await Promise.all(ver.map((c) => pide('GET', B.cal + '/calendars/' + encodeURIComponent(c.id) + '/events', {
      query: { timeMin: ini.toISOString(), timeMax: fin.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: 50, q } })
      .then((r) => (r.items || []).map((e) => ({ id: e.id, calendario: c.primary ? 'primary' : c.id, nombreCal: c.primary ? '' : (c.summaryOverride || c.summary), titulo: e.summary || '(sin título)',
        ...cuando(e), lugar: e.location || '', notas: corta(htmlATexto(e.description), 300), invitados: (e.attendees || []).length, enlace: e.hangoutLink || '' })))
      .catch(() => [])));
    const ev = listas.flat().sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));
    return { desde: ini.toISOString(), hasta: fin.toISOString(), zona, eventos: ev.slice(0, 60) };
  }
  function horario({ inicio, fin, todoElDia, duracionMin }) {
    if (!inicio) throw new Error('¿Cuándo? (falta «inicio», como 2026-12-14T10:00)');
    if (todoElDia || /^\d{4}-\d\d-\d\d$/.test(inicio)) { const d = inicio.slice(0, 10); return { start: { date: d }, end: { date: fin ? sumaDia(fin.slice(0, 10)) : sumaDia(d) } }; }
    const f = fin || (tieneZona(inicio) ? new Date(new Date(inicio).getTime() + (+duracionMin || 60) * 60000).toISOString() : sumaMin(inicio, +duracionMin || 60));
    const t = (s) => tieneZona(s) ? { dateTime: s } : { dateTime: s.length === 16 ? s + ':00' : s, timeZone: zona };
    return { start: t(inicio), end: t(f) };
  }
  async function calCrear(a) {
    necesita('cal');
    const ev = { summary: a.titulo || 'Evento', location: a.lugar || undefined, description: a.notas || undefined, ...horario(a) };
    if (a.avisoMin !== undefined && a.avisoMin !== null && a.avisoMin !== '') ev.reminders = { useDefault: false, overrides: [{ method: 'popup', minutes: Math.max(0, +a.avisoMin || 0) }] };
    let invitar = [];
    if (a.invitados) {
      invitar = listaCorreos(a.invitados).map((t) => (t.match(/<([^>]+)>/) || [, t])[1].trim());
      const r = await opts.confirmar({ titulo: 'Capri quiere invitar gente', texto: `¿Creo «${ev.summary}» y le mando invitación a ${invitar.join(', ')}?`,
        detalle: `${ev.summary}\n${ev.start.dateTime || ev.start.date}${ev.location ? '\n' + ev.location : ''}\n\nInvitados: ${invitar.join(', ')}\nGoogle les manda un correo con la invitación.`,
        botones: ['Crear e invitar', 'Crear sin invitar', 'No'] });
      if (r === 2 || r < 0) return { hecho: 'cancelado', nota: 'Kiga dijo que no.' };
      if (r === 0) ev.attendees = invitar.map((email) => ({ email })); else invitar = [];
    }
    const e = await pide('POST', B.cal + '/calendars/primary/events', { query: { sendUpdates: invitar.length ? 'all' : 'none' }, json: ev });
    if (!invitar.length) marca('evento', e.id);
    return { hecho: 'creado', id: e.id, calendario: 'primary', titulo: e.summary, ...cuando(e), invitados: invitar, enlace: e.htmlLink };
  }
  async function calCambiar(a) {
    necesita('cal'); if (!a.id) throw new Error('¿Cuál evento? (falta id)');
    const cal = a.calendario || 'primary', url = B.cal + '/calendars/' + encodeURIComponent(cal) + '/events/' + encodeURIComponent(a.id);
    const patch = {}; if (a.titulo) patch.summary = a.titulo; if (a.lugar !== undefined) patch.location = a.lugar; if (a.notas !== undefined) patch.description = a.notas;
    if (a.inicio) Object.assign(patch, horario(a));
    const viejo = await pide('GET', url);
    if ((viejo.attendees || []).length > 1) {
      const r = await opts.confirmar({ titulo: 'Capri quiere cambiar un evento con invitados', texto: `«${viejo.summary}» tiene ${viejo.attendees.length} invitados. ¿Lo cambio y les aviso?`,
        detalle: JSON.stringify(patch, null, 1).slice(0, 800), botones: ['Cambiar y avisarles', 'No'] });
      if (r !== 0) return { hecho: 'cancelado', nota: 'Kiga dijo que no.' };
    }
    const e = await pide('PATCH', url, { query: { sendUpdates: (viejo.attendees || []).length > 1 ? 'all' : 'none' }, json: patch });
    return { hecho: 'cambiado', id: e.id, titulo: e.summary, ...cuando(e), enlace: e.htmlLink };
  }
  async function calBorrar({ id, calendario }) {
    necesita('cal'); if (!id) throw new Error('¿Cuál evento? (falta id)');
    const url = B.cal + '/calendars/' + encodeURIComponent(calendario || 'primary') + '/events/' + encodeURIComponent(id);
    const e = await pide('GET', url); const w = cuando(e);
    const r = await opts.confirmar({ titulo: 'Capri quiere borrar un evento', texto: `¿Borro «${e.summary || '(sin título)'}»?`,
      detalle: `${e.summary || ''}\n${w.inicio}${(e.attendees || []).length > 1 ? '\n\nTiene invitados: Google les avisará que se canceló.' : ''}`, botones: ['Borrar', 'No'] });
    if (r !== 0) return { hecho: 'cancelado', nota: 'Kiga dijo que no lo borrara.' };
    await pide('DELETE', url, { query: { sendUpdates: (e.attendees || []).length > 1 ? 'all' : 'none' } });
    return { hecho: 'borrado', titulo: e.summary };
  }

  // ---------- Tasks ----------
  async function lista(nombre) {
    const ls = (await pide('GET', B.tasks + '/users/@me/lists', { query: { maxResults: 50 } })).items || [];
    if (!ls.length) throw new Error('No tienes listas en Google Tasks.');
    return (nombre && ls.find((l) => l.title.toLowerCase() === String(nombre).toLowerCase())) || ls[0];
  }
  async function tasksLista({ lista: n, completadas } = {}) {
    necesita('tasks'); const l = await lista(n);
    const t = (await pide('GET', B.tasks + '/lists/' + l.id + '/tasks', { query: { showCompleted: completadas ? 'true' : 'false', showHidden: completadas ? 'true' : 'false', maxResults: 100 } })).items || [];
    return { lista: l.title, tareas: t.map((x) => ({ id: x.id, titulo: x.title, notas: corta(x.notes, 200), vence: x.due ? x.due.slice(0, 10) : '', hecha: x.status === 'completed' })) };
  }
  async function tasksCrear({ titulo, notas, vence, lista: n }) {
    necesita('tasks'); if (!titulo) throw new Error('¿Qué pendiente? (falta «titulo»)'); const l = await lista(n);
    const t = await pide('POST', B.tasks + '/lists/' + l.id + '/tasks', { json: { title: titulo, notes: notas || undefined, due: vence ? vence.slice(0, 10) + 'T00:00:00.000Z' : undefined } });
    marca('tarea', t.id, { lista: l.id });
    return { hecho: 'creada', id: t.id, lista: l.title, titulo: t.title, vence: vence ? vence.slice(0, 10) : '' };
  }
  async function tasksEstado({ id, lista: n }, hecha) {
    necesita('tasks'); if (!id) throw new Error('¿Cuál pendiente? (falta id)'); const l = await lista(n);
    const t = await pide('PATCH', B.tasks + '/lists/' + l.id + '/tasks/' + encodeURIComponent(id), { json: hecha ? { status: 'completed' } : { status: 'needsAction', completed: null } });
    if (hecha) marca('completada', t.id, { lista: l.id });
    return { hecho: hecha ? 'completada' : 'reabierta', id: t.id, titulo: t.title };
  }
  async function tasksBorrar({ id, lista: n }) {
    necesita('tasks'); if (!id) throw new Error('¿Cuál pendiente? (falta id)'); const l = await lista(n);
    const url = B.tasks + '/lists/' + l.id + '/tasks/' + encodeURIComponent(id); const t = await pide('GET', url);
    const r = await opts.confirmar({ titulo: 'Capri quiere borrar un pendiente', texto: `¿Borro «${t.title}» de ${l.title}?`, detalle: t.notes || '', botones: ['Borrar', 'No'] });
    if (r !== 0) return { hecho: 'cancelado', nota: 'Kiga dijo que no lo borrara.' };
    await pide('DELETE', url); return { hecho: 'borrada', titulo: t.title };
  }

  // ---------- Drive ----------
  const TIPOS = { 'application/vnd.google-apps.document': 'Doc', 'application/vnd.google-apps.spreadsheet': 'Hoja', 'application/vnd.google-apps.presentation': 'Presentación',
    'application/vnd.google-apps.folder': 'Carpeta', 'application/pdf': 'PDF', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel' };
  const comillas = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  async function driveBuscar({ q, max = 10 } = {}) {
    necesita('drive'); max = Math.min(Math.max(+max || 10, 1), 30);
    const query = { pageSize: max, fields: 'files(id,name,mimeType,modifiedTime,webViewLink,size,owners(displayName))', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' };
    if (q) query.q = `(name contains '${comillas(q)}' or fullText contains '${comillas(q)}') and trashed = false`; else { query.q = 'trashed = false'; query.orderBy = 'modifiedTime desc'; }
    const r = await pide('GET', B.drive + '/files', { query });
    return { q: q || '(recientes)', archivos: (r.files || []).map((f) => ({ id: f.id, nombre: f.name, tipo: TIPOS[f.mimeType] || f.mimeType, modificado: f.modifiedTime, enlace: f.webViewLink, tam: f.size ? +f.size : undefined })) };
  }
  async function driveLeer({ id }) {
    necesita('drive'); if (!id) throw new Error('¿Cuál archivo? (falta id)');
    const f = await pide('GET', B.drive + '/files/' + encodeURIComponent(id), { query: { fields: 'id,name,mimeType,size,webViewLink', supportsAllDrives: 'true' } });
    const exp = { 'application/vnd.google-apps.document': 'text/plain', 'application/vnd.google-apps.presentation': 'text/plain', 'application/vnd.google-apps.spreadsheet': 'text/csv' }[f.mimeType];
    const base = { id: f.id, nombre: f.name, tipo: TIPOS[f.mimeType] || f.mimeType, enlace: f.webViewLink };
    if (exp) return { ...base, texto: corta((await pide('GET', B.drive + '/files/' + f.id + '/export', { query: { mimeType: exp }, crudo: true })).toString('utf8'), 60000) };
    if (f.mimeType === 'application/vnd.google-apps.folder') return { ...base, ...(await driveCarpeta(f.id)) };
    if (/^application\/vnd\.google-apps/.test(f.mimeType)) throw new Error('Ese tipo de archivo de Google no lo puedo leer.');
    if (+f.size > 15 * 1024 * 1024) throw new Error('Pesa más de 15 MB: ábrelo tú en Drive y te ayudo con la parte que quieras.');
    const buf = await pide('GET', B.drive + '/files/' + f.id, { query: { alt: 'media', supportsAllDrives: 'true' }, crudo: true });
    if (/^text\/|json|xml|csv|markdown/.test(f.mimeType)) return { ...base, texto: corta(buf.toString('utf8'), 60000) };
    return { ...base, binario: buf.toString('base64'), mime: f.mimeType };   // PDF, Word, Excel…: la página los lee con su lector
  }
  async function driveCarpeta(id) {
    const r = await pide('GET', B.drive + '/files', { query: { q: `'${comillas(id)}' in parents and trashed = false`, pageSize: 50, fields: 'files(id,name,mimeType,modifiedTime,webViewLink)', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' } });
    return { archivos: (r.files || []).map((f) => ({ id: f.id, nombre: f.name, tipo: TIPOS[f.mimeType] || f.mimeType, modificado: f.modifiedTime, enlace: f.webViewLink })) };
  }
  async function driveCrear({ titulo, texto, csv }, tipo) {
    const meta = { name: titulo || (tipo === 'hoja' ? 'Hoja de Capri' : 'Documento de Capri'), mimeType: tipo === 'hoja' ? 'application/vnd.google-apps.spreadsheet' : 'application/vnd.google-apps.document' };
    const borde = 'capri' + crypto.randomBytes(8).toString('hex');
    const cuerpo = `--${borde}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${borde}\r\nContent-Type: ${tipo === 'hoja' ? 'text/csv' : 'text/plain'}; charset=UTF-8\r\n\r\n${tipo === 'hoja' ? (csv || texto || '') : (texto || '')}\r\n--${borde}--`;
    const f = await pide('POST', B.upload + '/files', { query: { uploadType: 'multipart', fields: 'id,name,webViewLink' }, cuerpo, tipo: 'multipart/related; boundary=' + borde });
    marca('archivo-drive', f.id);
    return { hecho: 'creado', id: f.id, nombre: f.name, enlace: f.webViewLink };
  }

  // ---------- Contactos ----------
  async function contactos({ q } = {}) {
    necesita('contactos'); if (!q) throw new Error('¿A quién busco? (falta q)');
    const mask = 'names,emailAddresses,phoneNumbers';
    const [a, b] = await Promise.all([
      pide('GET', B.people + '/people:searchContacts', { query: { query: q, readMask: mask, pageSize: 10 } }).catch(() => ({})),
      pide('GET', B.people + '/otherContacts:search', { query: { query: q, readMask: 'names,emailAddresses', pageSize: 10 } }).catch(() => ({})),
    ]);
    const vistos = new Set(), out = [];
    for (const r of [...(a.results || []), ...(b.results || [])]) {
      const p = r.person || {}; const correos = (p.emailAddresses || []).map((e) => e.value).filter((e) => e && !vistos.has(e));
      correos.forEach((e) => vistos.add(e)); if (!correos.length && !(p.phoneNumbers || []).length) continue;
      out.push({ nombre: p.names?.[0]?.displayName || '', correos, telefonos: (p.phoneNumbers || []).map((t) => t.value).slice(0, 3) });
    }
    return { q, contactos: out.slice(0, 10) };
  }

  // Deshacer: solo lo que Capri misma hizo en esta sesión (para todo lo demás, borrar pregunta)
  async function deshacer({ tipo, id }) {
    const k = tipo + ':' + id, x = creados.get(k); if (!x) throw new Error('Eso ya no lo puedo deshacer (solo lo que hice en esta sesión).');
    if (tipo === 'evento') await pide('DELETE', B.cal + '/calendars/primary/events/' + encodeURIComponent(id), { query: { sendUpdates: 'none' } });
    else if (tipo === 'tarea') await pide('DELETE', B.tasks + '/lists/' + x.lista + '/tasks/' + encodeURIComponent(id));
    else if (tipo === 'completada') await pide('PATCH', B.tasks + '/lists/' + x.lista + '/tasks/' + encodeURIComponent(id), { json: { status: 'needsAction', completed: null } });
    else if (tipo === 'borrador') await pide('DELETE', B.gmail + '/drafts/' + encodeURIComponent(id));
    else if (tipo === 'archivo') await gmailEtiquetas(id, [], ['INBOX']);
    else if (tipo === 'leido') await gmailEtiquetas(id, [], ['UNREAD']);
    else if (tipo === 'archivo-drive') await pide('PATCH', B.drive + '/files/' + encodeURIComponent(id), { json: { trashed: true } });   // a la papelera, no para siempre
    else throw new Error('tipo desconocido');
    creados.delete(k); return { hecho: 'deshecho', tipo, id };
  }

  const ACCIONES = {
    'gmail.buscar': gmailBuscar, 'gmail.leer': gmailLeer, 'gmail.borrador': gmailBorrador, 'gmail.enviar': gmailEnviar,
    'gmail.archivar': async ({ id }) => { const r = await gmailEtiquetas(id, ['INBOX'], []); marca('archivo', id); return r; },
    'gmail.leido': async ({ id }) => { const r = await gmailEtiquetas(id, ['UNREAD'], []); marca('leido', id); return r; },
    'gmail.noleido': ({ id }) => gmailEtiquetas(id, [], ['UNREAD']), 'gmail.desarchivar': ({ id }) => gmailEtiquetas(id, [], ['INBOX']),
    'cal.agenda': calAgenda, 'cal.crear': calCrear, 'cal.cambiar': calCambiar, 'cal.borrar': calBorrar,
    'tasks.lista': tasksLista, 'tasks.crear': tasksCrear, 'tasks.completar': (a) => tasksEstado(a, true), 'tasks.reabrir': (a) => tasksEstado(a, false), 'tasks.borrar': tasksBorrar,
    'drive.buscar': driveBuscar, 'drive.leer': driveLeer, 'docs.crear': (a) => driveCrear(a, 'doc'), 'sheets.crear': (a) => driveCrear(a, 'hoja'),
    'contactos.buscar': contactos, deshacer,
  };
  async function hacer(accion, args) {
    const f = ACCIONES[String(accion || '').toLowerCase()];
    if (!f) throw new Error('No conozco «' + accion + '». Puedo: ' + Object.keys(ACCIONES).join(', '));
    return f(args && typeof args === 'object' ? args : {});
  }

  return { estado, configurar, conectar, desconectar, olvidarTodo, hacer, acciones: Object.keys(ACCIONES), _token: token };
}

module.exports = { crearGoogle, SCOPES, htmlATexto, hoyLocal };
