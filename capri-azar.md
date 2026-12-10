# Capri 2.35 · AZAR: experta en probabilidades

Capri no adivina qué carta sale ni qué número cae: eso es azar de verdad y nadie lo puede predecir. Lo que sí hace, sin IA, exacto y al instante, es decirte **qué tan probable es cada cosa**, **si una apuesta vale la pena** y **cuál es la mejor jugada**.

## Dónde está
- Pestaña **AZAR** (arriba, junto a BIBLIOTECA). Si ya habías elegido tus pestañas en Ajustes → Interfaz, búscala en **MÁS ▾** o en **TODO (Ctrl+K)** y márcala.
- En el chat: escribe normal («momio -150 al 65%») o con `azar:` delante para forzarlo. `azar` solo abre la pestaña.

## Qué sabe
| Sección | Para qué | Ejemplo en el chat |
|---|---|---|
| Apuestas | Momios americanos (Draftea), decimales o fraccionarios → probabilidad, cuánto cobras, margen de la casa, valor esperado con TU probabilidad, Kelly, parlays | `momio -150 al 65%` · `momios +110 +240 +250` · `parlay -110 -110 -110` |
| Fútbol | Modelo de Poisson con goles esperados; compara con los momios | `futbol 1.6 vs 1.1` |
| Mi presupuesto | Límite al mes y registro de apuestas; Capri avisa al 80% y al 100% | (en la pestaña) |
| Blackjack | Estrategia básica (4–8 mazos, S17, DAS) + tabla completa | `blackjack 10 6 vs 10` · `bj suave 18 vs 9` |
| Póker | Equidad contra 1–9 rivales (simulación), outs, pot odds | `poker AsKh contra 2` · `poker outs 9` |
| Casino | Ventaja de la casa de cada juego y cuánto pierdes a la larga; Melate | `probabilidad de ganar el melate` |
| Mis juegos | Apex (reliquia 0.045% y seguro a los 500 sobres), Project Zomboid (rasguño 7%, laceración 25%, mordida 100%), Among Us, Palworld (capturas), Don't Starve Together, Fortnite | `apex 200 sobres` · `zomboid 2 rasguños` · `among us 10 jugadores 2 impostores` |
| Card-Jitsu | Qué te falta para ganar, qué le falta al rival y con qué elemento cortarlo | `card-jitsu yo: fuego rojo, fuego azul \| él: agua verde, nieve amarillo` |
| Gacha y pity | Genshin, Star Rail, ZZZ, Wuthering Waves, Apex; pity actual, garantía, copias; reglas editables | `genshin 60 tiros pity 20` · `hsr 160 tiros 2 copias` |
| Drops y loot | Cuántos intentos para 50/90/99%, «¿qué tan mala suerte tengo?» | `drop 1% en 200 intentos` · `llevo 300 intentos con 0.5% y no me sale` |
| Dados | NdS+mod, ventaja/desventaja, críticos | `3d6 15 o más` · `d20 ventaja 15` |
| Mazos TCG | Probabilidad de robar tu carta por turno (Pokémon, Pocket, Yu-Gi-Oh, Magic, Hearthstone, Lorcana, One Piece, Marvel Snap, Clash Royale) | `pokemon mazo 60 con 4 copias turno 3` |

Si escribes «ya toca rojo», «predice el siguiente número», Capri explica por qué no se puede (falacia del apostador).

## Lo que no hace (a propósito)
- No lee la memoria de juegos, no automatiza nada en juegos en línea, no hace trampas.
- No cuenta cartas en casinos en línea (barajan cada mano, no sirve).
- Las curvas de pity blando son de la comunidad (los juegos no publican la exacta). Se pueden corregir en la pestaña.

## Archivos
- `azar-motor.js`: solo matemáticas, sin pantalla (se prueba en Node).
- `azar.js`: pestaña AZAR y respuestas en el chat («CAPRI · AZAR»). Guarda en `localStorage capri_azar`.
- `hud.js`, `interfaz.js`, `index.html`, `sw.js`, `desktop/copy-web.js`: registrar la pestaña y los archivos.

Si apostar deja de ser divertido: Línea de la Vida 800 911 2000 (México, gratis, 24 h).
