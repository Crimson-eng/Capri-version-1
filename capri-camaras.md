# Capri 2.34 · más cámaras públicas en MUNDO

## Por qué antes salían tan pocas
- Capri solo buscaba en **Windy Webcams**, a **30 km fijos** y **máximo 12** cámaras.
- En **Aguascalientes, Windy no tiene ninguna cámara registrada** (revisado en windy.com/webcams el 2026-12-10): las más cercanas están en León, Guanajuato, Zacatecas, San Miguel de Allende, Real de Catorce y Ajijic.
- Las cámaras del C5 / municipio de Aguascalientes son de videovigilancia y **no se publican**; OpenStreetMap tampoco registra webcams públicas en el estado.

## Qué cambió
- **Rango elegible** en la vista 📷 Cámaras públicas: 30 km (mi zona), 60 km (la ciudad, por defecto), 100 km (todo el estado), 250 km (la región).
- Hasta **200 cámaras** de Windy por búsqueda (páginas de 50).
- Si en el rango no hay ninguna, Capri muestra **las más cercanas que sí hay** y lo dice honesto en el chat.
- **＋ Agregar una cámara pública**: nombre + enlace (YouTube en vivo, imagen .jpg oficial o página pública) + dónde está. Se guarda en esta computadora, sale con punto rojo en el mapa y Capri la usa igual que las de Windy (👁 Capri le pasa la imagen).
  - Rechaza IPs sueltas, DNS dinámicos (no-ip, ddns, hik-connect…) y enlaces con usuario/contraseña: eso es típico de cámaras expuestas por error, no públicas.
- **🗺 Verlas en el mapa**: ajusta el mapa para ver todas y dibuja el círculo del rango.
- Atajos: **🔴 En vivo en YouTube** (busca transmisiones en vivo de tu ciudad) y **🌐 Mapa de Windy**.
- `<<mundo: camaras | lugar>>` usa el rango elegido.

## Sin cambios
- Sigue sin entrar a cámaras privadas, con contraseña o expuestas (nada tipo Shodan/Insecam).
