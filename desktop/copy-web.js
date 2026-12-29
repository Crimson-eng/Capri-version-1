// Copia la página de Capri (la misma de GitHub Pages) dentro de la app antes de armar el .exe.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(__dirname, 'web');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of ['index.html', 'tele.html', 'tele.js', 'boveda.html', 'boveda.js', 'desk.js', 'medico.js', 'ingles.js', 'manos.js', 'redaccion.js', 'crimson.js', 'tecnico.js', 'saber.js', 'clinica.js', 'mundo.js', 'expediente.js', 'biblioteca.js', 'rip.js', 'receta.js', 'lectura.js', 'vozlocal.js', 'vozid.js', 'voz.js', 'vozlab.js', 'grabadora.js', 'rvc.js', 'canto.js', 'entrenar', 'cerebro.js', 'aldia.js', 'aprende.js', 'hilos.js', 'asocia.js', 'cerebropy.js', 'hermes.js', 'cuentas.js', 'hud.js', 'relic.js', 'toefl.js', 'sigilo.js', 'interfaz.js', 'registro.js', 'certeza.js', 'adjuntos.js', 'enlace.js', 'azar-motor.js', 'azar.js', 'diseno-motor.js', 'diseno.js', 'diseno3d.js', 'guardian-motor.js', 'guardian.js', 'acompana-motor.js', 'acompana.js', 'relic3d.js', 'holo3d.js', 'vendor', 'manifest.webmanifest', 'assets', 'icons']) {
  fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
}
console.log('página de Capri copiada en', out);
