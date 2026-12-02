# Capri 2.31: enlace celular ⇄ PC

Kiga quiere trabajar e investigar con las IAs de su celular (Claude, ChatGPT, Gemini…) y que eso llegue a la Capri de su PC, y al revés.

## Cómo funciona
- Una app no puede leer lo que pasa dentro de otra app. Por eso el puente son **las dos Capris**: la de la PC y la del celular se enlazan una vez y se pasan mensajes.
- Viajan por internet a través de un relevo público y gratuito (**ntfy.sh**). No hace falta estar en el mismo Wi-Fi.
- **Van cifrados de punta a punta (AES-256)**: el relevo solo ve letras revueltas. La llave vive en el QR y en tus dos dispositivos, nada más.
- Si la otra Capri está cerrada, el relevo guarda los mensajes unas 12 h y le llegan cuando la abras.

## Enlazar (una sola vez)
1. En la **PC**: TODO (Ctrl+K) → «Enlace», escribe `enlace` o mantén presionado 📡. Sale un QR.
2. En el **celular**: escanéalo con la cámara. Se abre Capri y queda enlazada sola. La PC avisa «Tu celular se enlazó conmigo».
3. ¿Sin cámara? «Copiar código» en una y «Tengo un código» en la otra.
4. «Probar enlace» toca a la otra y dice cuánto tardó en contestar.

## Usarlo
- **📡 junto a donde escribes:** lo prendes y lo siguiente que escribas o pegues va a la otra Capri. La de la PC lo trabaja con todo lo que tiene (cerebros, GPU, biblioteca, memoria) y la respuesta vuelve al celular. Si ya hay texto escrito, 📡 lo manda de una vez.
- **Desde otra app del celular** (Claude, ChatGPT, Chrome, WhatsApp…): selecciona el texto → **Compartir → Capri**. Te pregunta qué hacer: «💻 Que mi PC lo trabaje», «📌 Solo dejárselo a la PC» o «💬 Contéstame aquí».
- **📋 Pegar:** pega de un toque lo que copiaste en otra app.
- **Comandos:** `pc: …` / `cel: …` mandan una pregunta a la otra. `nota pc: …` / `nota cel: …` solo se la dejan, sin respuesta.
- Lo que llega queda en la plática y la memoria de la Capri que lo recibe.
- En el panel puedes apagar «Que esta Capri conteste lo que le pregunten desde…». Así solo recibe, sin contestar.

## Para que funcione en el celular
- La Capri del celular es la página publicada en GitHub Pages (rama main). **Hay que publicar esta versión en main** para que el celular tenga el enlace, el botón 📡 y el menú Compartir.
- «Compartir → Capri» aparece solo en **Android**, con Capri instalada («Agregar a pantalla principal» / «Instalar app»). Si ya estaba instalada, quizá haya que reinstalarla para que Android la registre en el menú Compartir.
- El QR es la llave: quien lo tenga puede hablar con tu Capri. No lo compartas. Si se filtra, toca «Desenlazar» y crea otro.

## Técnico
- `enlace.js` (último script), `vendor/qrcode.js` (qrcode-generator 1.4.4, MIT).
- Relevo: `POST https://ntfy.sh/<tema>` y `EventSource …/<tema>/sse?since=<último id>`. Cada mensaje se cifra con AES-GCM y se parte en trozos de 3000 caracteres.
- `localStorage capri_enlace` guarda `{s, t, k, ult, contesta, otro, visto}`.
- `manifest.webmanifest` tiene `share_target` GET `./?compartir=1&titulo&texto&enlace`.
- Una pregunta remota entra por `send()` igual que si la escribieras. «investiga X» desde la otra se convierte en pregunta directa, no en el comando de estudiarlo luego.
- Probado con dos Capris simuladas (PC y Pixel 7) y un relevo de prueba que imita a ntfy. Se probó la ida, la vuelta, compartir, notas y el QR. **Falta probarlo con ntfy.sh real** (desde la nube está bloqueado) y en el celular real.
