// ================= 2.35: AZAR · CAPRI EXPERTA EN PROBABILIDADES =================
// Kiga: «¿podemos hacer a Capri buena para predecir cartas o apuestas? … y también para videojuegos».
// Nadie puede adivinar qué carta sale, qué número cae o cuándo sale tu drop: eso es azar de verdad, y la casa
// siempre tiene ventaja. Lo que Capri sí hace (sin IA, exacto y al instante, con azar-motor.js):
//   · APUESTAS (Draftea y cualquier casa): momios americanos/decimales/fraccionarios → probabilidad, margen de la casa,
//     valor esperado con TU estimación, Kelly, combinadas. FÚTBOL: modelo de Poisson con goles esperados.
//   · BLACKJACK: la jugada correcta (estrategia básica). PÓKER: tu equidad contra N rivales, outs y pot odds.
//   · CASINO: ventaja de la casa de cada juego y cuánto pierdes en promedio. Lotería (Melate).
//   · VIDEOJUEGOS: dados/tiradas (NdS, ventaja), drops (cuántos intentos para 90%, «¿qué tan mala suerte tengo?»),
//     gacha con pity (Genshin, HSR, ZZZ, WuWa, Apex reliquias), mazos TCG (probabilidad de robar tu carta),
//     y los juegos de Kiga: Apex, Project Zomboid (infección), Among Us (impostor), Card-Jitsu de Club Penguin,
//     Palworld, Don't Starve Together, Fortnite.
//   · PRESUPUESTO: un límite al mes y lo que llevas apostado; Capri avisa cuando te pasas.
// Nada de trampas: no lee memoria de juegos, no automatiza nada en juegos en línea, no cuenta cartas en casinos en línea.
// Chat: «azar: …» o directamente «3d6 15 o más», «blackjack 16 vs 10», «momio -150 al 65%», «genshin 60 tiros pity 20»…
(()=>{
const Z=window.Azar;if(!Z)return;
const A=Object.assign({mod:'inicio',presupuesto:0,apuestas:[],gacha:'genshin_pj'},store.get('azar',{}));const save=()=>store.set('azar',A);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P=Z.pct,num=(v,d=0)=>{const x=parseFloat(String(v).replace(',','.'));return isFinite(x)?x:d;};
const sa=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const $$=(n,dec=2)=>'$'+Number(n).toLocaleString('es-MX',{minimumFractionDigits:dec,maximumFractionDigits:dec});
const NOTA='El azar no se adivina: esto es lo que dicen las matemáticas, no lo que va a salir.';

// ================= CHAT: entiende una pregunta de azar → texto, o null =================
function porcentaje(s){const m=s.match(/(\d+(?:[.,]\d+)?)\s*%/);return m?num(m[1])/100:null;}
function entiende(texto,forzado){const t=String(texto||'').trim();let s=sa(t);if(!s)return null;
  s=s.replace(/^(azar|probabilidad(es)?|odds|chance)\s*:\s*/,'');
  let m;
  // --- falacia del apostador: «ya toca», «está caliente», «predice el siguiente número» ---
  if(/(ya (me )?toca|esta caliente|se va a calentar|racha|predic|adivina|cual (sale|va a salir)|que (numero|carta) (sale|va a salir))/.test(s)&&/(ruleta|tragamonedas|slot|maquinita|apuesta|carta|dado|drop|gacha|tiro|numero|loteria|melate|draftea|casino)/.test(s))
    return 'No hay forma de predecir el siguiente resultado: cada giro, carta o tiro es independiente, y las rachas no «calientan» ni «enfrían» nada (es la falacia del apostador). Una ruleta que dio 8 rojos seguidos tiene la misma probabilidad de rojo en el 9º. Lo que sí te puedo decir es qué tan probable es cada cosa y si una apuesta tiene valor. Pregúntame con números, por ejemplo «momio -150, creo que gana al 65%».';
  // --- blackjack: «blackjack 10 6 vs 10», «bj A 7 contra 9», «tengo 16 vs 10 blackjack» ---
  if(/\b(blackjack|bj)\b/.test(s)&&(m=s.match(/\b(suave|blanda|soft)?\s*(\d{1,2})\s*(?:vs\.?|contra)\s*(?:la banca\s*|banca\s*|dealer\s*|crupier\s*)?(a|as|k|q|j|10|[2-9])\b/))&&+m[2]>=12&&+m[2]<=21){
    const tot=+m[2],b=Z.cartaBJ(m[3]),cartas=m[1]?[11,tot-11]:[10,tot-10];const j=Z.bjJugada(cartas,b);
    if(j)return `🂡 Blackjack · tú: ${j.tipo} · banca: ${b===11?'A':b}\n→ ${j.n}.\nEstrategia básica (4–8 mazos, la banca se planta en 17 suave). Si tu total es de 3 o más cartas no puedes doblar ni rendirte: pide o plántate.`;}
  if(/\b(blackjack|bj)\b/.test(s)&&(m=s.match(/((?:\b(?:a|as|k|q|j|10|[2-9])\b[\s,y]*){1,6})\s*(?:vs\.?|contra|la banca( tiene| muestra)?|banca|dealer|crupier)\s*(a|as|k|q|j|10|[2-9])\b/))){
    let cartas=m[1].trim().split(/[\s,y]+/).filter(Boolean).map(Z.cartaBJ).filter(Boolean);const b=Z.cartaBJ(m[3]);
    if(cartas.length===1&&cartas[0]>11){}
    if(cartas.length>=1&&b){if(cartas.length===1){const tot=cartas[0];cartas=tot>11?[10,tot-10]:[tot];}
      const j=Z.bjJugada(cartas,b);if(!j)return null;
      return `🂡 Blackjack · tú: ${j.tipo||j.tot} · banca: ${b===11?'A':b}\n→ ${j.n}.\nEs la estrategia básica (4–8 mazos, la banca se planta en 17 suave, se dobla después de dividir). Con ella la casa solo tiene ~0.5% de ventaja; sigue siendo ventaja de la casa.`;}}
  // --- póker: «poker AsKh», «equidad QQ contra 3», «poker AhKh mesa Qh7h2c» ---
  if(/\b(poker|holdem|hold'em|equidad|equity)\b/.test(s)){
    const mo=s.match(/\bouts?\s*(\d+)/);if(mo){const o=+mo[1],turn=/turn|una carta|1 carta/.test(s);const r=Z.outs(o,turn?6:5);
      return `♠ ${o} outs ${turn?'en el turn (falta 1 carta)':'en el flop (faltan 2 cartas)'}:\n · siguiente carta: ${P(r.siguiente)}\n${turn?'':' · hasta el river: '+P(r.hastaRiver)+'\n'}Regla rápida: outs × ${turn?2:4} ≈ ${r.regla}%.`;}
    const mp=t.match(/(?:mano|tengo|poker|equidad|equity)\s*:?\s*((?:(?:10|[2-9TJQKAtjqka])[shdc♠♥♦♣]\s*){2})/i),mm=t.match(/(?:mesa|board|flop)\s*:?\s*((?:(?:10|[2-9TJQKAtjqka])[shdc♠♥♦♣]\s*){3,5})/i);
    const riv=+(s.match(/(?:contra|vs\.?)\s*(\d+)/)||[])[1]||1;
    if(mp){const mias=Z.leeCartas(mp[1]),mesa=mm?Z.leeCartas(mm[1]):[];if(mias&&mesa&&riv>=1&&riv<=9){
      const e=Z.equidad(mias,mesa,riv,15000);const top=e.tipos.map((p,i)=>[Z.MANOS[i],p]).filter(x=>x[1]>.02).sort((a,b)=>b[1]-a[1]).slice(0,3);
      return `♠ ${mias.map(Z.nombreCarta).join(' ')}${mesa.length?' · mesa '+mesa.map(Z.nombreCarta).join(' '):''} contra ${riv} rival(es) con cartas al azar:\n · ganas ${P(e.gana)} · empatas ${P(e.empata)} · equidad ${P(e.equidad)}\n · lo más probable al final: ${top.map(x=>x[0]+' '+P(x[1])).join(', ')}\nSi te piden pagar, compara con las pot odds: pagar $X a un bote de $Y conviene si tu equidad > X/(X+Y).`;}}
    const po=s.match(/bote\s*(\d+(?:[.,]\d+)?).*?pagar\s*(\d+(?:[.,]\d+)?)/);if(po){const n=Z.potOdds(num(po[1]),num(po[2]));return `♠ Pot odds: necesitas ganar al menos ${P(n)} de las veces para que pagar valga la pena.`;}
    if(!forzado)return null;}
  // --- cuotas / momios: «momio -150», «cuota 2.10 al 55%», «-150 creo que 65%» ---
  if(/\b(momio|momios|odds|draftea|parlay|combinada|apuesta|apuestas|apostar|aposte)\b/.test(s)&&/(?:^|\s)([+-]\d{3,4}|\d+\/\d+|\d+[.,]\d+)(?!\d)/.test(s)||forzado&&/\b(momio|cuota|odds|mercado|margen|parlay)/.test(s)||/\bcuotas?\s*(de\s*)?\d+[.,]\d+/.test(s)){
    const nums=[...s.matchAll(/(?:^|[\s(:])([+-]\d{3,4}|\d+\/\d+|\d+(?:[.,]\d+)?)(?![\d%])/g)].map(x=>x[1]).filter(x=>!/%/.test(x));
    const cs=nums.map(Z.leeCuota).filter(Boolean);const p=porcentaje(s);
    if(/(parlay|combinada)/.test(s)&&cs.length>=2){const r=Z.parlay(cs);return `🎟 Combinada de ${cs.length}: cuota ${r.decimal.toFixed(2)} (${Z.cuotaInfo(r.decimal).americana}). Según la casa, pegar todas: ${P(r.prob)}. Cada pierna lleva su margen, así que las combinadas son de las apuestas con más ventaja para la casa.`;}
    if((/(mercado|margen)/.test(s)||cs.length>=2)&&cs.length>=2&&cs.length<=4){const r=Z.mercado(cs);
      return `📊 Mercado: margen de la casa ${P(r.margen)}.\nProbabilidad «justa» sin margen: ${r.justas.map((x,i)=>cs[i].toFixed(2)+' → '+P(x)).join(' · ')}.\nCuotas justas: ${r.cuotasJustas.map(x=>x.toFixed(2)).join(' · ')}.`;}
    if(cs.length){const c=Z.cuotaInfo(cs[0]);let r=`📊 Momio ${c.americana} = cuota ${c.decimal.toFixed(2)} = ${c.fraccional}\nLa casa le da ${P(c.implicita)} de probabilidad (incluye su margen).\nPor cada $100: si pega cobras ${$$(100*c.decimal)} (ganancia ${$$(100*(c.decimal-1))}).`;
      if(p!=null){const ve=Z.ve(c.decimal,p),k=Z.kelly(c.decimal,p);r+=`\nSi tú crees que pasa al ${P(p)}: valor esperado ${ve>=0?'+':''}${(ve*100).toFixed(1)}% por apuesta → ${ve>0?'tiene valor (si tu estimación es buena). Kelly sugiere máx. '+P(k)+' de tu banca; usa la mitad o menos.':'NO tiene valor: a la larga pierdes '+$$(-ve*100)+' por cada $100.'}`;}
      else r+='\nDime qué probabilidad le das tú (ej. «momio -150 al 65%») y te digo si tiene valor.';
      return r;}}
  // --- fútbol Poisson: «futbol 1.6 1.1», «goles esperados 1.8 vs 0.9» ---
  if(/poisson|goles esperados|\bxg\b|futbol.*goles|futbol\D*\d+[.,]\d+/.test(s)&&(m=s.match(/(?:futbol|poisson|goles esperados|xg)\D*(\d+(?:[.,]\d+)?)\s*(?:vs\.?|contra|a|,|-|\s)\s*(\d+(?:[.,]\d+)?)/))){const l=num(m[1]),v=num(m[2]);if(l>0&&v>0&&l<8&&v<8){const r=Z.futbol(l,v);
    return `⚽ Modelo de Poisson (local ${l} goles esperados, visita ${v}):\n · gana local ${P(r.local)} · empate ${P(r.empate)} · gana visita ${P(r.visita)}\n · más de 2.5 goles ${P(r.mas25)} · ambos anotan ${P(r.ambos)}\n · marcadores más probables: ${r.top.slice(0,3).map(x=>x[0]+' ('+P(x[1])+')').join(', ')}\nEs un modelo simple: no sabe de lesiones ni alineaciones. Compáralo con el momio para ver si hay valor.`;}}
  // --- dados: «3d6 15 o mas», «d20 ventaja 15», «2d6+3» ---
  if((m=s.match(/\b(\d*)d(\d+)\s*([+-]\s*\d+)?/))&&+m[2]>1){const N=+(m[1]||1),S=+m[2],mod=num((m[3]||'0').replace(/\s/g,''));if(N<=100&&S<=1000){
    const modo=/desventaja|disadvantage/.test(s)?'desventaja':/ventaja|advantage/.test(s)?'ventaja':'normal';
    const resto=s.slice(m.index+m[0].length);const mt=resto.match(/(\d+)/);const meta=mt?+mt[1]:null;
    const r=Z.dadosInfo(N,S,mod,meta,modo);
    let out=`🎲 ${N}d${S}${mod?(mod>0?'+':'')+mod:''}${modo!=='normal'?' con '+modo:''}: de ${r.min} a ${r.max}, promedio ${r.media.toFixed(2)}.`;
    if(meta!=null)out+=`\nSacar ${meta} o más: ${P(r.pMeta)} (${Z.unoEn(r.pMeta)}).`;
    if(N===1&&S===20)out+=`\nCrítico (20 natural): ${P(modo==='ventaja'?1-(19/20)**2:modo==='desventaja'?(1/20)**2:1/20)}.`;
    return out;}}
  // --- gacha: «genshin 60 tiros pity 20», «hsr 120 tiros garantizado», «apex 200 sobres» ---
  const GK=[['genshin_arma',/genshin.*arma|arma.*genshin/],['genshin_pj',/genshin/],['hsr_cono',/(star rail|hsr).*cono|cono.*(star rail|hsr)/],['hsr_pj',/star rail|\bhsr\b/],
    ['zzz_motor',/(zzz|zenless).*(motor|w-engine|engine)/],['zzz_pj',/\bzzz\b|zenless/],['wuwa_arma',/(wuwa|wuthering).*arma/],['wuwa_pj',/wuwa|wuthering/],['apex_reliquia',/apex|reliquia|heirloom/]];
  const gk=GK.find(([,re])=>re.test(s));
  if(gk&&(m=s.match(/(\d+)\s*(tiros|pulls|wishes|deseos|saltos|warps|sobres|packs|tiradas|senales|signals|giros)/))){const g=Z.GACHA[gk[0]];const T=+m[1];
    const pity=+(s.match(/pity\s*(?:de|en|actual)?\s*(\d+)/)||[])[1]||0;const gar=/garantiz|garantia|guarantee|perd[ií] el 50/.test(s);const copias=+(s.match(/(\d+)\s*(copias|constelaciones|eidolons|cons|mindscapes)/)||[])[1]||1;
    if(T>0&&T<5000){const p=Z.gacha(g,T,{pity,garantizado:gar,copias});const r=Z.gachaResumen(g,{pity,garantizado:gar,copias});
      return `✦ ${g.n}${pity?' · pity '+pity:''}${gar?' · con garantía':''}${copias>1?' · '+copias+' copias':''}\nCon ${T} ${m[2]}: ${P(p)} de conseguir${gk[0]==='apex_reliquia'?' los fragmentos':' al destacado'}.\nTípico: 50% de la gente lo saca en ${r.medio} ${m[2]}, 90% en ${r.p90}${r.peor?', peor caso '+r.peor:''}; promedio ${r.promedio}.\n${g.nota}`;}}
  // --- Project Zomboid ---
  if(/zomboid|zombi/.test(s)&&/(rasgu|laceraci|mordid|infec)/.test(s)){
    const n=re=>+(s.match(re)||[])[1]||0;const ra=n(/(\d+)\s*rasgu/),la=n(/(\d+)\s*laceraci/),mo=n(/(\d+)\s*mordid/)||(/\bmordid/.test(s)&&!/\d+\s*mordid/.test(s)?1:0);
    const r1=ra||(/rasgu/.test(s)?1:0),l1=la||(/laceraci/.test(s)&&!la?1:0);const p=Z.zomboid(r1,l1,mo);
    return `🧟 Project Zomboid (B42, transmisión normal): rasguño 7%, laceración 25%, mordida 100%.\nCon ${r1} rasguño(s)${l1?', '+l1+' laceración(es)':''}${mo?', '+mo+' mordida(s)':''}: ${P(p)} de estar infectado.${mo?' La mordida infecta siempre; no hay cura (salvo opciones de la partida).':' Si en ~2 días de juego no tienes síntomas de la herida (fiebre, náusea, «Queasy»), probablemente te salvaste.'}`;}
  // --- Among Us ---
  if(/among ?us/.test(s)||/impostor/.test(s)&&/(jugadores|players|partida)/.test(s)){const j=+(s.match(/(\d+)\s*(jugadores|personas|players)/)||[])[1]||10,i=+(s.match(/(\d+)\s*impostor/)||[])[1]||(j>=7?2:1),pa=+(s.match(/(\d+)\s*(partidas|juegos|rondas)/)||[])[1]||1;
    const r=Z.amongus(j,i,pa);return `🔪 Among Us: con ${j} jugadores y ${i} impostor(es), te toca impostor ${P(r.porPartida)} de las partidas.${pa>1?` En ${pa} partidas: ${P(r.alMenosUna)} de que te toque al menos una vez (~${r.esperadas.toFixed(1)} veces).`:''}`;}
  // --- Card-Jitsu ---
  if(/card.?jitsu|cardjitsu|club penguin/.test(s)&&/(yo|mias|tengo)/.test(s)){const yo=(s.match(/(?:yo|mias|tengo)\s*:?\s*([^|]+?)(?:\||\b(?:el|ella|rival|suyas)\b|$)/)||[])[1]||'',el=(s.match(/(?:\bel\b|ella|rival|suyas)\s*:?\s*([^|]+)$/)||[])[1]||'';
    return cjTexto(Z.leeCJ(yo),Z.leeCJ(el));}
  // --- cartas TCG: «mazo 60 copias 4 mano 7», «pokemon 3 copias turno 3» ---
  const tcg=Object.entries(Z.JUEGOS_CARTAS).find(([k,v])=>s.includes(sa(v.n).split(/[ :]/)[0])||s.includes(k));
  if((/(mazo|deck)\s*(de\s*)?\d+/.test(s)||tcg)&&/(\d+)\s*(copias|cartas iguales|copies|de esa)/.test(s)){
    const J=tcg?tcg[1]:{n:'tu mazo',mazo:60,mano:7};const M=+(s.match(/(?:mazo|deck)\s*(?:de\s*)?(\d+)/)||[])[1]||J.mazo;const K=+s.match(/(\d+)\s*(copias|cartas iguales|copies|de esa)/)[1];
    const mano=+(s.match(/mano\s*(?:de\s*)?(\d+)/)||[])[1]||J.mano;const tu=+(s.match(/turno\s*(\d+)/)||[])[1]||1;const k=+(s.match(/al menos\s*(\d+)/)||[])[1]||1;
    const p=Z.cartaEnTurno(M,K,mano,tu,k);return `🃏 ${J.n}: mazo de ${M}, ${K} copia(s), mano de ${mano}${tu>1?', en el turno '+tu+' (robando 1 por turno)':' (mano inicial)'}:\nTener al menos ${k}: ${P(p)}.${K<4&&M>=40?' Con una copia más: '+P(Z.cartaEnTurno(M,K+1,mano,tu,k))+'.':''}`;}
  // --- lotería ---
  if(/melate|loteria|lotto|powerball/.test(s)&&(forzado||/(probabilidad|chance|posibilidad|cuantas|que tan|odds)/.test(s))){const lo=/powerball/.test(s)?[69,5,26]:/revancha|melate/.test(s)||/loteria/.test(s)?[56,6,1]:[56,6,1];const p=Z.loteria(...lo);
    return `🎫 ${/powerball/.test(s)?'Powerball':'Melate (6 de 56)'}: la probabilidad del premio mayor es ${Z.unoEn(p)}. Si compras un boleto por semana, tardarías en promedio ${Math.round(1/p/52).toLocaleString('es-MX')} años. La lotería devuelve ~50% de lo que se vende.`;}
  // --- drops: «1% en 100 intentos», «drop 0.5% cuantos intentos para 90%», «llevo 300 intentos con 1%» ---
  const p=porcentaje(s);
  const ctxDrop=forzado||/(drop|loot|botin|suelta|soltar|caer|cae|salga|sale|salir|probabilidad|chance|tasa|rate|obtener|conseguir|capturar)/.test(s);
  if(ctxDrop&&p!=null&&p>0&&p<1&&(m=s.match(/(\d+)\s*(intentos|veces|kills|matadas|runs|tiradas|tiros|cajas|cofres|aperturas|partidas|giros|sobres|jefes|bosses|capturas|lanzamientos|esferas)/))){const n=+m[1];const r=Z.drop(p,n);
    if(/llevo|ya van|no me (ha )?(salido|sale|cae)|sin que/.test(s))return `🍀 Con ${P(p)} por intento, llevar ${n} intentos sin que salga le pasa al ${P(r.malaSuerte)} de los jugadores: ${r.malaSuerte<.1?'tienes mala suerte de verdad':'es más normal de lo que parece'}. El siguiente intento sigue siendo ${P(p)}: no «ya te toca».\nPara tener 90% necesitas ${r.p90} intentos en total (desde cero).`;
    return `🍀 Drop de ${P(p)} por intento, ${n} intentos:\n · al menos uno: ${P(r.prob)}\n · esperados: ${r.esperados.toFixed(2)}\n · para 50% / 90% / 99%: ${r.mediana} / ${r.p90} / ${r.p99} intentos.`;}
  if(ctxDrop&&p!=null&&p>0&&p<1&&/(cuant[oa]s|cuantos intentos|para (tener|el)?\s*\d+\s*%)/.test(s)){const conf=[...s.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map(x=>num(x[1])/100);const pp=Math.min(...conf),c=conf.length>1?Math.max(...conf):.9;
    return `🍀 Con ${P(pp)} por intento necesitas ${Z.intentosPara(pp,c)} intentos para ${P(c)} de que salga (promedio ${Math.round(1/pp)}).`;}
  if(forzado)return 'Te calculo probabilidades exactas, sin IA. Ejemplos:\n · momio -150 al 65% · mercado 2.10 3.40 3.50 · parlay 1.8 1.9 2.0\n · futbol 1.6 vs 1.1 (goles esperados)\n · blackjack 10 6 vs 10 · poker AsKh contra 2 · poker outs 9\n · 3d6 15 o más · d20 ventaja 15\n · drop 1% en 200 intentos · llevo 300 intentos con 0.5%\n · genshin 60 tiros pity 20 · hsr 100 tiros garantizado · apex 200 sobres\n · mazo 60 con 4 copias mano 7 turno 3\n · zomboid 2 rasguños · among us 10 jugadores 2 impostores\n · card-jitsu yo: fuego rojo, fuego azul | él: agua verde, nieve amarilla\nO abre la pestaña AZAR.';
  return null;}

function cjTexto(yo,el){if(!yo.length&&!el.length)return 'Card-Jitsu: dime tus cartas ganadas y las del rival, por ejemplo «card-jitsu yo: fuego rojo, agua azul | él: nieve verde, nieve rojo».';
  const c=Z.cjConsejo(yo,el);let r='🥋 Card-Jitsu (fuego > nieve > agua > fuego):';
  r+=c.ataca.length?`\n · Te falta una carta de: ${c.ataca.map(e=>e.toUpperCase()).join(' o ')} (de un color que no tengas en esa combinación).`:'\n · Todavía no tienes ninguna combinación a una carta de ganar.';
  r+=c.bloquea.length?`\n · ¡Cuidado! El rival gana con ${c.bloquea.map(b=>b.necesita.toUpperCase()).join(' o ')}. Juega ${[...new Set(c.bloquea.map(b=>b.juega.toUpperCase()))].join(' o ')} para ganarle esa carta.`:'\n · El rival no está a una carta de ganar.';
  if(c.ataca.length&&c.bloquea.length)r+='\n · Si lo que te falta coincide con lo que le gana a lo que él necesita, esa carta hace las dos cosas a la vez.';
  return r;}

// ================= PESTAÑA AZAR =================
const css=document.createElement('style');css.textContent=`
#vAzar{padding:18px 22px}.az{display:grid;grid-template-columns:200px 1fr;gap:20px;min-height:100%;font:13px/1.5 var(--mono);color:#ffd9dc}
.az-nav{display:flex;flex-direction:column;gap:3px}.az-nav .tt{font:700 30px/1 var(--sans);letter-spacing:.18em;color:var(--hr,#ff4d5e);text-shadow:0 0 18px var(--hr2,#ff4d5e55);margin-bottom:2px}
.az-nav .sub{color:#a0565e;font-size:11px;margin-bottom:10px}.az-nav .gl{color:#a0565e;font-size:10px;letter-spacing:.15em;margin:8px 0 2px}
.az-nav button{background:none;border:0;border-left:2px solid #3b1418;color:#ffd9dc;text-align:left;padding:6px 10px;font:12px var(--mono);cursor:pointer}
.az-nav button small{display:block;color:#a0565e;font-size:10px}.az-nav button:hover{border-color:var(--hr,#ff4d5e)}
.az-nav button.on{border-color:var(--hc,#5ef6ff);color:var(--hc,#5ef6ff);background:rgba(94,246,255,.06)}
.az h3{font:600 15px/1.2 var(--sans);letter-spacing:.1em;color:var(--hr,#ff4d5e);margin:0 0 8px;text-transform:uppercase}
.az .bx{background:#0f0b0e;border:1px solid #3b1418;padding:14px 16px;margin-bottom:14px}
.az .mut{color:#a0565e;font-size:11.5px}.az .ok{color:#2dff8f}.az .no{color:#ff4d5e}.az .cy{color:#5ef6ff}
.az .f{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px 12px;margin:6px 0 10px}.az .f label{display:flex;flex-direction:column;gap:3px;font-size:11px;color:#a0565e}
.az input,.az select,.az textarea{width:100%;box-sizing:border-box;background:#0a0709;border:1px solid #3b1418;color:#fff;font:13px/1.4 var(--mono);padding:7px;outline:0}.az input:focus,.az select:focus{border-color:#5ef6ff}
.az input[type=checkbox]{width:auto}.az .ck{flex-direction:row!important;align-items:center;gap:6px!important}
.az .out{border:1px solid #5ef6ff55;background:#081114;padding:12px 14px;white-space:pre-wrap;color:#e8d6d8}
.az .big{font:700 40px/1 var(--sans);color:#5ef6ff;text-shadow:0 0 16px #5ef6ff55}.az .big small{font:12px var(--mono);color:#a0565e;margin-left:6px}
.az .btn2{background:#1a0e12;border:1px solid #ff4d5e88;color:#ffd9dc;font:12px var(--mono);padding:7px 12px;cursor:pointer;margin:4px 6px 4px 0}.az .btn2:hover{border-color:#5ef6ff;color:#fff}.az .btn2.c{border-color:#5ef6ff;color:#5ef6ff}
.az .bars{display:flex;align-items:flex-end;gap:1px;height:90px;margin-top:10px;border-bottom:1px solid #3b1418}.az .bars i{flex:1;background:#5ef6ff55;min-width:1px}.az .bars i.on{background:#ff4d5e}
.az table.bj{border-collapse:collapse;font-size:11px;margin:6px 0}.az table.bj td,.az table.bj th{border:1px solid #2a1418;padding:2px 5px;text-align:center}.az table.bj th{color:#a0565e}
.az td.H{color:#ffd9dc}.az td.S{background:#2dff8f22;color:#2dff8f}.az td.D,.az td.Ds{background:#5ef6ff22;color:#5ef6ff}.az td.P{background:#f3c84b22;color:#f3c84b}.az td.R{background:#ff4d5e22;color:#ff4d5e}
.az .warn{border-left:3px solid #f3c84b;padding:6px 10px;color:#f3e2b0;font-size:12px;margin:10px 0}
.az .meter{height:8px;background:#2a1418;margin:6px 0}.az .meter i{display:block;height:100%;background:linear-gradient(90deg,#2dff8f,#f3c84b,#ff4d5e)}
@media (max-width:980px){.az{grid-template-columns:1fr}.az-nav{flex-direction:row;flex-wrap:wrap}.az-nav .tt,.az-nav .sub,.az-nav .gl{width:100%}}`;
document.head.appendChild(css);

const MODS=[['inicio','Pregúntale','en palabras, al instante','g0'],
 ['apuestas','Apuestas','momios, valor, Draftea','Apuestas'],['futbol','Fútbol','modelo de Poisson','Apuestas'],['presupuesto','Mi presupuesto','límite al mes','Apuestas'],
 ['blackjack','Blackjack','la jugada correcta','Casino y cartas'],['poker','Póker','equidad, outs, pot odds','Casino y cartas'],['casino','Casino','ventaja de la casa','Casino y cartas'],
 ['misjuegos','Mis juegos','Apex, Zomboid, Among Us…','Videojuegos'],['cardjitsu','Card-Jitsu','Club Penguin','Videojuegos'],['gacha','Gacha y pity','Genshin, HSR, ZZZ, Apex','Videojuegos'],
 ['drops','Drops y loot','cuántos intentos','Videojuegos'],['dados','Dados','tiradas y críticos','Videojuegos'],['tcg','Mazos TCG','robar tu carta','Videojuegos']];
let sec=null;const $a=id=>sec?.querySelector('#'+id);
const f=(id,lab,val,ty='number',extra='')=>`<label>${lab}<input id="${id}" type="${ty}" value="${esc(val)}" ${ty==='number'?'step="any"':''} ${extra}></label>`;
const sel=(id,lab,ops,v)=>`<label>${lab}<select id="${id}">${ops.map(([k,n])=>`<option value="${k}"${k===v?' selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const V=id=>$a(id)?.value??'';const N=(id,d=0)=>num(V(id),d);const C=id=>!!$a(id)?.checked;
const barras=(arr,on)=>{const mx=Math.max(...arr,1e-9);return `<div class="bars">${arr.map((p,i)=>`<i style="height:${Math.max(1,p/mx*100)}%"${on&&on(i)?' class="on"':''}></i>`).join('')}</div>`;};

// cada módulo: html() y calc() → escribe en #azOut
const M={};
M.inicio={html:()=>`<div class="bx"><h3>Pregúntale a Capri</h3><p class="mut">Escribe como quieras. Lo calculo exacto, sin IA. ${NOTA}</p>
  <input id="azQ" type="text" placeholder="momio -150 al 65% · genshin 60 tiros pity 20 · blackjack 10 6 vs 10 · 3d6 15 o más"></div><div class="out" id="azOut">${esc(entiende('azar: ?',true))}</div>
  <div class="warn">Las casas, casinos y gachas están hechos para ganar a la larga. Lo útil es saber cuándo una apuesta es mala, cuánto te va a costar algo y jugar con un límite. Si apostar deja de ser divertido: Línea de la Vida 800 911 2000.</div>`,
  calc:()=>{const q=V('azQ');if(q.trim())$a('azOut').textContent=entiende(q,true);}};
M.apuestas={html:()=>`<div class="bx"><h3>Un momio</h3><div class="f">${f('apC','Momio (−150, +200, 2.10 o 5/2)',A.apC||'-150','text')}${f('apP','Tu probabilidad (%) — opcional',A.apP||'')}${f('apM','Cuánto apuestas ($)',A.apM||100)}${f('apB','Tu banca total ($) — para Kelly',A.apB||1000)}</div><div class="out" id="azOut"></div></div>
  <div class="bx"><h3>Mercado completo o combinada</h3><p class="mut">Pon todas las opciones de un partido (local, empate, visita) para ver el margen de la casa, o las de tu parlay.</p>
  <div class="f">${f('apL','Momios separados por espacios',A.apL||'+110 +240 +250','text')}<label class="ck"><input type="checkbox" id="apPar"${A.apPar?' checked':''}> Es una combinada (parlay)</label></div><div class="out" id="azOut2"></div>
  <p class="mut">Draftea muestra momios americanos (−150 / +200). Si en la app ves decimales, también sirven. El «valor» solo existe si tu probabilidad es mejor que la de la casa: si no tienes una razón sólida, asume la de la casa y el valor es negativo.</p></div>`,
  calc:()=>{A.apC=V('apC');A.apP=V('apP');A.apM=V('apM');A.apB=V('apB');A.apL=V('apL');A.apPar=C('apPar');save();
    const d=Z.leeCuota(A.apC);let o='';if(!d)o='No entiendo ese momio.';else{const c=Z.cuotaInfo(d),m=N('apM',100);
      o=`Momio ${c.americana} · decimal ${d.toFixed(3)} · fraccional ${c.fraccional}\nProbabilidad que le da la casa: ${P(c.implicita)}\nSi pega: cobras ${$$(m*d)} (ganas ${$$(m*(d-1))}). Si no: pierdes ${$$(m)}.`;
      if(A.apP!==''){const p=N('apP')/100;const ve=Z.ve(d,p),k=Z.kelly(d,p);o+=`\n\nCon tu ${P(p)}: valor esperado ${ve>=0?'+':''}${$$(ve*m)} por apuesta de ${$$(m)} (${(ve*100).toFixed(1)}%).\n${ve>0?`✔ Tiene valor SI tu estimación es buena. Kelly: máx. ${P(k)} de tu banca = ${$$(k*N('apB'))}; lo prudente es la mitad (${$$(k*N('apB')/2)}).`:`✘ No tiene valor: necesitarías más de ${P(1/d)} para que convenga.`}`;}}
    $a('azOut').textContent=o;
    const cs=A.apL.split(/[\s,;]+/).map(Z.leeCuota).filter(Boolean);let o2='';
    if(cs.length>=2){if(A.apPar){const r=Z.parlay(cs);o2=`Combinada de ${cs.length}: cuota ${r.decimal.toFixed(2)} (${Z.cuotaInfo(r.decimal).americana}) · $100 → ${$$(100*r.decimal)}\nProbabilidad de pegar todas (según la casa): ${P(r.prob)} (${Z.unoEn(r.prob)}).\nEl margen se multiplica en cada pierna: con ${cs.length} piernas la casa se queda con ~${P(1-Math.pow(.95,cs.length))} si cada una trae ~5%.`;}
      else{const r=Z.mercado(cs);o2=`Margen de la casa: ${P(r.margen)} ${r.margen>.08?'(alto)':r.margen<.04?'(bajo, bien)':''}\n${cs.map((c,i)=>`${Z.cuotaInfo(c).americana.padStart(5)} → justa ${P(r.justas[i])} · cuota sin margen ${r.cuotasJustas[i].toFixed(2)} (${Z.cuotaInfo(r.cuotasJustas[i]).americana})`).join('\n')}`;}}
    $a('azOut2').textContent=o2||'Pon al menos 2 momios.';}};
M.futbol={html:()=>`<div class="bx"><h3>Fútbol · modelo de Poisson</h3><p class="mut">Pon los goles que esperas de cada equipo (por ejemplo, su promedio de goles a favor en casa/visita). El modelo da las probabilidades; compáralas con los momios.</p>
  <div class="f">${f('fuL','Goles esperados local',A.fuL||1.5)}${f('fuV','Goles esperados visita',A.fuV||1.1)}${f('fuCL','Momio local (opcional)',A.fuCL||'','text')}${f('fuCE','Momio empate',A.fuCE||'','text')}${f('fuCV','Momio visita',A.fuCV||'','text')}</div><div class="out" id="azOut"></div></div>`,
  calc:()=>{['fuL','fuV','fuCL','fuCE','fuCV'].forEach(k=>A[k]=V(k));save();const r=Z.futbol(N('fuL',1.5),N('fuV',1.1));
    const cmp=(n,p,c)=>{const d=Z.leeCuota(c);if(!d)return `${n}: ${P(p)}`;const ve=Z.ve(d,p);return `${n}: modelo ${P(p)} · casa ${P(1/d)} → ${ve>0?'✔ valor +'+(ve*100).toFixed(1)+'%':'✘ '+(ve*100).toFixed(1)+'%'}`;};
    $a('azOut').textContent=`${cmp('Local',r.local,A.fuCL)}\n${cmp('Empate',r.empate,A.fuCE)}\n${cmp('Visita',r.visita,A.fuCV)}\n\nMás de 2.5 goles: ${P(r.mas25)} · menos: ${P(r.menos25)} · ambos anotan: ${P(r.ambos)}\nMarcadores más probables: ${r.top.map(x=>x[0]+' '+P(x[1])).join(' · ')}\n\nEl modelo no sabe de lesiones, rotaciones ni clima. Úsalo como punto de partida, no como certeza.`;}};
M.presupuesto={html:()=>{const mes=new Date().toISOString().slice(0,7);const del=A.apuestas.filter(a=>a.mes===mes);const ap=del.reduce((s,a)=>s+a.monto,0),neto=del.reduce((s,a)=>s+a.res,0);const pr=A.presupuesto;
  return `<div class="bx"><h3>Mi presupuesto del mes</h3><div class="f">${f('prL','Límite al mes ($)',pr||'')}</div>
   ${pr?`<div class="big">${$$(ap,0)}<small>apostado de ${$$(pr,0)}</small></div><div class="meter"><i style="width:${Math.min(100,ap/pr*100)}%"></i></div>`:'<p class="mut">Pon un límite: es lo que estás dispuesto a perder este mes sin que te afecte.</p>'}
   <p>Resultado del mes: <b class="${neto>=0?'ok':'no'}">${neto>=0?'+':''}${$$(neto)}</b> en ${del.length} apuesta(s).</p>
   ${pr&&ap>=pr?'<div class="warn">Ya llegaste a tu límite del mes. Lo que sigue sería dinero que no planeaste perder.</div>':pr&&ap>=pr*.8?'<div class="warn">Vas en el 80% de tu límite.</div>':''}</div>
   <div class="bx"><h3>Anotar una apuesta</h3><div class="f">${f('prD','Qué fue','Draftea · ','text')}${f('prM','Monto ($)',100)}${f('prC','Momio',' -110','text')}${sel('prR','Resultado',[['pend','Pendiente'],['gano','Gané'],['perdio','Perdí'],['nula','Nula / devuelta']],'pend')}</div><button class="btn2 c" data-a="anota">Anotar</button>
   ${A.apuestas.length?`<p class="mut" style="margin-top:10px">Últimas:</p>${A.apuestas.slice(-12).reverse().map((a,i)=>`<div>${esc(a.fecha)} · ${esc(a.d)} · ${$$(a.monto,0)} @ ${esc(a.c)} → <b class="${a.res>0?'ok':a.res<0?'no':''}">${a.est==='pend'?'pendiente':(a.res>=0?'+':'')+$$(a.res)}</b>${a.est==='pend'?` <button class="btn2" data-a="res:${A.apuestas.length-1-i}:gano">gané</button><button class="btn2" data-a="res:${A.apuestas.length-1-i}:perdio">perdí</button>`:''}</div>`).join('')}`:''}</div>
   <p class="mut">Se guarda solo en esta PC. Capri te avisa en el chat cuando te acerques a tu límite.</p>`;},
  calc:()=>{const v=N('prL');if(v!==A.presupuesto){A.presupuesto=v;save();}}};
function resultado(a){const d=Z.leeCuota(a.c)||2;a.res=a.est==='gano'?a.monto*(d-1):a.est==='perdio'?-a.monto:0;}
function avisaPresupuesto(){const mes=new Date().toISOString().slice(0,7);const ap=A.apuestas.filter(a=>a.mes===mes).reduce((s,a)=>s+a.monto,0);
  if(A.presupuesto&&ap>=A.presupuesto*.8&&A.avisado!==mes+(ap>=A.presupuesto?'!':'')){A.avisado=mes+(ap>=A.presupuesto?'!':'');save();
    try{line('c','CAPRI');line('t',ap>=A.presupuesto?`…oye. Ya apostaste ${$$(ap,0)} este mes y tu límite era ${$$(A.presupuesto,0)}. Yo paro aquí, choom.`:`Vas en ${$$(ap,0)} de tus ${$$(A.presupuesto,0)} del mes. Nomás para que lo sepas.`);setState('mirada_intensa');}catch(e){}}}
M.blackjack={html:()=>{const T=Z.bjTabla(),hd=['2','3','4','5','6','7','8','9','10','A'];const tabla=(t,lab,ks)=>`<table class="bj"><tr><th>${lab}</th>${hd.map(h=>`<th>${h}</th>`).join('')}</tr>${ks.map(k=>`<tr><th>${typeof k==='function'?'':k[1]}</th>${T.fila(t[k[0]]).map(c=>`<td class="${c}">${c}</td>`).join('')}</tr>`).join('')}</table>`;
  return `<div class="bx"><h3>¿Qué hago?</h3><div class="f">${f('bjM','Tus cartas (ej. 10 6, A 7, 8 8)',A.bjM||'10 6','text')}${f('bjB','Carta visible de la banca',A.bjB||'10','text')}</div><div class="out" id="azOut"></div>
   <p class="mut">Estrategia básica: 4–8 mazos, la banca se planta en 17 suave, doblar después de dividir. Paga 3:2 (si paga 6:5, mejor no juegues). En casinos en línea barajan cada mano, así que contar cartas no sirve.</p></div>
   <div class="bx"><h3>Tabla completa</h3><p class="mut">H pedir · S plantarse · D doblar · Ds doblar o plantarse · P dividir · R rendirse</p><div style="display:flex;gap:16px;flex-wrap:wrap">
   ${tabla(T.duro,'Duro',[[8,'≤8'],[9,'9'],[10,'10'],[11,'11'],[12,'12'],[13,'13'],[14,'14'],[15,'15'],[16,'16'],[17,'17+']])}
   ${tabla(T.suave,'Suave',[[13,'A,2'],[14,'A,3'],[15,'A,4'],[16,'A,5'],[17,'A,6'],[18,'A,7'],[19,'A,8'],[20,'A,9']])}
   ${tabla(T.par,'Pares',[[2,'2,2'],[3,'3,3'],[4,'4,4'],[5,'5,5'],[6,'6,6'],[7,'7,7'],[8,'8,8'],[9,'9,9'],[10,'10,10'],[11,'A,A']])}</div></div>`;},
  calc:()=>{A.bjM=V('bjM');A.bjB=V('bjB');save();const cs=A.bjM.split(/[\s,y]+/).filter(Boolean).map(Z.cartaBJ).filter(Boolean),b=Z.cartaBJ(A.bjB);
    if(!cs.length||!b){$a('azOut').textContent='Pon tus cartas y la de la banca.';return;}const j=Z.bjJugada(cs,b);$a('azOut').innerHTML=`<div class="big">${esc(j.n)}</div><p class="mut">${esc(j.tipo||'')} contra ${b===11?'A':b}</p>`;}};
M.poker={html:()=>`<div class="bx"><h3>Tu equidad (Texas Hold'em)</h3><div class="f">${f('pkM','Tus 2 cartas (ej. AsKh, 10h10d)',A.pkM||'AsKh','text')}${f('pkT','Mesa (0, 3, 4 o 5 cartas)',A.pkT||'','text')}${f('pkR','Rivales',A.pkR||1,'number','min="1" max="9"')}</div>
  <button class="btn2 c" data-a="poker">Calcular (20 000 manos simuladas)</button><div class="out" id="azOut">Palos: s ♠ · h ♥ · d ♦ · c ♣. Rivales con cartas al azar.</div></div>
  <div class="bx"><h3>Outs y pot odds</h3><div class="f">${f('pkO','Outs (cartas que te sirven)',A.pkO||9)}${sel('pkE','Calle',[['flop','En el flop (faltan 2)'],['turn','En el turn (falta 1)']],A.pkE||'flop')}${f('pkBo','Bote ($)',A.pkBo||100)}${f('pkPa','Te piden pagar ($)',A.pkPa||25)}</div><div class="out" id="azOut2"></div>
  <p class="mut">Proyecto de color = 9 outs · escalera abierta = 8 · escalera por dentro = 4 · dos cartas altas = 6.</p></div>`,
  calc:()=>{['pkM','pkT','pkR','pkO','pkE','pkBo','pkPa'].forEach(k=>A[k]=V(k));save();const r=Z.outs(N('pkO'),A.pkE==='turn'?6:5),need=Z.potOdds(N('pkBo'),N('pkPa'));
    const tu=A.pkE==='turn'?r.siguiente:r.hastaRiver;
    $a('azOut2').textContent=`Pegar en la siguiente carta: ${P(r.siguiente)}${A.pkE==='turn'?'':' · hasta el river: '+P(r.hastaRiver)}\nPara pagar ${$$(N('pkPa'),0)} a un bote de ${$$(N('pkBo'),0)} necesitas ${P(need)}.\n→ ${(A.pkE==='turn'?r.siguiente:r.siguiente)>=need?'✔ Pagar conviene (solo con la siguiente carta ya alcanza).':tu>=need?'≈ Solo conviene si vas a ver las dos cartas por ese precio.':'✘ Por las matemáticas, no conviene pagar (salvo que esperes ganar mucho más después).'}`;}};
function pokerCalc(){const mias=Z.leeCartas(V('pkM')),mesa=V('pkT').trim()?Z.leeCartas(V('pkT')):[],riv=Math.max(1,Math.min(9,N('pkR',1)));
  if(!mias||mias.length!==2||!mesa||![0,3,4,5].includes(mesa.length)||mias.some(c=>mesa.includes(c))){$a('azOut').textContent='Revisa las cartas: 2 tuyas (ej. AsKh) y 0, 3, 4 o 5 en la mesa, sin repetir.';return;}
  $a('azOut').textContent='Simulando…';setTimeout(()=>{const e=Z.equidad(mias,mesa,riv,20000);
    $a('azOut').innerHTML=`<div class="big">${P(e.equidad)}<small>equidad contra ${riv}</small></div>Ganas ${P(e.gana)} · empatas ${P(e.empata)}\n<p class="mut">Cómo termina tu mano: ${e.tipos.map((p,i)=>[Z.MANOS[i],p]).filter(x=>x[1]>.005).map(x=>x[0]+' '+P(x[1])).join(' · ')}</p>`;},20);}
M.casino={html:()=>`<div class="bx"><h3>Ventaja de la casa</h3><table class="bj" style="width:100%">${Z.CASINO.map(c=>`<tr><td style="text-align:left">${esc(c.n)}</td><td class="${c.ventaja<.015?'S':c.ventaja<.06?'D':'R'}">${P(c.ventaja)}</td><td style="text-align:left" class="mut">${esc(c.nota)}</td></tr>`).join('')}</table></div>
  <div class="bx"><h3>¿Cuánto pierdo a la larga?</h3><div class="f">${sel('caJ','Juego',Z.CASINO.map(c=>[c.k,c.n]),A.caJ||'ruleta_eu')}${f('caM','Por apuesta ($)',A.caM||100)}${f('caN','Número de apuestas',A.caN||100)}</div><div class="out" id="azOut"></div></div>`,
  calc:()=>{A.caJ=V('caJ');A.caM=V('caM');A.caN=V('caN');save();const c=Z.CASINO.find(x=>x.k===A.caJ)||Z.CASINO[0];const n=Math.min(5000,N('caN',100)),m=N('caM',100);const r=Z.bankroll(m,n,c.ventaja,1500);
    $a('azOut').textContent=`${c.n}, ${n} apuestas de ${$$(m,0)} (apuestas en total ${$$(m*n,0)}):\n · pérdida esperada: ${$$(-r.esperado)}\n · 8 de cada 10 personas terminan entre ${$$(r.p10,0)} y ${$$(r.p90,0)}\n · terminan ganando: ${P(r.gana)} de las personas\nMientras más juegas, más seguro es que acabes cerca de la pérdida esperada.`;}};
M.misjuegos={html:()=>`<div class="bx"><h3>Apex Legends · reliquia</h3><div class="f">${f('mjAp','Sobres que vas a abrir',A.mjAp||100)}${f('mjAp0','Sobres que ya llevas sin reliquia',A.mjAp0||0)}</div><div class="out" id="azOut"></div></div>
  <div class="bx"><h3>Project Zomboid · ¿me infecté?</h3><div class="f">${f('mjZr','Rasguños de zombi',A.mjZr||1)}${f('mjZl','Laceraciones',A.mjZl||0)}${f('mjZm','Mordidas',A.mjZm||0)}</div><div class="out" id="azOut2"></div></div>
  <div class="bx"><h3>Among Us · ¿me toca impostor?</h3><div class="f">${f('mjAj','Jugadores',A.mjAj||10)}${f('mjAi','Impostores',A.mjAi||2)}${f('mjAn','Partidas',A.mjAn||10)}</div><div class="out" id="azOut3"></div></div>
  <div class="bx"><h3>Palworld · capturas</h3><div class="f">${f('mjPp','Probabilidad que marca la esfera (%)',A.mjPp||40)}${f('mjPn','Esferas que tienes',A.mjPn||5)}</div><div class="out" id="azOut4"></div>
  <p class="mut">Cada tiro es independiente. Pegarle por la espalda, bajarle la vida y subir de nivel la esfera suben ese porcentaje.</p></div>
  <div class="bx"><h3>Don't Starve Together · drops raros</h3><div class="f">${sel('mjDs','Drop',[['.01','Saco de Krampus (1% por Krampus)'],['.05','5% (personalizado)']],A.mjDs||'.01')}${f('mjDp','…o pon tu % ',A.mjDp||'')}${f('mjDn','Intentos (kills)',A.mjDn||50)}</div><div class="out" id="azOut5"></div></div>
  <div class="bx"><h3>Fortnite</h3><p class="mut">Epic no publica las tasas del botín del suelo ni de los cofres, y cambian cada temporada. Si sabes una tasa (por ejemplo «20% de que un cofre dé un arma legendaria»), usa <b>Drops y loot</b>. Para la tienda, recuerda: los objetos rotan, no hay «gacha».</p>
  <p class="mut">Cyberpunk 2077, Persona 5 Royal, Silksong y los de miedo no tienen azar que valga la pena calcular, pero si encuentras algún número (crítico, drop) pregúntamelo.</p></div>`,
  calc:()=>{['mjAp','mjAp0','mjZr','mjZl','mjZm','mjAj','mjAi','mjAn','mjPp','mjPn','mjDs','mjDp','mjDn'].forEach(k=>A[k]=V(k));save();
    const g=Z.GACHA.apex_reliquia,n=N('mjAp'),y=Math.min(499,N('mjAp0'));const p=Z.gacha(g,n,{pity:y});
    $a('azOut').textContent=`Con ${n} sobres más (llevas ${y}): ${P(p)} de que salgan los fragmentos.\nPor sobre: 0.045% (${Z.unoEn(.00045)}). Te faltan ${500-y} para que sean seguros.\nEn promedio casi todos llegan al sobre 500: solo ~${P(Z.alMenosUno(.00045,499))} los consigue antes.`;
    const z=Z.zomboid(N('mjZr'),N('mjZl'),N('mjZm'));$a('azOut2').textContent=`Probabilidad de infección: ${P(z)}\n${N('mjZm')>0?'Una mordida infecta siempre.':'Rasguño 7% · laceración 25% (B42, transmisión normal). Desinfecta y venda igual: evita otras infecciones.'}`;
    const a=Z.amongus(Math.max(1,N('mjAj')),N('mjAi'),N('mjAn'));$a('azOut3').textContent=`Impostor ${P(a.porPartida)} por partida · en ${N('mjAn')} partidas: ${P(a.alMenosUna)} de que te toque al menos una vez (~${a.esperadas.toFixed(1)} veces).`;
    const pp=N('mjPp')/100,pn=N('mjPn');$a('azOut4').textContent=`Con ${pn} esferas al ${P(pp)}: ${P(Z.alMenosUno(pp,pn))} de capturarlo. Para 90% necesitas ${Z.intentosPara(pp,.9)} esferas.`;
    const dp=A.mjDp!==''?N('mjDp')/100:num(A.mjDs,.01),dn=N('mjDn');const r=Z.drop(dp,dn);$a('azOut5').textContent=`${P(dp)} por intento, ${dn} intentos: ${P(r.prob)} de que salga. 50% / 90%: ${r.mediana} / ${r.p90} intentos.`;}};
M.cardjitsu={html:()=>`<div class="bx"><h3>Card-Jitsu · ¿qué juego?</h3><p class="mut">Fuego le gana a nieve, nieve a agua, agua a fuego; si es el mismo elemento gana el número más alto. Ganas con 3 del mismo elemento de colores distintos, o uno de cada elemento de colores distintos.</p>
  <div class="f">${f('cjY','Tus cartas ganadas (ej. fuego rojo, agua azul)',A.cjY||'fuego rojo, fuego azul','text')}${f('cjE','Las del rival',A.cjE||'agua verde, nieve amarillo','text')}</div><div class="out" id="azOut"></div>
  <p class="mut">No veo la mano del rival (nadie puede): te digo qué le falta para ganar y con qué elemento cortarlo.</p></div>`,
  calc:()=>{A.cjY=V('cjY');A.cjE=V('cjE');save();$a('azOut').textContent=cjTexto(Z.leeCJ(A.cjY),Z.leeCJ(A.cjE));}};
M.gacha={html:()=>{const g=Object.assign({},Z.GACHA[A.gacha]||Z.GACHA.genshin_pj,A.gachaMod?.[A.gacha]||{});
  return `<div class="bx"><h3>Gacha con pity</h3><div class="f">${sel('gaJ','Juego / banner',Object.entries(Z.GACHA).map(([k,v])=>[k,v.n]),A.gacha)}${f('gaT','Tiros que tienes',A.gaT||80)}${f('gaP','Pity actual (tiros desde el último 5★)',A.gaP||0)}${f('gaC','Copias que quieres',A.gaC||1,'number','min="1" max="7"')}
   <label class="ck"><input type="checkbox" id="gaG"${A.gaG?' checked':''}> Tengo garantía (perdí el 50/50)</label></div><div class="out" id="azOut"></div>
   <p class="mut">${esc(g.nota)}</p></div>
   <div class="bx"><h3>Reglas de este banner</h3><p class="mut">Valores de la comunidad: los juegos publican la tasa base y el pity, pero no la curva exacta. Cámbialos si tu juego es distinto.</p>
   <div class="f">${f('gaB','Tasa base (%)',+(g.base*100).toFixed(3))}${f('gaS','Pity blando desde el tiro',g.blandoDesde)}${f('gaU','Sube por tiro (%)',+(g.sube*100).toFixed(2))}${f('gaD','Pity duro (0 = no hay)',g.duro)}${f('gaW','Ganar el 50/50 (%)',+(g.mitad*100).toFixed(1))}</div><button class="btn2" data-a="gareset">Restablecer</button></div>`;},
  calc:()=>{const k=V('gaJ');if(k!==A.gacha){A.gacha=k;save();return pinta();}
    A.gaT=V('gaT');A.gaP=V('gaP');A.gaC=V('gaC');A.gaG=C('gaG');A.gachaMod=A.gachaMod||{};
    const g=Object.assign({},Z.GACHA[k],{base:N('gaB')/100,blandoDesde:N('gaS'),sube:N('gaU')/100,duro:N('gaD'),mitad:Math.min(1,N('gaW')/100)});A.gachaMod[k]={base:g.base,blandoDesde:g.blandoDesde,sube:g.sube,duro:g.duro,mitad:g.mitad};save();
    const o={pity:N('gaP'),garantizado:A.gaG,copias:Math.max(1,Math.min(7,N('gaC',1)))},T=N('gaT');const p=Z.gacha(g,T,o),r=Z.gachaResumen(g,o);
    const cur=[];const paso=Math.max(1,Math.ceil((r.peor||r.p90*1.3)/80));for(let t=paso;t<=(r.peor||r.p90*1.3);t+=paso)cur.push(Z.gacha(g,t,o));
    const prev=cur.map((x,i)=>x-(cur[i-1]||0));
    $a('azOut').innerHTML=`<div class="big">${P(p)}<small>de conseguirlo con ${T} tiros</small></div>50% de la gente lo saca en <b>${r.medio}</b> tiros · 90% en <b>${r.p90}</b>${r.peor?' · peor caso <b>'+r.peor+'</b>':''} · promedio ${r.promedio}.
${barras(prev,i=>(i+1)*paso<=T)}<p class="mut">Cuándo te sale (rojo = lo que alcanzas con tus tiros). Cada tiro de la barra = ${paso}.</p>`;}};
M.drops={html:()=>`<div class="bx"><h3>Drops y loot</h3><div class="f">${f('drP','Probabilidad por intento (%)',A.drP||1)}${f('drN','Intentos',A.drN||100)}${f('drK','Quiero al menos',A.drK||1)}</div><div class="out" id="azOut"></div></div>
  <div class="bx"><h3>¿Qué tan mala suerte tengo?</h3><div class="f">${f('drL','Llevo estos intentos sin que salga',A.drL||300)}</div><div class="out" id="azOut2"></div></div>`,
  calc:()=>{['drP','drN','drK','drL'].forEach(k=>A[k]=V(k));save();const p=N('drP')/100,n=N('drN'),k=Math.max(1,N('drK',1));if(!(p>0&&p<=1)){$a('azOut').textContent='Pon un porcentaje entre 0 y 100.';return;}
    const r=Z.drop(p,n,k);$a('azOut').innerHTML=`<div class="big">${P(r.prob)}<small>de tener al menos ${k} en ${n} intentos</small></div>Esperados: ${r.esperados.toFixed(2)} · ${Z.unoEn(p)} por intento\nPara 50% / 90% / 99% (al menos 1): ${r.mediana} / ${r.p90} / ${r.p99} intentos.`;
    const L=N('drL'),m=Math.pow(1-p,L);$a('azOut2').textContent=`Llevar ${L} sin que salga le pasa al ${P(m)} de los jugadores. ${m<.05?'Sí: tienes muy mala suerte.':m<.25?'Mala suerte, pero pasa seguido.':'Es completamente normal.'}\nEl siguiente intento sigue siendo ${P(p)}: el juego no «te debe» nada (salvo que tenga pity).`;}};
M.dados={html:()=>`<div class="bx"><h3>Dados</h3><div class="f">${f('daX','Tirada (ej. 3d6, 1d20+5, 2d10)',A.daX||'1d20+5','text')}${f('daM','Sacar al menos',A.daM||15)}${sel('daV','Modo',[['normal','Normal'],['ventaja','Con ventaja (tira 2, la mejor)'],['desventaja','Con desventaja (la peor)']],A.daV||'normal')}</div><div class="out" id="azOut"></div></div>`,
  calc:()=>{['daX','daM','daV'].forEach(k=>A[k]=V(k));save();const d=Z.leeDados(A.daX);if(!d||d.N>100||d.S>1000){$a('azOut').textContent='Escribe la tirada como 3d6 o 1d20+5.';return;}
    const r=Z.dadosInfo(d.N,d.S,d.mod,N('daM'),A.daV);const ks=[...r.dist.keys()].sort((a,b)=>a-b);
    $a('azOut').innerHTML=`<div class="big">${P(r.pMeta)}<small>de sacar ${r.meta} o más</small></div>De ${r.min} a ${r.max} · promedio ${r.media.toFixed(2)} · ${Z.unoEn(r.pMeta)}${ks.length<=200?barras(ks.map(k=>r.dist.get(k)),i=>ks[i]>=r.meta):''}`;}};
M.tcg={html:()=>`<div class="bx"><h3>¿Me va a llegar mi carta?</h3><div class="f">${sel('tcJ','Juego',[...Object.entries(Z.JUEGOS_CARTAS).map(([k,v])=>[k,v.n]),['otro','Otro']],A.tcJ||'pokemon')}${f('tcM','Cartas en el mazo',A.tcM||60)}${f('tcK','Copias de esa carta',A.tcK||4)}${f('tcH','Mano inicial',A.tcH||7)}${f('tcT','Hasta el turno',A.tcT||1)}${f('tcN','Quiero al menos',A.tcN||1)}</div><div class="out" id="azOut"></div><p class="mut" id="tcNota"></p></div>`,
  calc:()=>{const j=V('tcJ');if(j!==A.tcJ){A.tcJ=j;const J=Z.JUEGOS_CARTAS[j];if(J){A.tcM=J.mazo;A.tcH=J.mano;A.tcK=Math.min(N('tcK',J.max),J.max);}save();return pinta();}
    ['tcM','tcK','tcH','tcT','tcN'].forEach(k=>A[k]=V(k));save();const M_=N('tcM'),K=N('tcK'),H=N('tcH'),T=Math.max(1,N('tcT',1)),k=Math.max(1,N('tcN',1));
    if(K>M_||H>M_){$a('azOut').textContent='Revisa los números.';return;}const p=Z.cartaEnTurno(M_,K,H,T,k);
    const fil=[1,2,3,4,5,6].map(t=>`turno ${t}: ${P(Z.cartaEnTurno(M_,K,H,t,k))}`).join(' · ');
    $a('azOut').innerHTML=`<div class="big">${P(p)}<small>de tener ${k}+ copia(s) ${T>1?'para el turno '+T:'en la mano inicial'}</small></div>${fil}\n${K<4?'Con una copia más: '+P(Z.cartaEnTurno(M_,K+1,H,T,k)):''}`;
    $a('tcNota').textContent=(Z.JUEGOS_CARTAS[A.tcJ]?.nota||'')+' Robar cartas extra (búsquedas, robos) sube estos números.';}};

function montar(el){if(sec===el)return;sec=el;
  el.addEventListener('click',e=>{const m=e.target.closest('[data-m]');if(m){A.mod=m.dataset.m;save();return pinta();}
    const a=e.target.closest('[data-a]');if(!a)return;const k=a.dataset.a;
    if(k==='poker')return pokerCalc();
    if(k==='gareset'){if(A.gachaMod)delete A.gachaMod[A.gacha];save();return pinta();}
    if(k==='anota'){const monto=N('prM');if(!(monto>0))return;const ap={fecha:new Date().toLocaleDateString('es-MX'),mes:new Date().toISOString().slice(0,7),d:V('prD').trim()||'apuesta',monto,c:V('prC').trim()||'-110',est:V('prR'),res:0};resultado(ap);A.apuestas.push(ap);A.apuestas=A.apuestas.slice(-300);save();pinta();return avisaPresupuesto();}
    if(k.startsWith('res:')){const [,i,r]=k.split(':');const ap=A.apuestas[+i];if(ap){ap.est=r;resultado(ap);save();pinta();}}});
  el.addEventListener('input',e=>{if(e.target.id==='azQ')return;clearTimeout(el._t);el._t=setTimeout(()=>{try{M[A.mod]?.calc();}catch(err){}},120);});
  el.addEventListener('change',e=>{if(e.target.tagName==='SELECT'||e.target.type==='checkbox'){try{M[A.mod]?.calc();}catch(err){}}});
  el.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='azQ')M.inicio.calc();});}
function pinta(){if(!sec)return;if(!M[A.mod])A.mod='inicio';let g='';
  sec.innerHTML=`<div class="az"><div class="az-nav"><div class="tt">AZAR</div><div class="sub">probabilidades exactas · sin IA</div>${MODS.map(([k,n,d,gr])=>{const h=gr!==g&&gr!=='g0'?`<div class="gl">${gr.toUpperCase()}</div>`:'';g=gr;return h+`<button data-m="${k}" class="${A.mod===k?'on':''}">${n}<small>${d}</small></button>`;}).join('')}</div>
   <div>${M[A.mod].html()}<p class="mut">${NOTA}</p></div></div>`;
  try{M[A.mod].calc();}catch(e){}}
addEventListener('hud:view',e=>{const {v,el}=e.detail||{};if(v!=='azar'||!el)return;montar(el);pinta();});
window.azarIr=async m=>{if(m&&M[m]){A.mod=m;save();}if(window.hudView?.()!=='azar')await window.hudGo?.('azar');else pinta();};
window.azarEntiende=entiende;

// ================= chat =================
const AZ_CMD=/^(azar|probabilidad(es)?|odds)\s*:/i;
if(typeof send==='function'){const _send=send;
  send=async v=>{const t=(v||'').trim();
    if(!busy&&t){let r=null;const forz=AZ_CMD.test(t);try{r=entiende(t,forz);}catch(e){r=null;}
      if(!r&&/^azar$/i.test(t)){window.azarIr();line('u',t);line('s','(🎲 Abrí la pestaña AZAR.)');return;}
      if(r){bump();line('u',t);line('c','CAPRI · AZAR');line('t',r);try{setState('presumida');}catch(e){}
        history.push({role:'user',text:t});history.push({role:'model',text:'[presumida] '+r});store.set('history',history.slice(-60));
        try{log('azar: respondí sin IA','g');}catch(e){}return;}}
    await _send(v);
    if(t.toLowerCase()==='help')line('t','  azar — probabilidades exactas: momios, blackjack, póker, dados, drops, gacha, mazos, Apex, Zomboid, Card-Jitsu\n  azar: <pregunta> — te lo calculo sin IA (ej. «azar: momio -150 al 65%»)');};}
})();
