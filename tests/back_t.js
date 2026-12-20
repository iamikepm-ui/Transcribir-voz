// Botón «atrás» de Android y tecla Escape: cierran el panel abierto o salen del modo conducción, sin cerrar la app.
// Y al callar la voz (salir de conducción), lo que tenía pendiente (abrir el micro) ya no se hace.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
  await ctx.addInitScript(([l, d]) => {
    localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
    window.__said = []; speechSynthesis.speak = (u) => { window.__said.push(u); };   // la voz no termina sola: se cancela
  }, [K.good, dev]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500);
  const isOpen = (id) => p.evaluate((id) => document.getElementById(id).classList.contains('open'), id);
  const url0 = p.url();

  console.log('1) Ajustes: «atrás» lo cierra y la app sigue abierta');
  await p.click('#setBtn'); await p.waitForTimeout(400);
  ok(await isOpen('sheetRoot'), 'Ajustes abiertos');
  ok(await p.evaluate(() => document.querySelector('#sheetRoot .sheet').getAttribute('aria-modal') === 'true'), 'el panel se anuncia como ventana (aria-modal)');
  ok(await p.evaluate(() => document.querySelector('#sheetRoot .sheet').contains(document.activeElement)), 'el foco pasa al panel');
  await p.goBack(); await p.waitForTimeout(400);
  ok(!(await isOpen('sheetRoot')), 'Ajustes cerrados con «atrás»');
  ok(p.url() === url0, 'sigue en la app');

  console.log('2) Cerrar con la ✕ no deja un «atrás» de sobra');
  await p.click('#histBtn'); await p.waitForTimeout(400); ok(await isOpen('histRoot'), 'historial abierto');
  await p.click('#histClose'); await p.waitForTimeout(400); ok(!(await isOpen('histRoot')), 'historial cerrado con la ✕');
  ok(await p.evaluate(() => !(history.state && history.state.pz)), 'sin entrada de más en el historial');

  console.log('3) Escape');
  await p.click('#setBtn'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok(!(await isOpen('sheetRoot')), 'Escape cierra Ajustes');

  console.log('4) Modo conducción: «atrás» sale y no se abre el micro después');
  await p.click('#driveBtn'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.body.classList.contains('driving')), 'en modo conducción');
  await p.goBack(); await p.waitForTimeout(3500);
  ok(await p.evaluate(() => !document.body.classList.contains('driving')), '«atrás» sale del modo conducción');
  ok(p.url() === url0, 'sigue en la app');
  ok(await p.evaluate(() => !document.getElementById('mic').classList.contains('rec')), 'el micro no se ha abierto solo');

  if (errs.length) ok(false, 'errores: ' + errs.join(' | '));
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
