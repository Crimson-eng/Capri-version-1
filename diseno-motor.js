// ================= 2.43: DISEÑO 3D · EL MOTOR DE PALABRAS (sin pantalla; corre también en Node para probarlo) =================
// Una «escena» es una lista de objetos con medidas, material y color, más fondo, luz y cámara. Es solo texto (JSON):
// por eso Capri puede escribirla, cambiarla y guardarla. diseno3d.js la vuelve imagen.
//   limpia(e)            → escena segura: solo lo que existe, con números dentro de rango (lo que mande la IA pasa por aquí)
//   entiende(frase,act)  → {escena, completo, edita}: entiende lo común sin IA («letras CAPRI en cromo con fondo transparente»)
//   instrucciones()/leeIA(t) → lo que se le pide a la IA y cómo se lee su respuesta
(root=>{
const FUENTES={orbitron:'Orbitron · futurista',audiowide:'Audiowide · tecnológica',anton:'Anton · cartel',montserrat:'Montserrat · moderna',playfair:'Playfair · elegante',pacifico:'Pacifico · manuscrita',marker:'Marker · plumón',pixel:'Press Start · pixel'};
const FORMAS={texto:'Texto',caja:'Caja',esfera:'Esfera',cilindro:'Cilindro',cono:'Cono',capsula:'Cápsula',dona:'Dona',nudo:'Nudo',gema:'Gema',
 estrella:'Estrella',corazon:'Corazón',rayo:'Rayo',engrane:'Engrane',luna:'Luna',gota:'Gota',flecha:'Flecha',escudo:'Escudo',corona:'Corona',hexagono:'Hexágono',triangulo:'Triángulo',circulo:'Disco',aro:'Aro',cruz:'Cruz',
 trazo:'Trazo (SVG)',torno:'Torneado',tubo:'Tubo'};
const MATERIALES={plastico:'Plástico',mate:'Mate',metal:'Metal',cromo:'Cromo',oro:'Oro',vidrio:'Vidrio',neon:'Neón',goma:'Goma suave'};
const LUCES={estudio:'Estudio',neon:'Neón',calida:'Cálida',dramatica:'Dramática'};
const FORMATOS={'1:1':[1,1],'16:9':[16,9],'9:16':[9,16],'4:5':[4,5],'3:1':[3,1]};
const COLORES={rojo:'#ff2b3d',carmesi:'#c1121f',rosa:'#ff5fa2',magenta:'#ff1f8f',fucsia:'#ff1f8f',morado:'#8b3dff',violeta:'#8b3dff',lila:'#b99cff',azul:'#2f6bff',marino:'#12235c',celeste:'#6cc8ff',cian:'#22e0ff',turquesa:'#19d3c5',verde:'#22c55e',lima:'#b6ff2e',amarillo:'#ffd21f',naranja:'#ff7a1a',cafe:'#7a4a2b',beige:'#e8d5b5',blanco:'#ffffff',gris:'#8a8f98',plateado:'#d5dae0',negro:'#0b0b0f'};

const MAX_OBJ=40;
const n=(v,d,a,b)=>{v=typeof v==='string'?parseFloat(v):v;return Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;};
const v3=(v,d,a,b)=>{const q=Array.isArray(v)?v:[];return [0,1,2].map(i=>n(q[i],d[i],a,b));};
const col=(c,d)=>{if(typeof c!=='string')return d;c=c.trim().toLowerCase();if(/^#[0-9a-f]{6}$/.test(c))return c;if(/^#[0-9a-f]{3}$/.test(c))return '#'+[...c.slice(1)].map(x=>x+x).join('');return COLORES[sa(c)]||d;};
const de=(k,o,d)=>typeof k==='string'&&Object.hasOwn(o,k)?k:d;
const sa=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const r2=x=>Math.round(x*1000)/1000;

function objeto(o){if(!o||typeof o!=='object')return null;const tipo=de(o.tipo,FORMAS,null);if(!tipo)return null;
  const t=n(Array.isArray(o.tam)?null:o.tam,null,.02,20);
  const r={tipo,pos:v3(o.pos,[0,0,0],-20,20).map(r2),rot:v3(o.rot,[0,0,0],-360,360).map(r2),tam:(t!=null?[t,t,t]:v3(o.tam,[1,1,1],.02,20)).map(r2),
    material:de(o.material,MATERIALES,'plastico'),color:col(o.color,o.material==='oro'?'#ffc247':o.material==='cromo'?'#e6ebf2':'#ff4d5e'),color2:col(o.color2,null)};
  if(typeof o.nombre==='string'&&o.nombre.trim())r.nombre=o.nombre.trim().slice(0,40);
  if(tipo==='texto'){r.texto=String(o.texto??'').replace(/\r/g,'').slice(0,120);if(!r.texto.trim())return null;r.fuente=de(o.fuente,FUENTES,'orbitron');}
  if(!['esfera','capsula','dona','nudo','gema','torno','tubo','cono'].includes(tipo)){r.prof=n(o.prof,tipo==='caja'||tipo==='cilindro'?1:.3,.01,10);r.bisel=n(o.bisel,.03,0,.3);}
  if(tipo==='trazo'){r.d=String(o.d||'').slice(0,60000);if(!/^[\s\deE.,+\-mlhvcsqtazMLHVCSQTAZ]+$/.test(r.d)||!/^\s*m/i.test(r.d))return null;}
  if(tipo==='torno'||tipo==='tubo'){const k=tipo==='torno'?2:3;const p=(Array.isArray(o.puntos)?o.puntos:[]).filter(Array.isArray).slice(0,80).map(q=>Array.from({length:k},(_,i)=>r2(n(q[i],0,tipo==='torno'&&i===0?0:-20,20))));
    if(p.length<2)return null;r.puntos=p;if(tipo==='tubo'){r.grosor=n(o.grosor,.08,.005,3);r.cerrado=!!o.cerrado&&p.length>2;}}
  if(tipo==='estrella')r.puntas=Math.round(n(o.puntas,5,3,24));if(tipo==='engrane')r.puntas=Math.round(n(o.puntas,10,5,40));
  if(tipo==='dona')r.grosor=n(o.grosor,.3,.03,.95);if(tipo==='aro')r.grosor=n(o.grosor,.25,.03,.95);
  const c=Math.round(n(o.repite?.n,1,1,60));if(c>1)r.repite={n:c,modo:o.repite.modo==='fila'?'fila':'circulo',paso:n(o.repite.paso,1.2,.01,10)};
  if(o.oculto)r.oculto=true;return r;}
function limpia(e){e=e&&typeof e==='object'?e:{};const f=e.fondo&&typeof e.fondo==='object'?e.fondo:{};const cam=e.camara||{};
  return {nombre:(typeof e.nombre==='string'&&e.nombre.trim()?e.nombre.trim():'Diseño').slice(0,60),
    objetos:(Array.isArray(e.objetos)?e.objetos:[]).slice(0,MAX_OBJ).map(objeto).filter(Boolean),
    fondo:{tipo:['transparente','color','degradado'].includes(f.tipo)?f.tipo:'transparente',c1:col(f.c1,'#15060a'),c2:col(f.c2,'#4a1020')},
    luz:de(e.luz,LUCES,'estudio'),sombra:e.sombra===true,brillo:n(e.brillo,1,.2,3),formato:de(e.formato,FORMATOS,'1:1'),
    camara:{giro:n(cam.giro,-22,-360,360),alto:n(cam.alto,10,-85,85),zoom:n(cam.zoom,1,.2,6)}};}

// ================= entender sin IA =================
const RC={};for(const k in COLORES)RC[k]=k;   // rojo → rojo|roja|rojos|rojas
const COLRE=Object.keys(COLORES).sort((a,b)=>b.length-a.length).map(k=>/o$/.test(k)?k.slice(0,-1)+'(?:o|a)s?':k+'(?:e?s)?').join('|');
const colorDe=w=>{w=sa(w);for(const k in COLORES){const b=/o$/.test(k)?new RegExp('^'+k.slice(0,-1)+'(o|a)s?$'):new RegExp('^'+k+'(e?s)?$');if(b.test(w))return COLORES[k];}return null;};
const MATRE=[['oro',/\b(?:de |en )?(?:oro|dorad[oa]s?)\b/],['cromo',/\b(?:de |en )?(?:cromo|cromad[oa]s?|espejo)\b/],['metal',/\b(?:de |en )?(?:metal|metalic[oa]s?|acero|plata)\b/],['vidrio',/\b(?:de |en )?(?:vidrio|cristal|transparentes?)\b/],
 ['neon',/\b(?:de |en )?(?:neon|luminos[oa]s?|que brillen?|brillantes?)\b/],['goma',/\b(?:de |en )?(?:goma|suaves?|inflad[oa]s?|globo)\b/],['mate',/\b(?:de |en )?(?:mate|arcilla|yeso)\b/],['plastico',/\b(?:de |en )?plastico\b/]];
const FUERE=[['pixel',/\b(?:letra |fuente )?(?:pixel(?:ad[oa]s?)?|retro|8 ?bits?)\b/],['pacifico',/\b(?:letra |fuente )?(?:manuscrit[oa]s?|cursivas?)\b/],['playfair',/\b(?:letra |fuente )?(?:elegantes?|serif|clasic[oa]s?)\b/],['marker',/\b(?:letra |fuente )?(?:plumon|graffiti|grafiti)\b/],['anton',/\b(?:letra |fuente )?(?:cartel|gruesas?|condensad[oa]s?)\b/],['montserrat',/\b(?:letra |fuente )?(?:modern[oa]s?|limpias?)\b/],['orbitron',/\b(?:letra |fuente )?(?:futuristas?|cyberpunk|ciberpunk|cyber)\b/]];
const FORE=[['corazon',/\bcorazon(?:es)?\b/],['estrella',/\bestrellas?\b/],['rayo',/\b(?:rayos?|relampagos?)\b/],['engrane',/\bengran(?:e|es|ajes?)\b/],['luna',/\blunas?\b/],['gota',/\bgotas?\b/],['flecha',/\bflechas?\b/],['escudo',/\bescudos?\b/],['corona',/\bcoronas?\b/],
 ['hexagono',/\bhexagonos?\b/],['triangulo',/\btriangulos?\b/],['cruz',/\bcruz(?:es)?\b/],['esfera',/\b(?:esferas?|bolas?|pelotas?)\b/],['caja',/\b(?:cubos?|cajas?)\b/],['cilindro',/\bcilindros?\b/],['cono',/\bconos?\b/],['dona',/\b(?:donas?|toros?)\b/],['aro',/\b(?:aros?|anillos?)\b/],['gema',/\b(?:gemas?|diamantes?)\b/],['nudo',/\bnudos?\b/],['capsula',/\bcapsulas?\b/],['circulo',/\b(?:discos?|monedas?|circulos?)\b/]];
const RELLENO=new Set('a al algo ahora aqui capri choom como con cambia cambialo cambiala cambiale cambiales cambialos color colores crea creame dale de del diseña diseno disena disename diseño dibuja dibujame el ella ellas ellos en esa ese eso esta este esto fondo favor gira girala giralo grafico hace haz hazla hazlas hazle hazlo hazlos hazme la las le les letra letras lo logo logos logotipo los me mi modela modelame modelo nombre nueva nuevo objeto oye palabra pon ponga ponla ponlas ponle ponles ponlo ponlos ponme por porfa quiero quita quitale sea sean su texto textos titulo tres un una unas unos usa y ya agrega agregale añade anade anadele agregame mete metele tambien otro otra arma genera generame imagen forma figura 3d diga dice digan tipo estilo luz luces relieve volumen dimensiones muy material hecho hecha hechos hechas'.split(' '));

// lo que va entre comillas, o después de «que diga…», o la palabra en MAYÚSCULAS/Con Mayúscula que sigue a letras/logo/texto/nombre
function sacaTexto(s){let m=s.match(/[«"“]([^»"”]{1,120})[»"”]/)||s.match(/(?:^|\s)'([^']{1,120})'(?=\s|$|[.,])/);if(m)return [m[1].trim(),s.replace(m[0],' ')];
  m=s.match(/\bque\s+(?:diga|digan|dice|lea)\s+(.+?)(?=\s+(?:en|con|sobre|de color|y (?:un|una|fondo|que))\b|[,.;]|$)/i);if(m)return [m[1].trim(),s.replace(m[0],' ')];
  m=s.match(/\b(?:[Ll]etras?|[Ll]ogo(?:tipo)?|[Tt]extos?|[Pp]alabra|[Nn]ombre|[Tt][ií]tulo)\s+(?:3[dD]\s+)?(?:de\s+|con\s+|para\s+)?((?:[A-ZÁÉÍÓÚÑ0-9][\wÁÉÍÓÚÑáéíóúñü&.\-]*)(?:\s+(?!3[dD]\b)[A-ZÁÉÍÓÚÑ0-9][\wÁÉÍÓÚÑáéíóúñü&.\-]*)*)/);
  if(m&&!/^3d$/i.test(m[1]))return [m[1].replace(/[.,]$/,''),s.slice(0,m.index)+' logo '+s.slice(m.index+m[0].length)];
  return [null,s];}
function entiende(frase,actual){let s=String(frase||'').trim().replace(/^3d\s*:\s*/i,'');const act=actual?limpia(actual):null,hay=!!act?.objetos.length;let texto;[texto,s]=sacaTexto(s);
  let q=' '+sa(s).replace(/[.,;:!¡¿?()]/g,' ').replace(/\s+/g,' ')+' ';const hits=[];const come=re=>{const m=q.match(re);if(!m)return null;q=q.replace(m[0],' ');hits.push(m[0]);return m;};
  const suma=/\b(agreg|anad|mete|pon(?:le|me)? (?:un|una|otro|otra)\b|tambien)/.test(q),nuevo=/\b(hazme|crea|creame|disen|modela|genera|dibuja|nuev[oa]|quiero|arma)/.test(q);
  const g={};let m;
  // fondo, luz, formato, cámara
  if(come(/\b(?:con |en |y |el )*(?:fondo transparente|sin fondo|quita(?:le)? el fondo)\b/))g.fondo={tipo:'transparente'};
  else if((m=come(new RegExp('\\b(?:con |en |y |el )*(?:fondo )(?:degradado )(?:de )?(?:color )?('+COLRE+')(?: (?:a|y) )('+COLRE+')\\b'))))g.fondo={tipo:'degradado',c1:colorDe(m[1]),c2:colorDe(m[2])};
  else if((m=come(new RegExp('\\b(?:con |en |y |el )*fondo (?:de )?(?:color )?('+COLRE+')\\b'))))g.fondo={tipo:'color',c1:colorDe(m[1])};
  if((m=come(/\bluz(?: de)? (estudio|neon|calida|dramatica)\b/)))g.luz=m[1];
  if(come(/\b(?:con |y )*sin sombras?\b/))g.sombra=false;else if(come(/\b(?:con |y )*sombras?\b/))g.sombra=true;
  if((m=come(/\b(?:en )?(?:formato )?(?:de )?(cuadrad[oa]|horizontal|vertical|historia|banner)\b/)))g.formato={c:'1:1',h:/horiz/.test(m[1])?'16:9':'9:16',v:'9:16',b:'3:1'}[m[1][0]];
  if(come(/\b(?:visto |vista )?de frente\b/))g.cam={giro:0,alto:0};else if(come(/\b(?:visto |vista )?desde arriba\b/))g.cam={giro:-25,alto:50};else if(come(/\b(?:visto |vista )?de lado\b/))g.cam={giro:-55,alto:8};
  // cambios de tamaño, grosor y giro
  const c={};const mucho=/\bmucho\b/.test(q);come(/\bmucho\b/);come(/\b(?:un )?po(?:co|quito)\b/);
  if(come(/\bmas grandes?\b/))c.tam=mucho?1.8:1.3;else if(come(/\bmas (?:chic[oa]s?|pequen[oa]s?)\b/))c.tam=mucho?.5:.75;
  if(come(/\b(?:con )?mas (?:grues[oa]s?|profund[oa]s?|profundidad|volumen|grosor)\b/))c.prof=mucho?2.4:1.6;else if(come(/\b(?:con )?(?:mas (?:delgad[oa]s?|plan[oa]s?)|menos (?:volumen|profundidad|grosor))\b/))c.prof=mucho?.35:.6;
  if((m=come(/\bgira(?:l[oae]s?)? (-?\d+) ?(?:grados|°)?/)))c.gira=+m[1];
  // material, letra, color
  let mat=null,fue=null,color=null,color2=null;
  for(const [k,re] of FUERE)if(come(re)){fue=k;break;}
  for(const [k,re] of MATRE)if(come(re)){mat=k;break;}
  if((m=come(new RegExp('\\b(?:degradado )(?:de )?('+COLRE+')(?: (?:a|y) )('+COLRE+')\\b')))){color=colorDe(m[1]);color2=colorDe(m[2]);}
  else if((m=come(new RegExp('\\b(?:de |en )?(?:color )?('+COLRE+')\\b'))))color=colorDe(m[1]);
  const formas=[];for(const [k,re] of FORE){if((m=come(re)))formas.push(k);}
  const resto=q.split(' ').filter(w=>w&&!RELLENO.has(w));
  // con dos formas/colores mezclados, «encima», «rodeado»… mejor que lo arme la IA
  const enredo=formas.length>1||(formas.length&&texto&&color&&hits.length>4);
  const base=k=>{const o={tipo:k,material:mat||'plastico'};if(color)o.color=color;if(color2)o.color2=color2;return o;};
  let e=null,edita=false;const crea=!!(texto||formas.length);
  if(crea&&!(hay&&suma)&&!(hay&&!nuevo&&texto&&!formas.length&&/\b(cambia|pon(?:le|lo)?|que diga)/.test(sa(frase)))){
    const objs=[];if(formas.length){for(const [i,k] of formas.entries())objs.push({...base(k),pos:[(i-(formas.length-1)/2)*1.3,texto?1.35:0,0]});}
    if(texto)objs.push({...base('texto'),texto,fuente:fue||'orbitron',prof:.35});
    e=limpia({nombre:texto||FORMAS[formas[0]],objetos:objs,luz:mat==='neon'?'neon':'estudio'});}
  else if(hay){edita=true;e=limpia(act);
    if(formas.length&&suma||texto&&suma){const y=e.objetos.length?1.35:0;for(const k of formas)e.objetos.push(objeto({...base(k),pos:[0,y,0]}));if(texto)e.objetos.push(objeto({...base('texto'),texto,fuente:fue||'orbitron',pos:[0,-1.35,0]}));}
    else{const T=e.objetos.filter(o=>o.tipo==='texto');if(texto){if(T[0])T[0].texto=texto;else e.objetos.push(objeto({...base('texto'),texto}));}
      for(const o of e.objetos){if(mat){const sinTinte=['oro','cromo'];if(!color&&(sinTinte.includes(mat)||sinTinte.includes(o.material))){o.color=objeto({tipo:'esfera',material:mat}).color;o.color2=null;}o.material=mat;}
        if(color){o.color=color;o.color2=color2;}if(fue&&o.tipo==='texto')o.fuente=fue;
        if(c.tam){o.tam=o.tam.map(x=>r2(x*c.tam));o.pos=o.pos.map(x=>r2(x*c.tam));}if(c.prof&&o.prof)o.prof=r2(o.prof*c.prof);if(c.gira)o.rot[1]=r2(o.rot[1]+c.gira);}
      if(c.tam){e.camara.zoom*=c.tam;}}}
  if(!e)return {escena:null,completo:false,edita:false,resto};
  if(g.fondo)e.fondo={...e.fondo,...g.fondo};if(g.luz)e.luz=g.luz;if(g.sombra!=null)e.sombra=g.sombra;if(g.formato)e.formato=g.formato;if(g.cam)Object.assign(e.camara,g.cam);
  return {escena:limpia(e),completo:!resto.length&&!enredo&&(hits.length>0||!!texto),edita,resto};}

// ================= la IA =================
function instrucciones(){return `Eres diseñador gráfico 3D. Conviertes lo que piden en una escena 3D escrita como JSON. Respondes SOLO el JSON, sin explicaciones.
{"nombre":"corto","fondo":{"tipo":"transparente|color|degradado","c1":"#rrggbb","c2":"#rrggbb"},"luz":"${Object.keys(LUCES).join('|')}","sombra":false,"formato":"${Object.keys(FORMATOS).join('|')}","camara":{"giro":-22,"alto":10,"zoom":1},"objetos":[…]}
Cada objeto: {"tipo":…,"nombre":"qué es","pos":[x,y,z],"rot":[gradosX,gradosY,gradosZ],"tam":1 o [ancho,alto,fondo],"material":"${Object.keys(MATERIALES).join('|')}","color":"#rrggbb","color2":"#rrggbb opcional: degradado de abajo (color) hacia arriba (color2)"}
Tipos:
- "texto": "texto","fuente"(${Object.keys(FUENTES).join('|')}),"prof"(grosor),"bisel". Con tam 1 cada mayúscula mide 1 de alto y unos 0.9 de ancho; queda centrado en pos. \\n separa renglones.
- sólidos de 1 de alto y centrados: caja (prof, bisel redondea), esfera, cilindro, cono, capsula, dona (grosor 0-1, acostada de frente a la cámara), nudo, gema.
- figuras planas con grosor, de 1 de alto, con "prof" y "bisel": estrella y engrane ("puntas"), corazon, rayo, luna, gota, flecha (a la derecha), escudo, corona, hexagono, triangulo, circulo, aro ("grosor"), cruz.
- "trazo": cualquier silueta como path de SVG en "d" (y hacia abajo, como en SVG); se escala a 1 de alto y se centra. Úsalo para figuras que no están en la lista.
- "torno": copas, botellas, floreros: "puntos":[[radio,altura],…] de abajo hacia arriba, gira sobre Y.
- "tubo": cables, asas, garabatos: "puntos":[[x,y,z],…],"grosor","cerrado".
- opcional "repite":{"n":8,"modo":"circulo|fila","paso":1.2}: copias en círculo (paso = radio, plano XY, giradas hacia afuera) o en fila sobre X.
Ejes: x a la derecha, y arriba, z hacia la cámara. La cámara encuadra sola todo lo que haya.
Reglas de diseño: composición con un elemento protagonista, 2 o 3 colores que contrasten entre sí y con el fondo, piezas que no se encimen por accidente (calcula anchos), texto legible y exactamente como lo pidieron. Fondo transparente si no piden otro. Máximo ${MAX_OBJ} objetos. No copies logos de marcas reales.
Si te doy la ESCENA ACTUAL y piden un cambio, devuelve la escena completa con solo ese cambio. Si piden algo nuevo, ignórala.`;}
const pedido=(frase,act)=>(act?.objetos?.length?'ESCENA ACTUAL:\n'+JSON.stringify(limpia(act))+'\n\n':'')+'PIDEN: '+String(frase).slice(0,2000);
function leeIA(t){let j=t;if(typeof t==='string'){const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<=a)throw new Error('no llegó una escena');j=JSON.parse(t.slice(a,b+1));}
  if(j?.escena&&!j.objetos)j=j.escena;const e=limpia(j);if(!e.objetos.length)throw new Error('la escena llegó vacía');return e;}

// ¿esto en el chat es un pedido de diseño 3D? Solo con «3D» dicho claro y un verbo de hacer; lo demás sigue yendo a la plática
const NO=/\b(resum|explic|tarea|ensayo|codigo|script|blender|investig|presupuest|lista|cuanto|cuesta|precio|impresora|pelicula|holograma|organo|anatom|como (?:hago|se|puedo)|que es|busca|receta|puedes|puede|podrias|sabes)/;
const VERBO=/^(?:(?:oye|capri|ey|a ver|porfa|por favor)[ ,]+)*(?:me )?(?:haz(?:me)?|crea(?:me)?|disena(?:me)?|modela(?:me)?|genera(?:me)?|dibuja(?:me)?|arma(?:me)?|quiero|ponme)\b/;
function esPedido(t){const s=sa(t).trim();if(/^3d\s*:\s*\S/.test(s))return true;if(s.length>400||/\?/.test(s)&&!VERBO.test(s))return false;
  if(!/\b3 ?d\b|\btres dimensiones\b/.test(s)&&!/^(?:capri[ ,]+)?(?:modela|modelame) /.test(s))return false;
  // lo que va entre comillas es el texto del diseño, no cuenta como «explica», «receta»…
  return VERBO.test(s)&&!NO.test(sa(String(t).replace(/[«"“][^»"”]*[»"”]/g,' ')));}
const EDITA=/^(?:(?:ahora|capri|oye)[ ,]+)*(?:pon(?:l[oae]s?)|haz(?:l[oae]s?)|cambia(?:l[oae]s?)?|agrega(?:le)?|anade(?:le)?|quita(?:le)?|gira(?:l[oa]s?)?)\b/;
const esCambio=t=>EDITA.test(sa(t).trim())&&t.length<160;

const API={FUENTES,FORMAS,MATERIALES,LUCES,FORMATOS,COLORES,limpia,objeto,entiende,instrucciones,pedido,leeIA,esPedido,esCambio,sa};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.DisenoMotor=API;
})(typeof window!=='undefined'?window:globalThis);
