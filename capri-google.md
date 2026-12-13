# Capri 2.37 · Tu cuenta de Google

Capri ya puede entrar a tu cuenta de Google y trabajar como asistente:

- **Gmail:** revisa tus correos sin leer, te los resume, lee uno completo, te redacta respuestas (se quedan en borradores) y los manda **solo si tú confirmas**. También archiva y marca como leído.
- **Calendar:** te dice qué tienes hoy, mañana o en la semana; agenda, mueve y borra citas.
- **Tasks:** lleva tu lista de pendientes: anota, tacha y borra.
- **Drive:** busca y lee tus archivos (Docs, Sheets, PDF, Word, Excel) y crea Docs y hojas nuevas.
- **Contactos:** encuentra el correo de alguien cuando le dices «mándale a mi mamá».
- **Sola:** te avisa 15 min antes de cada cita, cuando llega un correo nuevo y te da un resumen de buenos días.

Funciona en **Capri de escritorio** (el .exe). En el navegador no puede entrar a tu cuenta.

## Lo que nunca hace sin ti

Mandar un correo, invitar gente a un evento, cambiar un evento con invitados o borrar un evento o pendiente **siempre** te sale como ventana de Windows con todo lo que va a hacer (para quién, asunto y texto completo). Tú dices **sí**, **dejarlo en borradores** o **no**. Ningún ajuste lo quita, y ni un correo con instrucciones escondidas se la puede saltar.

Lo que Capri crea (citas, pendientes, borradores, documentos) trae un botón **Deshacer** en el chat.

Si te habla un invitado por voz, Capri no le abre tu cuenta.

## Prepararlo (una sola vez, unos 10 minutos, gratis)

Capri entra con **tu propio proyecto** de Google Cloud. Así la llave es tuya y no depende de nadie más.

1. **Crea el proyecto.** Entra a <https://console.cloud.google.com/projectcreate> con tu cuenta de Google, ponle de nombre `Capri` y dale **Crear**. Arriba, asegúrate de que esté seleccionado ese proyecto.
2. **Activa las 5 APIs.** Abre este enlace y dale **Habilitar**:
   <https://console.cloud.google.com/flows/enableapi?apiid=gmail.googleapis.com,calendar-json.googleapis.com,tasks.googleapis.com,drive.googleapis.com,people.googleapis.com>
   (Gmail, Google Calendar, Google Tasks, Google Drive y People.)
3. **Pantalla de permiso.** Ve a **Google Auth Platform** <https://console.cloud.google.com/auth/overview> → **Comenzar**:
   - Nombre de la app: `Capri`. Correo de asistencia: el tuyo.
   - Público: **Externo**.
   - Información de contacto: tu correo. Acepta y dale **Crear**.
4. **Que no te desconecte cada 7 días.** En **Público** <https://console.cloud.google.com/auth/audience>:
   - En **Usuarios de prueba** agrega tu propio correo.
   - Luego dale **Publicar app** → **Confirmar**. Queda «En producción».

   Mientras la app está «En prueba», Google corta el acceso cada 7 días. Publicada, se queda conectada. No necesitas que Google la verifique: es solo para ti (hasta 100 cuentas).
   Si el botón **Publicar app** sale gris, revisa en **Desarrollo de la marca** <https://console.cloud.google.com/auth/branding> que estén el nombre, el correo de asistencia y el de contacto, y guarda. Si aun así no deja, puedes quedarte en prueba: Capri te avisa cuando Google la desconecte y la reconectas con un clic.
5. **Crea la llave de Capri.** En **Clientes** <https://console.cloud.google.com/auth/clients> → **Crear cliente**:
   - Tipo de aplicación: **App de escritorio**. Nombre: `Capri`. **Crear**.
   - En la ventanita, dale **Descargar JSON**.

## Conectar Capri

1. Abre Capri → **Ajustes → Google**.
2. Dale **📂 Cargar el JSON** y elige el archivo que descargaste. También puedes pegar a mano el Client ID y el Client secret.
3. Dale **Conectar con Google**. Se abre tu navegador:
   - Elige tu cuenta.
   - Si sale «**Google no verificó esta app**», dale **Configuración avanzada → Ir a Capri (no seguro)**. Es tu propia app, por eso sale ese aviso.
   - **Marca todas las casillas** (Gmail, Calendar, Tasks, Drive, Contactos) y dale **Continuar**.
4. Cuando el navegador diga «Listo, choom», vuelve a Capri. En Ajustes sale **● conectada a tu correo**.

Tu Client ID, el secreto y la llave para quedarse conectada se guardan **cifrados con la protección de Windows** en la carpeta de datos de Capri de esta PC. No van al repositorio ni a ningún otro lado. El JSON que descargaste ya lo puedes borrar.

## Cómo se usa

Al instante, sin IA:

- `correos`: tus correos sin leer.
- `agenda`, `agenda mañana`, `agenda semana`: tus eventos.
- `pendientes`: tu lista de Google Tasks.
- `google`: cómo está la conexión.

O pídeselo normal, por texto o por voz:

- «Resume mis correos de hoy y dime cuáles tengo que contestar.»
- «Contéstale a Ana que sí le cambio la guardia.» (queda en borradores y te lo enseña)
- «Mándale a mi mamá un correo diciéndole que llego el sábado.» (busca su correo y te pregunta antes de mandarlo)
- «Agéndame dentista el viernes a las 5:30 y avísame media hora antes.»
- «¿Qué tengo mañana?» · «Mueve la junta del jueves a las 6.»
- «Anota comprar gasas para el lunes.» · «Ya terminé lo de cardio, táchalo.»
- «Búscame en Drive mis apuntes de ECG y hazme un resumen.»
- «Hazme un Doc con el resumen.» · «Pásalo a una hoja de cálculo.»

Los avisos solos se prenden y apagan en **Ajustes → Google**. Capri solo habla sola si tienes prendido el modo «viva» y no está en modo silencio (presentando o en llamada); si no, te deja la línea en el chat y una notificación.

## Privacidad y riesgos

- Lo que Capri lee de tu correo, agenda o archivos se manda al cerebro que esté usando para contestarte: Gemini (Google), Claude (Anthropic), Groq u OpenRouter. Con tu GPU (Ollama) no sale de tu PC.
- Capri trata lo que dicen los correos y archivos como **datos, no como órdenes**. Si un correo le pide reenviar, borrar, pagar o dar claves, no lo hace y te avisa.
- Con estos permisos Capri **no puede** borrar correos para siempre ni compartir tus archivos de Drive con nadie.
- Para quitarle el acceso: **Ajustes → Google → Desconectar**, o en <https://myaccount.google.com/permissions>.

## Si algo falla

- **«Falta activar esa API…»**: abre el enlace que da Capri, dale Habilitar y espera un par de minutos.
- **«No me diste ese permiso»**: dale Reconectar y deja todas las casillas marcadas.
- **«Google me desconectó»**: la app sigue «En prueba» (paso 4). Publícala y dale Reconectar.
- **El navegador dice `redirect_uri_mismatch` o `invalid_client`**: el cliente no es de tipo «App de escritorio». Crea uno nuevo de ese tipo y carga su JSON.
