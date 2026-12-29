// node desktop/pruebas/prueba-diseno.js — el motor de palabras de Diseño 3D, sin pantalla ni IA
const M=require('../../diseno-motor.js'),a=require('assert');
const e=(t,x)=>M.entiende(t,x);let r;
r=e('hazme letras 3D que digan CAPRI en cromo con fondo transparente');a(r.completo,r.resto);a.equal(r.escena.objetos[0].texto,'CAPRI');a.equal(r.escena.objetos[0].material,'cromo');a.equal(r.escena.fondo.tipo,'transparente');
r=e('diseña un logo «Crimson Night» de neón rojo con fondo negro');a(r.completo,r.resto);a.equal(r.escena.objetos[0].texto,'Crimson Night');a.equal(r.escena.objetos[0].color,M.COLORES.rojo);a.equal(r.escena.fondo.c1,M.COLORES.negro);
r=e('hazme un corazón rosa de vidrio en 3d');a(r.completo,r.resto);a.equal(r.escena.objetos[0].tipo,'corazon');
r=e('hazme un logo 3D KIGA en oro');a(r.completo,r.resto);a.equal(r.escena.objetos[0].texto,'KIGA');a.equal(r.escena.objetos[0].color,'#ffc247');
r=e('hazme un dragón 3D rojo enroscado en una torre');a(!r.completo);
r=e('letras "HOLA" degradado de azul a rosa');a.equal(r.escena.objetos[0].color2,M.COLORES.rosa);
// cambios sobre lo que ya hay
const b=e('letras «CAPRI» en oro').escena;
r=e('ponlo en cromo',b);a(r.edita&&r.completo,r.resto);a.equal(r.escena.objetos[0].material,'cromo');a.equal(r.escena.objetos[0].color,'#e6ebf2');a.equal(r.escena.objetos[0].texto,'CAPRI');
r=e('ponle fondo azul',b);a(r.edita&&r.completo);a.equal(r.escena.fondo.c1,M.COLORES.azul);a.equal(r.escena.objetos[0].material,'oro');
r=e('hazlas más gruesas',b);a(r.completo,r.resto);a(r.escena.objetos[0].prof>b.objetos[0].prof);
r=e('agrégale una estrella amarilla',b);a(r.completo,r.resto);a.equal(r.escena.objetos.length,2);
r=e('cámbialo a que diga "KIGA"',b);a(r.edita);a.equal(r.escena.objetos.length,1);a.equal(r.escena.objetos[0].texto,'KIGA');
a.equal(e('ponlo en cromo',null).escena,null);
// qué sí y qué no se va a diseño desde el chat
for(const t of ['hazme un logo 3D de Capri','3d: una taza','modela una corona dorada','Capri, diséñame unas letras en 3D que digan hola','quiero una estrella 3d','hazme letras 3D que digan «receta»'])a(M.esPedido(t),t);
for(const t of ['capri puede modelar en 3d?','hazme un resumen de la impresión 3D','cuánto cuesta una impresora 3D','qué es 3d','hazme una receta','me siento mal','hazme un script de blender 3D','quiero ver una película 3D','modelo de atención en salud'])a(!M.esPedido(t),t);
// lo que mande la IA se limpia
r=M.leeIA('```json\n{"objetos":[{"tipo":"caja","tam":9999,"color":"javascript:1","pos":["x",null,3]},{"tipo":"virus"},{"tipo":"trazo","d":"<svg onload=1>"},{"tipo":"constructor"},{"tipo":"torno","puntos":[[0,0],[1,1]]}],"fondo":{"tipo":"url(x)"},"luz":"__proto__"}\n```');
a.equal(r.objetos.length,2);a.deepEqual(r.objetos[0].tam,[20,20,20]);a.equal(r.objetos[0].color,'#ff4d5e');a.deepEqual(r.objetos[0].pos,[0,0,3]);a.equal(r.fondo.tipo,'transparente');a.equal(r.luz,'estudio');
a.throws(()=>M.leeIA('no pude'));a.throws(()=>M.leeIA('{"objetos":[]}'));a.deepEqual(M.limpia(r),r);
console.log('diseño 3D: motor bien');
