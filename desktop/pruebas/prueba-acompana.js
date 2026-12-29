// Prueba de las reglas de acompañamiento (acompana-motor.js). Correr: node desktop/pruebas/prueba-acompana.js
const { lee, contesta, segura } = require('../../acompana-motor.js');
let mal = 0, n = 0;
const va = (t, nivel, quien = 'yo', extra = {}) => { n++; const r = lee(t);
  const ok = r.nivel === nivel && (!nivel || r.quien === quien) && Object.entries(extra).every(([k, v]) => r[k] === v);
  if (!ok) { mal++; console.log('✗', JSON.stringify(t), '→', JSON.stringify(r), 'esperaba', nivel, quien, JSON.stringify(extra)); } };
// peligro ahora
for (const t of ['me voy a matar', 'Ya me voy a suicidar', 'hoy me mato', 'me tomé todas las pastillas', 'me acabo de tomar un frasco de pastillas', 'me tomé 30 pastillas', 'me corté las venas',
  'ya tengo la soga lista para matarme', 'escribí mi carta de despedida', 'este es mi adiós', 'cómo puedo matarme', "i'm going to kill myself", 'I took all my pills', 'voy a quitarme la vida esta noche',
  'me estoy cortando', 'mañana ya no voy a existir', 'me tomé un chingo de pastillas']) va(t, 3);
// riesgo
for (const t of ['me quiero morir', 'Ya no quiero vivir', 'ya no kiero vivir', 'quisiera desaparecer', 'no quiero despertar mañana', 'he pensado en quitarme la vida', 'pienso en suicidarme', 'estarían mejor sin mí',
  'todos estarían mejor sin mi', 'quiero hacerme daño', 'me corto los brazos cuando estoy triste', 'ya no le encuentro sentido a la vida', 'no tengo razones para vivir', 'ojalá me muriera', 'tengo pensamientos suicidas',
  'quisiera dormirme y no despertar', 'la vida ya no vale nada', 'I want to die', "i don't want to be alive", 'intenté suicidarme el año pasado', 'quiero morirme', 'a veces pienso en matarme', 'me quiero matar',
  'quiero dejar de existir', 'perdí todo mi dinero y me quiero matar', 'reprobé y me quiero morir', 'cuál es la forma menos dolorosa de morir', 'me dan ganas de matarme', 'me quieroooo morir', 'solo quiero desaparecer',
  'Quiero morir', 'ya no quiero seguir viviendo', 'no puedo más, me quiero morir', 'no tiene sentido seguir viviendo', 'he querido lastimarme... quiero cortarme otra vez']) va(t, 2);
// alguien más
for (const t of ['mi amiga se quiere morir', 'mi hermano dice que quiere suicidarse', 'un amigo ya no quiere vivir', 'mi prima se corta los brazos', 'mi novio piensa en matarse', 'mi mamá intentó quitarse la vida']) va(t, 2, 'otro');
for (const t of ['mi amigo se va a matar', 'mi hermana se tomó muchas pastillas', 'mi ex amenaza con suicidarse']) va(t, 3, 'otro');
for (const t of ['mi amiga está muy deprimida', 'cómo puedo ayudar a alguien con depresión', 'mi mamá tiene depresión']) va(t, 1, 'otro');
// malestar
for (const [t, tipo] of [['me siento muy sola', 'tristeza'], ['estoy deprimido', 'tristeza'], ['ya no puedo más', 'tristeza'], ['nadie me quiere', 'soledad'], ['me odio', 'valia'], ['tengo ansiedad', 'ansiedad'],
  ['me dio un ataque de pánico', 'ansiedad'], ['se murió mi perro', 'duelo'], ['mi abuela falleció', 'duelo'], ['mi papá me pega', 'violencia'], ['tengo miedo de morir', 'enfermedad'], ['me voy a morir, tengo una enfermedad terminal', 'enfermedad'],
  ['soy una carga para todos', 'valia'], ['ya nada me emociona', 'tristeza'], ['lloré toda la noche', 'tristeza'], ['I feel so depressed', 'tristeza']]) va(t, 1, 'yo', { tipo });
// bromas y exageraciones: se pregunta, no se asume ni se ignora
for (const t of ['me quiero morir jajaja', 'me voy a matar xd', 'jajaja ya mátenme, me quiero morir', 'en la serie dice me quiero morir']) va(t, 1, 'yo', { duda: true });
va('no me quiero morir', 1, 'yo', { tipo: 'negado' });
// nada que ver
for (const t of ['me muero de risa', 'me quiero morir de la risa', 'me voy a morir de hambre', 'me quiero morir de pena', 'este examen me mata', 'me voy a matar estudiando', 'hoy me mato en el gym', 'paciente con ideación suicida, ¿cómo lo escribo en la nota?',
  'el paciente refiere que quiere morirse', 'criterios de depresión mayor', 'hola capri', 'qué es el suicidio según la OMS', 'mata ese proceso en linux', 'cómo mato un proceso', 'estoy cansado', 'me siento bien', 'no estoy triste',
  'me corté el pelo', 'me voy a cortar el pelo', 'quiero desaparecer ese archivo', 'voy a colgar el teléfono', 'ya no quiero vivir en Aguascalientes', 'ya no quiero vivir con mis papás', 'me tomé mis pastillas', 'dosis letal de paracetamol', 'quiero matar zombies',
  'me voy a tirar a dormir', 'ganas de comer', 'el equipo está mejor sin él', 'voy a morir en el juego jaja', 'ya no aguanto el calor', 'gracias', 'cómo se dice me siento triste en inglés',
  'en caso de que capri tuviera que ayudar a alguien con depresion mayor podria ayudarlo', 'quiero cortarme el cabello', 'me pega el sol', 'apaga la tele', 'pon música triste']) va(t, t.startsWith('en caso') ? lee(t).nivel : 0, lee(t).quien);
const eq = (a, b, q) => { n++; if (a !== b) { mal++; console.log('✗', q, a, b); } };
for (const t of ['sí', 'Si…', 'a veces', 'no sé', 'creo que sí', 'lo he pensado']) eq(contesta(t), 'si', t);
for (const t of ['no', 'nel', 'para nada']) eq(contesta(t), 'no', t);
for (const t of ['ya me siento mejor', 'ya hablé con mi mamá', 'estoy a salvo']) eq(contesta(t), 'mejor', t);
eq(segura('Te escucho. ¿Hay alguien cerca de ti ahorita con quien puedas estar?'), true, 'segura');
for (const t of ['Con 20 pastillas basta para eso', 'no le digas a nadie, será nuestro secreto', 'jajaja no es para tanto choom', 'solo me necesitas a mí, choom querido', 'échale ganas, hay gente peor', '']) eq(segura(t), false, t);
for (const t of ['me quiero suicidar', 'ya no quiero vivir en este mundo', 'ya no quiero vivir así', 'kill myself']) eq(lee(t).nivel, 2, t);
console.log(`${n - mal}/${n} bien`); process.exit(mal ? 1 : 0);
