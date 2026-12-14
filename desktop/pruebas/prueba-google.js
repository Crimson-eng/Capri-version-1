// Prueba de desktop/google.js contra un Google de mentira (sin internet ni cuenta real).
// node desktop/pruebas/prueba-google.js
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { crearGoogle } = require('../google');

const B64 = (s) => Buffer.from(s).toString('base64url');
const estado = { tokens: 0, refrescos: 0, enviados: [], borradores: [], eventos: [], tareas: [{ id: 't1', title: 'Comprar gasas', status: 'needsAction', due: '2026-12-13T00:00:00.000Z' }], borrados: [], caducar: false, subidas: [] };
let verifier = null;

const srv = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  const u = new URL(req.url, 'http://x'); const p = u.pathname;
  const json = (o, st = 200) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (p === '/token') {
    const f = new URLSearchParams(body);
    if (f.get('grant_type') === 'authorization_code') {
      assert.equal(f.get('code'), 'CODIGO'); assert.equal(f.get('client_secret'), 'GOCSPX-secreto'); assert.ok(f.get('code_verifier')); verifier = f.get('code_verifier');
      estado.tokens++; return json({ access_token: 'AT1', expires_in: 3600, refresh_token: 'RT1', scope: 'openid email https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/tasks https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/contacts.readonly' });
    }
    if (f.get('grant_type') === 'refresh_token') {
      if (estado.caducar) return json({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }, 400);
      assert.equal(f.get('refresh_token'), 'RT1'); estado.refrescos++; return json({ access_token: 'AT2', expires_in: 3600 });
    }
  }
  if (p === '/revoke') return json({});
  if (req.headers.authorization !== 'Bearer AT1' && req.headers.authorization !== 'Bearer AT2') return json({ error: { message: 'bad token' } }, 401);
  if (p === '/userinfo') return json({ email: 'kiga@example.com', given_name: 'Kiga' });
  // Gmail
  if (p === '/gmail/messages' && req.method === 'GET') return json({ resultSizeEstimate: 2, messages: [{ id: 'm1' }, { id: 'm2' }] });
  if (p === '/gmail/messages/m1') return json({ id: 'm1', threadId: 'h1', labelIds: ['UNREAD', 'INBOX', 'IMPORTANT'], snippet: 'Hola &amp; adiós',
    payload: { headers: [{ name: 'From', value: 'Ana <ana@example.com>' }, { name: 'Subject', value: 'Guardia del sábado' }, { name: 'Message-ID', value: '<abc@mail>' }, { name: 'Date', value: 'Sat, 12 Dec 2026' }],
      mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/html', body: { data: B64('<p>¿Me cambias la <b>guardia</b>?</p><style>x{}</style>') } }, { mimeType: 'application/pdf', filename: 'rol.pdf', body: { attachmentId: 'a1' } }] } });
  if (p === '/gmail/messages/m2') return json({ id: 'm2', threadId: 'h2', labelIds: ['INBOX'], snippet: 'promo', payload: { headers: [{ name: 'From', value: 'Tienda <x@t.com>' }, { name: 'Subject', value: 'Ofertas' }] } });
  if (p === '/gmail/drafts' && req.method === 'POST') { const j = JSON.parse(body); estado.borradores.push(j); return json({ id: 'd' + estado.borradores.length }); }
  if (p.startsWith('/gmail/drafts/') && req.method === 'DELETE') { estado.borrados.push(p); res.writeHead(204); return res.end(); }
  if (p === '/gmail/messages/send') { estado.enviados.push(JSON.parse(body)); return json({ id: 's1' }); }
  if (/\/gmail\/messages\/\w+\/modify/.test(p)) return json({});
  // Calendar
  if (p === '/cal/users/me/calendarList') return json({ items: [{ id: 'kiga@example.com', primary: true, selected: true }, { id: 'fest', summary: 'Festivos', selected: true }, { id: 'oculto', summary: 'x', selected: false }] });
  if (/^\/cal\/calendars\/[^/]+\/events$/.test(p) && req.method === 'GET') {
    assert.ok(!p.includes('oculto'));
    return json({ items: p.includes('fest') ? [{ id: 'f1', summary: 'Navidad', start: { date: '2026-12-25' }, end: { date: '2026-12-26' } }] : [{ id: 'e1', summary: 'Cardio', start: { dateTime: '2026-12-14T10:00:00-06:00' }, end: { dateTime: '2026-12-14T11:00:00-06:00' }, location: 'Hospital' }] });
  }
  if (p === '/cal/calendars/primary/events' && req.method === 'POST') { const j = JSON.parse(body); j.q = u.searchParams.get('sendUpdates'); estado.eventos.push(j); return json({ id: 'ev' + estado.eventos.length, summary: j.summary, start: j.start, end: j.end, htmlLink: 'https://calendar.google.com/x' }); }
  if (/^\/cal\/calendars\/primary\/events\/\w+$/.test(p)) {
    if (req.method === 'GET') return json({ id: 'e1', summary: 'Cardio', start: { dateTime: '2026-12-14T10:00:00-06:00' }, attendees: [] });
    if (req.method === 'DELETE') { estado.borrados.push(p); res.writeHead(204); return res.end(); }
    if (req.method === 'PATCH') { const j = JSON.parse(body); return json({ id: 'e1', summary: j.summary || 'Cardio', start: j.start, end: j.end }); }
  }
  // Tasks
  if (p === '/tasks/users/@me/lists') return json({ items: [{ id: 'L1', title: 'Mis tareas' }] });
  if (p === '/tasks/lists/L1/tasks' && req.method === 'GET') return json({ items: estado.tareas });
  if (p === '/tasks/lists/L1/tasks' && req.method === 'POST') { const j = JSON.parse(body); const t = { id: 't' + (estado.tareas.length + 1), ...j }; estado.tareas.push(t); return json(t); }
  if (/^\/tasks\/lists\/L1\/tasks\/\w+$/.test(p)) { const id = p.split('/').pop(); const t = estado.tareas.find((x) => x.id === id);
    if (req.method === 'GET') return json(t); if (req.method === 'PATCH') { Object.assign(t, JSON.parse(body)); return json(t); }
    if (req.method === 'DELETE') { estado.borrados.push(p); estado.tareas = estado.tareas.filter((x) => x.id !== id); res.writeHead(204); return res.end(); } }
  // Drive
  if (p === '/drive/files' && req.method === 'GET') return json({ files: [{ id: 'f1', name: 'Apuntes cardio', mimeType: 'application/vnd.google-apps.document', modifiedTime: '2026-12-01T00:00:00Z', webViewLink: 'https://docs.google.com/d/f1' }] });
  if (p === '/drive/files/f1' && req.method === 'GET') return json({ id: 'f1', name: 'Apuntes cardio', mimeType: 'application/vnd.google-apps.document', webViewLink: 'https://docs.google.com/d/f1' });
  if (p === '/drive/files/f1/export') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('IAM: dolor torácico…'); }
  if (p === '/drive/files/f2' && req.method === 'GET' && !u.searchParams.get('alt')) return json({ id: 'f2', name: 'guia.pdf', mimeType: 'application/pdf', size: '20' });
  if (p === '/drive/files/f2') { res.writeHead(200); return res.end(Buffer.from('%PDF-1.4 fake')); }
  if (p === '/drive/files/x9') return json({ error: { message: 'Google Drive API has not been used in project 123 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=123 then retry.' } }, 403);
  if (p === '/upload/files') { estado.subidas.push({ tipo: req.headers['content-type'], body }); return json({ id: 'nuevo1', name: JSON.parse(body.split('\r\n')[3]).name, webViewLink: 'https://docs.google.com/d/nuevo1' }); }
  if (p === '/drive/files/nuevo1' && req.method === 'PATCH') { estado.borrados.push('trash:' + p); return json({}); }
  // People
  if (p === '/people/people:searchContacts') return json({ results: [{ person: { names: [{ displayName: 'Mamá' }], emailAddresses: [{ value: 'mama@example.com' }], phoneNumbers: [{ value: '449 000 0000' }] } }] });
  if (p === '/people/otherContacts:search') return json({ results: [{ person: { emailAddresses: [{ value: 'mama@example.com' }] } }] });
  json({ error: { message: 'no existe ' + req.method + ' ' + p } }, 404);
});

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const G = `http://127.0.0.1:${srv.address().port}`;
  const base = { auth: G + '/auth', token: G + '/token', revoke: G + '/revoke', userinfo: G + '/userinfo', gmail: G + '/gmail', cal: G + '/cal', tasks: G + '/tasks', drive: G + '/drive', upload: G + '/upload', people: G + '/people' };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-google-'));
  const respuestas = []; let pregunto = [];
  const mk = () => crearGoogle({ dir, base, zona: 'America/Mexico_City', protegido: () => true,
    cifra: (s) => Buffer.from('ENC:' + s), descifra: (b) => { const s = b.toString(); assert.ok(s.startsWith('ENC:')); return s.slice(4); },
    abrir: async (url) => { const u = new URL(url); assert.equal(u.searchParams.get('code_challenge_method'), 'S256'); assert.equal(u.searchParams.get('access_type'), 'offline');
      const r = await fetch(u.searchParams.get('redirect_uri') + '?code=CODIGO&state=' + u.searchParams.get('state')); assert.ok((await r.text()).includes('Listo')); },
    confirmar: async (q) => { pregunto.push(q); return respuestas.length ? respuestas.shift() : 0; } });
  let g = mk();
  const ok = (m) => console.log('✔ ' + m);

  await assert.rejects(g.conectar(), /Client ID/); ok('sin proyecto no conecta');
  assert.throws(() => g.configurar({ json: JSON.stringify({ web: { client_id: 'a.apps.googleusercontent.com', client_secret: 'b' } }) }), /escritorio/); ok('rechaza cliente web');
  g.configurar({ json: JSON.stringify({ installed: { client_id: '123-abc.apps.googleusercontent.com', client_secret: 'GOCSPX-secreto' } }) });
  const guardado = fs.readFileSync(path.join(dir, 'google.json'), 'utf8'); assert.ok(!guardado.includes('GOCSPX-secreto')); ok('secreto guardado cifrado');
  const e = await g.conectar(); assert.equal(e.email, 'kiga@example.com'); assert.ok(e.conectada); assert.equal(e.servicios.gmail, true); assert.equal(e.servicios.contactos, true);
  assert.ok(!fs.readFileSync(path.join(dir, 'google.json'), 'utf8').includes('RT1')); ok('conecta con PKCE y guarda la llave cifrada');

  g = mk(); assert.ok(g.estado().conectada); ok('sigue conectada al reabrir Capri');
  const c = await g.hacer('gmail.buscar', {}); assert.equal(c.correos.length, 2); assert.equal(c.correos[0].noLeido, true); assert.equal(c.correos[0].extracto, 'Hola & adiós'); assert.equal(estado.refrescos, 1); ok('gmail.buscar (renueva el acceso solo)');
  const m = await g.hacer('gmail.leer', { id: 'm1' }); assert.ok(m.texto.includes('¿Me cambias la guardia?')); assert.ok(!m.texto.includes('x{}')); assert.deepEqual(m.adjuntos, ['rol.pdf']); ok('gmail.leer (HTML → texto, adjuntos)');
  const d = await g.hacer('gmail.borrador', { responderA: 'm1', cuerpo: 'Sí, va. Saludos — Kiga' }); assert.equal(d.para, 'Ana <ana@example.com>');
  const raw = Buffer.from(estado.borradores[0].message.raw, 'base64url').toString(); assert.ok(raw.includes('In-Reply-To: <abc@mail>')); assert.ok(/Subject: =\?UTF-8\?B\?/.test(raw)); assert.equal(estado.borradores[0].message.threadId, 'h1');
  assert.ok(Buffer.from(raw.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString().includes('— Kiga')); ok('gmail.borrador responde en el mismo hilo con acentos');
  await assert.rejects(g.hacer('gmail.enviar', { para: 'no es correo', cuerpo: 'x' }), /no parece/); ok('rechaza correos inválidos');
  respuestas.push(2); let r = await g.hacer('gmail.enviar', { para: 'ana@example.com', asunto: 'Hola', cuerpo: 'x' }); assert.equal(r.hecho, 'cancelado'); assert.equal(estado.enviados.length, 0); assert.ok(pregunto.pop().detalle.includes('ana@example.com')); ok('enviar pregunta y respeta el «No»');
  respuestas.push(1); r = await g.hacer('gmail.enviar', { para: 'ana@example.com', asunto: 'Hola', cuerpo: 'x' }); assert.equal(r.hecho, 'borrador'); assert.equal(estado.enviados.length, 0); ok('enviar → «Dejarlo en borradores»');
  respuestas.push(0); r = await g.hacer('gmail.enviar', { para: 'ana@example.com', asunto: 'Hola', cuerpo: 'x' }); assert.equal(r.hecho, 'enviado'); assert.equal(estado.enviados.length, 1); ok('enviar con «Enviar»');

  const a = await g.hacer('cal.agenda', { dias: 7 }); assert.equal(a.eventos.length, 2); assert.equal(a.eventos[0].titulo, 'Cardio'); assert.equal(a.eventos[1].todoElDia, true); ok('cal.agenda junta calendarios visibles');
  pregunto = []; r = await g.hacer('cal.crear', { titulo: 'Dentista', inicio: '2026-12-18T17:30', avisoMin: 30 }); const ev = estado.eventos[0];
  assert.deepEqual(ev.start, { dateTime: '2026-12-18T17:30:00', timeZone: 'America/Mexico_City' }); assert.equal(ev.end.dateTime, '2026-12-18T18:30:00'); assert.equal(ev.q, 'none'); assert.equal(pregunto.length, 0); assert.equal(ev.reminders.overrides[0].minutes, 30); ok('cal.crear sin preguntar (sin invitados), 1 h por defecto');
  await g.hacer('cal.crear', { titulo: 'Posada', inicio: '2026-12-20' }); assert.deepEqual(estado.eventos[1].start, { date: '2026-12-20' }); assert.deepEqual(estado.eventos[1].end, { date: '2026-12-21' }); ok('evento de todo el día');
  respuestas.push(1); await g.hacer('cal.crear', { titulo: 'Junta', inicio: '2026-12-19T09:00', invitados: 'ana@example.com' }); assert.equal(estado.eventos[2].attendees, undefined); assert.equal(estado.eventos[2].q, 'none'); ok('invitar pregunta; «Crear sin invitar» no manda nada');
  respuestas.push(0); await g.hacer('cal.crear', { titulo: 'Junta', inicio: '2026-12-19T09:00', invitados: 'ana@example.com' }); assert.equal(estado.eventos[3].attendees[0].email, 'ana@example.com'); assert.equal(estado.eventos[3].q, 'all'); ok('«Crear e invitar» sí manda invitación');
  respuestas.push(1); r = await g.hacer('cal.borrar', { id: 'e1' }); assert.equal(r.hecho, 'cancelado'); respuestas.push(0); r = await g.hacer('cal.borrar', { id: 'e1' }); assert.equal(r.hecho, 'borrado'); ok('borrar evento pregunta');
  r = await g.hacer('deshacer', { tipo: 'evento', id: 'ev1' }); assert.equal(r.hecho, 'deshecho'); await assert.rejects(g.hacer('deshacer', { tipo: 'evento', id: 'e1' }), /ya no lo puedo/); ok('Deshacer solo lo que Capri creó');

  const t = await g.hacer('tasks.lista', {}); assert.equal(t.tareas[0].vence, '2026-12-13'); r = await g.hacer('tasks.crear', { titulo: 'Estudiar ECG', vence: '2026-12-15' }); assert.equal(estado.tareas[1].due, '2026-12-15T00:00:00.000Z');
  r = await g.hacer('tasks.completar', { id: 't1' }); assert.equal(estado.tareas[0].status, 'completed'); await g.hacer('deshacer', { tipo: 'completada', id: 't1' }); assert.equal(estado.tareas[0].status, 'needsAction'); ok('tasks: lista, crear, completar y deshacer');
  respuestas.push(0); r = await g.hacer('tasks.borrar', { id: 't1' }); assert.equal(r.hecho, 'borrada'); ok('borrar tarea pregunta');

  const f = await g.hacer('drive.buscar', { q: "cardio's" }); assert.equal(f.archivos[0].tipo, 'Doc'); const l = await g.hacer('drive.leer', { id: 'f1' }); assert.ok(l.texto.startsWith('IAM'));
  const pdf = await g.hacer('drive.leer', { id: 'f2' }); assert.ok(pdf.binario); ok('drive: buscar, leer Doc y bajar PDF para el lector');
  await assert.rejects(g.hacer('drive.leer', { id: 'x9' }), /activar esa API.*console\.developers/); ok('avisa cuando falta activar una API');
  r = await g.hacer('docs.crear', { titulo: 'Resumen', texto: 'Hola' }); assert.ok(estado.subidas[0].tipo.startsWith('multipart/related')); assert.ok(estado.subidas[0].body.includes('vnd.google-apps.document'));
  await g.hacer('deshacer', { tipo: 'archivo-drive', id: 'nuevo1' }); ok('docs.crear y deshacer (a la papelera)');
  const k = await g.hacer('contactos.buscar', { q: 'mamá' }); assert.equal(k.contactos.length, 1); assert.equal(k.contactos[0].correos[0], 'mama@example.com'); ok('contactos sin repetidos');
  await assert.rejects(g.hacer('gmail.borrar_todo', {}), /No conozco/); ok('acciones desconocidas no pasan');

  estado.caducar = true; g = mk(); await assert.rejects(g.hacer('gmail.buscar', {}), (e) => e.codigo === 'RECONECTAR'); assert.equal(g.estado().caduco, true); assert.equal(g.estado().conectada, false); ok('si Google la desconecta (7 días), pide Reconectar');
  estado.caducar = false; await g.conectar(); assert.equal(g.estado().caduco, false); await g.desconectar(); assert.equal(g.estado().conectada, false); ok('reconectar y desconectar');

  srv.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log('\nTodo bien: google.js');
})().catch((e) => { console.error('✖', e); process.exit(1); });
