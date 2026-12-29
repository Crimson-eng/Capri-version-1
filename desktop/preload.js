// Lo único que la página de Capri puede pedirle a la app de escritorio.
const { contextBridge, ipcRenderer } = require('electron');
const on = (ch) => (fn) => { const l = (e, d) => fn(d); ipcRenderer.on(ch, l); return () => ipcRenderer.removeListener(ch, l); };
contextBridge.exposeInMainWorld('capriDesk', {
  hit: (on) => ipcRenderer.send('hit', !!on),        // ¿el ratón está encima de Capri?
  mode: (m) => ipcRenderer.send('mode', m === 'full' ? 'full' : 'desk'),
  retry: () => ipcRenderer.send('retry'),
  openClaude: () => ipcRenderer.send('claude:open'),  // tu cuenta de claude.ai en una ventana de Capri
  portatil: () => ipcRenderer.invoke('capri:portatil'),  // ¿los datos están en la USB (CapriData junto al .exe)?
  // voces locales (Piper) guardadas en la carpeta Voces
  voz: { lista: () => ipcRenderer.invoke('voz:lista'), leer: (n) => ipcRenderer.invoke('voz:leer', n),
    guardar: (n, b) => ipcRenderer.invoke('voz:guardar', n, b), borrar: (n) => ipcRenderer.invoke('voz:borrar', n) },
  // servidor RVC con tu Applio (2.19): arrancar/parar, abrir la carpeta de tus .pth/.index, ver qué dijo
  rvc: { iniciar: (elegir) => ipcRenderer.invoke('rvc:iniciar', !!elegir), detener: () => ipcRenderer.invoke('rvc:detener'),
    carpeta: () => ipcRenderer.invoke('rvc:carpeta'), log: () => ipcRenderer.invoke('rvc:log'), info: () => ipcRenderer.invoke('rvc:info') },
  // bóveda: la página cifra; aquí solo se leen y escriben sus archivos ya cifrados (carpeta Boveda)
  boveda: {
    activa: ipcRenderer.sendSync('boveda:activa'),
    info: () => ipcRenderer.invoke('boveda:info'),
    lista: () => ipcRenderer.invoke('boveda:lista'),
    leer: (n) => ipcRenderer.invoke('boveda:leer', n),
    escribir: (n, bytes) => ipcRenderer.invoke('boveda:escribir', n, bytes),
    borrar: (n) => ipcRenderer.invoke('boveda:borrar', n),
    crearMeta: (meta, op) => ipcRenderer.invoke('boveda:meta', meta, op),
    reiniciar: () => ipcRenderer.send('boveda:reiniciar'),
    salir: () => ipcRenderer.send('boveda:salir'),
    alCerrar: (fn) => { ipcRenderer.removeAllListeners('boveda:flush'); ipcRenderer.on('boveda:flush', () => fn()); ipcRenderer.send('boveda:escucha'); },
    listo: () => ipcRenderer.send('boveda:listo'),
    claudeSacar: (todo) => ipcRenderer.invoke('boveda:claudeSacar', !!todo),   // tu sesión de claude.ai (para guardarla cifrada)
    claudeMeter: (cs) => ipcRenderer.invoke('boveda:claudeMeter', cs),
    recordar: (raw) => ipcRenderer.invoke('boveda:recordar', raw),           // «Recordarme en esta PC»
    recordada: () => ipcRenderer.invoke('boveda:recordada'),
    recordando: () => ipcRenderer.invoke('boveda:recordando'),
    olvidar: () => ipcRenderer.invoke('boveda:olvidar'),
  },
  // Capri rondando por el escritorio
  menu: () => ipcRenderer.send('menu'),               // clic derecho sobre ella
  getCfg: () => ipcRenderer.invoke('cfg:get'),
  setCfg: (patch) => ipcRenderer.invoke('cfg:set', patch),
  cursor: () => ipcRenderer.invoke('cursor'),
  act: (a) => ipcRenderer.invoke('act', a),              // manos de Capri: abrir, escribir, mover el puntero
  tec: (a) => ipcRenderer.invoke('tec', a),              // taller técnico: revisar y reparar memorias USB
  gpuInfo: () => ipcRenderer.invoke('gpu:info'),          // qué tarjeta de video usa para dibujar
  turboOllama: () => ipcRenderer.invoke('ollama:turbo'),  // flash attention + caché a 8 bits (con tu permiso)
  ripBajar: (url) => ipcRenderer.invoke('rip:bajar', url),          // R.I.P: fuente oficial o etiqueta (solo sitios permitidos)
  guardarRespaldo: (n, t) => ipcRenderer.invoke('respaldo:guardar', n, t), // respaldo cifrado del expediente
  abrirRespaldos: () => ipcRenderer.invoke('respaldo:abrir'),
  windowsNow: () => ipcRenderer.invoke('windows:get'),
  onWindows: on('desk:windows'),                      // tus ventanas (solo Windows): dónde sentarse
  onCfg: on('desk:cfg'),
  onCmd: on('desk:cmd'),                              // teletransporte, truco, etc. desde el menú
  // 2.32 Capri en la tele: pantallas (HDMI / Win+K), teles de tu red (Chromecast, LG, Samsung, Roku, DLNA) y su control
  tele: { buscar: () => ipcRenderer.invoke('tele:buscar'), lista: () => ipcRenderer.invoke('tele:lista'), agregar: (ip) => ipcRenderer.invoke('tele:agregar', ip),
    olvidar: (id) => ipcRenderer.invoke('tele:olvidar', id), control: (id, accion, arg) => ipcRenderer.invoke('tele:control', id, accion, arg),
    mostrar: (id) => ipcRenderer.invoke('tele:mostrar', id), detener: (id) => ipcRenderer.invoke('tele:detener', id),
    enlace: () => ipcRenderer.invoke('tele:enlace'), nuevoCodigo: () => ipcRenderer.invoke('tele:nuevoCodigo'),
    pantallas: () => ipcRenderer.invoke('tele:pantallas'), abrirEn: (id) => ipcRenderer.invoke('tele:abrirEn', id), cerrarPantalla: (id) => ipcRenderer.invoke('tele:cerrarPantalla', id),
    estado: (e) => ipcRenderer.send('tele:estado', e), onPantalla: on('tele:pantalla'), onPantallas: on('tele:pantallas'), onAviso: on('tele:aviso') },
  // 2.37 tu cuenta de Google: conectar una vez y pedirle cosas por nombre (los tokens se quedan en la app)
  google: { estado: () => ipcRenderer.invoke('google:estado'), configurar: (d) => ipcRenderer.invoke('google:configurar', d),
    conectar: () => ipcRenderer.invoke('google:conectar'), desconectar: () => ipcRenderer.invoke('google:desconectar'),
    olvidar: () => ipcRenderer.invoke('google:olvidar'), hacer: (accion, args) => ipcRenderer.invoke('google:hacer', accion, args) },
  // 2.41 Guardián: la página pide revisar o señala un caso; qué se quita lo decide la app y te pregunta en ventana de Windows
  guardian: Object.fromEntries(['estado', 'revisarPC', 'quitar', 'devolver', 'defender', 'confiar', 'olvidarConfiadas', 'celulares', 'revisarCelular', 'instalarAdb', 'ajustes']
    .map((k) => [k, (x) => ipcRenderer.invoke('guardian:' + k, x)])),
  // sigilo (2.22): invisible al compartir pantalla, callada al presentar o en llamada, Ctrl+Alt+H para esconderla
  sigilo: { get: () => ipcRenderer.invoke('sigilo:get'), set: (patch) => ipcRenderer.invoke('sigilo:set', patch),
    ocultar: () => ipcRenderer.send('sigilo:ocultar'), onEstado: on('sigilo:estado') },
});
