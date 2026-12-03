# Capri 2.32: Capri en la tele

Kiga quiere sentir a Capri más presente en su casa, no solo en la PC y el celular. Son tres cosas:

1. **Verla en la tele**: su cara grande, su ánimo, la hora, sus signos vitales y lo que va diciendo, con letra para verse desde el sillón.
2. **La tele como segundo monitor de Capri** (app de escritorio): encuentra las teles de tu red y manda ahí su cara mientras el chat sigue en la PC o el celular.
3. **Controlar la tele** (app de escritorio): volumen, canales, flechas, apps, apagar y mensajes en pantalla, también por chat.

Todo se abre con **📺 TELE** (TODO / Ctrl+K), escribiendo `tele` o desde la bandeja: «📺 Capri en la tele…».

## 1 · Verla en la tele
La pantalla para la tele es `tele.html`. No trae chat, solo su cara y lo que dice. Hay varias formas de llegar a la tele:

| Cómo | Qué haces | Funciona en |
|---|---|---|
| **Cable HDMI** | Conecta la tele. La app de escritorio la detecta como pantalla nueva y pregunta «¿Me pongo ahí?» | App de escritorio (y navegador con Win+P → Extender) |
| **Win+K (Miracast / «Duplicar pantalla»)** | La mayoría de las Smart TV (Samsung, LG, Sony, Hisense, TCL…) aceptan proyección inalámbrica. Para Windows es otra pantalla y queda igual que con HDMI. | App de escritorio |
| **Chromecast desde Chrome o Edge** | «📡 Transmitir a Chromecast» o el menú ⋮ → Transmitir… La tele abre la pantalla de Capri en vivo (Presentation API). | Capri en el navegador (PWA) |
| **Navegador de la Smart TV** | Abre `…/tele.html` (pantalla de Capri) o la app completa con `?tv=1` (modo tele). | Cualquier Smart TV con navegador |

- **Modo tele** (toda la app): letras más grandes y se maneja con las flechas y OK del control remoto. Se prende solo si abres Capri en el navegador de una Smart TV. «Atrás» del control (Samsung, LG) cierra los paneles.
- **«Mostrar en la tele lo que te digo»**: si hay visitas o hablas de algo privado (expediente, salud), apágalo y en la tele solo sale su cara.
- En la pantalla de la tele: **OK/Enter** = pantalla completa, **↑/↓** = esconder o mostrar lo que dice. Todo se mueve un poquito cada minuto y medio para que la tele no se «queme». En la app de escritorio, **Esc** la quita.
- En la bandeja: «Ponerme sola en la tele al conectarla (HDMI / Win+K)»: en cuanto conectas la tele, Capri se pone ahí sin preguntar.

## 2 · Teles de tu red (app de escritorio)
«🔍 Buscar teles» las encuentra solo (SSDP/UPnP y mDNS). Si tu router no deja, escribe la IP de la tele (en la tele: Configuración → Red → Estado).

| Tele | ¿Capri sale en ella? | ¿Cómo? |
|---|---|---|
| **Chromecast / Google TV / tele con Chromecast integrado** (Sony, TCL, Hisense, Philips Android TV…) | ✅ En vivo | Abre la pantalla de Capri con DashCast (receptor público de Cast que carga una página). Si falla, manda una foto de su cara que se actualiza. |
| **LG webOS** | ✅ En vivo | Abre el navegador de la tele con la pantalla de Capri. |
| **Samsung Tizen (2016+)** | ✅ En vivo | Abre el navegador de la tele con la pantalla de Capri. |
| **Tele DLNA** (casi todas las Smart TV) | 🟡 Foto | Le manda una foto de su cara que cambia cuando ella cambia (cada ~10 s). |
| **Roku** | ❌ | Roku no tiene navegador. Sí se puede controlar. Para verla: HDMI o Win+K. |

- **«🔗 Abrir desde el navegador de la tele»** da una dirección y un QR (`http://<tu PC>:47825/tele/<código>/`) que sirve para cualquier aparato de tu casa. Solo funciona dentro de tu red. Lleva un código secreto: sin él, el servidor no enseña nada. «Cambiar dirección» crea otro código.
- **La primera vez, Windows pregunta por el firewall**: dale «Permitir» en **redes privadas**. Sin eso la tele no puede ver la pantalla de Capri.
- La primera vez que Capri se conecta a una **LG** o **Samsung**, la tele pregunta si la dejas entrar. Acéptalo con el control. Capri guarda el permiso (`tele.json` en la carpeta de Capri) y no vuelve a preguntar.

## 3 · Controlar la tele (app de escritorio)
Elige la tele con «🎮 Controlar» y usa el control del panel, o díselo en el chat:

- «sube el volumen de la tele» / «bájale mucho al volumen de la tele» / «volumen a 20 en la tele»
- «silencia la tele» · «canal 5 en la tele» · «siguiente canal en la tele»
- «pon Netflix en la tele» (YouTube, Netflix, Prime, Disney+, Spotify, Max, Plex…)
- «pausa la tele» · «dale play a la tele» · «apaga la tele»
- «di en la tele: ya está la cena» (mensaje en pantalla, solo LG)
- «ponte en la tele» / «quítate de la tele» · `tele` abre el panel · `tele: …` fuerza que sea para la tele
- **Desde el celular**: si está enlazado con la PC (📡), escribe lo mismo y se lo pasa a la Capri de tu PC.

Capri solo obedece frases que suenan a orden y nombran la tele. «Ayer vi en la tele el canal 5» no cambia nada.

| Qué | LG webOS | Samsung Tizen | Roku | Chromecast / Google TV | DLNA |
|---|---|---|---|---|---|
| Volumen ± / silencio | ✅ | ✅ | ✅ | ✅ | ✅ |
| Volumen exacto | ✅ | — | — | ✅ | ✅ |
| Canal ± / canal número | ✅ | ✅ | ✅ (Roku TV) | — | — |
| Flechas, OK, Atrás, Inicio | ✅ | ✅ | ✅ | — | — |
| Abrir apps | ✅ | ✅ | ✅ | YouTube, Netflix, Spotify | — |
| Play / pausa | ✅ | ✅ | ✅ | — | — |
| Apagar | ✅ | ✅ | ✅ | — | — |
| Prender | ❌ | ❌ | ✅ | — | — |
| Mensaje en pantalla | ✅ | — | — | — | — |

- **Prender por red** casi nunca se puede: una tele apagada deja de escuchar. Roku sí (si está en «inicio rápido»).
- **Roku**: si no obedece, en el Roku ve a Configuración → Sistema → Configuración avanzada → Control por apps móviles → Acceso de red: «Permisivo».
- **Samsung**: si dice que no dejó entrar a Capri: Configuración → General → Administrador de dispositivos externos → Administrador de conexión de dispositivos y permite a «Capri».
- **LG**: necesita «LG Connect Apps» o «Control móvil» activado (Configuración → Red / General).
- **Sony Bravia, Philips, Vizio, Hisense (VIDAA)** tienen su propio protocolo y todavía no están. Si tienen Chromecast o DLNA, eso sí funciona.

## Técnico
- `tele.html`: la pantalla de la tele, en JavaScript viejo (ES5) para los navegadores antiguos de las Smart TV. Recibe el estado por BroadcastChannel `capri-tele` (otra ventana), Presentation API (Chromecast desde Chrome), `EventSource` (`/tele/<código>/eventos`) o `recibeEstado()`, que llama la app de escritorio.
- `tele.js` (último script de index.html): junta el estado (`curState`, GIFS, MOOD, núcleo, signos vitales, último mensaje) y lo manda cuando cambia y cada 15 s. También tiene el panel 📺, el modo tele (`body.tvmode`, flechas = navegación espacial), `PresentationRequest` + `navigator.presentation.defaultRequest` y los comandos de chat (`capriTele.entiende()`).
- `desktop/tele/red.js`: cliente WebSocket mínimo, protocolo Cast v2 (protobuf a mano, TLS 8009), SSDP, mDNS, HTTP. Sin dependencias.
- `desktop/tele/teles.js`: busca teles y tiene los controladores (LG SSAP en `wss://:3001` o `ws://:3000`, botones por `getPointerInputSocket` · Samsung `wss://:8002/api/v2/channels/samsung.remote.control` con token, apps por REST `:8001` · Roku ECP `:8060` · Cast: volumen, apps, DashCast `84912283` o foto en el Default Media Receiver · DLNA AVTransport y RenderingControl). También el servidor LAN en `0.0.0.0:47825` (solo `tele.html`, `assets/`, `eventos` y `cara.jpg`, detrás de un código aleatorio).
- `desktop/tele/lg-pairing.json`: el manifiesto de emparejamiento de LG, de [lgtv2](https://github.com/hobbyquaker/lgtv2) (MIT, ver `desktop/LICENSES/lgtv2.txt`).
- `main.js`: ventana a pantalla completa en la pantalla elegida (`screen.getAllDisplays()`), aviso con `display-added`, foto de la cara con una ventana fuera de pantalla (`offscreen`) y `capturePage()`, IPC `tele:*` (solo desde la ventana de Capri). Preferencia `teleAuto`.
- Pruebas: `node desktop/pruebas/prueba-tele.js` levanta teles falsas (Roku, Samsung, LG, Chromecast, DLNA) en 127.0.0.2–6 con sus puertos reales y prueba descubrir, controlar, mostrar y el servidor LAN (28 pruebas). Además se probó la app de Electron de verdad (en Xvfb): ventana de tele, estado en vivo y control de un Roku falso por chat.
- **Falta probar con teles reales.** Los protocolos son los que usan Home Assistant, pychromecast, catt, lgtv2 y samsungtvws, pero cada marca y firmware tiene sus mañas.
