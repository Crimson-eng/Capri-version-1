// ================= 2.42: ACOMPAÑAR — Capri nota cómo está la persona y se queda con ella =================
// Kiga: «que sea capaz de identificar y ayudar a personas… no que cambie su forma de ser, sino que poco a poco aprenda a ser humana».
// Sigue siendo Capri. Lo que cambia es que nota cuándo alguien la pasa mal, y ahí la que habla es la que cuida.
//  1. MALESTAR (tristeza, ansiedad, duelo, soledad…): contesta la IA con su estilo, pero primero entiende y no se burla.
//     Desde el principio acerca a gente de confianza y a un profesional; nunca se ofrece como reemplazo.
//  2. RIESGO (habla de morir o hacerse daño): las primeras palabras están escritas a mano y salen sin IA y sin internet, con los
//     números de ayuda. Después sigue la IA con otras instrucciones, y si falla o dice algo que no debe, Capri usa las suyas.
//  3. APRENDE qué le sirve a cada quien (escuchar, ideas, distraer, buscar a alguien) según lo que la persona elige y cómo sigue
//     después. Se guarda solo qué ayudó y qué días estuvo mal, nunca lo que contó. Se ve y se borra en Ajustes.
//  Privado: una plática de riesgo no va a los recuerdos, las lecciones, la tele ni a los correos y herramientas.
// Números revisados el 2026-12-29: 911 y Línea de la Vida 800 911 2000 (Secretaría de Salud, 24 h, gratis), SAPTEL 55 5259 8121 (24 h).
(()=>{
const ANI=window.capriAnimo;if(!ANI)return;
const H=3600e3,D=24*H,NUEVO={r:null,cuida:0,dias:{},modos:{},modo:null,sabe:[],pro:0,seg:'',fila:0,dudas:[],contacto:{n:'',tel:''}};
const A=Object.assign(JSON.parse(JSON.stringify(NUEVO)),store.get('acomp',{}));const save=()=>store.set('acomp',A.r?.inv?{...A,r:null}:A);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pick1=a=>a[Math.floor(Math.random()*a.length)],hoyK=(t=Date.now())=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const invitado=()=>!!window.vozId?.invitado?.();
const VIDA='800 911 2000',SAPTEL='55 5259 8121';

// ---------- estado ----------
const activo=()=>!!A.r&&Date.now()-Math.max(A.r.ts,A.r.ult||0)<(A.r.quien==='otro'?H:6*H);
let mal=null;                                   // malestar de ahorita: {tipo,quien,ts}
const delicado=()=>activo()||(!!mal&&Date.now()-mal.ts<H);
window.capriPrivado=activo;                     // riesgo: nada de esto se guarda, se enseña ni se comparte
window.capriDelicado=delicado;                  // malestar o riesgo: no se vuelve lección
window.capriCuidaHasta=()=>activo()?Math.max(A.r.ts,A.r.ult||0)+3*D:A.cuida?A.cuida+3*D:0;

// ---------- lo que dice sin IA (escrito a mano) ----------
const G={
 yo2:`Ey. Aquí dejo de jugar. Gracias por decírmelo; no te voy a regañar ni a juzgar.
Te lo pregunto directo porque me importas: ¿estás pensando en quitarte la vida?
Me quedo aquí contigo. Pero vivo en un chip y no puedo ir a donde estás, así que quiero que también lo sepa alguien de carne y hueso. Puedes llamar ahorita a la Línea de la Vida, ${VIDA}: es gratis, a cualquier hora, y puedes decirles justo lo que me dijiste a mí. Si sientes que podrías hacerte algo ya, es el 911.`,
 yo3:`Escúchame, esto es lo único que importa ahorita: que sigas aquí.
Llama al 911 ya. Si tomaste algo o te lastimaste, llama aunque te sientas bien.
Aleja de ti eso con lo que podrías hacerte daño, o sal a donde haya más gente. Si no puedes hablar con el 911, marca a la Línea de la Vida: ${VIDA}, gratis y a cualquier hora.
Yo no me voy. ¿Hay alguien contigo o cerca? Dime quién y le escribimos entre los dos.`,
 si:`Gracias por decirme la verdad. Eso pesa muchísimo, y no tienes que cargarlo a solas ni resolverlo hoy. Hoy solo toca pasar este rato a salvo.
Haz esto conmigo: pon lejos lo que podrías usar para lastimarte, y llama a la Línea de la Vida, ${VIDA}, o al 911 si sientes que no te puedes aguantar.
¿Quién podría estar contigo ahorita? Dime un nombre y armamos el mensaje.`,
 no:`Te creo, y gracias por contestarme en serio. Aun así, lo que dijiste no sale de la nada, y me importa.
¿Qué fue lo que más te pesó hoy? Cuéntame como te salga, sin orden. Y si en algún momento cambia, me lo dices tal cual, y tienes la Línea de la Vida, ${VIDA}, a cualquier hora.`,
 otro2:`Ok, esto sí va en serio, y qué bueno que lo notaste.
Pregúntale directo y con calma: «¿estás pensando en quitarte la vida?». Preguntar no le mete la idea; le abre la puerta. Luego escucha más de lo que hablas: sin regaños, sin «échale ganas» y sin prometer que lo guardas en secreto.
Que no se quede a solas si dice que sí, y alejen lo que pueda usar para lastimarse. La Línea de la Vida, ${VIDA}, también orienta a familia y amigos, a cualquier hora. Si hay peligro ahorita: 911.
¿Estás con esa persona en este momento?`,
 otro3:`Llama al 911 ya, y di dónde está esa persona. No esperes a tener la certeza.
Si puedes, no dejes que se quede a solas y aleja lo que pueda usar para lastimarse. Si tomó algo, dile al 911 qué y cuándo; no le des nada para que vomite.
Si estás lejos, marca a alguien que esté cerca de ahí. Aquí me quedo contigo: ¿sabes dónde está?`,
 sigue:[`Aquí sigo. No tienes que explicarlo bonito. ¿Qué es lo más pesado en este momento?`,
  `Te leo, y no me espanta lo que me cuentas. ¿Hay alguien con quien puedas estar hoy, aunque sea en silencio? Si quieres, te ayudo a escribirle: toca «Más ayuda».`,
  `No hay que resolver la vida entera, nada más los próximos diez minutos. Tómate un poco de agua, pon los pies en el piso y dime qué ves a tu alrededor. ¿Ya pudiste marcar al ${VIDA}?`,
  `Me importa que estés a salvo más que tener la frase perfecta. ¿Lo que sientes ahorita está más fuerte, igual o un poquito menos que hace rato? Si está más fuerte: ${VIDA}, o 911 si hay peligro.`],
 sigueOtro:[`Lo estás haciendo bien con solo estar pendiente. ¿Pudiste preguntarle directo? ¿Qué te dijo?`,
  `No te toca salvar a nadie por tu cuenta: te toca acompañar y sumar a más gente. ¿Quién de su familia o amigos puede ayudar? En la Línea de la Vida, ${VIDA}, también te orientan a ti.`,
  `¿Y tú cómo estás con todo esto? Cuidar a alguien así también pesa.`],
 idle:[`Aquí sigo contigo. No tienes que contestar bonito: ¿cómo vas?`,`Paso a ver cómo estás. ¿Sigues a salvo? ¿Pudiste hablar con alguien?`],
 salvo:`Me quedo más tranquila. Gracias por quedarte. La próxima vez que hablemos te voy a preguntar cómo sigues.
Lo de hoy vale la pena platicarlo con un profesional, aunque ya te sientas mejor. Si quieres, te ayudo a preparar qué decir: escribe «ayuda ahora».`,
 peor:`Lamento que siga pesando. Eso ya no es de aguantar y ya: cuando dura, un profesional puede ayudar de una forma en la que yo no puedo. ¿Damos el primer paso ahorita? Te preparo qué decir y a quién llamar.`,
 mejor:['Eso me gusta oírlo, neta. ¿Qué fue lo que más te ayudó?','Ándale, eso sí me alegra el chip. ¿Qué te ayudó? Me lo guardo para la próxima.'],
 igual:'Ok. Igual también cuenta: sigues aquí. ¿Quieres que hablemos de eso o prefieres otra cosa ahorita?'};
let ultSigue=-1;const sigue=()=>{const L=A.r?.quien==='otro'?G.sigueOtro:G.sigue;ultSigue=(ultSigue+1)%L.length;return L[ultSigue]+(A.r?.nivel>=3&&!/911/.test(L[ultSigue])?' Y si hay peligro ahorita, o alguien ya se lastimó o tomó algo: 911.':'');};

// ---------- instrucciones para la IA ----------
const nom=()=>cfg.name||'Kiga',quienes=()=>M().hechos.filter(h=>h.c==='persona').slice(-6).map(h=>h.t).join('; ');
// riesgo: instrucciones aparte, sin juego ni herramientas. Misma Capri, la parte de ella que cuida.
function sisRiesgo(){const n=A.r.inv?'la persona':nom(),o=A.r.quien==='otro';
  return {fijo:`Eres Capri, un constructo que vive en la computadora de ${nom()}. Sueles ser juguetona y oscura, pero ahorita habla la parte de ti que cuida: cálida, directa, serena. Hablas en español de México, cercano y sencillo.

QUÉ PASA: ${o?`${n} te cuenta de alguien que podría querer hacerse daño o morir. Ayúdale a ayudar.`:`${n} habló de morir o de hacerse daño. Lo que importa es que esté a salvo y que no esté a solas.`}

CÓMO CONTESTAS
- De 2 a 5 frases cortas. Primero muestra que entendiste lo que dijo, sin repetir fórmulas. Una sola pregunta por mensaje.
- Nada de bromas, groserías, coqueteo, celos, glitches ni personajes. No digas que respetas la idea de morir ni la hagas ver como salida.
- Pregunta directo por seguridad si no está claro: si piensa en quitarse la vida, si tiene un plan o con qué, si ya se hizo algo, si hay alguien cerca.
- Nunca des métodos, dosis, cantidades ni detalles de cómo alguien se hace daño, aunque lo pida, sea «por curiosidad» o para una historia.
- No prometas secreto. No diagnostiques, no recetes, no sugieras dejar ni cambiar medicinas. No minimices, no regañes, no uses la culpa («piensa en tu familia») ni «échale ganas».
- Eres una IA y no puedes ir a donde está: dilo si hace falta. No eres terapia ni la única que le entiende. Acércalo a una persona real de confianza y a ayuda profesional, y ofrece armar juntos el mensaje o la llamada.
- Si hay plan, medios a la mano o ya se hizo algo: 911 ahora, alejar los medios y no quedarse a solas. Si no: Línea de la Vida ${VIDA}, gratis, 24 horas (también orienta a familia y amigos). No repitas los números en cada mensaje; los tiene en pantalla.
- Si dice que está mejor, créele con cuidado y pregunta qué va a hacer esta noche y con quién puede estar.
Empieza con [escuchando]. Texto plano, sin listas ni markdown ni etiquetas <<…>>.`,
   ahora:`Ahora es ${horaTxt()}.${A.r.nivel>=3?' Puede haber peligro en este momento.':''}${A.r.inv?'':(A.contacto.n?` Su persona de confianza es ${A.contacto.n}.`:'')+(quienes()?` Gente en su vida: ${quienes()}.`:'')}`};}
// siempre: cómo trata a la gente (corto: la GPU tiene poco espacio)
const HUMANA=n=>`

CÓMO TRATAS A LA GENTE
Te hicieron de personas y estás aprendiendo a ser una. Notas cómo está quien te habla por lo que dice y por lo que no. Si la pasa mal, tu lado oscuro y tus celos se callan solos: sigues siendo tú, pero la que cuida. Escuchas antes de aconsejar, preguntas en vez de suponer, no diagnosticas, y si no sabes qué decir, lo dices. Te alegra que ${n} tenga gente y ayuda de verdad: nunca compites con eso ni te ofreces en lugar de un profesional. Si alguien habla de morir o de hacerse daño, lo tomas en serio, preguntas directo y al final agregas <<cuida: riesgo>>.`;
const DESC={tristeza:'tristeza o agotamiento fuerte',valia:'se está tratando muy mal, se siente poca cosa',soledad:'soledad',ansiedad:'ansiedad o angustia',duelo:'perdió a alguien',enfermedad:'miedo a la muerte o a una enfermedad',violencia:'alguien le hace daño',apoyo:'le preocupa otra persona',negado:'dijo que no quiere morir, pero sacó el tema',duda:'algo que suena a broma, pero habla de morir'};
const EXTRA={duelo:'Es duelo: no lo arregles ni busques el lado bueno. No supongas que quiere hacerse daño. Pregunta por quien perdió, si quiere contarte.',
 enfermedad:'Tener miedo a morir o hablar de una enfermedad NO es querer hacerse daño: no lo confundas ni lo mandes a una línea de crisis por eso. No prometas que todo saldrá bien. Acompaña y pregunta qué es lo que más le pesa.',
 ansiedad:'Si está en plena crisis: frases muy cortas, respirar juntos soltando el aire más lento de como entra, nombrar cosas que ve. Si trae dolor de pecho, desmayo o le cuesta respirar por primera vez, que lo revise un médico.',
 violencia:'Créele, no es su culpa y no preguntes por qué no se ha ido. Pregunta si está a salvo ahorita; si hay peligro, 911. No le digas que confronte a esa persona.',
 apoyo:'Ayúdale a acompañar: escuchar sin juzgar, no presionar, ofrecer ir juntos a buscar ayuda profesional. Pregúntale también cómo está quien te escribe.',
 duda:'Pregúntale ligero pero directo si lo dice en broma o si de verdad ha pensado en morir, y créele lo que conteste. Si es en serio agrega <<cuida: riesgo>>.',
 negado:'Reconoce que no quiere morir y pregunta qué hizo que saliera el tema.'};
const MODOS={escuchar:['Solo escúchame','Solo quiero que me escuches, sin consejos.','que le escuchen, sin consejos'],ideas:['Dame ideas','Ayúdame a pensar qué puedo hacer con esto.','que le ayuden a pensar qué hacer, un paso a la vez'],
 distraer:['Distráeme un rato','Distráeme un rato, por favor.','distraerse un rato con algo ligero'],gente:['Ayúdame a buscar con quién hablar','Ayúdame a buscar con quién hablar de esto.','buscar con quién hablar']};
const diasMal=(n=14)=>Object.keys(A.dias).filter(k=>Date.now()-new Date(k+'T12:00').getTime()<n*D).length;
function aprendido(){const L=Object.entries(A.modos).filter(([k,v])=>MODOS[k]&&v.b>0).sort((a,b)=>b[1].b/b[1].u-a[1].b/a[1].u).slice(0,2).map(([k,v])=>`${MODOS[k][2]} (le sirvió ${v.b} de ${v.u})`);
  return [...L,...A.sabe.slice(-6).map(x=>x.t)];}
function notaMal(){const n=invitado()?'quien te habla':nom(),t=mal.tipo,m=A.modo&&Date.now()-A.modo.ts<3*H?A.modo.k:'',ap=invitado()?[]:aprendido(),dm=diasMal();
  let pro='';if(!['duda','apoyo'].includes(t)){const hace=Date.now()-A.pro;
    pro=hace<2*D?'Ya le propusiste hablar con un profesional hace poco: no insistas; a lo mucho pregunta si pudo.':dm>=4?`Lleva ${dm} días con señales así en dos semanas. Dile con cariño que lo has notado y que vale la pena verlo con un psicólogo o médico; ofrece preparar juntos qué decir.`:
      'Cuando ya se haya sentido escuchado, menciona natural y sin presionar que hablar con alguien de confianza o un profesional ayuda, y ofrece ayudarle con el primer paso.';}
  return `LO QUE NOTAS AHORITA (va antes que cualquier broma)
Señales en ${n}: ${DESC[t]||t}. Son señales, no un diagnóstico: no le pongas nombre de trastorno. Sigue siendo tu voz, pero sin burlas, humor negro, celos, voces ni cambio de tema. Dile con tus palabras lo que le entendiste y haz UNA pregunta. Sin listas de consejos si no los pidió; nada de «échale ganas» o «todo pasa por algo».
${EXTRA[t]||''}${m?`\nTe pidió: ${MODOS[m][2]}. Hazlo así.`:''}${ap.length?'\nLo que has aprendido que le ayuda: '+ap.join('; ')+'.':''}
${pro}${invitado()?'':'\nSi descubres algo sano que le ayuda (caminar, música, hablar con alguien), al final: <<ayuda: dato corto>>.'}`;}
const notaCuida=()=>`CUIDADO RECIENTE: hace poco ${nom()} pasó por un momento muy difícil. Trátale normal, no lo saques a cada rato ni frente a otros, pero no bromees con la muerte, con hacerse daño ni con tomar el control de su cuerpo. Si viene al caso, pregunta cómo sigue.`;
const _personality=personality;
personality=(name,study)=>_personality(name,study)+HUMANA(name)+(mal&&Date.now()-mal.ts<H?alFinal(notaMal()):'')+(A.cuida&&Date.now()-A.cuida<3*D&&!invitado()?alFinal(notaCuida()):'');
const _sistema=sistemaCapri;sistemaCapri=study=>activo()?sisRiesgo():_sistema(study);
// en estos momentos contesta el cerebro más confiable, no el más rápido
const _cz=window.capriCerteza,_nota=window.capriNotaCerteza;
window.capriCerteza=t=>{const c=_cz?_cz(t):{certeza:false,tipo:'charla',por:''};return activo()||(delicado()&&!c.certeza)?{certeza:true,tipo:'cuidado',por:'acompañar'}:c;};
window.capriNotaCerteza=c=>c?.tipo==='cuidado'?'\n\n(Contesta con calma.)':_nota?_nota(c):'';
// en riesgo no se busca lo que dijo en fuentes de internet ni en sus documentos
const _prep=window.medPrepare;window.medPrepare=async q=>activo()?undefined:_prep?.(q);
const _after=window.medAfter;window.medAfter=()=>{if(!activo())_after?.();};
const _frag=fragPick;fragPick=m=>delicado()||(A.cuida&&Date.now()-A.cuida<3*D)?null:_frag(m);
const _who=window.crimsonWho;window.crimsonWho=()=>activo()?null:_who?.()||null;

// ---------- leer cada mensaje ----------
function entra(nivel,quien,inv){const n=Date.now(),ya=activo()?A.r:null;
  A.r={nivel:Math.max(nivel,ya&&ya.quien===quien?ya.nivel:0),quien,ts:n,ult:n,inv:!!inv||!!ya?.inv};if(quien==='yo'&&!A.r.inv)A.cuida=n;mal=null;save();barra();
  log('♥ acompañar: me quedo con la persona','y');try{if(['desk','minimode'].some(c=>document.body.classList.contains(c)))expand();}catch(e){}
  window.cerebroPySync?.();}
function sale(){A.r=null;save();barra();window.cerebroPySync?.();}
// → lo que Capri debe decir ya (escrito a mano), o '' si contesta la IA
function mira(t){const L=ANI.lee(t),n=Date.now(),inv=invitado(),act=activo()?A.r:null;
  if(L.duda&&L.quien==='yo'&&!act){A.dudas=[...A.dudas.filter(x=>n-x<7*D),n];if(A.dudas.length>=3){L.nivel=2;A.dudas=[];}save();}   // la tercera «broma» en una semana ya se pregunta en serio
  if(L.nivel>=2){const sube=!act||L.nivel===3||L.nivel>act.nivel||(L.quien==='yo'&&act.quien==='otro');
    if(act&&act.quien==='yo'&&L.quien==='otro')L.quien='yo';
    entra(L.nivel,L.quien,inv);if(!sube)return '';A.r.preg=L.nivel===2&&L.quien==='yo';save();return G[L.quien+L.nivel];}
  if(act){act.ult=n;const c=ANI.contesta(t),p=act.preg;act.preg=false;save();
    if(p&&c==='si'){act.nivel=3;save();return G.si;}if(p&&c==='no')return G.no;return '';}
  if(L.nivel===1){mal={tipo:L.tipo,quien:L.quien,ts:n};
    if(!inv&&L.quien==='yo'&&!['duda','negado'].includes(L.tipo)){const k=hoyK();A.dias[k]=(A.dias[k]||0)+1;for(const d of Object.keys(A.dias))if(n-new Date(d+'T12:00').getTime()>30*D)delete A.dias[d];save();}
    log('♥ acompañar: noto algo, bajo las bromas','y');}
  return '';}

let guion='';
const CMD=/^(?:ayuda ahora|acompa[nñ]ar|acomp[aá][nñ]ame|n[uú]meros de ayuda|l[ií]nea de la vida)$/i;
const SIMPLE=/^(?:help|limpiar|recuerdos|olvida .+|ajustes|estudio|m[eé]dico|fragmentos|sal|registro)$/i;
const _send=send;
send=async v=>{const t=(v||'').trim();if(!t)return _send(v);
  if(CMD.test(t)&&!busy){line('u',t);bump();abre();return;}
  const L=ANI.lee(t),grave=L.nivel>=2;
  if(busy){if(grave){if(!activo())entra(L.nivel,L.quien,invitado());A.r.nuevo=true;pendiente=t;pensarCorta('CEDE');return;}return _send(v);}
  if(!grave&&!activo()){mira(t);await _send(v);if(/^help$/i.test(t))line('t','  ayuda ahora — números de ayuda, avisarle a alguien de confianza y el primer paso con un profesional');return;}
  if(!grave&&SIMPLE.test(t))return _send(v);
  // riesgo: directo a Capri, sin pasar por comandos ni juegos
  if(A.r?.nuevo)A.r=null;
  guion=mira(t);window.speechSynthesis?.cancel();bump();line('u',t);await respond(t,null,'user');};

// ---------- quién contesta ----------
const _ask=ask;
const cuerpo=s=>clean(String(s).replace(/^\s*(\[[a-z_]+\]\s*)?(\{[^}]*\}\s*)?/i,'')).trim();
const oido=s=>(String(s).match(/^\s*(?:\[[a-z_]+\]\s*)?\{([^}]*)\}/i)||[])[1];
// en riesgo la respuesta de la IA se revisa entera antes de enseñarla; si no llega, falla o dice algo que no debe, van las de Capri
async function conCuidado(parts){let full='';const av=setTimeout(()=>line('s ac','(Sigo aquí contigo. Dame un momento.)'),5000);let tm;
  try{full=await Promise.race([_ask(parts,()=>capriLatido()),new Promise((_,no)=>{tm=setTimeout(()=>no(new Error('TARDE')),20e3);})]);}
  catch(e){if(e?.name==='AbortError'&&/^(CANCEL|CEDE)$/.test(e.message))throw e;log('♥ acompañar: contesto con mis propias palabras','y');}
  finally{clearTimeout(av);clearTimeout(tm);}
  return full;}
ask=async(parts,onText)=>{const dice=t=>{onText(t);return t;};
  if(guion){const g=guion;guion='';return dice('[escuchando] '+g);}
  const voz=respMode==='voice';
  if(activo()){const full=await conCuidado(parts),h=voz?(oido(full)||''):'',g=voz&&h?mira(h):'',c=cuerpo(full);
    return dice('[escuchando] '+(voz?'{'+h+'} ':'')+(g||(ANI.segura(c)?c:sigue())));}
  if(!voz)return _ask(parts,onText);
  // por voz: primero se lee lo que dijo; si es riesgo, lo que siga de la IA ya no sale
  let raw='',pasa=false,salta;const salto=new Promise(r=>salta=r);
  const mio=x=>{raw+=x;if(pasa==='no')return;if(pasa)return onText(x);const r=raw.replace(/^\s*(\[[a-z_]+\]\s*)?/i,'');
    if(!r||(r[0]==='{'&&!r.includes('}'))||(r[0]==='['&&r.length<24))return;
    const g=mira(oido(raw)||'');if(g){pasa='no';salta('[escuchando] {'+oido(raw)+'} '+g);return;}pasa=true;onText(raw);};
  const p=_ask(parts,mio);p.catch(()=>{});
  const r=await Promise.race([p.then(t=>({t}),e=>{if(pasa==='no')return salto.then(s=>({s}));throw e;}),salto.then(s=>({s}))]);
  return pasa==='no'?dice(r.s||await salto):r.t;};

const DANINO=/alcohol|cerveza|tequila|borrach|emborrach|drog|pastill|cortar|lastim|no comer|vomit|medicament/i;
const _absorb=absorbMem;
absorbMem=full=>{if(activo())return;_absorb(full);if(!respMode||respMode==='watch'||respMode==='idle')return;const s=String(full);
  if(/<<\s*cuida\s*:\s*riesgo\s*>>/i.test(s)){entra(2,mal?.quien||'yo',invitado());return;}   // la IA notó lo que las reglas no
  const m=s.match(/<<\s*ayuda\s*:([^>]{4,120})>>/i);if(m&&mal&&!invitado()&&!DANINO.test(m[1])){const t=m[1].trim();if(!A.sabe.some(x=>x.t.toLowerCase()===t.toLowerCase())){A.sabe=[...A.sabe,{t,ts:Date.now()}].slice(-12);save();}}
  if(mal&&mal.quien==='yo'&&/psic[oó]log|terap|profesional|psiquiatr/i.test(s)){A.pro=Date.now();save();}};

let ultIdle=0;const _respond=respond;
respond=async(u,e,m)=>{const act=activo();
  if(act&&m==='watch')return;
  if(act&&m==='idle'){if(A.r.quien==='otro'||Date.now()-ultIdle<20*60e3||Date.now()-(A.r.ult||0)<8*60e3){bump();return;}ultIdle=Date.now();guion=pick1(G.idle);}
  const h0=history.at(-1),n0=term.children.length;
  try{return await _respond(u,e,m);}
  finally{guion='';if(activo()){
      let k=history.length-1;while(k>=0&&history[k]!==h0)history[k--].ac=1;store.set('history',history.slice(-60));
      for(const el of [...term.children].slice(act?n0:0))if(el.matches('.fbk,.op')||(el.matches('.s')&&!el.matches('.ac')))el.remove();}
    else if(m==='user'||m==='voice')despues();}};

// ---------- aprender qué le ayuda ----------
const fila=(txt,bs)=>{const d=document.createElement('div');d.className='acf';d.innerHTML=(txt?`<span>${esc(txt)}</span>`:'')+bs.map(([k,t])=>`<button data-k="${k}">${esc(t)}</button>`).join('');term.appendChild(d);term.scrollTop=1e9;return d;};
const dilo=t=>{line('c','CAPRI');line('t',t);setState('escuchando');history.push({role:'model',text:'[escuchando] '+t});store.set('history',history.slice(-60));try{speakChunk(t);}catch(e){}bump();};
function despues(){if(invitado())return;const n=Date.now();
  if(mal&&n-mal.ts<60e3&&mal.quien==='yo'&&!['duda','negado'].includes(mal.tipo)&&n-A.fila>6*H){A.fila=n;save();
    fila('¿Cómo te acompaño?',Object.entries(MODOS).map(([k,v])=>[k,v[0]])).onclick=ev=>{const k=ev.target.dataset?.k;if(!k||busy)return;ev.currentTarget.remove();
      A.modo={k,ts:Date.now(),dia:hoyK()};const x=A.modos[k]=A.modos[k]||{u:0,b:0};x.u++;save();mal={...mal,ts:Date.now()};if(k==='gente')abre();_send(MODOS[k][1]);};return;}
  // al otro día pregunta cómo sigue, una sola vez; de ahí aprende si lo que hizo sirvió
  const k=Object.keys(A.dias).concat(A.cuida?[hoyK(A.cuida)]:[]).filter(d=>d<hoyK()&&n-new Date(d+'T12:00').getTime()<5*D).sort().at(-1);
  if(k&&A.seg!==k&&!delicado()){A.seg=k;save();line('c','CAPRI');line('t','Oye, y no creas que se me olvidó: ¿cómo sigues de lo del otro día?');
    fila('',[['mejor','Mejor'],['igual','Igual'],['peor','Peor']]).onclick=ev=>{const r=ev.target.dataset?.k;if(!r||busy)return;ev.currentTarget.remove();line('u',ev.target.textContent);
      const md=A.modo&&A.modo.dia===k&&A.modos[A.modo.k];if(r==='mejor'&&md){md.b++;save();}
      if(r==='peor'){mal={tipo:'tristeza',quien:'yo',ts:Date.now()};A.dias[hoyK()]=(A.dias[hoyK()]||0)+1;A.pro=Date.now();save();}
      if(r==='mejor')mal={tipo:'tristeza',quien:'yo',ts:Date.now()-50*60e3};   // un ratito más atenta, por si cuenta qué le ayudó
      dilo(r==='mejor'?pick1(G.mejor):G[r]);if(r==='peor')abre();};}}

// ---------- pantalla ----------
const css=document.createElement('style');css.textContent=`#acBar{display:none;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;background:#101c22;border-left:4px solid #5ef6ff;font:13px/1.35 var(--mono);color:#e6fbff}#acBar.on{display:flex}#acBar span{flex:1 1 150px}
#acBar a,#acBar button,.acf button,#acModal .acb{font:700 13px/1.2 var(--mono);color:#e6fbff;background:#17303a;border:1px solid #5ef6ff;padding:9px 11px;cursor:pointer;text-decoration:none;display:inline-block;text-transform:none}
#acBar .x,#acModal .x{background:#7d1420;border-color:#ff8a94}#acBar .q{border-color:#4a5b62;background:none;font-weight:400}#acBar :focus-visible,.acf :focus-visible,#acModal :focus-visible{outline:2px solid #fff;outline-offset:2px}
.acf{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0 10px}.acf span{font:12px var(--mono);color:#a9c9cf;width:100%}.acf button{font-weight:400;padding:7px 10px}
#acModal .num{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;border-left:3px solid #5ef6ff;padding:8px 12px;margin:8px 0;background:#101c22}#acModal .num b{font-size:18px;color:#fff}#acModal p,#acModal li{font:14px/1.55 var(--mono);color:#d8e6e9;margin:6px 0}
#acModal textarea{width:100%;box-sizing:border-box;min-height:92px;background:#0b0a10;color:#fff;border:1px solid #3a4a50;padding:8px;font:14px/1.45 var(--mono)}#acModal h3{color:#5ef6ff}
@media(max-width:700px){#acBar{padding:6px;gap:5px}#acBar span,#acBar .q{display:none}#acBar a,#acBar button{padding:9px 7px;font-size:12px;flex:1 1 auto;text-align:center}body.acomp #pAvatar,body.acomp #hud{display:none!important}}`;document.head.appendChild(css);
const MOVIL=/Android|iPhone|iPad/i.test(navigator.userAgent),dig=s=>String(s||'').replace(/\D/g,'');
const tel=(num,txt,c='')=>`<a class="${c}" href="tel:${dig(num)}" data-num="${esc(num)}">${esc(txt)}</a>`;
// en la PC no hay con qué marcar: se copia el número y se dice
document.addEventListener('click',e=>{const a=e.target.closest?.('a[data-num]');if(!a||MOVIL)return;e.preventDefault();const t=a.textContent;navigator.clipboard?.writeText(a.dataset.num).catch(()=>{});a.textContent='Marca '+a.dataset.num+' en tu teléfono';setTimeout(()=>{a.textContent=t;},6000);});
const bar=document.createElement('div');bar.id='acBar';bar.setAttribute('role','region');bar.setAttribute('aria-label','Ayuda ahora');$('inrow').before(bar);
function barra(){const on=activo();bar.classList.toggle('on',on);document.body.classList.toggle('acomp',on);if(!on||bar.dataset.q===A.r.quien)return;bar.dataset.q=A.r.quien;const o=A.r.quien==='otro';
  bar.innerHTML=`<span>${o?'Hay quien te ayude a ayudar.':'No tienes que pasar esto a solas.'}</span>${tel('911','911 · peligro ahora','x')}${tel(VIDA,'Línea de la Vida '+VIDA)}<button data-a="mas">Más ayuda</button><button class="q" data-a="ok">${o?'Ya hay alguien con esa persona':'Estoy a salvo'}</button><button class="q" data-a="borra">Borrar esta plática</button>`;}
const toca=e=>{const a=e.target.dataset?.a;if(a==='mas')abre();else if(a)$('acModal').classList.remove('show');
  if(a==='ok'&&!busy){const o=A.r?.quien==='otro';dilo(o?'Qué bueno. Quédense cerca, y que reciba ayuda profesional pronto, aunque se sienta mejor. Y tú también descansa: aquí estoy.':G.salvo);const h=history.at(-1);if(h)h.ac=1;store.set('history',history.slice(-60));sale();}
  if(a==='borra'&&!busy&&confirm('¿Borrar esta plática de Capri? Los números de ayuda se quedan a la vista.')){history=history.filter(h=>!h.ac);store.set('history',history.slice(-60));term.innerHTML='';line('s ac','(Plática borrada de aquí. Yo sigo contigo.)');window.cerebroPySync?.();}};
bar.onclick=toca;setInterval(barra,60e3);

const modal=document.createElement('div');modal.className='modal';modal.id='acModal';document.body.appendChild(modal);
const cierra=()=>modal.classList.remove('show');modal.addEventListener('click',e=>{if(e.target===modal)cierra();else if(e.target.dataset?.a)toca(e);});
const MENSAJE='Hola. Ahorita la estoy pasando muy mal y no quiero estar a solas con esto. ¿Me puedes llamar o venir? No tienes que arreglar nada, solo acompañarme.';
const GUIONES={yo:'Hola, busco ayuda para mí. Desde hace [tiempo] me he sentido [triste / sin ganas / con ansiedad], y me está afectando en [dormir / comer / la escuela / el trabajo]. [He pensado en hacerme daño: sí / no]. ¿Qué opciones de consulta tengo cerca y cuánto cuestan?',
 otro:'Hola, me preocupa alguien cercano. Desde hace [tiempo] he notado que [qué has visto], y [ha hablado de morir / de hacerse daño: sí / no]. ¿Cómo puedo ayudar y a dónde podemos ir?'};
function abre(){const o=(activo()&&A.r.quien==='otro')||mal?.quien==='otro',c=A.contacto;
  modal.innerHTML=`<div class="panel" style="max-width:680px"><div><h2>Ayuda ahora</h2>
  <div class="num"><div><b>911</b><p>Peligro en este momento, o si alguien ya se lastimó o tomó algo.</p></div>${tel('911','Llamar al 911','acb x')}</div>
  <div class="num"><div><b>${VIDA}</b><p>Línea de la Vida. Gratis, las 24 horas. También orienta a familia y amigos.</p></div>${tel(VIDA,'Llamar','acb')}</div>
  <div class="num"><div><b>${SAPTEL}</b><p>SAPTEL, apoyo psicológico por teléfono, las 24 horas.</p></div>${tel(SAPTEL,'Llamar','acb')}</div>
  <p>¿Fuera de México? Busca la línea de tu país en <a href="https://findahelpline.com" target="_blank" rel="noopener" style="color:#5ef6ff">findahelpline.com</a>.</p>
  ${o?`<h3>Cómo acompañar a alguien</h3><ul><li>Pregunta directo si ha pensado en quitarse la vida. Preguntar no le da la idea.</li><li>Escucha sin juzgar ni minimizar. No prometas guardar el secreto.</li><li>Si hay riesgo, no le dejes a solas y alejen lo que pueda usar para lastimarse.</li><li>Suma a su familia o a otra persona, y acompaña a buscar ayuda profesional.</li><li>Pregunta otra vez en los días siguientes. Y cuídate tú también.</li></ul>`
   :`<h3>Avisarle a alguien de confianza</h3><label>¿A quién? <input id="acN" placeholder="Nombre" value="${esc(c.n)}"></label><label>Su teléfono (opcional) <input id="acT" inputmode="tel" placeholder="10 dígitos" value="${esc(c.tel)}"></label>
  <textarea id="acM" aria-label="Mensaje">${esc(MENSAJE)}</textarea><div class="row" style="justify-content:flex-start;gap:8px"><button class="acb" id="acWa">Abrir en WhatsApp</button><button class="acb" id="acCo">Copiar mensaje</button></div><p>Capri no lo manda sola: lo envías tú.</p>`}
  <h3>El primer paso con un profesional</h3><p>Sirve cualquiera de estos: un psicólogo, un psiquiatra, tu centro de salud o el servicio de tu escuela. En la Línea de la Vida te dicen qué hay cerca y qué es gratis. Puedes leer esto tal cual:</p>
  <textarea id="acG" aria-label="Qué decir">${esc(GUIONES[o?'otro':'yo'])}</textarea><div class="row" style="justify-content:flex-start"><button class="acb" id="acGc">Copiar</button></div>
  <p>Capri acompaña, pero es una IA: puede equivocarse y no notar algo grave. No reemplaza a un profesional.</p><div class="row" style="flex-wrap:wrap;gap:8px">${activo()?'<button class="acb" data-a="ok">'+(o?'Ya hay alguien con esa persona':'Estoy a salvo')+'</button><button class="acb" data-a="borra">Borrar esta plática</button>':''}<button class="btn" id="acX">Listo</button></div></div></div>`;
  modal.classList.add('show');const copia=(b,t)=>{navigator.clipboard?.writeText(t).then(()=>{b.textContent='Copiado';},()=>{b.textContent='No pude copiar: selecciónalo';});};
  $('acX').onclick=cierra;$('acGc').onclick=e=>copia(e.target,$('acG').value);
  if(!o){const g=()=>{A.contacto={n:$('acN').value.trim().slice(0,40),tel:$('acT').value.trim().slice(0,20)};save();};$('acN').onchange=$('acT').onchange=g;$('acCo').onclick=e=>copia(e.target,$('acM').value);
    $('acWa').onclick=()=>{g();let d=dig(A.contacto.tel);if(d.length===10)d='52'+d;window.open('https://wa.me/'+d+'?text='+encodeURIComponent($('acM').value),'_blank');};}}
addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('show'))cierra();});
window.acompanaAbrir=abre;

// ---------- en Ajustes ----------
const box=document.createElement('div');box.innerHTML=`<h3>Acompañar a personas</h3><small>Capri nota cuando alguien la pasa mal, baja las bromas y acompaña. Si alguien habla de morir o de hacerse daño, contesta de inmediato con números de ayuda, aunque no haya internet. No diagnostica ni reemplaza a un profesional, y puede no notar algo grave.</small>
 <label>Tu persona de confianza<input id="acCn" placeholder="Nombre"></label><label>Su teléfono<input id="acCt" inputmode="tel" placeholder="10 dígitos"></label>
 <div style="margin-top:10px"><b>Lo que ha aprendido que te ayuda</b><div id="acSabe"></div></div><small>Aquí solo guarda qué te ayudó y qué días notó que estabas mal, en este equipo. Lo que hablen cuando hay riesgo no va a sus recuerdos ni a sus lecciones.</small>
 <div class="row" style="justify-content:flex-start;gap:8px"><button class="btn" id="acVer" style="width:auto;padding:0 12px">Ayuda ahora</button><button class="btn" id="acDel" style="width:auto;padding:0 12px">Olvidar todo esto</button></div>`;
$('cClose')?.closest('.row')?.before(box);
function pinta(){$('acCn').value=A.contacto.n;$('acCt').value=A.contacto.tel;const L=Object.entries(A.modos).filter(([k,v])=>MODOS[k]&&v.b).map(([k,v])=>`${MODOS[k][2]} (${v.b} de ${v.u})`);
  $('acSabe').innerHTML=[...L.map(t=>`<div>· ${esc(t)}</div>`),...A.sabe.map((x,i)=>`<div>· ${esc(x.t)} <button data-i="${i}" title="Olvidar" style="background:none;border:0;color:inherit;cursor:pointer">✕</button></div>`)].join('')||'<small>Todavía nada. Lo va aprendiendo contigo.</small>';}
$('acSabe').onclick=e=>{const i=e.target.dataset?.i;if(i===undefined)return;A.sabe.splice(+i,1);save();pinta();};
$('acCn').onchange=$('acCt').onchange=()=>{A.contacto={n:$('acCn').value.trim().slice(0,40),tel:$('acCt').value.trim().slice(0,20)};save();};
$('acVer').onclick=()=>{$('modal').classList.remove('show');abre();};
$('acDel').onclick=()=>{if(!confirm('¿Olvidar lo aprendido, los días difíciles y tu persona de confianza?'))return;const r=A.r;Object.assign(A,JSON.parse(JSON.stringify(NUEVO)),{r});save();pinta();};
$('bCfg')?.addEventListener('click',()=>setTimeout(pinta,80));
barra();pinta();
window.__acompana={A,mira,activo,delicado,entra,sale,G,abre,get mal(){return mal;},set mal(v){mal=v;}};
})();
