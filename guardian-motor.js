// ================= 2.41: MOTOR DEL GUARDIÁN (sin IA, sin pantalla) =================
// Lee el inventario de la PC (desktop/guardian.ps1) o del Android (desktop/android.js) y decide qué huele a virus o adware
// y por qué. Junta las piezas de una misma cosa (tarea + servicio + carpeta + extensión): si dejas una, la vuelve a instalar.
// Lo usa la app (que es quien quita, con tu permiso) y se prueba en Node: node desktop/pruebas/prueba-guardian.js
(function(raiz){
'use strict';
const G={};
const min=s=>String(s==null?'':s).toLowerCase();
const lista=a=>(Array.isArray(a)?a:a==null?[]:[a]).filter(x=>x!=null);
G.id=s=>{let a=5381,b=52711;for(const c of String(s)){const k=c.codePointAt(0);a=(a*33^k)>>>0;b=(b*31^k)>>>0;}return a.toString(36)+b.toString(36);};
const NIV=p=>p>=5?'alto':p>=3?'medio':'info';
const ORD={alto:0,medio:1,info:2};

// ---------- rutas ----------
const RE_RUTA=/[a-z]:\\(?:[^\\/:*?"<>|\r\n]+\\)*[^\\/:*?"<>|\r\n]*?\.(?:exe|com|bat|cmd|ps1|vbs|vbe|js|jse|wsf|hta|scr|dll|node|py|pyw|jar)(?=["'\s,;)]|$)/ig;
G.rutasEn=c=>[...new Set(String(c||'').match(RE_RUTA)||[])];
const INTERP=/\\(powershell|pwsh|cmd|wscript|cscript|mshta|rundll32|regsvr32|node|python|pythonw|pyw|py|java|javaw|conhost)\.exe$/i;
const DEL_SISTEMA=/^[a-z]:\\(windows|recovery|boot|system volume information|\$recycle\.bin|programdata\\microsoft|program files(?: \(x86\))?\\(?:windows[^\\]*|microsoft security client))(\\|$)/i;
const DE_USUARIO=/\\(appdata|programdata|users\\public|temp|tmp|downloads|descargas)(\\|$)/i;
const GENERICAS=/^(microsoft|google|mozilla|packages|programs|temp|tmp|local|roaming|locallow|common files|windowsapps|package cache|nvidia|nvidia corporation|intel|amd|apple|apple computer|adobe|programdata|desktop|documents|start menu|windows|windows defender|internet explorer|npm|pip|python|connecteddevicesplatform|virtualstore|comms|crashdumps|d3dscache|publishers|ssh|regid.*|usoshared|usoprivate|softwaredistribution|bravesoftware|capri|capri-desktop|ollama|claude|steam|discord)$/i;
// la carpeta propia de un programa: ...\AppData\Local\X, ...\Local\Programs\X, C:\ProgramData\X, C:\Program Files\X
G.familia=r=>{const m=String(r||'').match(/^([a-z]:\\(?:users\\[^\\]+\\appdata\\(?:local\\programs|local|roaming|locallow)|programdata|program files(?: \(x86\))?|users\\public))\\([^\\]+)\\/i);
  return !m||GENERICAS.test(m[2])?'':m[1]+'\\'+m[2];};
// ¿se puede mandar a cuarentena ese archivo? Nunca lo de Windows, ni la raíz de un disco, ni con comodines o «..»
G.movible=r=>{const s=String(r||'');return /^[a-z]:\\[^*?"<>|\r\n]+$/i.test(s)&&!/(^|\\)\.\.?(\\|$)/.test(s)&&!DEL_SISTEMA.test(s)&&s.split('\\').length>=3;};
G.moverCarpeta=c=>!!c&&/\\(appdata|programdata|users\\public)\\/i.test(c)&&G.familia(c+'\\x')===c;
const dentro=(r,c)=>!!r&&!!c&&(min(r)===min(c)||min(r).startsWith(min(c)+'\\'));

const IMPOSTOR=/^(svchost|lsass|csrss|winlogon|services|smss|wininit|explorer|taskhostw|spoolsv|dwm|runtimebroker|ctfmon|conhost)\.exe$/i;
const azarosa=n=>{const s=String(n||'').replace(/\.[a-z0-9]+$/i,'').replace(/^\{|\}$/g,'');return /^[a-z0-9]{10,}$/i.test(s)&&(/^[0-9a-f]{10,}$/i.test(s)&&/\d/.test(s)||(s.match(/[aeiou]/gi)||[]).length/s.length<.18);};
const NAVEG=/\\(chrome|msedge|firefox|brave|opera|launcher|vivaldi|iexplore)\.exe$/i;

// ---------- una pieza: puntos y razones ----------
function juzga(p,o){const R=[];let n=0;const mas=(x,t)=>{n+=x;R.push(t);};
  const c=String(p.cmd||''),lc=min(c),rs=G.rutasEn(c),a=p.archivo||{};
  let r=p.ruta||'';const inter=INTERP.test(r);
  if(inter){const s=rs.find(x=>min(x)!==min(r)&&!DEL_SISTEMA.test(x));if(s)r=s;}
  const guion=inter&&r!==p.ruta,nom=r.split('\\').pop(),firmada=!guion&&a.firma==='Valid';
  p.blanco=r;p.guion=guion;
  if(['run','carpeta','tarea','servicio','winlogon','ifeo','appinit','wmi'].includes(p.tipo)){
    if(/powershell|pwsh/.test(lc)){
      if(/\s-(e|ec|en|enc|enco\w*)\s+[a-z0-9+/=]{16,}/i.test(c))mas(5,'esconde su comando codificado (PowerShell -enc)');
      if(/downloadstring|downloadfile|invoke-webrequest|\biwr\b|\birm\b|invoke-restmethod|\biex\b|invoke-expression|frombase64/.test(lc))mas(5,'baja y ejecuta código de internet');
      if(/-w(indowstyle)?\s+h/.test(lc))mas(2,'abre PowerShell con la ventana escondida');}
    if(/mshta(\.exe)?"?\s+["']?(https?:|javascript:|vbscript:)/.test(lc))mas(5,'usa mshta para correr código de una página');
    if(/regsvr32.*\/i:\s*http|rundll32.*javascript:/.test(lc))mas(5,'usa una herramienta de Windows para correr código de internet');
    if(/rundll32|regsvr32/.test(lc)&&DE_USUARIO.test(r))mas(3,'carga una DLL desde una carpeta de usuario');
    if(guion&&DE_USUARIO.test(r))mas(3,'corre un script guardado en una carpeta de usuario');
    if((NAVEG.test(p.ruta||'')||/\\(explorer|cmd)\.exe$/i.test(p.ruta||''))&&/https?:\/\//.test(lc))mas(5,'abre una página web por su cuenta');
    if(IMPOSTOR.test(nom)&&!DEL_SISTEMA.test(r))mas(5,'se hace pasar por «'+nom+'» de Windows, pero está en otra carpeta');
    if(/\.(pdf|docx?|xlsx?|jpe?g|png|mp4|mp3|txt|zip)\.(exe|scr|com|bat|cmd|js|vbs)$/i.test(nom))mas(5,'tiene doble extensión para disfrazarse');
    if(a.existe!==false&&!firmada&&!guion&&!DEL_SISTEMA.test(r)&&r){
      if(a.firma==='HashMismatch')mas(5,'su firma digital está rota: alguien modificó el archivo');
      else if(a.firma==='NotSigned'||a.firma==='NotTrusted'){   // «no la pude leer» no es «no tiene firma»
        if(DE_USUARIO.test(r))mas(2,'no tiene firma válida y vive en una carpeta de usuario');
        if(/\\(temp|tmp)\\/i.test(r))mas(2,'arranca desde la carpeta temporal');
        if(/\\users\\public\\/i.test(r))mas(1,'vive en la carpeta pública');
        if(azarosa(nom)||azarosa(p.nombre))mas(1,'tiene un nombre al azar');
        if(n&&p.tipo==='tarea'&&p.cada)mas(1,'se repite sola ('+p.cada+')');}}
    if(a.oculto)mas(2,'el archivo está oculto');}
  if(p.tipo==='ifeo'&&!/\\procexp(64)?\.exe"?/.test(lc))mas(5,'secuestra el arranque de '+p.nombre);
  if(p.tipo==='winlogon')mas(5,'cambió qué abre Windows al iniciar sesión ('+p.nombre+')');
  if(p.tipo==='appinit'&&p.activo!==false)mas(4,'se mete en todos los programas (AppInit_DLLs)');
  if(p.tipo==='wmi'&&!/^(SCM Event Log Consumer|BVTConsumer)$/i.test(p.nombre))mas(4,'es un disparador WMI, un escondite poco común');
  if(p.tipo==='extforzada')o.dominio?R.push('extensión puesta por política de tu organización'):mas(5,'obliga a '+p.nav+' a instalar una extensión que no puedes quitar');
  if(p.tipo==='politica')o.dominio?R.push('política de tu organización'):mas(4,'fija '+({HomepageLocation:'la página de inicio',DefaultSearchProviderSearchURL:'el buscador',NewTabPageLocation:'la pestaña nueva'}[p.nombre]||'el proxy')+' de '+p.nav+' por política');
  if(p.tipo==='acceso'){const s=String(p.args||'');
    if(/--load-extension/i.test(s))mas(5,'el acceso directo mete una extensión a escondidas');
    else if(/https?:\/\//i.test(s)&&!/--app=/i.test(s))mas(5,'el acceso directo del navegador abre una página pegada');
    if(/--proxy-server|--proxy-pac/i.test(s))mas(4,'el acceso directo fuerza un proxy');}
  const vieja=lista(o.malas).find(m=>(m.familia&&G.familia(r)&&min(m.familia)===min(G.familia(r)))||(m.archivo&&nom&&min(m.archivo)===min(nom)&&!firmada&&!INTERP.test('\\'+nom))||(m.ext&&p.tipo==='extforzada'&&String(p.nombre).startsWith(m.ext)));
  if(vieja)mas(5,'ya la habías quitado y volvió: algo la está reinstalando');
  return {n,R,r,firmada};}

const AV=/(malwarebytes|kaspersky|bitdefender|avast|avg|eset|mcafee|norton|symantec|sophos|trendmicro|virustotal|windowsupdate|update\.microsoft|wdcp|defender|smartscreen|safebrowsing)/i;
const GRANDES=/(^|\.)(google|bing|yahoo|duckduckgo|facebook|instagram|whatsapp|microsoft|live|outlook|office|paypal|amazon|netflix|youtube|bbva|banamex|santander|banorte|hsbc|mercadolibre|mercadopago|github)\./i;
const NULA=/^(0\.0\.0\.0|127\.|::1?$|fe80|ff0)/,LAN=/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;

// ---------- la PC completa → casos ----------
G.analizaPC=(inv,op={})=>{const o={dominio:!!inv?.equipo?.dominio,malas:lista(op.malas)},casos=[],propias=lista(op.propias).filter(x=>String(x).length>3);
  const conf=new Set(lista(op.confiadas));
  const caso=(c)=>{c.id=G.id([c.tipo,c.nombre,...lista(c.piezas).map(p=>p.tipo+p.donde+p.nombre+p.cmd),c.llave||''].join('|'));c.nivel=NIV(c.puntos);if(!conf.has(c.id))casos.push(c);};
  const piezas=lista(inv?.piezas).filter(p=>!propias.some(x=>dentro(p.ruta,x)||G.rutasEn(p.cmd).some(r=>dentro(r,x))));
  const J=piezas.map(p=>({p,...juzga(p,o)}));
  const grupos=new Map();
  for(const j of J){if(!j.n)continue;const f=G.familia(j.r),k=f?'f:'+min(f):j.r&&!DEL_SISTEMA.test(j.r)&&j.p.tipo!=='acceso'?'r:'+min(j.r):'p:'+j.p.tipo+j.p.donde+j.p.nombre;
    if(!grupos.has(k))grupos.set(k,{f,js:[]});grupos.get(k).js.push(j);}
  for(const {f,js} of grupos.values()){
    // las hermanas que por sí solas no llamaban la atención, pero viven en la misma carpeta o apuntan al mismo archivo
    for(const j of J)if(!js.includes(j)&&((f&&dentro(j.r,f))||(j.r&&!DEL_SISTEMA.test(j.r)&&j.p.tipo!=='acceso'&&js.some(x=>min(x.r)===min(j.r)))))js.push(j);
    const max=js.reduce((a,b)=>b.n>a.n?b:a),pts=max.n+(js.length>2?1:0);
    const pr=f?lista(inv.programas).find(x=>dentro(x.carpeta,f)||min(x.nombre)===min(f.split('\\').pop())):null;
    caso({tipo:'programa',nombre:f?f.split('\\').pop():(max.r&&!DEL_SISTEMA.test(max.r)&&max.p.tipo!=='acceso'?max.r.split('\\').pop():max.p.nombre),familia:f,puntos:pts,razones:[...new Set(js.flatMap(x=>x.R))],
      piezas:js.map(x=>({...x.p,blanco:x.r,guion:x.p.guion,firmada:x.firmada})),programa:pr?pr.nombre:'',quitable:NIV(pts)!=='info'&&js.some(x=>x.p.tipo!=='appinit')});}
  // extensiones que no vienen de la tienda
  for(const e of lista(inv?.extensiones)){const forz=piezas.some(p=>p.tipo==='extforzada'&&String(p.nombre).startsWith(e.id));if(e.tienda||forz)continue;
    caso({tipo:'extension',nombre:e.nombre||e.id,puntos:3,razones:['extensión de '+e.nav+' que no viene de la tienda oficial'],piezas:[],llave:e.nav+e.id,como:'Ábrela en '+e.nav+' → Extensiones y dale «Quitar». Si reaparece, hay otra pieza que la reinstala.'});}
  const px=inv?.proxy||{};
  if(px.activo||px.auto)caso({tipo:'proxy',nombre:'Proxy de Windows',puntos:3,razones:['todo tu internet pasa por '+(px.auto||px.servidor)+(/^(https?=)?(127\.|localhost)/i.test(px.servidor||'')?' (un programa de tu propia PC)':'')+'. Si tú, tu trabajo o tu antivirus no lo pusieron, es una señal de adware'],piezas:[],llave:px.servidor+'|'+px.auto,quitable:true,proxy:{...px}});
  const hs=lista(inv?.hosts).map(l=>({l,ip:l.split(/\s+/)[0],d:l.split(/\s+/).slice(1).join(' ')}));
  const malos=hs.filter(h=>NULA.test(h.ip)?AV.test(h.d):!LAN.test(h.ip)&&(AV.test(h.d)||h.d.split(' ').some(x=>GRANDES.test('.'+x))));
  if(malos.length)caso({tipo:'hosts',nombre:'Archivo hosts',puntos:5,razones:[(malos.some(h=>NULA.test(h.ip))?'bloquea sitios de seguridad o actualizaciones':'manda sitios conocidos a otro servidor')+': '+malos.slice(0,3).map(h=>h.d).join(', ')],piezas:[],llave:malos.map(h=>h.l).join('|'),quitable:true,lineas:malos.map(h=>h.l)});
  // Defender
  const d=inv?.defender||{},otros=lista(d.antivirusInstalados).filter(x=>!/defender/i.test(x));
  const def=(k,pts,t,como,accion)=>caso({tipo:'defensa',nombre:k,puntos:pts,razones:[t],piezas:[],llave:k,como,accion});
  if(d.hay&&!d.tiempoReal&&!otros.length)def('Defender apagado',5,'La protección en tiempo real está apagada y no hay otro antivirus.','Seguridad de Windows → Protección contra virus → Administrar la configuración → Protección en tiempo real. Si se vuelve a apagar sola, es señal de infección: haz el análisis sin conexión.');
  if(d.hay&&d.tiempoReal&&d.firmasDias>7&&d.firmasDias<60000)def('Defender desactualizado',3,'Sus firmas tienen '+d.firmasDias+' días.','','actualizar');
  const am=lista(d.amenazas).filter(a=>a.activa);
  if(am.length)caso({tipo:'defensa',nombre:'Defender encontró amenazas',puntos:7,razones:am.slice(0,5).map(a=>(a.nombre||'amenaza')+' en '+(lista(a.recursos)[0]||'?')),piezas:[],llave:am.map(a=>a.id).join(),accion:'limpiar'});
  const anchas=lista(d.exclusiones).filter(x=>/^[a-z]:\\?$/i.test(x)||/^[a-z]:\\(users|windows|programdata|program files)(\\[^\\]*)?\\?$/i.test(x)||/\\(temp|appdata|roaming|local)\\?$/i.test(x)||/^\.?(exe|dll|ps1|bat|vbs|js)$/i.test(x));
  if(anchas.length)def('Exclusiones de Defender muy abiertas',5,'Defender no revisa: '+anchas.join(', ')+'. El malware suele agregarlas para esconderse.','Seguridad de Windows → Protección contra virus → Exclusiones, y quita esas.');
  if(d.hay&&d.pua!==1&&!otros.length)def('Bloqueo de adware apagado',1,'Defender puede bloquear programas no deseados (adware) y hoy no lo hace.','','pua');
  return casos.sort((a,b)=>ORD[a.nivel]-ORD[b.nivel]||b.puntos-a.puntos);};

// ---------- el plan para arrancar un caso: primero lo que reinstala, luego lo que corre, al final los archivos ----------
const HKLM=/^HKLM:/i,ADM=/^[a-z]:\\(programdata|program files|users\\public)/i;
G.plan=(c,carpeta)=>{const P=[],pon=(x)=>P.push({n:P.length,...x});const ps=lista(c.piezas);
  for(const p of ps)if(p.tipo==='tarea')pon({hacer:'tarea',nombre:p.nombre,donde:p.donde,admin:true,t:'tarea programada «'+p.nombre+'»'});
  for(const p of ps)if(p.tipo==='wmi')pon({hacer:'wmi',nombre:p.nombre,donde:p.donde,admin:true,t:'disparador WMI «'+p.nombre+'» (este no se puede devolver, solo queda la copia de su texto)'});
  for(const p of ps)if(p.tipo==='servicio')pon({hacer:'servicio',nombre:p.nombre,admin:true,t:'servicio «'+p.nombre+'» (se apaga)'});
  const archivos=[...new Map(ps.filter(p=>p.blanco&&!p.firmada&&!/^(Valid|UnknownError)$/.test(p.guion?'':p.archivo?.firma||'')&&!['acceso','extforzada','politica'].includes(p.tipo)&&G.movible(p.blanco)&&!INTERP.test(p.blanco)).map(p=>[min(p.blanco),p.blanco])).values()];
  for(const a of archivos)if(/\.(exe|com|scr)$/i.test(a))pon({hacer:'matar',ruta:a,admin:ADM.test(a),t:'cerrar «'+a.split('\\').pop()+'»'});
  for(const p of ps){
    if(p.tipo==='run')pon({hacer:'valor',llave:p.donde,valor:p.nombre,admin:HKLM.test(p.donde),t:'arranque «'+p.nombre+'»'});
    if(p.tipo==='carpeta')pon({hacer:'mover',de:p.donde,a:carpeta+'\\'+P.length+'-inicio.cuarentena',admin:ADM.test(p.donde),t:'acceso en la carpeta Inicio «'+p.nombre+'»'});
    if(p.tipo==='ifeo')pon({hacer:'valor',llave:p.donde,valor:'Debugger',admin:true,t:'secuestro de «'+p.nombre+'»'});
    if(p.tipo==='winlogon')pon(HKLM.test(p.donde)?{hacer:'cambiar',llave:p.donde,valor:p.nombre,nuevo:p.nombre==='Shell'?'explorer.exe':'C:\\Windows\\system32\\userinit.exe,',admin:true,t:'inicio de sesión de Windows ('+p.nombre+') al valor normal'}:{hacer:'valor',llave:p.donde,valor:p.nombre,admin:false,t:'inicio de sesión de Windows ('+p.nombre+')'});
    if(p.tipo==='extforzada'||p.tipo==='politica')pon({hacer:'valor',llave:p.donde,valor:p.valor,admin:true,t:(p.tipo==='politica'?'política ':'extensión forzada ')+p.nav+' «'+p.nombre+'»'});
    if(p.tipo==='acceso')pon({hacer:'acceso',ruta:p.donde,args:'',admin:ADM.test(p.donde)||/\\users\\public\\/i.test(p.donde),t:'acceso directo «'+p.nombre+'» sin la trampa'});}
  if(c.proxy){const k='HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
    if(c.proxy.activo)pon({hacer:'cambiar',llave:k,valor:'ProxyEnable',nuevo:0,admin:false,t:'apagar el proxy '+c.proxy.servidor});
    if(c.proxy.auto)pon({hacer:'valor',llave:k,valor:'AutoConfigURL',admin:false,t:'proxy automático '+c.proxy.auto});}
  if(c.lineas)pon({hacer:'hosts',lineas:c.lineas,admin:true,t:c.lineas.length+' línea(s) del archivo hosts'});
  // la carpeta entera solo si es suya, es de riesgo alto y nada de adentro trae firma válida; si no, solo sus archivos
  if(c.nivel==='alto'&&G.moverCarpeta(c.familia)&&archivos.some(a=>dentro(a,c.familia))&&!ps.some(p=>p.firmada))pon({hacer:'mover',de:c.familia,a:carpeta+'\\'+P.length+'-carpeta.cuarentena',admin:ADM.test(c.familia),t:'carpeta '+c.familia});
  else for(const a of archivos)pon({hacer:'mover',de:a,a:carpeta+'\\'+P.length+'-archivo.cuarentena',admin:ADM.test(a),t:'archivo '+a});
  return P;};
// lo contrario, con lo que se guardó al quitar (en orden inverso)
G.planVolver=(pasos,res)=>{const out=[];for(const p of pasos.slice().reverse()){const r=lista(res).find(x=>x.n===p.n);if(!r?.ok||r.dato?.yano)continue;const d=r.dato||{},b={n:out.length,admin:p.admin,t:p.t};
  if(p.hacer==='tarea')out.push({...b,hacer:'tarea-volver',nombre:p.nombre,donde:p.donde,xml:d.xml});
  if(p.hacer==='servicio')out.push({...b,hacer:'servicio-volver',nombre:p.nombre});
  if(p.hacer==='valor'||p.hacer==='cambiar')out.push({...b,hacer:'poner',llave:p.llave,valor:p.valor,dato:d.dato,clase:d.clase});
  if(p.hacer==='mover')out.push({...b,hacer:'mover',de:p.a,a:p.de});
  if(p.hacer==='acceso')out.push({...b,hacer:'acceso',ruta:p.ruta,args:d.args});
  if(p.hacer==='hosts')out.push({...b,hacer:'hosts-volver',lineas:p.lineas});}
  return out;};
// lo que Capri recuerda de un caso quitado, para reconocerlo si regresa
G.huella=c=>{const h=[];if(c.familia&&!lista(c.piezas).some(p=>p.firmada))h.push({familia:c.familia,n:c.nombre});
  for(const p of lista(c.piezas)){const a=String(p.blanco||'').split('\\').pop();if(a&&!p.firmada&&!INTERP.test('\\'+a)&&!NAVEG.test('\\'+a)&&!DEL_SISTEMA.test(p.blanco))h.push({archivo:a,n:c.nombre});if(p.tipo==='extforzada')h.push({ext:String(p.nombre).split(';')[0],n:c.nombre});}
  return h;};

// ================= ANDROID =================
G.paqueteOk=p=>/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/.test(String(p||''))&&String(p).length<200;
G.parsePaquetes=t=>{const m=new Map();for(const l of String(t||'').split(/\r?\n/)){const x=l.match(/^package:(\S+?)(?:\s+installer=(\S+))?\s*$/);if(x&&G.paqueteOk(x[1]))m.set(x[1],x[2]&&x[2]!=='null'?x[2]:'');}return m;};
G.parseComponentes=t=>[...new Set((String(t||'').match(/[A-Za-z][\w.]*\/[\w.$]+/g)||[]))];
const deComp=l=>new Set(l.map(c=>c.split('/')[0]));
G.parseAdmins=t=>{const out=[];let on=false;for(const l of String(t||'').split(/\r?\n/)){if(/Enabled Device Admins/i.test(l)){on=true;continue;}if(on&&/^\s{0,2}\S/.test(l)&&!/\//.test(l))on=false;const m=on&&l.match(/^\s+([A-Za-z][\w.]*\/[\w.$]+):?\s*$/);if(m)out.push(m[1]);}return [...new Set(out)];};
G.parseAppops=t=>new Set(String(t||'').split(/\r?\n/).map(x=>x.trim()).filter(G.paqueteOk));
// lista pública de apps espía (AssoEchap/stalkerware-indicators, ioc.yaml): nombre → paquetes. Solo se lee lo que hace falta.
G.parseIoc=t=>{const m={};let n='',en=false;for(const l of String(t||'').split(/\r?\n/)){let x=l.match(/^-\s+name:\s*(.+?)\s*$/);if(x){n=x[1].replace(/^['"]|['"]$/g,'');en=false;continue;}
  x=l.match(/^\s+(\w+):/);if(x){en=x[1]==='packages';continue;}x=en&&l.match(/^\s*-\s*['"]?([\w.]+)['"]?\s*$/);if(x&&G.paqueteOk(x[1]))m[x[1]]=n;}return m;};
const TIENDAS={'com.android.vending':'Play Store','com.google.android.packageinstaller':'','com.sec.android.app.samsungapps':'Galaxy Store','com.xiaomi.mipicks':'GetApps','com.xiaomi.market':'GetApps','com.huawei.appmarket':'AppGallery','com.amazon.venezia':'Amazon','org.fdroid.fdroid':'F-Droid','com.heytap.market':'App Market','com.oppo.market':'App Market','com.bbk.appstore':'V-Appstore','com.vivo.appstore':'V-Appstore','com.motorola.ccc.ota':'Motorola'};
// vienen de fábrica en celulares clonados o muy baratos (Bitdefender, «Midnight Mimosa», 2026)
const DE_FABRICA=['com.android.system.lite','com.android.sys.prot','com.android.sys.gmsprot','com.android.sys.bcprot','com.android.sys.dts','com.android.weiapps'];
G.analizaAndroid=(x,op={})=>{const ioc=op.ioc||{},conf=new Set(lista(op.confiadas)),casos=[];
  const ter=G.parsePaquetes(x.terceros),sis=G.parsePaquetes(x.sistema),apag=new Set(G.parsePaquetes(x.apagados).keys());
  const icono=deComp(G.parseComponentes(x.lanzador)),acc=G.parseComponentes(x.accesibilidad),not=G.parseComponentes(x.notificaciones),adm=G.parseAdmins(x.admins),enc=G.parseAppops(x.encima),ins=G.parseAppops(x.instala),tec=String(x.teclado||'').split('/')[0].trim();
  const sA=deComp(acc),sN=deComp(not),sD=deComp(adm);
  const mete=(paq,sistema,inst)=>{const R=[];let n=0;const mas=(p,t)=>{n+=p;R.push(t);};
    if(Object.prototype.hasOwnProperty.call(ioc,paq))mas(8,'está en la lista pública de apps espía («'+ioc[paq]+'»)');
    if(DE_FABRICA.includes(paq))mas(8,'coincide con malware que viene de fábrica en celulares clonados');
    if(lista(op.malas).some(m=>m.paquete===paq))mas(5,'ya la habías quitado y volvió: otra app la está reinstalando');
    if(!sistema){const tienda=TIENDAS[inst];
      if(!tienda)mas(2,inst?'la instaló «'+inst+'», no una tienda':'se instaló a mano (APK), no desde una tienda');
      if(x.lanzador&&!icono.has(paq))mas(sA.has(paq)||sD.has(paq)||enc.has(paq)||!tienda?3:1,'no tiene ícono: está escondida');
      if(sD.has(paq))mas(tienda?1:3,'es administradora del dispositivo (así evita que la desinstales)');
      if(sA.has(paq))mas(tienda?1:3,'tiene accesibilidad: puede leer la pantalla y tocar por ti');
      if(enc.has(paq))mas(tienda?0:2,'puede dibujar encima de otras apps (así salen los anuncios)');
      if(sN.has(paq))mas(tienda?0:1,'lee tus notificaciones');
      if(ins.has(paq))mas(tienda?0:1,'puede instalar otras apps');
      if(tec===paq&&!tienda)mas(3,'es tu teclado y no viene de una tienda: puede ver lo que escribes');}
    if(n<3)return;const id=G.id('android|'+paq+'|'+R.join('|'));if(conf.has(id))return;
    casos.push({id,tipo:'app',nombre:paq,paquete:paq,sistema:!!sistema,puntos:n,nivel:NIV(n),razones:R,admins:adm.filter(c=>c.startsWith(paq+'/')),acc:acc.filter(c=>c.startsWith(paq+'/')),espia:Object.prototype.hasOwnProperty.call(ioc,paq),quitable:true});};
  for(const [p,i] of ter)if(!apag.has(p))mete(p,false,i);
  for(const [p] of sis)if(!ter.has(p)&&!apag.has(p))mete(p,true,'');
  const aviso=(k,pts,t,como)=>{const id=G.id('android-conf|'+k+t);if(!conf.has(id))casos.push({id,tipo:'ajuste',nombre:k,puntos:pts,nivel:NIV(pts),razones:[t],como});};
  const px=String(x.proxy||'').trim();if(px&&px!=='null'&&px!==':0')aviso('Proxy del celular',4,'todo su internet pasa por '+px,'Ajustes → Wi-Fi → tu red → Proxy → Ninguno.');
  const dns=String(x.dns||'').trim();if(dns&&dns!=='null'&&!/(google|cloudflare|one\.one|quad9|adguard|nextdns|mullvad|controld|opendns|cleanbrowsing)/i.test(dns))aviso('DNS privado',3,'usa el DNS «'+dns+'»','Ajustes → Red → DNS privado → Automático, si tú no lo pusiste.');
  if(/^-1\s*$/.test(String(x.protect||'')))aviso('Play Protect',4,'el análisis de apps parece apagado','Play Store → tu foto → Play Protect → Configuración → Analizar apps.');
  const pa=String(x.parche||'').match(/^(\d{4})-(\d\d)/);if(pa){const mes=(op.hoy||new Date()),e=(mes.getFullYear()-pa[1])*12+mes.getMonth()+1-pa[2];if(e>12)aviso('Parche de seguridad viejo',2,'su último parche es de '+pa[0]+' (hace '+e+' meses)','Ajustes → Actualización de software.');}
  return casos.sort((a,b)=>ORD[a.nivel]-ORD[b.nivel]||b.puntos-a.puntos);};

if(typeof module!=='undefined'&&module.exports)module.exports=G;else raiz.GuardianMotor=G;
})(typeof window!=='undefined'?window:globalThis);
