// ================= 2.43: DISEÑO 3D — Capri modela letras, logos y figuras para diseño gráfico =================
// Kiga: «¿Capri puede modelar en 3D?» … «simplemente diseño gráfico».
//   · En el chat: «hazme letras 3D que digan CAPRI en cromo», «3d: una taza roja con vapor». Luego «ponlo en oro», «fondo azul»…
//   · Pestaña DISEÑO: lo giras, mueves piezas, cambias material, luz y fondo, importas tu logo en SVG, y lo guardas
//     como PNG (con fondo transparente), GLB (Blender, Canva, web) o STL.
// Lo común lo entiende diseno-motor.js sin IA. Lo que pide imaginar lo escribe la IA que tengas (Gemini, Groq/OpenRouter o tu GPU)
// como una escena de texto; el dibujo siempre se hace aquí, en tu PC, con three.js (diseno3d.js, que se carga hasta que lo usas).
(()=>{
const M=window.DisenoMotor;if(!M)return;
const G=store.get('diseno',{});const S={escena:M.limpia(G.escena),guardados:Array.isArray(G.guardados)?G.guardados:[]};
const atras=[],adelante=[];let ocupado=0,ultChat=0;
function save(){try{localStorage.setItem('capri_diseno',JSON.stringify(S));return true;}catch(e){log('diseño: no cupo en la memoria de la página','w');return false;}}
const avisa=()=>dispatchEvent(new CustomEvent('diseno:cambio'));
// pon(): escena nueva, con deshacer. antes = cómo estaba (para los deslizadores, que van cambiando en vivo)
function pon(e,antes){const a=JSON.stringify(antes||S.escena);S.escena=M.limpia(e);if(a!==JSON.stringify(S.escena)){atras.push(a);if(atras.length>60)atras.shift();adelante.length=0;}save();avisa();}
function mueve(de,a){if(!de.length)return;a.push(JSON.stringify(S.escena));S.escena=M.limpia(JSON.parse(de.pop()));save();avisa();}
let mod=null;const carga=()=>mod||(mod=import('./diseno3d.js').catch(e=>{mod=null;throw e;}));

const tope=(p,ms)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(new Error('tardó demasiado')),ms);})]).finally(()=>clearTimeout(t));};
async function conIA(frase,act){const sys=M.instrucciones(),us=M.pedido(frase,act),ci=window.cerebroInfo?.()||{},red=navigator.onLine!==false,ops=[];
  const gpu=()=>{if(ci.ok&&ci.modelo&&window.cerebroJSON)ops.push(['tu GPU',()=>window.cerebroJSON(sys,us),150e3]);};
  if(ci.modo==='local')gpu();
  else{if(red&&cfg.key&&cfg.model)ops.push(['Gemini',async()=>(await gemUna([{text:sys+'\n\n'+us}],{responseMimeType:'application/json',temperature:.6,maxOutputTokens:16384},1)).text,90e3]);
    if(red&&ci.nubes?.length&&window.cerebroNubeTexto)ops.push(['respaldo',async()=>{const x=await window.cerebroNubeTexto(sys,us,45e3);if(!x)throw new Error('no contestó');return x.texto;},100e3]);
    gpu();}
  let por=ops.length?'':'no tengo un cerebro conectado';
  for(const [q,f,ms] of ops){try{const e=M.leeIA(await tope(f(),ms));log('🧊 diseño 3D: lo armó '+q,'g');return {e,q};}catch(err){por=q+': '+String(err.message||err).slice(0,70);log('🧊 diseño 3D · '+por,'w');}}
  throw new Error(por);}
// → {ok, msj, ia}. Primero sin IA; si la frase pide más, la IA; si no hay IA, lo que sí se entendió (y se dice)
async function pide(frase){const act=S.escena.objetos.length?S.escena:null,r=M.entiende(frase,act),igual=r.edita&&JSON.stringify(r.escena)===JSON.stringify(act);
  if(r.completo&&!igual){pon(r.escena);return {ok:true,ia:false,edita:r.edita,msj:r.edita?'Listo, cambiado.':'Listo.'};}
  if(r.completo&&igual)return {ok:true,ia:false,edita:true,msj:'Ya estaba así.'};
  const yo=++ocupado;
  try{const {e,q}=await conIA(frase,act);if(yo!==ocupado)return {ok:false,viejo:true,msj:'Pediste otra cosa antes de que terminara.'};pon(e);return {ok:true,ia:true,msj:'Listo. Lo armó '+q+'.'};}
  catch(err){if(yo!==ocupado)return {ok:false,viejo:true,msj:''};
    if(r.escena&&!r.edita){pon(r.escena);return {ok:true,ia:false,parcial:true,msj:'Hice solo la parte que entiendo sin IA ('+err.message+'). Me faltó: '+r.resto.slice(0,8).join(' ')+'.'};}
    return {ok:false,msj:'No pude armarlo ('+err.message+'). Sin IA entiendo letras, logos y figuras sencillas: «letras CAPRI en cromo», «un corazón rosa de vidrio».'};}}
function guardar(mini){const e=S.escena;if(!e.objetos.length)return false;S.guardados=[{id:Date.now().toString(36),ts:Date.now(),mini:mini||'',escena:JSON.parse(JSON.stringify(e))},...S.guardados].slice(0,40);const ok=save();if(!ok){S.guardados.shift();save();}avisa();return ok;}
const nombreArchivo=()=>(S.escena.nombre||'diseño').replace(/[^\wáéíóúñü\- ]+/gi,'').trim().replace(/\s+/g,'-').slice(0,40)||'diseno';
function baja(blob,ext){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nombreArchivo()+'.'+ext;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20e3);}

window.Diseno={get escena(){return S.escena;},get guardados(){return S.guardados;},get hayAtras(){return atras.length>0;},get hayAdelante(){return adelante.length>0;},
  pon,pide,save,guardar,baja,deshacer:()=>mueve(atras,adelante),rehacer:()=>mueve(adelante,atras),
  borraGuardado(id){S.guardados=S.guardados.filter(x=>x.id!==id);save();avisa();},carga};
window.disenoIr=()=>window.hudGo?.('diseno');
addEventListener('hud:view',e=>{const {v,el}=e.detail||{};if(v!=='diseno'||!el)return;if(!el.firstChild)el.innerHTML='<p style="padding:30px;font:13px var(--mono);color:#a0565e">Abriendo el estudio…</p>';
  carga().then(m=>m.monta(el)).catch(err=>{el.innerHTML='';const p=document.createElement('p');p.style.cssText='padding:30px;font:13px var(--mono);color:#ffd9dc';p.textContent='No pude abrir el estudio 3D: '+err.message+'. Cierra y abre la pestaña para intentar otra vez.';el.appendChild(p);});});

// ================= chat =================
const css=document.createElement('style');css.textContent=`#term .d3{margin:6px 0 4px;max-width:320px}#term .d3 img{display:block;width:100%;border:1px solid #2a2733;background:repeating-conic-gradient(#1a1518 0 25%,#120e11 0 50%) 0 0/18px 18px;cursor:pointer}
#term .d3 div{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}#term .d3 button{background:#1a0e12;border:1px solid #ff4d5e88;color:#ffd9dc;font:12px var(--mono);padding:6px 10px;cursor:pointer}#term .d3 button:hover{border-color:#5ef6ff;color:#fff}`;document.head.appendChild(css);
async function tarjeta(){const m=await carga(),e=JSON.parse(JSON.stringify(S.escena)),c=await m.foto(e,640),d=document.createElement('div');d.className='d3';
  const im=document.createElement('img');im.alt=e.nombre;im.src=c.toDataURL('image/png');const f=document.createElement('div');
  const abre=()=>{if(JSON.stringify(e)!==JSON.stringify(S.escena))pon(e);window.disenoIr();};im.onclick=abre;
  for(const [t,fn] of [['Abrir en DISEÑO',abre],['Guardar PNG',async()=>baja(await m.png(e,2048),'png')]]){const b=document.createElement('button');b.textContent=t;b.onclick=()=>Promise.resolve(fn()).catch(x=>line('s','(No pude: '+x.message+')'));f.appendChild(b);}
  d.append(im,f);await im.decode().catch(()=>{});term.appendChild(d);term.scrollTop=1e9;}
let trata3d=0;
if(typeof send==='function'){const _send=send;
  send=async v=>{const t=(v||'').trim(),priv=window.capriPrivado?.()||window.capriHayAdjuntos?.();if(/\b3 ?d\b|dise[ñn]|\blogos?\b/i.test(t))trata3d=Date.now();
    if(!busy&&t&&!priv){let va=M.esPedido(t);
      if(!va&&Date.now()-ultChat<15*60e3&&M.esCambio(t)&&S.escena.objetos.length){const r=M.entiende(t,S.escena);va=r.completo&&r.edita;}
      if(va){bump();line('u',t);const esp=line('s','(🧊 Modelando…)');let r;try{r=await pide(t);}catch(e){r={ok:false,msj:'No pude: '+e.message};}
        esp.remove();if(r.viejo)return;line('c','CAPRI · DISEÑO 3D');line('t',r.msj+(r.ok&&!r.edita&&!r.parcial?' Pídeme cambios aquí mismo («ponlo en cromo», «fondo azul»), o ábrelo para moverlo.':''));
        if(r.ok){ultChat=Date.now();try{await tarjeta();}catch(e){line('s','(El modelo quedó, pero no pude dibujarlo aquí: '+e.message+'.)');}try{setState('presumida');}catch(e){}}
        history.push({role:'user',text:t});history.push({role:'model',text:(r.ok?'[presumida] Diseño 3D hecho: '+S.escena.nombre+'. ':'[observando] ')+r.msj});store.set('history',history.slice(-60));return;}
      if(/^(?:dise[ñn]o|dise[ñn]o 3d|3d)$/i.test(t)){window.disenoIr();line('u',t);line('s','(🧊 Abrí la pestaña DISEÑO.)');return;}}
    await _send(v);
    if(t.toLowerCase()==='help')line('t','  diseño — estudio 3D: letras, logos y figuras; PNG transparente, GLB y STL\n  3d: <lo que quieras> — te lo modelo (ej. «3d: letras CAPRI en cromo con fondo transparente»)');};}
// si le preguntan por diseño o 3D, que sepa que ya puede (sin gastar espacio las demás veces)
if(typeof personality==='function'&&typeof alFinal==='function'){const _p=personality;personality=(n,s)=>_p(n,s)+(Date.now()-trata3d<10*60e3?alFinal('DISEÑO 3D: sí puedes modelar en 3D para diseño gráfico (letras, logos, figuras y escenas sencillas; no personajes realistas). Se hace escribiendo «3d: lo que quiera» en este chat o en la pestaña DISEÑO, y se guarda en PNG transparente, GLB o STL. No digas que ya hiciste un diseño: esta respuesta no lo crea.'):'');}
})();
