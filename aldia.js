// ================= CEREBROS AL DÍA (2.38) =================
// Capri revisa sola, en segundo plano, si alguno de sus cerebros tiene versión nueva o dejó de existir, y se cuida sola:
//  · Ollama (tu GPU): compara la huella de cada modelo que tienes con la de ollama.com. Si cambió, lo baja cuando no la
//    estás usando (solo se baja lo que cambió) y lo vuelve a cargar a la tarjeta. Ollama NO actualiza los modelos solo.
//  · Gemini: si Google saca una versión estable más nueva del mismo tipo de modelo que usas (flash, flash-lite, pro), se cambia.
//  · Groq / OpenRouter: si el modelo que elegiste ya no existe (los retiran seguido), regresa al recomendado.
// Modo en Ajustes → Cerebros al día: «sola» (revisa y actualiza), «avisa» (solo te dice) o «nunca».
// Revisa ~3 min después de abrir y luego cada 6 h. No gasta tokens: solo pregunta qué versiones hay.
(()=>{
const OLL='http://127.0.0.1:11434',REG='https://registry.ollama.ai/v2/';
const ad=Object.assign({modo:'sola',ts:0,oll:{},gem:'',nubes:{},hist:[]},store.get('aldia',{}));
const save=()=>store.set('aldia',ad);
const nota=(t,cls='g')=>{log('🧠 al día: '+t,cls);ad.hist.unshift({ts:Date.now(),t});ad.hist=ad.hist.slice(0,15);save();pinta();};
const dile=t=>{if(!window.capriSilencio?.())line('s','('+t+')');};
let revisando=false,bajando=null,ultTecla=Date.now();
document.getElementById('q')?.addEventListener('input',()=>{ultTecla=Date.now();});
const libre=()=>!busy&&!recording&&Date.now()-ultTecla>90e3&&!document.querySelector('.modal.show');

// ---------- Ollama ----------
// «gemma3:4b» → library/gemma3 · 4b ; «usuario/modelo» → usuario/modelo · latest ; los de hf.co u otros hosts no se revisan
function ruta(n){const [nom,tag='latest']=n.split(':');if(!nom||/\./.test(nom.split('/')[0]))return null;
  return {repo:nom.includes('/')?nom:'library/'+nom,tag};}
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function huellaRemota(n){const r=ruta(n);if(!r)return null;
  const res=await fetch(REG+r.repo+'/manifests/'+r.tag,{headers:{Accept:'application/vnd.docker.distribution.manifest.v2+json'},signal:AbortSignal.timeout(15e3)});
  if(res.status===404)return 'no-existe';if(!res.ok)throw new Error('ollama.com '+res.status);
  // la huella que Ollama guarda de cada modelo es el sha256 de este manifiesto, byte por byte
  return hex(await crypto.subtle.digest('SHA-256',await res.arrayBuffer()));}
async function revisaOllama(){let tags;try{tags=(await (await fetch(OLL+'/api/tags',{signal:AbortSignal.timeout(3000)})).json()).models||[];}catch(e){return [];}
  const nuevos=[];
  for(const m of tags){const n=m.name,loc=String(m.digest||'').replace(/^sha256:/,'');if(!loc||!ruta(n))continue;
    let rem;try{rem=await huellaRemota(n);}catch(e){log('🧠 al día: no pude revisar '+n+' ('+String(e.message).slice(0,40)+')','w');continue;}
    const o=ad.oll[n]=Object.assign(ad.oll[n]||{},{local:loc,visto:Date.now()});
    if(rem==='no-existe'){if(o.remoto!=='no-existe')nota(n+' ya no está en ollama.com (lo retiraron o cambió de nombre); lo sigo usando así','y');o.remoto=rem;continue;}
    if(rem!==loc){if(o.remoto!==rem){o.remoto=rem;nuevos.push(n);}}else{o.remoto=rem;delete o.pendiente;}}
  save();return nuevos;}
async function actualiza(n){if(bajando)return false;bajando=n;const t0=Date.now();let pct=-1;pinta();
  try{const r=await fetch(OLL+'/api/pull',{method:'POST',body:JSON.stringify({model:n,stream:true})});if(!r.ok)throw new Error('Ollama '+r.status);
    const rd=r.body.getReader(),dec=new TextDecoder();let buf='',fin=false;
    while(true){const {value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;
      while((i=buf.indexOf('\n'))>=0){const ln=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!ln)continue;let j;try{j=JSON.parse(ln);}catch(_){continue;}
        if(j.error)throw new Error(j.error);if(j.status==='success')fin=true;
        if(j.total&&j.completed){const p=Math.floor(100*j.completed/j.total/25)*25;if(p>pct){pct=p;bajando=n+' '+p+'%';pinta();}}}}
    if(!fin)throw new Error('la descarga se cortó');
    const o=ad.oll[n]||(ad.oll[n]={});delete o.pendiente;o.act=Date.now();o.local=o.remoto;
    nota('actualicé '+n+' a su versión nueva ('+Math.round((Date.now()-t0)/1000)+' s)');dile('🧠 Me actualicé sola: bajé la versión nueva de mi cerebro '+n+' de Ollama.');
    await window.cerebroRefresca?.();return true;}
  catch(e){nota('no pude actualizar '+n+': '+String(e.message).slice(0,80),'w');return false;}
  finally{bajando=null;pinta();}}

// ---------- Gemini ----------
// gemini-3.5-flash → {v:3.5, tipo:'flash'} ; los preview/exp/fechados no cuentan como estables
const gInfo=m=>{const x=String(m).match(/^gemini-(\d+(?:\.\d+)?)-(flash-lite|flash|pro)$/);return x?{v:+x[1],tipo:x[2]}:null;};
async function revisaGemini(){if(!cfg.key||!cfg.model||typeof listModels!=='function')return;
  let ms;try{ms=await listModels(cfg.key);}catch(e){return;}if(!ms?.length)return;cfg.models=ms;store.set('cfg',cfg);
  const yo=gInfo(cfg.model);if(!yo)return;
  const mejor=ms.map(m=>[m,gInfo(m)]).filter(([,i])=>i&&i.tipo===yo.tipo&&i.v>yo.v).sort((a,b)=>b[1].v-a[1].v)[0]?.[0];
  if(!mejor||ad.gem===mejor)return;ad.gem=mejor;save();
  if(ad.modo==='sola'){const ant=cfg.model;cfg.model=mejor;store.set('cfg',cfg);const el=$('mdl');if(el)el.textContent=mejor;
    nota('Gemini: cambié '+ant+' → '+mejor);dile('🧠 Google sacó un Gemini más nuevo del mismo tipo: me cambié de '+ant+' a '+mejor+'. Si algo no te gusta, regrésalo en ⚙ → Modelo.');}
  else{nota('Gemini: hay uno más nuevo, '+mejor+' (usas '+cfg.model+')','y');dile('🧠 Hay un Gemini más nuevo: '+mejor+'. Lo puedes elegir en ⚙ → Modelo.');}}

// ---------- Groq / OpenRouter ----------
const NUB={groq:['Groq','https://api.groq.com/openai/v1/models','llama-3.3-70b-versatile'],openrouter:['OpenRouter','https://openrouter.ai/api/v1/models','deepseek/deepseek-chat-v3-0324:free']};
async function revisaNubes(){for(const [id,[nom,url,def]] of Object.entries(NUB)){const c=cfg.nubes?.[id];if(!c?.key||!c.modelo)continue;
  let ids;try{const r=await fetch(url,{headers:{Authorization:'Bearer '+c.key},signal:AbortSignal.timeout(15e3)});if(!r.ok)continue;ids=((await r.json()).data||[]).map(m=>m.id);}catch(e){continue;}
  if(!ids.length||ids.includes(c.modelo))continue;
  if(ad.nubes[id]===c.modelo)continue;ad.nubes[id]=c.modelo;save();
  if(ad.modo==='sola'&&ids.includes(def)){const ant=c.modelo;c.modelo='';store.set('cfg',cfg);nota(nom+': '+ant+' ya no existe; regresé al recomendado ('+def+')','y');
    dile('🧠 '+nom+' retiró el modelo '+ant+'; me pasé a su recomendado, '+def+'.');}
  else{nota(nom+': el modelo '+c.modelo+' ya no existe','w');dile('🧠 '+nom+' ya no tiene el modelo '+c.modelo+': elige otro en ⚙ → Cerebros de respaldo.');}}}

// ---------- la ronda ----------
async function ronda(aMano){if(revisando||(ad.modo==='nunca'&&!aMano)||navigator.onLine===false)return;revisando=true;pinta();
  try{const nuevos=await revisaOllama();
    for(const n of nuevos){ad.oll[n].pendiente=true;
      if(ad.modo==='sola'){nota(n+' tiene versión nueva en ollama.com: la bajo cuando no me estés usando');}
      else{nota(n+' tiene versión nueva en ollama.com','y');dile('🧠 Mi cerebro '+n+' de Ollama tiene versión nueva. Para bajarla: ⚙ → Cerebros al día → Actualizar, o en una terminal «ollama pull '+n+'».');}}
    await revisaGemini();await revisaNubes();ad.ts=Date.now();save();}
  finally{revisando=false;pinta();}}
// las descargas pendientes se hacen cuando Capri está quieta (no le quitan red ni disco a lo que estés haciendo con ella)
setInterval(()=>{if(ad.modo!=='sola'||bajando||!libre())return;const n=Object.keys(ad.oll).find(k=>ad.oll[k].pendiente);if(n)actualiza(n);},60e3);
setTimeout(()=>{if(Date.now()-ad.ts>6*3600e3)ronda();},3*60e3);
setInterval(()=>{if(Date.now()-ad.ts>6*3600e3)ronda();},30*60e3);

// ---------- Ajustes ----------
const box=document.createElement('div');box.id='aldiaBox';
box.innerHTML=`<h3>Cerebros al día <small style="font-weight:400">· revisa sola si hay versiones nuevas</small></h3>
 <label>Cuando haya versión nueva<select id="adModo"><option value="sola">Actualízate sola (cuando no te esté usando) y avísame</option><option value="avisa">Solo avísame</option><option value="nunca">No revises</option></select></label>
 <small>Ollama no actualiza tus modelos solo: Capri compara cada uno con ollama.com cada 6 h y baja solo lo que cambió. También se pasa a un Gemini estable más nuevo del mismo tipo y cambia de modelo si Groq/OpenRouter retiran el tuyo.</small>
 <div id="adEst" style="font:12px var(--mono);margin:6px 0;white-space:pre-wrap"></div>
 <div class="row" style="justify-content:flex-start;gap:8px"><button class="btn" id="adYa" style="width:auto;flex:1;padding:8px 10px">↻ Revisar ahora</button><button class="btn" id="adAct" style="width:auto;flex:1;padding:8px 10px">⬇ Actualizar pendientes</button></div>`;
($('nubesBox')||$('cClose')?.parentElement)?.after?.(box);
function pinta(){const e=$('adEst');if(!e)return;$('adModo').value=ad.modo;
  const pend=Object.keys(ad.oll).filter(k=>ad.oll[k].pendiente);
  e.textContent=(revisando?'revisando…\n':bajando?'bajando '+bajando+'…\n':'')+
    (ad.ts?'última revisión: '+new Date(ad.ts).toLocaleString('es-MX',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'todavía no revisa')+
    (Object.keys(ad.oll).length?'\nOllama: '+Object.keys(ad.oll).map(k=>k+(ad.oll[k].pendiente?' (versión nueva)':ad.oll[k].remoto==='no-existe'?' (ya no está en ollama.com)':' ✓')).join(' · '):'')+
    (ad.hist.length?'\n'+ad.hist.slice(0,4).map(h=>'· '+new Date(h.ts).toLocaleDateString('es-MX',{day:'numeric',month:'short'})+' '+h.t).join('\n'):'');
  $('adAct').disabled=!pend.length||!!bajando;}
$('adModo').onchange=()=>{ad.modo=$('adModo').value;save();pinta();};
$('adYa').onclick=()=>ronda(true);
$('adAct').onclick=async()=>{for(const n of Object.keys(ad.oll).filter(k=>ad.oll[k].pendiente))await actualiza(n);};
pinta();
window.capriAlDia={ronda,estado:()=>JSON.parse(JSON.stringify(ad)),__t:{ruta,gInfo}};
})();
