# Capri 2.36 · Libertad: manos completas con Hermes

Capri sigue siendo la cara, la voz y la mente. Ahora tiene **manos de verdad** con [Hermes Agent](https://github.com/NousResearch/hermes-agent) (licencia MIT): terminal, archivos, navegador, instalar programas, programar tareas y habilidades que aprende sola. Si Hermes no está instalado, Capri funciona igual que siempre.

## Los tres niveles

| Nivel | Dónde | Qué hace sola | Cuándo te pregunta |
|---|---|---|---|
| 1. Su mundo | Tu máquina de laboratorio Linux, por SSH | Todo | Nunca |
| 2. Tu PC | Windows, tu usuario | Abrir apps, escribir, buscar, ordenar, instalar, navegar | Según la perilla |
| 3. Lo irreversible | Tu PC | Nada sin ti | Siempre: borrar, mandar algo a otras personas, pagar |

**Ajustes → Libertad → Perilla:**

- **Con correa:** te pregunta cada comando que se vea peligroso.
- **Equilibrada (recomendada):** un segundo cerebro revisa lo raro; borrar, enviar o pagar siempre te pregunta.
- **Libre:** hace casi todo sola; solo borrar, enviar o pagar te pregunta.

En los tres niveles Hermes **no puede** tocar la bóveda, el expediente, la carpeta de datos de Capri (ni sus llaves), formatear discos ni apagar el antivirus o el firewall. Esas reglas van antes que cualquier permiso.

## Cómo se instala (una vez)

1. Abre **PowerShell** (no hace falta administrador) y pega:
   `iex (irm https://hermes-agent.nousresearch.com/install.ps1)`
   Instala Python 3.14, Node y Hermes en `%LOCALAPPDATA%\hermes`. Tarda unos minutos.
2. Si el antivirus pone en cuarentena **uv.exe**, es un falso positivo conocido. Excluye la carpeta `%LOCALAPPDATA%\hermes\bin`.
3. Abre Capri (con la carpeta `capri-cerebro` junto a `Capri.exe`) → **Ajustes → Libertad**.
4. Elige el **cerebro de las manos**. Recomendado: **Gemini** (ya tienes la key) o **Claude**. Tu GTX 1650 es muy chica para manejar herramientas sin equivocarse.
5. Si sale «Mis manos aún no tienen tu key», dale **Pasarle mis keys** (se quedan solo en tu PC).
6. Marca **Manos con Hermes en esta PC** y espera a que diga **● vivas**. Prueba con **▶ Probar mis manos**.

Capri le arma a Hermes su propia casa en `capri-cerebro/datos/hermes`, separada de cualquier otro uso que le des a Hermes.

## Su mundo en tu máquina de laboratorio

1. En **Ajustes → Libertad → Su mundo**, pon la IP, el usuario (recomendado: uno nuevo, por ejemplo `capri`) y el puerto SSH.
2. Copia el comando que aparece y córrelo **en la máquina de laboratorio**, con ese usuario. Deja entrar a Capri con su propia llave, sin contraseña.
3. Marca **Mi mundo libre…** y dale **▶ Probar mi mundo**.

Ahí Hermes corre los comandos por SSH y nunca pide permiso. Sus llaves se quedan en tu PC; en el laboratorio solo corren los comandos.

## Cómo se usa

- Platica normal. Cuando le pidas **hacer** algo de varios pasos, ella decide usar sus manos.
- `hazlo: <tarea>` lo manda directo a sus manos en tu PC.
- `lab: <tarea>` lo manda a su mundo.
- `manos` dice cómo están; `manos parar` detiene lo que esté haciendo.
- Mientras trabaja ves cada herramienta que usa. Si algo necesita tu permiso, sale **Permitir / No** en el chat (o una ventanita en modo escritorio).

## Riesgos que quedan

- Lo que lee en webs, PDFs o correos lo trata como datos, y Hermes trae su propio filtro de instrucciones escondidas. Aun así, en **Libre** revisa lo que te pide permitir.
- Las keys de las manos viven en `capri-cerebro/datos/hermes/.env` (sin cifrar, como las de Hermes normal). Hermes tiene bloqueado leer esa carpeta.
- Si usas Gemini o Claude, lo que hacen las manos viaja a Google o Anthropic, igual que la plática.
