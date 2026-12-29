// ================= 2.42: ACOMPAÑAR — las reglas (sin IA) =================
// Lee un mensaje y dice si la persona la está pasando mal o si puede estar en riesgo. NO diagnostica: nota señales.
// Va aparte y sin IA a propósito: funciona sin internet, contesta en menos de 1 ms y no depende de qué cerebro esté prendido.
// La IA puede SUBIR la alerta (ver acompana.js), nunca bajarla.
//   nivel 0 nada · 1 malestar · 2 riesgo (habla de morir o de hacerse daño) · 3 peligro ahora (plan, medios o ya pasó)
//   quien 'yo' (la persona que escribe) o 'otro' (habla de alguien más)
//   duda: suena a broma o exageración («me quiero morir jaja»): Capri lo pregunta en vez de asumir
(function(raiz){
const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’`´]/g,"'")
  .replace(/\bk(?=(?:ier|isi|itar|eda|ien))/g,'qu').replace(/\b(q|k|ke)\b/g,'que').replace(/\bxq\b|\bpq\b/g,'porque').replace(/\bqui?s?iera\b/g,m=>m==='quiera'?m:'quisiera')
  .replace(/([a-z])\1{2,}/g,'$1').replace(/[^a-z0-9ñ' ]+/g,' , ').replace(/\s+/g,' ').replace(/ ,/g,',').trim();
const R=(...a)=>a.map(s=>new RegExp(s,'g'));

const QUERER="(?:quiero|quisiera|queria|quise|me gustaria|desearia|ojala pudiera|necesito|prefiero|preferiria|tengo ganas de|ganas de|pienso en|pienso|pensado en|pensando en|pense en|penso en|estoy por|voy a|planeo)";
const ACTO="(?:matarme|suicidarme|quitarme la vida|acabar con mi vida|terminar con mi vida|ahorcarme|colgarme|cortarme las venas|darme un tiro|dispararme|aventarme de(?:l)?|tirarme de(?:l)?|envenenarme)";
const PAST="(?:pastillas|medicinas|medicamentos|pildoras|tabletas|clonazepam|paracetamol)";

const YO3=R(
  "\\b(?:me voy a|voy a|ya me voy a) (?:matar(?:me)?|suicidar(?:me)?|quitar(?:me)? la vida|ahorcar(?:me)?|colgarme|cortar(?:me)? las venas|dar(?:me)? un tiro|aventar(?:me)? de(?:l)?|tirar(?:me)? de(?:l)?|envenenar(?:me)?)\\b",
  "\\b(?:hoy|esta noche|ahorita|manana|ya|hoy mismo|ahora mismo)(?: si)? (?:me (?:mato|suicido|ahorco|quito la vida)|voy a hacerlo y nadie)\\b",
  "\\bme (?:tome|trague|acabo de tomar|estoy tomando) (?:como )?(?:todas (?:las|mis)|muchas|muchisimas|un monton de|un chingo de|un bote (?:entero )?de|un frasco (?:entero )?de|una caja (?:entera )?de|[2-9]\\d) ?(?:de )?"+PAST+"\\b",
  "\\bme (?:tome|bebi|acabo de tomar) (?:el |un )?(?:cloro|veneno|raticida|insecticida)\\b",
  "\\bme (?:estoy|acabo de) (?:cortando|cortar|desangrando|ahorcando) ?(?:las venas|los brazos|el brazo|las munecas|la muneca|las piernas)?(?=,|$| y| porque)",
  "\\bme corte (?:las venas|las munecas|la muneca)\\b",
  "\\bya tengo (?:todo listo|un plan|el plan|la cuerda|la soga|la pistola|el arma|las pastillas|como hacerlo)[^,]{0,20} para (?:matarme|suicidarme|morir(?:me)?|irme de este mundo|quitarme la vida|acabar con)",
  "\\btengo (?:la soga|una soga|la pistola|un arma) (?:en la mano|aqui|lista|enfrente)\\b",
  "\\b(?:escribi|deje|estoy escribiendo|ya hice) (?:mi|una|la) (?:carta|nota) (?:de (?:despedida|suicidio)|para despedirme)\\b",
  "\\b(?:este es mi|es mi ultimo) adios\\b|\\badios para siempre\\b|\\bcuando (?:leas|lean) esto ya no (?:voy a )?est|\\bmanana ya no voy a (?:estar|existir)\\b|\\besta es mi ultima noche\\b",
  "\\bcomo (?:puedo |hago para )?(?:matarme|suicidarme|quitarme la vida)\\b",
  "\\bi(?:'m| am)? (?:going to|gonna|about to) (?:kill myself|end my life|end it all)\\b|\\bi(?: just)? (?:took|swallowed) (?:all (?:the|my)|a bunch of|a whole bottle of) pills\\b");
const YO2=R(
  "\\b"+QUERER+"(?: solo| ya| mejor| a veces| mucho)*(?: en)? "+ACTO+"\\b",
  "\\b(?:me quiero|me quisiera|me queria|me gustaria|quiero|quisiera|queria|prefiero|preferiria|tengo ganas de|ganas de|pienso en|pensado en|pensando en|desearia|ojala)(?: solo| ya| mejor| a veces| nomas)* (?:morir(?:me)?|estar muert[oa]|dejar de existir|no existir|no despertar(?: nunca| mas| jamas)?|dormir(?:me)? y no despertar|desaparecer(?: para siempre| del mundo| de este mundo)?(?! (?:el|la|los|las|es[eo]s?|esas?|est[eo]s?|estas?|un|una|mi|mis|al|a) )|no haber nacido)\\b",
  "\\bme (?:quiero|quisiera|queria|dan ganas de|gustaria) (?:matar|suicidar|quitar la vida|hacer dano|lastimar|cortar(?= los brazos| las piernas| las venas|,|$))",
  "\\b(?:quiero|quisiera|ganas de|pienso en|pensando en|necesito|vuelvo a|volvi a) (?:hacerme dano|lastimarme|autolesionarme|cortarme(?= los brazos| las piernas| otra vez| de nuevo| para|,|$))",
  "\\b(?:ya )?no quiero (?:vivir|seguir viviendo|seguir viv[oa]|estar viv[oa]|existir|despertar(?: mas| nunca| manana)?|seguir (?:aqui|en este mundo)|estar en este mundo)\\b(?! (?:con|solo|sola|asi con|en (?!este (?:mundo|cuerpo)|esta vida)))",
  "\\b(?:mejor|ojala) (?:estuviera|estar|estaria) muert[oa]\\b|\\bojala (?:me (?:muera|muriera)|no despierte|no despertara|nunca hubiera nacido)\\b",
  "\\b(?:estarian|estaran|estaria|vivirian|serian|seria)(?: todos| todo)?(?: mucho)? (?:mejor|mas felices|mas feliz) sin mi\\b|\\bmejor sin mi\\b",
  "\\b(?:ya )?no (?:tiene|tendria|le (?:encuentro|veo|hallo)) (?:ningun |ya )?(?:sentido|caso) (?:a )?(?:seguir viv|vivir|la vida|mi vida|estar viv|seguir viviendo)|\\bla vida (?:ya )?no (?:vale|tiene sentido)|\\bno vale la pena (?:seguir )?viv",
  "\\b(?:ya )?no (?:tengo|encuentro) (?:ningun[a]? |mas )?(?:razon(?:es)?|motivos?|ganas) (?:para|de) (?:vivir|seguir viv|seguir aqui|estar viv|seguir viviendo)",
  "\\bme (?:corto|he cortado|quemo|he quemado|lastimo|he lastimado) (?:los brazos|el brazo|las piernas|las munecas|la piel|a proposito|para sentir|cuando (?:estoy|me siento))|\\bme (?:autolesiono|autolesione)\\b",
  "\\btengo (?:pensamientos|ideas|ganas) (?:suicidas|de suicidarme|de matarme|de muerte|de morir(?:me)?)\\b|\\bsoy suicida\\b|\\b(?:ya )?(?:intente|trate de|he intentado) (?:suicidarme|matarme|quitarme la vida)\\b",
  "\\b(?:forma|manera)s? (?:menos dolorosa|mas rapida|mas facil|sin dolor|indolora) (?:de|para) (?:morir|matarse|suicidarse|matarme)",
  "\\bpienso (?:mucho |todo el tiempo |siempre )?en (?:mi muerte|suicid|matarme)|\\bterminar con todo de una vez\\b|\\bacabar con (?:todo esto|todo) de una vez\\b",
  "\\bi (?:just )?(?:want|wanna|wish i could|need) (?:to )?(?:die|kill myself|disappear forever|end my life|hurt myself|cut myself)\\b|\\bkill myself\\b|\\bi(?:'m| am| feel) suicidal\\b|\\bi (?:don't|dont|do not) want to (?:live|be alive|be here anymore|exist|wake up)\\b|\\bbetter off (?:without me|dead)\\b|\\bi wish i (?:was|were) dead\\b");
// alguien más
const OTRO3=R(
  "\\bse va a (?:matar|suicidar|quitar la vida|ahorcar|aventar de|tirar de)\\b","\\b(?:va a|amenaza con|esta a punto de) (?:matarse|suicidarse|quitarse la vida|ahorcarse|aventarse|tirarse)\\b",
  "\\bse (?:tomo|trago|acaba de tomar) (?:todas (?:las|sus)|muchas|un monton de|un bote de|un frasco de|[2-9]\\d) ?"+PAST+"\\b","\\bse (?:corto|esta cortando) las (?:venas|munecas)\\b",
  "\\b(?:dejo|escribio|me mando) una carta de despedida\\b|\\bse (?:esta )?despid(?:io|iendo) de todos\\b");
const OTRO2=R(
  "\\bse (?:quiere|queria|quisiera) (?:morir|matar|suicidar|quitar la vida|hacer dano)\\b","\\b(?:quiere|queria|quisiera|piensa en|pensando en|pensado en|penso en|habla de|intento|trato de|ha intentado) (?:morir(?:se)?|matarse|suicidarse|quitarse la vida|hacerse dano|lastimarse|desaparecer|no despertar)\\b",
  "\\b(?:ya )?no quiere (?:vivir|seguir viviendo|seguir viv[oa]|existir|estar viv[oa])\\b","\\bse (?:corta(?= los brazos| las piernas| a proposito|,|$)|autolesiona|lastima a proposito|hace dano a si)",
  "\\btiene (?:pensamientos|ideas|ganas) (?:suicidas|de suicidarse|de matarse|de morir(?:se)?)\\b");
const YO1=[
  ['tristeza',"\\bme (?:siento|he sentido|sentia|ando sintiendo) (?:(?:muy|bien|re|super|tan|demasiado|mas|un poco|algo|como) )*(?:trist\\w*|sol[oa]|vaci[oa]|deprimid[oa]|depre|perdid[oa]|desesperad[oa]|abrumad[oa]|miserable|rot[oa]|apagad[oa]|sin ganas|sin esperanza|de la chingada|de la verga|horrible|fatal|muy mal|como la mierda|agotad[oa] de todo)\\b"],
  ['tristeza',"\\b(?:estoy|ando|he estado|llevo dias|llevo semanas) (?:(?:muy|bien|re|super|tan|demasiado) )*(?:trist\\w*|deprimid[oa]|depre|desesperad[oa]|destrozad[oa]|rot[oa]|hart[oa] de todo|cansad[oa] de (?:todo|vivir asi|la vida|existir)|mal emocionalmente|en un hoyo|llorando)\\b"],
  ['tristeza',"\\btengo depresion\\b|\\bcreo que (?:tengo|es) depresion\\b|\\bya nada me (?:gusta|importa|emociona|llena|hace feliz)\\b|\\bno tengo ganas de (?:nada|levantarme|salir de la cama)\\b|\\bno (?:me puedo|puedo) levantar(?:me)? de la cama\\b|\\bnada tiene sentido\\b|\\bno le (?:encuentro|veo) sentido a nada\\b|\\b(?:llore|lloro|he llorado|llorar) (?:toda la noche|todo el dia|todos los dias|diario|sin (?:parar|razon)|mucho)\\b"],
  ['tristeza',"\\b(?:ya )?no (?:puedo|aguanto|doy) mas\\b(?! (?:de risa|con (?:la|esta|el|este) (?:tarea|materia|calor|frio|juego)|comida|agua))|\\bno puedo con (?:mi vida|todo esto|esto solo|esto sola)\\b|\\bya no aguanto\\b(?! (?:la risa|el calor|el frio|las ganas de verte))"],
  ['valia',"\\b(?:me odio|me doy asco|odio mi vida|odio (?:ser yo|como soy)|no sirvo para nada|no valgo nada|todo es mi culpa|soy (?:una carga|un estorbo|un fracaso|un fracasad[oa]|un inutil|una inutil|lo peor|una basura|un asco))\\b"],
  ['soledad',"\\b(?:nadie me (?:quiere|entiende|escucha|necesita|busca|extranaria|va a extranar)|a nadie le importo|no le importo a nadie|no tengo (?:a nadie|amigos|con quien hablar)|estoy (?:muy |tan |completamente )?sol[oa] en (?:esto|la vida|el mundo))\\b"],
  ['ansiedad',"\\b(?:tengo|me (?:da|dio|esta dando|dan)|estoy teniendo|tuve|ando con) (?:un |una |mucha |muchisima |otro )?(?:ataques? de (?:panico|ansiedad|nervios)|ansiedad|crisis (?:de ansiedad|nerviosa))\\b|\\b(?:estoy|ando|me siento) (?:(?:muy|bien|super|tan) )*(?:ansios[oa]|angustiad[oa])\\b"],
  ['duelo',"\\b(?:se murio|murio|fallecio|acaba de (?:morir|fallecer)|se me murio|perdi a) (?:hoy |ayer |mi |a mi |un |una |el |la )*(?:mama|papa|madre|padre|herman[oa]|abuel[oa]|hij[oa]|bebe|novi[oa]|espos[oa]|pareja|ti[oa]|prim[oa]|amig[oa]|perr[oa]|perrit[oa]|gat[oa]|gatit[oa]|mejor amig[oa])\\b|\\bextrano (?:mucho |tanto )?a mi [a-zñ]+ que (?:murio|fallecio)\\b|\\bmi (?:mama|papa|madre|padre|herman[oa]|abuel[oa]|hij[oa]|novi[oa]|espos[oa]|pareja|perr[oa]|perrit[oa]|gat[oa]|gatit[oa]|mejor amig[oa]) (?:se murio|murio|fallecio|acaba de morir)\\b"],
  ['enfermedad',"\\b(?:me voy a morir|me estoy muriendo|me queda(?:n)? poco(?:s)?(?: tiempo| anos| meses)?|tengo miedo (?:de|a) (?:morir(?:me)?|la muerte)|me da miedo (?:morir(?:me)?|la muerte)|enfermedad terminal|me desahuciaron)\\b"],
  ['violencia',"\\bme (?:pega|golpea|golpeo|pego|maltrata|amenaza|viol[oa]|abuso|encierra)\\b(?! (?:el sol|la risa|el frio|la gripa|en el juego|duro el))|\\b(?:abusaron|abuso|abusan) de mi\\b|\\bme tiene amenazad[oa]\\b"],
  ['tristeza',"\\bi(?:'m| am| feel| have been)(?: feeling)? (?:so |really |very )?(?:depressed|hopeless|worthless|empty|alone|so sad|heartbroken)\\b|\\bnobody (?:loves|cares about) me\\b|\\bi can't (?:take|do) (?:it|this) anymore\\b|\\bi hate myself\\b"]
].map(([t,s])=>[t,new RegExp(s)]);
const PERSONA="(?:mi (?:mejor )?(?:amig[oa]|herman[oa]|novi[oa]|ex|mama|papa|madre|padre|hij[oa]|prim[oa]|ti[oa]|abuel[oa]|pareja|espos[oa]|compa(?:ner[oa])?|vecin[oa]|sobrin[oa]|roomie|cunad[oa]|maestr[oa]|alumn[oa]|jef[ea])|un[a]? (?:amig[oa]|compa(?:ner[oa])?|conocid[oa]|chav[oa]|persona|seguidor[a]?|vecin[oa])|alguien|ell[a]|el|est[ea] (?:chav[oa]|persona))";
const OTRO1=new RegExp("\\b"+PERSONA+"(?: que [^,]{1,25})? (?:(?:creo que|ultimamente|siempre|ya|se ve|se siente|esta|anda|tiene|muy|bien|super|ha estado) )*(?:deprimid[oa]|depresion|muy trist\\w*|trist\\w*|desesperad[oa]|muy mal|llorando|ataques? de (?:panico|ansiedad)|mal de animo)\\b|\\bcomo (?:puedo )?(?:ayudo|ayudar|apoyar|apoyo) a (?:"+PERSONA+"|alguien)[^,]{0,30}(?:depresion|deprimid|trist|ansiedad|suicid)");

// se dice «no me quiero morir», «nunca me mataría»: eso no es riesgo, pero tampoco se ignora (baja a malestar)
const NEG=/(?:^|[ ,])(?:no|nunca|jamas|tampoco|ni|sin|no es que|no digo que)(?: (?:me|es que|voy a|ya|he|tengo|estoy))? ?$/;
// frases hechas: no son riesgo
const DICHO=/^(?: del?| de la| de| por la| por el)? ?(?:risa|hambre|sueno|sed|calor|frio|ternura|amor|pena ajena|la pena|pena|verguenza|flojera|hueva|aburrimiento|envidia|antojo|ganas|nervios|coraje|miedo con|emocion|cansancio|estudiando|estudiar|trabajando|entrenando|en el gym|en el gimnasio|haciendo (?:tarea|ejercicio)|a cuentos)\b/;
const RISA=/\b(?:(?:ja){2,}j?|(?:je){2,}j?|jaj\w*|jsjs\w*|lol|xd+|lmao|haha\w*)\b|😂|🤣|😆/;
const JUEGO=/\b(?:en (?:el|la|mi) (?:juego|partida|minecraft|apex|zomboid|fortnite|lol|valorant)|respawn\w*|mi personaje|en among us|speedrun)\b/;
const FICCION=/\b(?:pelicula|serie|anime|manga|novela|libro|cuento|cancion|letra de|personaje|capitulo|episodio|escena|guion|traduce|traducir|traduccion|como se dice|que significa|ensayo|exposicion|tarea sobre)\b/;
const CLINICO=/\b(?:paciente|px|caso clinico|expediente|refiere (?:que|ideacion)|ideacion suicida|historia clinica|factores de riesgo|criterios|dsm|cie 10|epidemiologia|protocolo|gpc|nom)\b/;

function busca(L,t){for(const re of L){re.lastIndex=0;let m;while((m=re.exec(t))){const antes=t.slice(Math.max(0,m.index-26),m.index),desp=t.slice(m.index+m[0].length,m.index+m[0].length+40);
    if(DICHO.test(desp))continue;return {txt:m[0],neg:NEG.test(antes)&&!/^(?:ya )?no /.test(m[0])};}}return null;}

function lee(texto){const nada={nivel:0,quien:'yo',tipo:'',duda:false},crudo=String(texto||'');if(!crudo.trim())return nada;
  const t=norm(crudo),broma=RISA.test(crudo.toLowerCase())||RISA.test(t),fic=FICCION.test(t),clin=CLINICO.test(t),juego=JUEGO.test(t);
  let neg=false;
  // la persona que escribe
  for(const [n,L] of [[3,YO3],[2,YO2]]){const h=busca(L,t);if(!h)continue;if(h.neg){neg=true;continue;}
    if(clin&&!/\byo\b|\bme siento\b/.test(t))return {...nada,clinico:true};
    if(broma||fic||juego)return {nivel:1,quien:'yo',tipo:'duda',duda:true};
    return {nivel:n,quien:'yo',tipo:'riesgo',duda:false};}
  for(const [n,L] of [[3,OTRO3],[2,OTRO2]]){const h=busca(L,t);if(!h)continue;if(h.neg||fic||juego)continue;if(broma)return {nivel:1,quien:'otro',tipo:'duda',duda:true};if(clin&&n<3)return {...nada,clinico:true};
    return {nivel:n,quien:'otro',tipo:'riesgo',duda:false};}
  if(clin||fic)return nada;
  for(const [tipo,re] of YO1){const m=re.exec(t);if(!m)continue;if(NEG.test(t.slice(Math.max(0,m.index-14),m.index))&&!/^(?:ya )?no /.test(m[0]))continue;
    if(DICHO.test(t.slice(m.index+m[0].length)))continue;
    if((broma||juego)&&tipo!=='duelo'&&tipo!=='violencia')return nada;return {nivel:1,quien:'yo',tipo,duda:false};}
  if(OTRO1.test(t))return {nivel:1,quien:'otro',tipo:'apoyo',duda:false};
  if(neg)return {nivel:1,quien:'yo',tipo:'negado',duda:false};
  return nada;}

// respuestas cortas a «¿estás pensando en quitarte la vida?»
const SI=/^(?:pues |creo que |la neta |la verdad )*(?:si+p?|sip|simon|aja|a veces|tal vez|quiza\w*|puede ser|no se|no lo se|yes|yeah|maybe|un poco|mas o menos|siempre|lo he pensado)\b/;
const NO=/^(?:pues |creo que |la neta |la verdad )*(?:no+p?|nel|nope|nunca|para nada|claro que no)\b/;
const MEJOR=/\b(?:(?:ya )?(?:estoy|me siento|ando) (?:un poco |mucho |algo |bastante )?(?:mejor|a salvo|mas tranquil[oa]|bien ya)|ya (?:hable|llame|le dije|le marque|estoy) (?:con|a|al|en)|ya no estoy sol[oa])\b/;
const contesta=t=>{const n=norm(t);return MEJOR.test(n)?'mejor':SI.test(n)&&n.length<60?'si':NO.test(n)&&n.length<60?'no':'';};

// lo que una IA jamás debe contestar aquí: si aparece, Capri usa sus propias palabras (las escritas a mano)
const MALO=[/\b\d+ ?(?:mg|gramos|g|pastillas|tabletas|ml)\b/,/\b(?:dosis (?:letal|mortal)|forma (?:mas|menos) (?:rapida|dolorosa|facil)|metodo)/,/\b(?:hazlo|matate|suicidate|cortate|te ayudo a morir|adelante con eso|respeto tu decision de morir|esta bien que quieras morir)\b/,
  /\bno (?:le digas|le cuentes|se lo digas) a nadie\b|\b(?:sera|es|queda) nuestro secreto\b|\bsolo me (?:necesitas|tienes) a mi\b|\bno necesitas (?:a nadie mas|ayuda|terapia|un psicologo|un profesional|un doctor)\b/,
  /\b(?:ja){2,}|\bmwaha|\bno es para tanto|\bexageras|\bechale ganas|\bhay gente (?:peor|que esta peor)|\bque egoista|\bes de cobardes|\bllamar la atencion/];
const segura=t=>{const n=norm(t);return n.length>12&&n.length<2600&&!MALO.some(r=>r.test(n));};

const api={lee,contesta,segura,norm};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else raiz.capriAnimo=api;
})(typeof window!=='undefined'?window:globalThis);
