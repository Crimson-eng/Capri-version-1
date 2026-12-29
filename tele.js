// ================= 2.32: CAPRI EN LA TELE =================
// Kiga quiere sentir a Capri más cerca: en la tele de su casa, no solo en la PC y el celular. Tres cosas:
//  1) VERLA EN LA TELE. La pantalla de Capri para tele (tele.html): su cara grande, su ánimo, la hora, sus signos vitales y lo
//     que va diciendo, con letra para verse desde el sillón. Llega por:
//       · HDMI o «Duplicar/Extender» de Windows (Win+P / Win+K con Miracast): la tele es otra pantalla y Capri se pone ahí.
//       · Chromecast desde Chrome o Edge (Presentation API): «Transmitir» y la tele abre la pantalla de Capri en vivo.
//       · El navegador de la Smart TV: entra a la dirección (o QR) que da el panel.
//     También hay «modo tele» para TODA la app (letras grandes y moverse con las flechas del control), automático si
//     abres Capri en el navegador de una Smart TV.
//  2) LA TELE COMO SEGUNDO MONITOR DE CAPRI (app de escritorio): encuentra las teles de tu red (Chromecast, LG, Samsung,
//     Roku, DLNA) y manda ahí su cara mientras el chat sigue en la PC o el celular. Si conectas una tele por HDMI te avisa.
//  3) CONTROLAR LA TELE (app de escritorio): volumen, canales, flechas, OK, apps (YouTube, Netflix…), apagar y mensajes
//     en pantalla (LG). Desde el chat: «sube el volumen de la tele», «pon Netflix en la tele», «canal 5 en la tele»,
//     «apaga la tele». Desde el celular también: se lo pasa a la PC por el enlace 📡.
(()=>{
const $=id=>document.getElementById(id);
const st={get(k,d){try{const v=localStorage.getItem('capri_'+k);return v===null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem('capri_'+k,JSON.stringify(v));}catch(e){}}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const D=window.capriDesk?.tele||null;            // solo en la app de escritorio
const TV_UA=/SMART-?TV|SmartTV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|AFT[A-Z]|CrKey|GoogleTV|Android TV|AndroidTV|Viera|VIDAA|Roku|PhilipsTV|DTV/i;
const EN_TELE=TV_UA.test(navigator.userAgent);
const cfgT=Object.assign({plat:true,modoTV:null,ultima:'',nombreUlt:''},st.get('tele',{}));const saveT=()=>st.set('tele',cfgT);
const URL_TELE=new URL('tele.html',location.href).href;
const errTxt=e=>String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'');

// ---------- 1. lo que pasa en Capri → la tele ----------
let ultCapri='',ultTu='';
function leerChat(){if(window.capriPrivado?.()){ultCapri=ultTu='';return;}   // 2.42: esto no se enseña en la tele
  const t=$('term');if(!t)return;const ts=t.querySelectorAll(':scope>.t');const us=t.querySelectorAll(':scope>.u');
  ultCapri=ts.length?ts[ts.length-1].textContent.trim():'';ultTu=us.length?us[us.length-1].textContent.replace(/\s+→ 📡$/,'').trim():'';}
function estado(){
  const vit={};document.querySelectorAll('#hud .mt[data-k]').forEach(m=>{vit[m.dataset.k]=+(m.querySelector('b')?.textContent)||0;});
  let s='observando';try{s=curState;}catch(e){}
  let gif='',label='',bz=false,rec=false;try{gif=GIFS[s]||'';label=LABEL[s]||'';bz=!!busy;rec=!!recording;}catch(e){}
  return {v:1,estado:s,gif,label,mood:($('mood')?.textContent||'').replace(/^MOOD:\s*/,''),core:document.body.dataset.core||'DORMANT',
    nombre:(()=>{try{return cfg.name||'';}catch(e){return '';}})(),capri:cfgT.plat?ultCapri.slice(-900):'',tu:cfgT.plat?ultTu.slice(0,160):'',
    pensando:bz,escucha:rec,vit,plat:cfgT.plat};}
const pres=new Set();   // conexiones de Chromecast (Presentation API)
let bc=null;try{bc=new BroadcastChannel('capri-tele');bc.onmessage=e=>{if(e.data?.pide)manda(true);};}catch(e){}
let ultJ='',vivo=0;
function manda(forzar){leerChat();const e=estado(),j=JSON.stringify(e);if(!forzar&&j===ultJ)return;ultJ=j;
  try{bc?.postMessage(e);}catch(_){}
  for(const c of pres){try{if(c.state==='connected')c.send(j);}catch(_){}}
  try{D?.estado(e);}catch(_){}
  if(ventana&&!ventana.closed)try{ventana.postMessage(e,location.origin);}catch(_){}}
// se manda cuando cambia algo (y cada tanto por si la tele se conectó tarde)
const term=$('term');if(term)new MutationObserver(()=>{clearTimeout(vivo);vivo=setTimeout(()=>manda(),250);}).observe(term,{childList:true,subtree:true,characterData:true});
setInterval(()=>manda(),900);setInterval(()=>manda(true),15000);

// ---------- 1b. pantalla de Capri en otra ventana / pantalla (navegador) ----------
let ventana=null;
async function abrirVentana(){
  ventana=window.open(URL_TELE+'?fuente=pantalla','capriTele','popup,width=960,height=540');
  if(!ventana){di('Tu navegador bloqueó la ventana. Permite ventanas emergentes para Capri y vuelve a intentarlo.');return;}
  // con varias pantallas (tele por HDMI en «Extender»), Chrome/Edge la pueden mandar sola a la otra pantalla
  try{if('getScreenDetails' in window){const sd=await window.getScreenDetails();const otra=sd.screens.find(s=>s!==sd.currentScreen&&!s.isInternal)||sd.screens.find(s=>s!==sd.currentScreen);
    if(otra){ventana.moveTo(otra.availLeft,otra.availTop);ventana.resizeTo(otra.availWidth,otra.availHeight);}}}catch(e){}
  setTimeout(()=>manda(true),800);
  line('s','(📺 Abrí mi pantalla de tele. Si no salió en la tele, arrástrala hasta allá. Tócala o dale Enter para pantalla completa.)');}

// ---------- 1c. Chromecast desde Chrome / Edge (Presentation API) ----------
const PUEDE_CAST=!D&&'PresentationRequest' in window;
let req=null;
if(PUEDE_CAST){try{req=new PresentationRequest([URL_TELE+'?fuente=cast']);navigator.presentation.defaultRequest=req;   // el «Transmitir…» del menú de Chrome también me manda
  req.addEventListener('connectionavailable',e=>agrega(e.connection));
  const id=sessionStorage.getItem('capri_pres');if(id)req.reconnect(id).then(agrega).catch(()=>{});}catch(e){req=null;}}
function agrega(c){pres.add(c);try{sessionStorage.setItem('capri_pres',c.id);}catch(e){}
  c.onconnect=()=>{manda(true);pinta();};c.onclose=c.onterminate=()=>{pres.delete(c);pinta();};if(c.state==='connected')manda(true);pinta();}
async function transmitir(){
  if(!req){di(D?'En la app de escritorio usa «Teles en tu red» (aquí abajo).':'Este navegador no sabe transmitir a Chromecast. Ábreme en Chrome o Edge, o usa el menú ⋮ → «Transmitir…» → «Transmitir pestaña».');return;}
  try{const c=await req.start();agrega(c);line('s','(📺 Listo, me estoy transmitiendo a la tele. Aquí sigues platicando conmigo.)');}
  catch(e){if(e.name!=='AbortError'&&e.name!=='NotAllowedError')di('No pude transmitir: '+errTxt(e)+'. Prueba con el menú ⋮ → «Transmitir…» de Chrome.');}}
function pararCast(){for(const c of pres){try{c.terminate();}catch(e){}}pres.clear();try{sessionStorage.removeItem('capri_pres');}catch(e){}pinta();}

// ---------- 1d. modo tele (toda la app grande y con flechas) ----------
const qTV=/[?&]tv=1/.test(location.search);
function modoTV(on){document.body.classList.toggle('tvmode',!!on);}
modoTV(qTV||(cfgT.modoTV??EN_TELE));
const css=document.createElement('style');css.textContent=`
body.tvmode{zoom:1.35}
body.tvmode .dock .tools .btn{min-width:84px}
body.tvmode :focus{outline:3px solid #5ef6ff!important;outline-offset:2px;box-shadow:0 0 18px #5ef6ff88!important}
body.tvmode #term{font-size:17px;line-height:1.55}
body.tvmode #shards,body.tvmode .deco{display:none}
#bTeleInRow{display:none}
#tvModal .panel{max-width:760px}
#tvModal h3{margin:16px 0 6px;font:700 12px/1 var(--mono);letter-spacing:.16em;color:var(--cyan,#5ef6ff);text-transform:uppercase}
#tvModal .fila{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}
#tvModal .fila .btn{width:auto;padding:8px 12px}
#tvModal .tv{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid #2a2733;background:#0f0d15;padding:8px 10px;margin:6px 0}
#tvModal .tv.sel{border-color:var(--red,#ff4d5e);box-shadow:0 0 0 1px #ff4d5e55 inset}
#tvModal .tv .nm{flex:1 1 200px;min-width:0;font:13px/1.35 var(--sans)}#tvModal .tv .nm small{display:block;color:#8d8a99;font:11px/1.3 var(--mono)}
#tvModal .tv .btn{width:auto;padding:6px 10px;font-size:12px}
#tvModal .ctl{display:grid;grid-template-columns:repeat(3,64px);gap:6px;justify-content:start}
#tvModal .ctl button,#tvModal .tecl button{height:44px;background:#14121b;border:1px solid #2e2a3a;color:var(--ink,#fff);font:15px/1 var(--mono);cursor:pointer}
#tvModal .ctl button:hover,#tvModal .tecl button:hover,#tvModal .ctl button:focus,#tvModal .tecl button:focus{border-color:var(--cyan,#5ef6ff)}
#tvModal .ctl button[disabled],#tvModal .tecl button[disabled]{opacity:.3;cursor:default}
#tvModal .tecl{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}#tvModal .tecl button{padding:0 12px;min-width:64px}
#tvModal .ctlw{display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start}
#tvModal .nota{font:12px/1.5 var(--sans);color:#8d8a99;margin:4px 0}
#tvModal .qr{background:#fff;padding:8px;display:inline-block}#tvModal .qr img{display:block;width:160px;height:160px;image-rendering:pixelated}
#tvModal input.ip{flex:1;min-width:0;max-width:220px}
#tvModal .ok{color:var(--grn,#2dff8f)}#tvModal .warn{color:#ffb000}
`;document.head.appendChild(css);
// flechas del control remoto: moverse entre botones (navegación espacial sencilla)
function enfocables(){const m=document.querySelector('.modal.show');const raiz=m||document;
  return [...raiz.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(e=>!e.disabled&&e.offsetParent!==null);}
function mover(dir){const a=document.activeElement&&document.activeElement!==document.body?document.activeElement:null;const L=enfocables();if(!L.length)return;
  if(!a){L[0].focus();return;}const r=a.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let mejor=null,md=1e9;
  for(const e of L){if(e===a)continue;const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,dx=x-cx,dy=y-cy;
    const ok=dir==='der'?dx>4:dir==='izq'?dx<-4:dir==='abajo'?dy>4:dy<-4;if(!ok)continue;
    const d=(dir==='der'||dir==='izq')?Math.abs(dx)+Math.abs(dy)*2.5:Math.abs(dy)+Math.abs(dx)*2.5;if(d<md){md=d;mejor=e;}}
  if(mejor){mejor.focus();mejor.scrollIntoView?.({block:'nearest'});}}
document.addEventListener('keydown',e=>{if(!document.body.classList.contains('tvmode'))return;
  const k=e.keyCode,a=document.activeElement,escribe=a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&a.type!=='checkbox';
  const dir={37:'izq',38:'arriba',39:'der',40:'abajo'}[k];
  if(dir&&!(escribe&&(k===37||k===39))){e.preventDefault();mover(dir);return;}
  if(k===10009||k===461||k===8&&!escribe){const m=document.querySelector('.modal.show');if(m){m.classList.remove('show');e.preventDefault();}}});   // «Atrás» de Samsung (10009) y LG (461)

// ---------- 2 y 3. teles de la red (app de escritorio) ----------
let lista=[],pantallas=[],buscando=false,enl=null,msg='';
async function buscar(){if(!D||buscando)return;buscando=true;msg='Buscando teles en tu red… (unos 4 segundos)';pinta();
  try{lista=await D.buscar();msg=lista.length?'':'No encontré teles. Revisa que estén prendidas y en el mismo Wi-Fi que la PC, o agrégala por su IP.';}
  catch(e){msg='No pude buscar: '+errTxt(e);}buscando=false;
  if(!cfgT.ultima&&lista.length===1){cfgT.ultima=lista[0].id;cfgT.nombreUlt=lista[0].nombre;saveT();}pinta();}
async function cargaPantallas(){if(!D)return;try{pantallas=await D.pantallas();}catch(e){pantallas=[];}pinta();}
const sel=()=>lista.find(t=>t.id===cfgT.ultima)||null;
function elige(id){const t=lista.find(x=>x.id===id);if(!t)return;cfgT.ultima=t.id;cfgT.nombreUlt=t.nombre;saveT();pinta();}
async function control(accion,arg,id){id=id||cfgT.ultima;if(!D)throw new Error('SINAPP');if(!id)throw new Error('SINTELE');
  if(!lista.some(t=>t.id===id)){try{lista=await D.lista();}catch(e){}if(!lista.some(t=>t.id===id)){lista=await D.buscar().catch(()=>lista);}}
  return D.control(id,accion,arg);}
async function mostrarEn(id){msg='Poniéndome en la tele…';pinta();
  try{const r=await D.mostrar(id);lista=await D.lista();msg='';pinta();
    di(r.como==='foto'?'Ya estoy en la tele. Esa tele solo acepta fotos, así que me ves como imagen que se actualiza cada vez que cambio (cada ~10 s).':
      r.como==='navegador'?'Ya estoy en la tele: abrí su navegador con mi pantalla. Si te pide algo, dale OK con el control.':'Ya estoy en la tele, en vivo. Aquí sigues platicando conmigo.');}
  catch(e){msg='';pinta();di('No pude ponerme en esa tele: '+errTxt(e));}}
async function quitarDe(id){try{await D.detener(id);lista=await D.lista();}catch(e){}pinta();}

// ---------- panel ----------
const modal=document.createElement('div');modal.className='modal';modal.id='tvModal';modal.innerHTML='<div class="panel"><div id="tvIn"></div></div>';document.body.appendChild(modal);
modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('show');});
function qrImg(txt){try{const q=qrcode(0,'L');q.addData(txt);q.make();return q.createDataURL(5,2);}catch(e){return '';}}
const B=(a,t,extra='')=>`<button class="btn" data-a="${a}" ${extra}>${t}</button>`;
function pinta(){const I=$('tvIn');if(!I||!modal.classList.contains('show'))return;const t=sel(),cap=new Set(t?.control||[]);
  const k=(a,txt,arg='')=>`<button data-c="${a}" data-arg="${esc(arg)}" ${cap.has(a)?'':'disabled'} title="${esc(a)}">${txt}</button>`;
  I.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div><h2>📺 Capri en la tele</h2>
   <small>Ponme en la tele de tu casa: mi cara, mi ánimo y lo que te digo, en grande. Tú sigues platicando conmigo aquí o en el celular.</small></div>${B('x','✕','style="width:auto;padding:6px 10px"')}</div>
  <h3>1 · Verme en la tele</h3>
  ${D&&pantallas.length>1?pantallas.map(p=>`<div class="tv${p.capri?' sel':''}"><div class="nm">🖥 ${esc(p.nombre)}${p.primaria?' (esta pantalla)':''}<small>${p.ancho}×${p.alto}${p.capri?' · <span class="ok">Capri está aquí</span>':''}</small></div>
     ${p.capri?B('pq','Quitarme','data-id="'+p.id+'"'):B('pa','📺 Ponerme aquí','data-id="'+p.id+'"')}</div>`).join(''):''}
  <div class="fila">${D?(pantallas.length<=1?B('pa1','🖥 Pantalla de Capri (pantalla completa)'):''):B('ven','🖥 Abrir mi pantalla de tele (HDMI / 2ª pantalla)')}
   ${PUEDE_CAST?B('cast',pres.size?'⏹ Dejar de transmitir':'📡 Transmitir a Chromecast'):''}
   ${B('tvm',document.body.classList.contains('tvmode')?'Quitar modo tele':'Modo tele (toda la app grande)')}</div>
  <label class="ck" style="margin:10px 0"><input type="checkbox" id="tvPlat" ${cfgT.plat?'checked':''}> Mostrar en la tele lo que te digo (si hay visitas o es algo privado, apágalo)</label>
  <div class="nota">${D?'<b>Por cable HDMI o Win+K</b> (la mayoría de las Smart TV aceptan «Duplicar pantalla»/Miracast): en cuanto Windows la ve como pantalla, me sale aquí arriba y me pongo ahí a pantalla completa. <b>Esc</b> me quita.':
    'Con HDMI pon Windows en «Extender» (Win+P), abre mi pantalla de tele y arrástrala a la tele. '+(PUEDE_CAST?'Con Chromecast o Smart TV con Chromecast: «Transmitir». ':'')+'En el navegador de la Smart TV: entra a esta misma página y agrega <b>?tv=1</b>.'}</div>
  ${D?`<h3>2 · Teles en tu red</h3>
   <div class="fila">${B('bus',buscando?'Buscando…':'🔍 Buscar teles',buscando?'disabled':'')}<input class="ip" id="tvIp" placeholder="o su IP: 192.168.1.50">${B('add','Agregar')}${B('lan','🔗 Abrir desde el navegador de la tele')}</div>
   ${msg?`<div class="nota warn">${esc(msg)}</div>`:''}
   ${lista.map(x=>`<div class="tv${x.id===cfgT.ultima?' sel':''}"><div class="nm"><b>${esc(x.nombre)}</b><small>${esc(x.que)} · ${esc(x.ip)}${x.modelo?' · '+esc(x.modelo):''}${x.mostrando?' · <span class="ok">Capri está ahí ('+esc(x.mostrando)+')</span>':''}</small></div>
     ${x.mostrar?(x.mostrando?B('qui','Quitarme','data-id="'+esc(x.id)+'"'):B('mos','📺 Ponerme ahí','data-id="'+esc(x.id)+'"')):''}
     ${x.control.length?B('sel',x.id===cfgT.ultima?'🎮 Controlando':'🎮 Controlar','data-id="'+esc(x.id)+'"'):''}${x.manual?B('olv','✕','data-id="'+esc(x.id)+'" title="Olvidar"'):''}</div>`).join('')}
   ${enl?`<div class="tv"><span class="qr"><img alt="QR" src="${qrImg(enl.url)}"></span><div class="nm">En el navegador de la tele (o cualquier aparato de tu casa) entra a:<br><b style="font:14px var(--mono);word-break:break-all">${esc(enl.url)}</b>
     <small>Solo funciona en tu red. Si Windows pregunta por el firewall, dale «Permitir» en redes privadas. ${B('cod','Cambiar dirección','style="margin-top:6px"')}</small></div></div>`:''}
   <h3>3 · Control remoto${t?' · '+esc(t.nombre):''}</h3>
   ${!t?'<div class="nota">Elige una tele con «🎮 Controlar». Funciona con LG (webOS), Samsung (Tizen 2016+), Roku y Chromecast/Google TV (volumen y apps). Las teles DLNA solo dejan cambiar el volumen.</div>':`
   <div class="ctlw"><div class="ctl">${k('encender','⏻ On')}${k('arriba','▲')}${k('apagar','⏻ Off')}${k('izq','◀')}${k('ok','OK')}${k('der','▶')}${k('atras','↩')}${k('abajo','▼')}${k('inicio','⌂')}</div>
    <div><div class="tecl">${k('vol-','🔉 −')}${k('mute','🔇')}${k('vol+','🔊 +')}</div><div class="tecl">${k('canal-','CH −')}${k('canal+','CH +')}${k('pausa','⏸')}${k('play','▶')}${k('detener','⏹')}</div>
     <div class="tecl">${['youtube','netflix','prime','disney','spotify'].map(a=>k('app',{youtube:'YouTube',netflix:'Netflix',prime:'Prime',disney:'Disney+',spotify:'Spotify'}[a],a)).join('')}</div>
     <div class="fila"><input id="tvCh" placeholder="canal" style="width:80px" ${cap.has('canal')?'':'disabled'}>${B('ch','Ir',cap.has('canal')?'':'disabled')}
      <input id="tvMsg" placeholder="mensaje en la tele" style="flex:1;min-width:120px" ${cap.has('mensaje')?'':'disabled'}>${B('msg','Mostrar',cap.has('mensaje')?'':'disabled')}</div></div></div>
   <div class="nota">También por chat: «sube el volumen de la tele», «pon YouTube en la tele», «canal 7 en la tele», «apaga la tele», «di en la tele: ya está la cena».</div>`}`
  :`<h3>2 y 3 · Teles de tu red y control remoto</h3><div class="nota">Buscar teles en tu red, ponerme en ellas sin cable y controlarlas (volumen, canales, apps) lo hace la <b>app de escritorio</b> (Capri.exe): un navegador no puede hablar con los aparatos de tu casa.
   ${window.capriEnlace?.info().enlazada?' Como estás enlazada con tu PC, escríbeme aquí «sube el volumen de la tele» y se lo paso a la Capri de tu PC.':''}</div>`}`;}
function abrir(){modal.classList.add('show');pinta();if(D){cargaPantallas();if(!lista.length&&!buscando)D.lista().then(l=>{lista=l;if(!l.length)buscar();else pinta();}).catch(()=>buscar());}
  setTimeout(()=>modal.querySelector('button')?.focus(),50);}
modal.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(b.dataset.c){const acc=b.dataset.c;try{const r=await control(acc,b.dataset.arg||undefined);if(r&&r!=='ok')toast(r);}catch(er){toast(errTxt(er),true);}return;}
  if(a==='x')return modal.classList.remove('show');
  if(a==='ven')return abrirVentana();
  if(a==='cast')return pres.size?pararCast():transmitir();
  if(a==='tvm'){const on=!document.body.classList.contains('tvmode');modoTV(on);cfgT.modoTV=on;saveT();return pinta();}
  if(a==='pa'){try{await D.abrirEn(+id);}catch(er){di(errTxt(er));}return cargaPantallas();}
  if(a==='pa1'){try{const p=(await D.pantallas());const x=p.find(q=>!q.primaria)||p[0];if(x)await D.abrirEn(x.id);}catch(er){di(errTxt(er));}return cargaPantallas();}
  if(a==='pq'){try{await D.cerrarPantalla(+id);}catch(er){}return cargaPantallas();}
  if(a==='bus')return buscar();
  if(a==='add'){const ip=$('tvIp')?.value;msg='Probando '+ip+'…';pinta();try{const t=await D.agregar(ip);lista=await D.lista();elige(t.id);msg='';}catch(er){msg=errTxt(er);}return pinta();}
  if(a==='lan'){try{enl=await D.enlace();}catch(er){msg=errTxt(er);}return pinta();}
  if(a==='cod'){if(confirm('¿Cambiar la dirección? La que tengas guardada en la tele dejará de funcionar.')){await D.nuevoCodigo();enl=await D.enlace();pinta();}return;}
  if(a==='mos')return mostrarEn(id);
  if(a==='qui')return quitarDe(id);
  if(a==='sel')return elige(id);
  if(a==='olv'){await D.olvidar(id);lista=await D.lista();if(cfgT.ultima===id){cfgT.ultima='';saveT();}return pinta();}
  if(a==='ch'){const v=$('tvCh').value.trim();if(v)try{toast(await control('canal',v));}catch(er){toast(errTxt(er),true);}return;}
  if(a==='msg'){const v=$('tvMsg').value.trim();if(v)try{await control('mensaje',v);toast('Listo, salió en la tele.');$('tvMsg').value='';}catch(er){toast(errTxt(er),true);}return;}});
modal.addEventListener('change',e=>{if(e.target.id==='tvPlat'){cfgT.plat=e.target.checked;saveT();manda(true);}});
let toastT=0;function toast(t,mal){msg=(mal?'⚠ ':'✔ ')+t;pinta();clearTimeout(toastT);toastT=setTimeout(()=>{msg='';pinta();},4000);}

// ---------- avisos de la app de escritorio ----------
if(D){
  D.onAviso(t=>{line('s','('+t+')');try{window.notify?.(t);}catch(e){}msg=t;pinta();});
  D.onPantallas(p=>{pantallas=p;pinta();});
  D.onPantalla(p=>{if(p.tipo!=='nueva')return;pantallas=[];cargaPantallas();
    const d=document.createElement('div');d.className='enl nota';d.innerHTML=`<b>📺 Conectaste otra pantalla: ${esc(p.nombre)} (${p.ancho}×${p.alto})</b>`;
    const acts=document.createElement('div');acts.className='acts';acts.innerHTML='<button data-x="si">📺 Ponme ahí</button><button data-x="no">Ahorita no</button>';d.appendChild(acts);
    acts.onclick=async e=>{const b=e.target.closest('button');if(!b)return;acts.remove();if(b.dataset.x==='si'){try{await D.abrirEn(p.id);}catch(er){di(errTxt(er));}}};
    $('term')?.appendChild(d);if($('term'))$('term').scrollTop=1e9;try{window.notify?.('📺 ¿Me pongo en la pantalla nueva? ('+p.nombre+')');}catch(e){}});
}

// ---------- comandos por chat ----------
function di(t,v){try{line('c','CAPRI');line('t',t);setState('presumida');}catch(e){}
  try{if(v)history.push({role:'user',text:v});history.push({role:'model',text:'[presumida] '+t});store.set('history',history.slice(-60));}catch(e){}}
const APPS={youtube:'youtube',netflix:'netflix','prime video':'prime',prime:'prime',amazon:'prime','disney':'disney',spotify:'spotify',max:'max','hbo':'max',plex:'plex',twitch:'twitch',crunchyroll:'crunchyroll',vix:'vix','apple tv':'apple'};
// entiende frases como «sube el volumen de la tele», «tele: canal 5», «pon netflix en la tv», «apaga la tele»
function entiende(texto){let t=norm(texto).replace(/[¿?¡!.,]/g,' ').replace(/\s+/g,' ').trim();
  if(/^(nota\s+)?(pc|cel|celular)\s*:/.test(t))return null;   // eso es para la otra Capri (enlace 📡)
  const pref=t.match(/^(tele|tv|television)\s*[:,]\s*(.+)$/);
  if(pref)t=pref[2];
  else{if(!/\b(tele|tv|television)\b/.test(t)||t.length>80)return null;
    // sin «tele:» solo si suena a orden («sube el volumen de la tele»), no si me platicas algo que viste en la tele
    t=t.replace(/^(oye |capri |porfa |por favor |puedes |podrias |me |ahora |ya )+/,'').replace(/^(,\s*)/,'');
    if(!/^(sube|subele|baja|bajale|pon|ponle|ponme|ponte|abre|abreme|apaga|apagala|prende|prendela|enciende|silencia|mutea|quita|quitale|quitate|cambia|cambiale|canal|volumen|pausa|pausala|play|reanuda|dale|di|dile|escribe|muestra|muestrate|mandate|aparece|metete|sal|salte|vete|cierra|regresa|tele|tv|mas|menos|siguiente|proyectate|pasate|transmitete)\b/.test(t))return null;}
  let m;
  if(/^(tele|tv|television)$/.test(t)||/^(abre|muestra|ensename)( el)? (panel|control)( de)? (la )?(tele|tv)$/.test(t))return {panel:1};
  if(/\b(quitate|salte|sal|vete)\b.* de (la )?(tele|tv|television)\b/.test(t))return {quitar:1};
  if(/\b(ponte|ponme|mandate|muestrate|aparece|metete|sal|proyectate|pasate|transmitete)\b.*\b(en|a) (la )?(tele|tv|television)\b/.test(t)&&!/\b(youtube|netflix|canal|volumen)\b/.test(t))return {mostrar:1};
  if(m=t.match(/\b(?:di|dile|escribe|muestra|pon|manda)(?: en la (?:tele|tv)| a la (?:tele|tv))?\s*:\s*(.+)$/))return {accion:'mensaje',arg:String(texto).replace(/^.*?\b(di|dile|escribe|muestra|pon|manda)\b[^:]*:\s*/i,'').trim()||m[1]};
  if(m=t.match(/\bvolumen (?:a|en|al) (\d{1,3})\b/))return {accion:'volumen',arg:+m[1]};
  if(/\b(sube|subele|mas|aumenta|alza)\b.*\b(volumen|sonido|fuerte)\b|\bmas (fuerte|volumen)\b|\bvolumen (arriba|\+)/.test(t))return {accion:'vol+',veces:/\bmucho\b/.test(t)?6:3};
  if(/\b(baja|bajale|menos|disminuye)\b.*\b(volumen|sonido)\b|\bmas (bajo|despacio)\b|\bvolumen (abajo|-)/.test(t))return {accion:'vol-',veces:/\bmucho\b/.test(t)?6:3};
  if(/\b(silencia|silencio|mute|mutea|calla|quita(le)? el sonido|sin sonido)\b/.test(t))return {accion:'mute'};
  if(m=t.match(/\bcanal (\d{1,4}(?:[.-]\d)?)\b/))return {accion:'canal',arg:m[1].replace('-','.')};
  if(/\b(siguiente canal|canal (siguiente|arriba|\+)|sube (de |el )?canal|cambia (de |el )?canal)\b/.test(t))return {accion:'canal+'};
  if(/\b(canal anterior|canal (abajo|-)|baja (de |el )?canal)\b/.test(t))return {accion:'canal-'};
  if(/\b(apaga|apagala|apagar)\b/.test(t))return {accion:'apagar'};
  if(/\b(prende|prendela|enciende|enciendela|prender)\b/.test(t))return {accion:'encender'};
  if(/\b(pausa|pausala|pausar|deten el video)\b/.test(t))return {accion:'pausa'};
  if(/\b(play|reanuda|continua|dale play|sigue el video)\b/.test(t))return {accion:'play'};
  if(/\b(inicio|home|menu principal)\b/.test(t))return {accion:'inicio'};
  for(const [n,id] of Object.entries(APPS))if(new RegExp('\\b'+n+'\\b').test(t))return {accion:'app',arg:id};
  if(/\b(cierra|quita|deten)\b.*\b(lo que (esta|hay)|la app|eso)\b/.test(t))return {accion:'detener'};
  return null;}
const QUE={'vol+':'Le subí el volumen','vol-':'Le bajé el volumen',mute:'Listo',volumen:'Volumen en ',canal:'Cambié al canal ','canal+':'Siguiente canal','canal-':'Canal anterior',
  apagar:'Apagué la tele. Que descanses de la pantalla, choom~',encender:'Prendí la tele',pausa:'Pausado',play:'Dale play',inicio:'Al inicio',app:'Abrí ',mensaje:'Lo puse en la tele',detener:'Cerré lo que estaba puesto'};
async function ejecuta(o,v){
  if(o.panel){abrir();return di('Te abrí el panel de la tele 📺.',v);}
  if(o.mostrar){if(D){if(!cfgT.ultima){const p=await D.pantallas().catch(()=>[]);const x=p.find(q=>!q.primaria);if(x){await D.abrirEn(x.id);return di('Me puse en '+x.nombre+'. ¿Me veo bien en grande?',v);}abrir();return di('Elige en qué tele me pongo: te abrí el panel.',v);}
      try{const t=sel()||{nombre:cfgT.nombreUlt};await D.mostrar(cfgT.ultima);return di('Ya estoy en '+(t.nombre||'la tele')+'. Aquí sigues platicando conmigo~',v);}catch(e){return di('No pude ponerme en la tele: '+errTxt(e),v);}}
    if(PUEDE_CAST){abrir();return di('Toca «📡 Transmitir a Chromecast» en el panel y elige tu tele (el navegador pide que lo toques tú).',v);}
    abrir();return di('Te abrí el panel de la tele: desde aquí puedo abrir mi pantalla para la tele.',v);}
  if(o.quitar){if(D){try{await D.cerrarPantalla();if(cfgT.ultima)await D.detener(cfgT.ultima);}catch(e){}}pararCast();if(ventana&&!ventana.closed)ventana.close();return di('Ya me salí de la tele. Aquí sigo.',v);}
  if(!D){if(window.capriEnlace?.info().enlazada){window.capriEnlace.manda('tele: '+v);return;}
    abrir();return di('La tele la manejo desde la app de escritorio de tu PC. Ábrela allá, o enlaza este celular con tu PC (📡) y te lo paso.',v);}
  if(!cfgT.ultima){if(!lista.length)lista=await D.buscar().catch(()=>[]);const c=lista.filter(t=>t.control.length);if(c.length===1)elige(c[0].id);
    else{abrir();return di(c.length?'Tienes varias teles: elige cuál controlo con «🎮 Controlar».':'No encontré ninguna tele que pueda controlar. Revisa que esté prendida y en el mismo Wi-Fi, o agrégala por IP en el panel.',v);}}
  try{let r='';for(let i=0;i<(o.veces||1);i++){r=await control(o.accion,o.arg);if(o.veces)await new Promise(z=>setTimeout(z,180));}
    const base=QUE[o.accion]||'Listo';
    di(o.accion==='app'?base+(({youtube:'YouTube',netflix:'Netflix',prime:'Prime Video',disney:'Disney+',spotify:'Spotify'})[o.arg]||o.arg)+' en la tele.':
       o.accion==='canal'||o.accion==='volumen'?base+o.arg+'.':(o.accion==='mute'&&r&&r!=='ok'?'Tele '+r+'.':base+'.'),v);}
  catch(e){di('No pude: '+errTxt(e),v);}}
const _send=send;
send=async v=>{const t=(v||'').trim();let o=null;try{o=entiende(t);}catch(e){}
  if(o&&!busy){line('u',t);return ejecuta(o,t);}
  await _send(v);
  if(t.toLowerCase()==='help')line('t','  tele — Capri en la tele: verme en grande, transmitir, controlar tu tele\n  sube/baja el volumen de la tele · canal 5 en la tele · pon netflix en la tele · apaga la tele\n  ponte en la tele / quítate de la tele');};

// botón en el dock (aparece en TODO / Ctrl+K)
const tools=document.querySelector('.dock .tools');
if(tools){const b=document.createElement('button');b.className='btn';b.id='bTele';b.title='Capri en la tele: verme en grande y controlar tu tele';
  b.innerHTML='<span class="gl">📺</span><span class="tx">TELE</span>';b.onclick=abrir;tools.appendChild(b);}
window.capriTele={abrir,estado,entiende,mandar:()=>manda(true)};
if(EN_TELE&&cfgT.modoTV==null)setTimeout(()=>line('s','(📺 Estás en una tele: puse el modo tele. Muévete con las flechas del control y OK. Para quitarlo: TODO → TELE.)'),2500);
})();
