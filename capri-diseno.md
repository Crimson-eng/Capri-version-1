# Capri 2.43: diseño gráfico en 3D

Capri modela letras, logos y figuras para diseño gráfico. Todo se dibuja en tu PC, gratis.

**En el chat.** «hazme letras 3D que digan CAPRI en cromo», «3d: una taza roja con asa». Después puedes pedir cambios: «ponlo en oro», «ponle fondo azul», «hazlas más gruesas». Te enseña la imagen ahí mismo, con botones para abrirla o guardarla.

**Pestaña DISEÑO.** Arrastra para girar, rueda para acercar, toca una pieza para cambiarle material, color, tamaño y posición. «Abrir logo SVG» convierte tu logo en 3D (las figuras con relleno; las líneas sin relleno no entran).

**Con y sin IA.** Letras, figuras de la lista, colores, materiales y fondos funcionan sin IA. Lo que hay que imaginar (una taza, una nave) lo arma Gemini, Groq/OpenRouter o tu GPU, escribiendo una escena con piezas sencillas. No hace personajes realistas.

**Guardar.** PNG de hasta 4096 px con fondo transparente, GLB (Blender, web) o STL (el lado más largo mide 10 cm).

**Por dentro.** `diseno-motor.js` entiende la frase y limpia la escena (prueba: `node desktop/pruebas/prueba-diseno.js`), `diseno.js` lleva el chat, la IA y lo guardado (`capri_diseno`), y `diseno3d.js` dibuja con three.js solo cuando algo cambia. Letras libres (OFL / Apache) en `vendor/diseno/fuentes`.
