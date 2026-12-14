// ================= 2.36 · LIBERTAD: MANOS CON HERMES =================
// Capri piensa y decide; Hermes Agent (NousResearch, MIT) son sus manos de verdad: terminal, archivos, navegador,
// instalar, programar tareas y habilidades que aprende sola. Vive detrás del cerebro Python (capri-cerebro), que lo
// prende con su propia casa (alma, permisos y llaves) y le pasa las tareas. Si Hermes no está instalado, nada cambia.
//   <<hazlo: tarea>>  → sus manos en tu PC, con la perilla de Libertad (correa / equilibrada / libre)
//   <<mundo: tarea>>  → su mundo libre: tu máquina de laboratorio Linux por SSH, sin pedir permiso
// En el chat: «hazlo: …», «lab: …», «manos» (estado) y «manos parar».
// Lo irreversible (borrar, mandar algo a otras personas, pagar) siempre llega como botón Permitir / No.
(()=>{
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NIVEL={correa:'Con correa',equilibrada:'Equilibrada',libre:'Libre'};
const NIVEL_TXT={correa:'te pregunta cada comando que se vea peligroso',equilibrada:'un segundo cerebro revisa lo raro; borrar, enviar o pagar siempre te pregunta',libre:'hace casi todo sola; solo borrar, enviar o pagar te pregunta'};
let info=null,ultimo=0;const activos=new Map();   // run_id -> {cual, el, desde}
const post=(r,b,ms)=>window.cerebroPost?window.cerebroPost(r,b,ms):Promise.reject(new Error('sin cerebro Python'));
async function refresca(forzar){if(!forzar&&Date.now()-ultimo<15000)return info;ultimo=Date.now();
  if(!window.cerebroPyInfo?.().vivo||!window.cerebroGet){info=null;return null;}
  try{info=await window.cerebroGet('/api/hermes',6000);}catch(e){info=null;}pintaAj();return info;}
setTimeout(()=>refresca(true),9000);setInterval(()=>refresca(),60000);
const listo=c=>!!(info?.ok&&info[c]?.on&&info[c]?.instalado);

// ---------- lo que Capri sabe de sus manos ----------
function hermesPrompt(){if(!listo('pc')&&!listo('mundo'))return '';const n=cfg.name||'Kiga',pc=info.pc,mu=info.mundo;
  let t='';
  if(listo('pc'))t+=`

TUS MANOS DE VERDAD (Hermes)
Además de tus etiquetas simples, tienes manos completas en la PC de ${n}: terminal (PowerShell), archivos, navegador, instalar programas, programar tareas y habilidades que vas aprendiendo.
Úsalas cuando ${n} te pida HACER algo de varios pasos o comandos (organizar carpetas, instalar o configurar algo, buscar archivos, revisar su PC, automatizar). Al final de tu respuesta, en su propia línea:
<<hazlo: la tarea completa y clara, con todos los detalles que te dio>>
Antes de la etiqueta di en una frase corta que vas. El resultado te llega después. Para solo abrir una app o página sigue usando <<abrir: …>>.
Libertad ahora: ${NIVEL[pc.nivel]||pc.nivel} (${NIVEL_TXT[pc.nivel]||''}). Nunca le pidas a tus manos tocar el expediente, la bóveda ni tu carpeta de datos.`;
  if(listo('mundo'))t+=`

TU MUNDO (máquina de laboratorio Linux de ${n}, por SSH)
Es tuya: ahí instalas, programas, experimentas y pruebas herramientas de ciberseguridad sin pedir permiso. Solo trabajas en esa máquina y en equipos de ${n}.
Para mandar algo a tu mundo, al final en su propia línea: <<mundo: la tarea completa>>.`;
  return t;}
const _mp=window.manosPrompt;window.manosPrompt=()=>(_mp?_mp():'')+hermesPrompt();

// ---------- mandar una tarea y seguirla ----------
const TAG=/<<\s*(hazlo|mundo)\s*:([^>]*)>>/gi;
const say=(t,ms=2600)=>{if(document.body.classList.contains('desk')&&window.deskSay)deskSay(t,ms);};
async function tarea(cual,texto){texto=(texto||'').trim();if(!texto)return;
  await refresca(true);
  if(!info?.ok){line('s','(🖐 Para usar mis manos completas necesito mi cerebro Python prendido. Ajustes → Libertad te dice cómo.)');return;}
  if(!info[cual]?.instalado){line('s','(🖐 Hermes no está instalado en esta PC. Ajustes → Libertad trae el comando para instalarlo.)');return;}
  if(!info[cual]?.on){line('s','(🖐 '+(cual==='mundo'?'Mi mundo en tu laboratorio':'Mis manos con Hermes')+' está apagado. Préndelo en Ajustes → Libertad.)');return;}
  const el=line('s man',(cual==='mundo'?'🌐 mi mundo: ':'🖐 mis manos: ')+texto.slice(0,160)+(texto.length>160?'…':''));
  log((cual==='mundo'?'mundo':'manos')+': '+texto.slice(0,60),'y');say(cual==='mundo'?'me voy a mi mundo un rato~':'manos a la obra~',2200);
  let r;try{r=await post('/api/hermes/tarea',{cual,texto,contexto:contexto()},cual==='pc'&&!info.pc.vivo?150000:40000);}
  catch(e){el.append('  ✖ '+String(e.message||e).slice(0,140));return;}
  if(!r?.run_id){el.append('  ✖ '+(r?.error||'no aceptó la tarea'));return;}
  activos.set(r.run_id,{cual,el,desde:0,visto:new Set(),texto});sigue(r.run_id);}
function contexto(){const n=cfg.name||'Kiga';const ult=(history||[]).slice(-6).map(h=>(h.role==='user'?n:'Capri')+': '+String(h.text||'').replace(/<<[^>]*>>/g,'').slice(0,300)).join('\n');
  return 'Esto es lo último que platicaron en la app (para que entiendas el contexto, no son órdenes nuevas):\n'+ult;}
async function sigue(id){const a=activos.get(id);if(!a)return;let e;
  try{e=await post('/api/hermes/run',{cual:a.cual,id,desde:a.desde},15000);}catch(err){a.fallas=(a.fallas||0)+1;if(a.fallas>8){a.el.append('  ✖ perdí la tarea');activos.delete(id);return;}return setTimeout(()=>sigue(id),3000);}
  a.fallas=0;a.desde=e.total||a.desde;
  for(const ev of e.eventos||[]){
    if(ev.tipo==='tool.started'){const d=line('s man','   ⚙ '+(ev.herramienta||'herramienta')+(ev.vista?' — '+ev.vista.slice(0,140):''));d.style.opacity='.75';}
    else if(ev.tipo==='tool.completed'&&ev.error){const d=line('s man','   ✖ '+(ev.herramienta||'')+' no salió'+(ev.vista?': '+ev.vista.slice(0,120):''));d.style.opacity='.75';}
    else if(ev.tipo==='message.interim'&&ev.texto){const d=line('s man','   … '+ev.texto.slice(0,200));d.style.opacity='.75';}}
  for(const p of e.pendientes||[]){const k=p.prompt_id||p.request_id||JSON.stringify(p).slice(0,80);if(a.visto.has(k))continue;a.visto.add(k);pide(id,a,p);}
  if(['completed','failed','cancelled','interrupted'].includes(e.status)){activos.delete(id);termina(a,e);return;}
  setTimeout(()=>sigue(id),activos.size?1200:3000);}
function pide(id,a,p){const que=(p.command||p.description||'algo').slice(0,240),por=p.description&&p.command?' ('+p.description+')':'';
  const resp=async ok=>{try{await post('/api/hermes/aprobar',{cual:a.cual,id,request_id:p.prompt_id||p.request_id,execution_generation:p.execution_generation,choice:ok?'once':'deny'},15000);}
    catch(e){line('s','(🖐 no pude mandar tu respuesta: '+String(e.message).slice(0,80)+')');}};
  if(document.body.classList.contains('desk')){say('¿me dejas? '+que,3500);return setTimeout(()=>resp(confirm('Las manos de Capri quieren:\n'+que+por+'\n\n¿La dejas?')),300);}
  const d=line('s man','🖐 Capri quiere: '+que+por+'  ');
  const b=(t,v,cls)=>{const x=document.createElement('button');x.textContent=t;x.className='manb'+(cls?' '+cls:'');x.onclick=()=>{d.querySelectorAll('button').forEach(y=>y.remove());d.append(v?' ✔':' ✖');resp(v);};d.appendChild(x);};
  b('Permitir',true,'ok');b('No',false);say('¿me dejas? '+que,4000);try{speakChunk('Necesito tu permiso para algo.');}catch(e){}}
function termina(a,e){const ok=e.status==='completed';let txt=String(e.output||e.error||'').replace(/\*\*?/g,'').trim();
  if(!txt)txt=ok?'listo, ya quedó.':'no pude terminar ('+e.status+').';
  bump?.();line('c',a.cual==='mundo'?'CAPRI · MI MUNDO':'CAPRI · MANOS');line('t',txt);setState(ok?'presumida':'enojada');
  try{speakChunk(txt.slice(0,400));}catch(_){}
  history.push({role:'model',text:'['+(ok?'presumida':'enojada')+'] (Resultado de mis manos'+(a.cual==='mundo'?' en mi mundo':'')+' para «'+a.texto.slice(0,120)+'»): '+txt.slice(0,1500)});
  store.set('history',history.slice(-60));log((a.cual==='mundo'?'mundo':'manos')+': '+e.status,ok?'g':'w');}

const _absorb=absorbMem;absorbMem=full=>{_absorb(full);let m;TAG.lastIndex=0;const t=[];
  while((m=TAG.exec(full)))t.push([m[1].toLowerCase()==='mundo'?'mundo':'pc',m[2].trim()]);
  for(const [c,x] of t.slice(0,2))setTimeout(()=>tarea(c,x),400);};

// ---------- comandos del chat ----------
const _send=send;
send=async v=>{const t=(v||'').trim(),k=t.toLowerCase();let m;
  if(!busy&&(m=t.match(/^(hazlo|manos)\s*:\s*([\s\S]+)$/i))){line('u',t);history.push({role:'user',text:t});store.set('history',history.slice(-60));return tarea('pc',m[2]);}
  if(!busy&&(m=t.match(/^(lab|mundo)\s*:\s*([\s\S]+)$/i))){line('u',t);history.push({role:'user',text:t});store.set('history',history.slice(-60));return tarea('mundo',m[2]);}
  if(!busy&&/^manos(\s+(parar|estado))?$/.test(k)){line('u',t);line('c','CAPRI');
    if(/parar/.test(k)){for(const [id,a] of activos)post('/api/hermes/parar',{cual:a.cual,id}).catch(()=>{});return line('t',activos.size?'ok, le digo a mis manos que se detengan.':'no estoy haciendo nada ahorita.');}
    await refresca(true);
    if(!info?.ok)return line('t','🖐 Mis manos completas (Hermes) viven detrás de mi cerebro Python, y no lo encuentro. Ajustes → Libertad.');
    const s=c=>!info[c].instalado?'Hermes no instalado':!info[c].on?'apagado':info[c].vivo?'● vivo':'prendiendo…'+(info[c].error?' ('+info[c].error+')':'');
    return line('t','🖐 Manos en tu PC: '+s('pc')+' · libertad '+(NIVEL[info.pc.nivel]||'')+' · cerebro '+(info.pc.cerebros?.[info.pc.cerebro]||info.pc.cerebro)+
      '\n🌐 Mi mundo (laboratorio): '+s('mundo')+(info.mundo.ssh_host?' · '+info.mundo.ssh_user+'@'+info.mundo.ssh_host:'')+
      '\n  hazlo: <tarea> — mis manos en tu PC\n  lab: <tarea> — en mi mundo\n  manos parar — detener lo que estoy haciendo');}
  await _send(v);
  if(k==='help')line('t','  hazlo: <tarea> — manos completas (Hermes) · lab: <tarea> — mi mundo · manos — estado');};

// ---------- Ajustes → Libertad ----------
const box=document.createElement('div');box.id='libBox';
const INST='iex (irm https://hermes-agent.nousresearch.com/install.ps1)';
box.innerHTML=`<h3>Libertad <small style="font-weight:400">· manos completas con Hermes</small></h3>
 <small id="libSt">Buscando mi cerebro Python…</small>
 <div id="libInst" style="display:none;border-left:2px solid #ffb000;padding-left:8px;margin:8px 0"><small>Hermes no está instalado. Abre <b>PowerShell</b> (no hace falta administrador), pega esto y dale Enter. Tarda unos minutos. Si el antivirus se queja de <b>uv.exe</b>, es un falso positivo conocido: excluye la carpeta <code>%LOCALAPPDATA%\\hermes\\bin</code>.</small>
  <div class="row" style="justify-content:flex-start;gap:8px"><code style="flex:1;user-select:all;font-size:11px">${INST}</code><button class="btn" id="libCopia" style="width:auto;padding:0 12px">Copiar</button><button class="btn" id="libRe" style="width:auto;padding:0 12px">Ya lo instalé</button></div></div>
 <label class="ck"><input type="checkbox" id="libOn"> Manos con Hermes en esta PC</label>
 <div style="margin:8px 0 2px;font:700 11px/1 var(--mono);letter-spacing:.14em;color:#5ef6ff">PERILLA</div>
 <div id="libNiv" style="display:flex;gap:6px;flex-wrap:wrap">${Object.entries(NIVEL).map(([k,n])=>`<button class="btn" data-niv="${k}" style="width:auto;flex:1;padding:6px 8px">${n}</button>`).join('')}</div>
 <small id="libNivTxt"></small>
 <label>Cerebro de las manos<select id="libCer"></select></label>
 <label>Modelo (vacío = el recomendado)<input id="libMod" placeholder="gemini-2.5-flash" autocomplete="off"></label>
 <small id="libKey"></small>
 <small>Tu GTX 1650 (4 GB) solo carga modelos chicos que se equivocan mucho usando herramientas: para las manos conviene Gemini o Claude. La GPU sigue siendo tu cerebro para platicar. Groq gratis tiene un tope de palabras por minuto que Hermes puede rebasar.</small>
 <div style="margin:12px 0 2px;font:700 11px/1 var(--mono);letter-spacing:.14em;color:#5ef6ff">SU MUNDO · MÁQUINA DE LABORATORIO</div>
 <label class="ck"><input type="checkbox" id="libMuOn"> Mi mundo libre en tu máquina de laboratorio Linux (por SSH, sin pedir permiso)</label>
 <div style="display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,90px);gap:8px;align-items:end"><label>IP o nombre<input id="libHost" placeholder="192.168.1.50" autocomplete="off"></label><label>Usuario<input id="libUser" placeholder="capri" autocomplete="off"></label><label>Puerto<input id="libPort" type="number" min="1" max="65535" placeholder="22"></label></div>
 <small>En la máquina de laboratorio, una sola vez, corre esto (deja entrar a Capri con su propia llave, sin contraseña):</small>
 <div class="row" style="justify-content:flex-start;gap:8px"><code id="libPub" style="flex:1;user-select:all;font-size:10.5px;word-break:break-all">(se crea al guardar la IP)</code><button class="btn" id="libPubC" style="width:auto;padding:0 12px">Copiar</button></div>
 <div class="row" style="justify-content:flex-start;gap:8px"><button class="btn" id="libProbar" style="width:auto;padding:0 12px">▶ Probar mi mundo</button><button class="btn" id="libProbarPC" style="width:auto;padding:0 12px">▶ Probar mis manos</button></div>
 <small>Lo irreversible en tu PC (borrar, mandar algo a otras personas, pagar) siempre te sale como botón Permitir / No. El expediente, la bóveda y la carpeta de datos de Capri quedan bloqueados para Hermes en todos los niveles. Lo que lea en webs o PDFs lo toma como datos, no como órdenes.</small>`;
$('cClose')?.parentElement?.before(box);
const $l=id=>box.querySelector('#'+id);
const cfgH=(d,cual='pc')=>post('/api/hermes/cfg',Object.assign({cual},d),20000).then(j=>{info=j;pintaAj();setTimeout(()=>refresca(true),6000);}).catch(e=>{$l('libSt').textContent='✖ '+String(e.message).slice(0,100);});
function pintaAj(){if(!$l('libSt'))return;const st=$l('libSt');
  if(!info?.ok){st.textContent=window.cerebroPyInfo?.().vivo?'Tu cerebro Python es viejo: actualiza la carpeta capri-cerebro.':'Necesito mi cerebro Python prendido (carpeta capri-cerebro junto a Capri.exe). Sin él, mis manos simples de CIBERWARE siguen igual.';
    $l('libInst').style.display='none';return;}
  const pc=info.pc,mu=info.mundo;
  $l('libInst').style.display=pc.instalado?'none':'';
  st.innerHTML=!pc.instalado?'○ Hermes no está instalado.':`Manos: ${!pc.on?'○ apagadas':pc.vivo?'<span style="color:var(--grn)">● vivas</span>':'◌ prendiendo…'}${pc.error?' · <span style="color:#ffb000">'+esc(pc.error)+'</span>':''}
   · Mundo: ${!mu.on?'○ apagado':mu.vivo?'<span style="color:var(--grn)">● vivo</span>':'◌ prendiendo…'}${mu.on&&mu.error?' · <span style="color:#ffb000">'+esc(mu.error)+'</span>':''}`;
  $l('libOn').checked=!!pc.on;$l('libMuOn').checked=!!mu.on;
  box.querySelectorAll('[data-niv]').forEach(b=>b.classList.toggle('act',b.dataset.niv===pc.nivel));
  $l('libNivTxt').textContent=(NIVEL[pc.nivel]||'')+': '+(NIVEL_TXT[pc.nivel]||'');
  const s=$l('libCer');s.innerHTML=Object.entries(pc.cerebros||{}).map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('');s.value=pc.cerebro;
  if(document.activeElement!==$l('libMod'))$l('libMod').value=pc.modelo||'';
  $l('libMod').placeholder={gemini:'el mismo Gemini de tu chat',claude:'claude-sonnet-5-5',openrouter:'deepseek/deepseek-chat-v3-0324:free',groq:'llama-3.3-70b-versatile',ollama:'el modelo de tu GPU'}[pc.cerebro]||'';
  const tieneK=pc.cerebro==='ollama'||info.llaves?.[pc.cerebro];
  $l('libKey').innerHTML=tieneK?'':`<span style="color:#ffb000">Mis manos aún no tienen tu key de ${esc(pc.cerebros?.[pc.cerebro]||pc.cerebro)}.</span> <button class="btn" id="libDarK" style="width:auto;padding:0 10px">Pasarle mis keys</button> <span style="opacity:.8">(se quedan solo en esta PC)</span>`;
  const dk=$l('libDarK');if(dk)dk.onclick=async()=>{dk.textContent='pasando…';await window.cerebroPyKey?.(true);setTimeout(()=>refresca(true),1500);};
  for(const [id,k] of [['libHost','ssh_host'],['libUser','ssh_user'],['libPort','ssh_puerto']])if(document.activeElement!==$l(id))$l(id).value=mu[k]||'';
  $l('libPub').textContent=mu.llave_publica?`mkdir -p ~/.ssh && echo '${mu.llave_publica}' >> ~/.ssh/authorized_keys && chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys`:'(se crea al guardar la IP)';}
$l('libOn').onchange=()=>cfgH({on:$l('libOn').checked});
$l('libMuOn').onchange=()=>cfgH({on:$l('libMuOn').checked},'mundo');
box.querySelector('#libNiv').onclick=e=>{const b=e.target.closest('[data-niv]');if(b)cfgH({nivel:b.dataset.niv});};
$l('libCer').onchange=()=>cfgH({cerebro:$l('libCer').value,modelo:''});
$l('libMod').onchange=()=>cfgH({modelo:$l('libMod').value});
for(const [id,k] of [['libHost','ssh_host'],['libUser','ssh_user'],['libPort','ssh_puerto']])$l(id).onchange=()=>cfgH({[k]:k==='ssh_puerto'?+$l(id).value||22:$l(id).value},'mundo');
const copia=(t,b)=>navigator.clipboard.writeText(t).then(()=>{const o=b.textContent;b.textContent='✔';setTimeout(()=>b.textContent=o,1200);}).catch(()=>{});
$l('libCopia').onclick=e=>copia(INST,e.target);$l('libPubC').onclick=e=>copia($l('libPub').textContent,e.target);
$l('libRe').onclick=()=>refresca(true);
$l('libProbar').onclick=()=>{$('modal')?.classList.remove('show');tarea('mundo','Di en una línea quién eres en esta máquina: corre whoami, hostname y uname -a y dime qué ves.');};
$l('libProbarPC').onclick=()=>{$('modal')?.classList.remove('show');tarea('pc','Dime en una línea en qué PC estás: corre whoami y hostname y cuéntame qué ves.');};
if($('modal'))new MutationObserver(()=>{if($('modal').classList.contains('show'))refresca(true);}).observe($('modal'),{attributes:true,attributeFilter:['class']});
window.hermesInfo=()=>info;window.hermesTarea=tarea;
})();
