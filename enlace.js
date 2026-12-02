// ================= 2.31: ENLACE CELULAR ⇄ PC =================
// Kiga quiere trabajar e investigar desde las IAs de su celular (la app de Claude, ChatGPT, Gemini…) y que todo llegue
// a la Capri de su PC, y al revés. Una app no puede leer lo que pasa dentro de otra, así que el puente es este:
//   · Las dos Capris (la de la PC y la del celular) se enlazan una vez con un QR (o un código).
//   · Desde el celular: compartes un texto de cualquier app (Compartir → Capri), lo pegas (📋) o lo escribes, y con 📡
//     se lo mandas a la PC. La Capri de la PC lo recibe en su chat, lo trabaja con sus cerebros (GPU, biblioteca,
//     expediente, memoria…) y te manda la respuesta de vuelta al celular. Al revés funciona igual.
//   · Viaja por internet (no hace falta estar en el mismo Wi-Fi) a través de un relevo público (ntfy.sh), cifrado de punta
//     a punta con AES-256: el relevo solo ve letras revueltas. La llave vive en el QR y en tus dos dispositivos, nada más.
//   · Si la otra está apagada, el relevo guarda los mensajes ~12 h y le llegan cuando la abras.
// Comandos: «enlace» abre el panel · «pc: …» / «cel: …» le manda una pregunta a la otra · «nota pc: …» solo se la deja.
(()=>{
const $=id=>document.getElementById(id);
const PUBLICA='https://crimson-eng.github.io/Capri-version-1/';   // donde vive la Capri del celular (GitHub Pages)
const RELEVO='https://ntfy.sh';
const TROZO=3000;          // ntfy acepta ~4 KB por mensaje: lo largo se manda en trozos
const ESTA=(!!window.capriDesk||/[?&]desk=1/.test(location.search))?'pc':(/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)?'celular':'pc');
const NOM={pc:'tu PC',celular:'tu celular'};
const st={get(k,d){try{const v=localStorage.getItem('capri_'+k);return v===null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem('capri_'+k,JSON.stringify(v));}catch(e){}}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let en=st.get('enlace',null);   // {s:relevo, t:tema, k:llave b64url, yo:id de este dispositivo, ult:id último mensaje, contesta:bool, otro:'pc'|'celular', visto:ts}
let yo=st.get('enlaceYo',null);if(!yo){yo=rid(10);st.set('enlaceYo',yo);}
const save=()=>st.set('enlace',en);
const otro=()=>NOM[en?.otro||(ESTA==='pc'?'celular':'pc')];

function rid(n){const a=crypto.getRandomValues(new Uint8Array(n));return [...a].map(x=>'abcdefghijkmnpqrstuvwxyz23456789'[x%32]).join('');}
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const ub64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0));};
const bigB64=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode(...u8.subarray(i,i+0x8000));return btoa(s);};

// ---------- cifrado (AES-GCM 256, WebCrypto) ----------
let llave=null;
async function key(){if(!llave)llave=await crypto.subtle.importKey('raw',ub64(en.k),'AES-GCM',false,['encrypt','decrypt']);return llave;}
async function cifra(obj){const iv=crypto.getRandomValues(new Uint8Array(12));
  const c=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(),new TextEncoder().encode(JSON.stringify(obj)));return {iv:b64u(iv),c:bigB64(new Uint8Array(c))};}
async function descifra(iv,c){const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:ub64(iv)},await key(),Uint8Array.from(atob(c),x=>x.charCodeAt(0)));return JSON.parse(new TextDecoder().decode(p));}

// ---------- enlazar ----------
function codigo(){return b64u(new TextEncoder().encode(JSON.stringify({s:en.s,t:en.t,k:en.k,o:ESTA})));}
function crear(){en={s:RELEVO,t:'capri-'+rid(22),k:b64u(crypto.getRandomValues(new Uint8Array(32))),ult:'',contesta:true,otro:ESTA==='pc'?'celular':'pc',visto:0};llave=null;save();conecta();}
function unir(cod){cod=String(cod||'').trim().replace(/^.*#enlace=/,'');let j;try{j=JSON.parse(new TextDecoder().decode(ub64(cod)));}catch(e){return false;}
  if(!j?.t||!j?.k)return false;en={s:j.s||RELEVO,t:j.t,k:j.k,ult:'',contesta:true,otro:j.o==='celular'?'celular':'pc',visto:0};llave=null;save();conecta();
  setTimeout(()=>manda('hola',''),800);return true;}
function desenlazar(){cierra();en=null;llave=null;save();pinta();pintaBoton();}

// ---------- relevo (ntfy) ----------
let es=null,reint=0,reT=0,conectado=false;const armado={};   // trozos que van llegando: id → {n, partes[]}
function cierra(){clearTimeout(reT);if(es){es.close();es=null;}conectado=false;}
function conecta(){cierra();if(!en)return pintaBoton();
  const u=en.s+'/'+encodeURIComponent(en.t)+'/sse'+(en.ult?'?since='+encodeURIComponent(en.ult):'?since=12h');
  try{es=new EventSource(u);}catch(e){return reconecta();}
  es.onopen=()=>{conectado=true;reint=0;pintaBoton();pinta();};
  es.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(_){return;}if(m.event!=='message'||!m.message)return;en.ult=m.id;save();recibe(m.message);};
  es.onerror=()=>{conectado=false;pintaBoton();if(es&&es.readyState===2)reconecta();};}
function reconecta(){cierra();reint++;reT=setTimeout(conecta,Math.min(60e3,2e3*reint));}
async function publica(txt){const r=await fetch(en.s+'/'+encodeURIComponent(en.t),{method:'POST',body:txt});if(!r.ok)throw new Error('relevo '+r.status);}
async function manda(tipo,texto,extra={}){if(!en)throw new Error('SINENLACE');
  const id=rid(8),{iv,c}=await cifra({tipo,texto,de:ESTA,ts:Date.now(),...extra});
  const partes=[];for(let i=0;i<c.length;i+=TROZO)partes.push(c.slice(i,i+TROZO));
  for(let i=0;i<partes.length;i++){await publica(JSON.stringify({cp:1,d:yo,m:id,i,n:partes.length,iv,c:partes[i]}));}
  return id;}
async function recibe(raw){let p;try{p=JSON.parse(raw);}catch(_){return;}if(!p?.cp||p.d===yo)return;   // lo mío no me lo regreso
  const a=armado[p.m]||(armado[p.m]={n:p.n,partes:[],ts:Date.now()});a.partes[p.i]=p.c;
  if(a.partes.filter(Boolean).length<a.n)return;delete armado[p.m];
  let msg;try{msg=await descifra(p.iv,a.partes.join(''));}catch(e){log('📡 llegó algo que no pude descifrar (¿otro enlace?)','w');return;}
  en.visto=Date.now();if(msg.de==='pc'||msg.de==='celular')en.otro=msg.de;save();pinta();
  atiende(msg,p.m);}

// ---------- lo que llega ----------
const cola=[];let atendiendo=false;
function bloque(titulo,texto,cls){const d=document.createElement('div');d.className='enl '+(cls||'');d.innerHTML=`<b>${esc(titulo)}</b>`;const t=document.createElement('div');t.textContent=texto;d.appendChild(t);
  const term=$('term');term?.appendChild(d);if(term)term.scrollTop=1e9;return d;}
function guarda(role,text){try{history.push({role,text});store.set('history',history.slice(-60));}catch(e){}}
function atiende(msg,id){const de=NOM[msg.de]||'el otro dispositivo';
  if(msg.tipo==='hola'){line('s','(📡 '+de.replace(/^tu /,'Tu ')+' se enlazó conmigo. Ya podemos pasarnos cosas.)');return;}
  if(msg.tipo==='ping'){manda('pong','',{ref:id}).catch(()=>{});return;}
  if(msg.tipo==='pong'){const t=pings[msg.ref];if(t){delete pings[msg.ref];line('s','(📡 '+de+' contestó en '+((Date.now()-t)/1000).toFixed(1)+' s. El enlace funciona.)');}return;}
  if(msg.tipo==='nota'){bloque('📡 De '+de+':',msg.texto,'nota');guarda('user','(Te lo mandé desde '+de+' para que lo tengas:)\n'+msg.texto);
    log('📡 nota de '+de,'g');window.notify?.('📡 De '+de+': '+msg.texto.slice(0,120));return;}
  if(msg.tipo==='respuesta'){bloque('📡 Capri de '+de+' contestó:',msg.texto,'resp');guarda('model','[sonrisa_traviesa] (Desde '+de+') '+msg.texto);
    window.notify?.('📡 Respuesta de '+de+': '+msg.texto.slice(0,120));if(cfg.voice)speakChunk(msg.texto.slice(0,600));return;}
  if(msg.tipo==='pregunta'){
    if(en.contesta===false){bloque('📡 '+de+' te preguntó (respuestas automáticas apagadas):',msg.texto,'nota');guarda('user','(Desde '+de+') '+msg.texto);return;}
    cola.push({texto:msg.texto,ref:id,de});log('📡 pregunta desde '+de,'g');sigue();}}
const libre=()=>new Promise(res=>{const t0=Date.now();(function mira(){if(!busy&&!recording||Date.now()-t0>180e3)return res();setTimeout(mira,400);})();});
async function sigue(){if(atendiendo)return;atendiendo=true;
  try{while(cola.length){const c=cola.shift();await libre();const antes=history.length;
      line('s','(📡 Esto me llegó desde '+c.de+'; te contesto aquí y allá.)');
      // «investiga X» aquí es un comando para estudiarlo luego; desde el otro dispositivo lo que quieres es la respuesta ya
      const t=c.texto.replace(/^\s*(investiga|estudia|busca)(\s+sobre)?[: ]\s*/i,'Quiero que me expliques bien, con lo que sepas y encuentres: ');
      try{await send(t);}catch(e){}
      await libre();
      const r=history.slice(antes).reverse().find(h=>h.role==='model');
      let txt=r?String(r.text).replace(/^\s*\[[a-z_]+\]\s*/i,'').trim():'';
      if(!txt)txt='(No pude contestarte eso desde aquí. Revisa la Capri de '+(ESTA==='pc'?'tu PC':'tu celular')+'.)';
      try{await manda('respuesta',txt,{ref:c.ref});}catch(e){line('s','(📡 No pude mandar la respuesta de vuelta: '+e.message+')');}}}
  finally{atendiendo=false;}}

// ---------- mandar ----------
const pings={};
async function aLaOtra(texto,tipo='pregunta'){texto=String(texto||'').trim();if(!texto)return;
  if(!en){abrir();line('s','(📡 Primero enlaza a esta Capri con la otra: te abrí el panel.)');return;}
  try{await manda(tipo,texto);
    line('s',tipo==='nota'?'(📡 Se lo dejé a '+otro()+'.)':'(📡 Se lo mandé a la Capri de '+otro()+'. Cuando conteste, te llega aquí'+(conectado?'':' (ahorita no hay señal con el relevo; lo reintento sola)')+'.)');}
  catch(e){line('s','(📡 No pude mandarlo: '+(e instanceof TypeError?'sin internet':e.message)+'. Inténtalo otra vez.)');}}
window.capriEnlace={manda:aLaOtra,info:()=>({enlazada:!!en,conectado,esta:ESTA,otro:en?.otro,visto:en?.visto||0}),abrir:()=>abrir()};

// ---------- estilos ----------
const css=document.createElement('style');css.textContent=`
#bEnl,#bPega{flex:0 0 auto;width:40px;height:36px;border:1px solid #2a2733;background:var(--panel2);cursor:pointer;display:grid;place-items:center;color:var(--cyan);font:16px/1 var(--mono);
 clip-path:polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px)}#bEnl:hover,#bPega:hover{border-color:var(--cyan)}
#bEnl.act{background:#062a30;border-color:var(--cyan);box-shadow:0 0 10px #5ef6ff55}#bEnl .pt{position:absolute;width:6px;height:6px;border-radius:50%;margin:-14px 0 0 16px;background:#555}
#bEnl.on .pt{background:var(--grn,#3dff9a)}#bEnl.off .pt{background:#ffb000}
#term .enl{border-left:2px solid var(--cyan);background:rgba(45,226,230,.05);padding:6px 10px;margin:8px 0;font:13px/1.5 var(--mono);white-space:pre-wrap;word-break:break-word}
#term .enl b{color:var(--cyan);font-weight:700;display:block;margin-bottom:3px}#term .enl.resp{border-color:var(--red)}#term .enl.resp b{color:var(--red)}
#term .enl .acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#term .enl .acts button{font:12px var(--mono);background:#000;border:1px solid var(--cyan);color:var(--cyan);padding:6px 10px;cursor:pointer}
#enModal .panel{max-width:560px}#enModal .qr{background:#fff;padding:10px;display:inline-block;margin:6px 0}#enModal .qr img{display:block;width:220px;height:220px;image-rendering:pixelated}
#enModal .cod{width:100%;font:11px var(--mono);word-break:break-all}#enModal ol{margin:6px 0 10px 18px;padding:0;font:13px/1.55 var(--sans)}#enModal .estado{font:12px var(--mono);margin:6px 0}
@media (max-width:560px){#inrow{gap:4px}#inrow .pr{display:none}#bEnl,#bPega,#bImg{width:30px;height:34px;font-size:14px}#bImg svg{width:16px;height:16px}#inrow #q{min-width:0;flex:1 1 60px}}`;document.head.appendChild(css);

// ---------- panel ----------
const modal=document.createElement('div');modal.className='modal';modal.id='enModal';modal.innerHTML='<div class="panel"><div id="enIn"></div></div>';document.body.appendChild(modal);
modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('show');});
let verQR=false;
function qrImg(txt){try{const q=qrcode(0,'L');q.addData(txt);q.make();return q.createDataURL(6,2);}catch(e){return '';}}
function pinta(){const I=$('enIn');if(!I)return;
  const visto=en?.visto?new Date(en.visto).toLocaleString('es-MX',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'}):'todavía no';
  const url=en?PUBLICA+'#enlace='+codigo():'';
  I.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div><h2>📡 Enlace celular ⇄ PC</h2>
   <small>Las dos Capris se pasan cosas por internet, cifradas: lo que trabajes en las IAs de tu celular llega a tu PC y la Capri de tu PC te contesta en el celular.</small></div><button class="btn" id="enX" style="width:auto;padding:6px 10px">✕</button></div>
  ${!en?`<ol><li>En <b>la PC</b> toca «Crear enlace»: sale un QR.</li><li>En <b>el celular</b> escanéalo con la cámara: se abre Capri y queda enlazada sola.</li><li>¿Sin cámara? Copia el código y pégalo en la otra con «Tengo un código».</li></ol>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="enCrear" style="width:auto;padding:8px 14px">Crear enlace</button></div>
   <div style="display:flex;gap:8px;margin-top:10px"><input id="enCod" placeholder="Tengo un código: pégalo aquí" style="flex:1;min-width:0"><button class="btn" id="enUnir" style="width:auto;padding:8px 12px">Enlazar</button></div>`
  :`<div class="estado">Esta: <b>${ESTA==='pc'?'PC':'celular'}</b> · enlazada con <b>${otro()}</b> · relevo: <b style="color:${conectado?'var(--grn,#3dff9a)':'#ffb000'}">${conectado?'conectado':'reconectando…'}</b> · última señal de la otra: ${esc(visto)}</div>
   <label style="display:flex;gap:8px;align-items:center;font:13px var(--sans);margin-top:8px"><input type="checkbox" id="enCont" ${en.contesta!==false?'checked':''}> Que esta Capri conteste lo que le pregunten desde ${otro()}</label>
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" id="enPing" style="width:auto;padding:8px 12px">Probar enlace</button>
    <button class="btn" id="enQR" style="width:auto;padding:8px 12px">${verQR?'Esconder QR':'Enlazar otro dispositivo (QR)'}</button>
    <button class="btn" id="enDes" style="width:auto;padding:8px 12px">Desenlazar</button></div>
   ${verQR?`<div style="margin-top:10px"><small>Escanéalo con la cámara del celular. Quien tenga este QR puede hablar con tu Capri: no lo compartas.</small><br>
    <span class="qr"><img alt="QR del enlace" src="${qrImg(url)}"></span><br><input class="cod" readonly value="${esc(url)}"><div style="margin-top:6px"><button class="btn" id="enCopia" style="width:auto;padding:6px 12px">Copiar código</button></div></div>`:''}
   <small style="display:block;margin-top:12px">Cómo usarlo: toca 📡 junto a donde escribes para que lo siguiente vaya a ${otro()} (o escribe «${ESTA==='pc'?'cel':'pc'}: tu pregunta»).
   Desde otra app del celular (Claude, ChatGPT, Chrome…): selecciona el texto → Compartir → Capri.</small>`}`;}
function abrir(){if(!en&&ESTA==='pc'){crear();verQR=true;}else verQR=!!verQR;pinta();modal.classList.add('show');}
modal.addEventListener('click',async e=>{const t=e.target;
  if(t.id==='enX')return modal.classList.remove('show');
  if(t.id==='enCrear'){crear();verQR=true;pinta();}
  if(t.id==='enUnir'){if(unir($('enCod').value)){pinta();line('s','(📡 Listo, me enlacé. Prueba mandarle algo a '+otro()+'.)');}else alert('Ese código no sirve. Cópialo completo desde el panel 📡 de la otra Capri.');}
  if(t.id==='enQR'){verQR=!verQR;pinta();}
  if(t.id==='enCopia'){try{await navigator.clipboard.writeText(PUBLICA+'#enlace='+codigo());t.textContent='✔ Copiado';}catch(_){modal.querySelector('.cod')?.select();}}
  if(t.id==='enDes'&&confirm('¿Desenlazar? Para volver a pasarse cosas tendrás que escanear el QR otra vez.'))desenlazar();
  if(t.id==='enPing'){try{const id=await manda('ping','');pings[id]=Date.now();line('s','(📡 Toqué a '+otro()+'… si está abierta contesta en segundos.)');}catch(e2){line('s','(📡 No pude: '+e2.message+')');}}});
modal.addEventListener('change',e=>{if(e.target.id==='enCont'){en.contesta=e.target.checked;save();}});

// ---------- botones junto a donde escribes ----------
let modo=false;   // 📡 prendido: lo que escribas va a la otra Capri
const row=$('inrow'),q=$('q');
const bE=document.createElement('button');bE.id='bEnl';bE.type='button';bE.innerHTML='📡<span class="pt"></span>';
const bP=document.createElement('button');bP.id='bPega';bP.type='button';bP.textContent='📋';bP.title='Pegar lo que copiaste (de Claude, ChatGPT o donde sea)';
if(row&&q){const mic=$('mic');row.insertBefore(bP,mic||null);row.insertBefore(bE,mic||null);}
const phOrig=q?.placeholder||'';
function pintaBoton(){bE.classList.toggle('act',modo);bE.classList.toggle('on',!!en&&conectado);bE.classList.toggle('off',!!en&&!conectado);
  bE.title=!en?'Enlazar con la Capri de tu '+(ESTA==='pc'?'celular':'PC'):modo?'📡 Lo que escribas va a '+otro()+' (toca para apagar)':'Mandarle lo siguiente a '+otro()+' · mantén presionado para el panel';
  if(q)q.placeholder=modo?'para la Capri de '+otro()+'… (escribe o pega)':phOrig;}
let lp=0;
bE.addEventListener('pointerdown',()=>{lp=setTimeout(()=>{lp=-1;abrir();},600);});
bE.addEventListener('pointerup',()=>{clearTimeout(lp);});
bE.addEventListener('click',()=>{if(lp===-1){lp=0;return;}if(!en)return abrir();
  if(q?.value.trim()){const v=q.value;q.value='';line('u',v+'  → 📡');aLaOtra(v);return;}
  modo=!modo;pintaBoton();q?.focus();});
bE.addEventListener('contextmenu',e=>{e.preventDefault();abrir();});
bP.onclick=async()=>{try{const t=await navigator.clipboard.readText();if(!t){line('s','(📋 No hay nada copiado.)');return;}q.value=(q.value?q.value+' ':'')+t;q.focus();}
  catch(e){q.focus();line('s','(📋 Tu navegador no me deja leer lo copiado: mantén presionado en el cuadro de texto y elige «Pegar».)');}};

// ---------- comandos ----------
const _send=send;
send=async v=>{const t=(v||'').trim(),k=t.toLowerCase();
  if(/^(enlace|enlazar|📡)$/.test(k)&&!busy){line('u',t);abrir();return;}
  let m=t.match(/^nota\s+(pc|cel|celular)\s*:\s*([\s\S]+)/i);if(m){line('u',t);aLaOtra(m[2],'nota');return;}
  m=t.match(/^(pc|cel|celular)\s*:\s*([\s\S]+)/i);if(m){line('u',t);aLaOtra(m[2]);return;}
  if(modo&&t&&!atendiendo){line('u',t+'  → 📡');aLaOtra(t);return;}
  await _send(v);
  if(k==='help')line('t','  enlace — enlaza esta Capri con la de tu celular/PC (📡)\n  pc: <pregunta> / cel: <pregunta> — que la otra Capri lo trabaje y te conteste aquí\n  nota pc: <texto> — solo dejárselo a la otra');};

// ---------- llegar con un QR o desde «Compartir → Capri» ----------
function compartido(txt){const d=bloque('📥 Me compartiste esto:',txt,'nota');const a=document.createElement('div');a.className='acts';
  a.innerHTML=(ESTA==='celular'?`<button data-a="pc">💻 Que mi PC lo trabaje</button><button data-a="nota">📌 Solo dejárselo a la PC</button>`:'')+`<button data-a="aqui">💬 Contéstame aquí</button><button data-a="x">✕</button>`;
  d.appendChild(a);
  a.onclick=e=>{const b=e.target.closest('button');if(!b)return;a.remove();
    if(b.dataset.a==='pc')aLaOtra(txt);else if(b.dataset.a==='nota')aLaOtra(txt,'nota');else if(b.dataset.a==='aqui')send(txt);};}
function alAbrir(){try{
  const h=location.hash.match(/enlace=([A-Za-z0-9_-]+)/);
  if(h){const ok=unir(h[1]);window.history.replaceState(null,'',location.pathname+location.search);
    setTimeout(()=>line('s',ok?'(📡 ¡Enlazada! Ahora estoy conectada con '+otro()+'. Toca 📡 para mandarle algo.)':'(📡 Ese QR no sirve. Genera otro en el panel 📡 de la otra Capri.)'),1500);}
  const p=new URLSearchParams(location.search);
  if(p.has('compartir')){const txt=[p.get('titulo'),p.get('texto'),p.get('enlace')].filter(Boolean).map(s=>s.trim()).filter((s,i,a)=>s&&a.indexOf(s)===i).join('\n');
    window.history.replaceState(null,'',location.pathname);if(txt)setTimeout(()=>compartido(txt),1200);}}catch(e){}}

// botón en TODO (Ctrl+K)
const tools=document.querySelector('.dock .tools');
if(tools){const b=document.createElement('button');b.className='btn';b.id='bEnlace';b.title='Enlace celular ⇄ PC';
  b.innerHTML='<span class="gl">📡</span><span class="tx">ENLACE</span>';b.onclick=abrir;tools.appendChild(b);}

window.addEventListener('online',()=>{if(en&&!conectado)conecta();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&en&&!conectado)conecta();});
pintaBoton();alAbrir();if(en)conecta();
})();
