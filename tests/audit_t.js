// Pruebas de los arreglos de la auditoría.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const mk = async (loc, favs, reply, init = {}) => {
    const ctx = await b.newContext({ locale: loc, viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, favs, init]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      localStorage.setItem('dictado.groqKey', JSON.stringify('gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV')); localStorage.setItem('dictado.model', JSON.stringify('groq')); localStorage.setItem('dictado.optAiFix', 'false');
      localStorage.setItem('dictado.favs', JSON.stringify(favs)); for (const [k, v] of Object.entries(init)) localStorage.setItem(k, v);
      window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; };
      speechSynthesis.speak = (u) => { setTimeout(() => u.onend && u.onend(), 20); };
    }, [K.good, dev, favs, init]);
    if (reply !== null) await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: typeof reply === 'function' ? reply() : reply }) }));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500); return { ctx, p };
  };
  const dictate = async (p, ms = 1500) => { await p.click('#mic'); await p.waitForTimeout(ms); await p.click('#mic'); await p.waitForTimeout(3000); };

  console.log('1) Números de teléfono');
  const favs = 'Movil: 600 111 222\nFijo: 912 345 678\nPlus: +33 6 12 34 56 78\nDoble: 0044 7700 900123\nPaul: 06 12 34 56 78\nGino: 333 123 4567\nHans: 0170 1234567';
  for (const [loc, who, say, exp] of [['es-ES', 'Movil', 'Hola. Envíaselo a Movil.', '34600111222'], ['es-ES', 'Fijo', 'Hola. Envíaselo a Fijo.', '34912345678'], ['es-ES', 'Plus', 'Hola. Envíaselo a Plus.', '33612345678'],
    ['es-ES', 'Doble', 'Hola. Envíaselo a Doble.', '447700900123'], ['fr-FR', 'Paul', 'Salut. Envoie-le à Paul.', '33612345678'], ['it-IT', 'Gino', 'Ciao. Invialo a Gino.', '393331234567'], ['de-DE', 'Hans', 'Hallo. Schick es an Hans.', '491701234567']]) {
    const { ctx, p } = await mk(loc, favs, say); await dictate(p); await p.waitForTimeout(1200);
    const u = await p.evaluate(() => window.__opened[0] || ''); ok(u.startsWith('https://wa.me/' + exp + '?'), `${loc} ${who} → ${u.split('?')[0]}`); await ctx.close();
  }

  console.log('2) Mantener pulsado con pausas');
  { const { ctx, p } = await mk('es-ES', favs, 'Hola Marta, llego en diez minutos.');
    await p.waitForFunction(() => getComputedStyle(document.getElementById('splash')).visibility === 'hidden');
    const bx = await p.locator('#mic').boundingBox(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down();
    await p.waitForTimeout(11000);   // la voz acaba a los 8 s: con el dedo puesto no debe parar
    { const still = await p.evaluate(() => document.getElementById('mic').classList.contains('rec')); ok(still, 'con el dedo puesto sigue grabando tras 3 s de silencio' + (still ? '' : ' · estado: «' + (await p.evaluate(() => document.getElementById('status').textContent)) + '»')); }
    await p.mouse.up(); await p.waitForTimeout(3000);
    ok(!(await p.evaluate(() => document.getElementById('mic').classList.contains('rec'))) && (await p.inputValue('#text')).includes('Marta'), 'al soltar para y escribe: ' + JSON.stringify(await p.inputValue('#text')));
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close(); }

  console.log('3) Toques muy rápidos');
  { let n = 0; const { ctx, p } = await mk('es-ES', favs, () => (++n === 1 ? 'Uno.' : 'Dos.'));
    await p.click('#mic'); await p.waitForTimeout(40); await p.click('#mic'); await p.waitForTimeout(40); await p.click('#mic'); await p.waitForTimeout(1500); await p.click('#mic'); await p.waitForTimeout(4000);
    if (await p.evaluate(() => document.getElementById('mic').classList.contains('rec'))) { await p.click('#mic'); await p.waitForTimeout(4000); }   // el toque que cae en la cola de 0,4 s se ignora: un toque más y queda libre
    const st = await p.evaluate(() => ({ rec: document.getElementById('mic').classList.contains('rec'), busy: document.getElementById('mic').classList.contains('busy'), text: document.getElementById('text').value }));
    ok(!st.rec && !st.busy, 'el micro queda libre: ' + JSON.stringify(st));
    await p.click('#mic'); await p.waitForTimeout(1500); await p.click('#mic'); await p.waitForTimeout(3500);
    ok(!(await p.evaluate(() => document.getElementById('mic').classList.contains('busy'))), 'y se puede volver a dictar: ' + JSON.stringify(await p.inputValue('#text')));
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close(); }

  console.log('4) Compartir cancelado no cuenta como enviado');
  { const { ctx, p } = await mk('es-ES', favs, 'Otro texto.');
    await p.evaluate(() => { navigator.share = () => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })); });
    await p.evaluate(() => { const x = document.getElementById('text'); x.value = 'Mensaje que no se ha enviado'; x.dispatchEvent(new Event('input')); }); await p.click('#share'); await p.waitForTimeout(300);
    await dictate(p); ok((await p.inputValue('#text')).startsWith('Mensaje que no se ha enviado'), 'sigue el texto: ' + JSON.stringify(await p.inputValue('#text'))); await ctx.close(); }

  console.log('5) La nube no contesta (60 s)');
  { const { ctx, p } = await mk('es-ES', favs, null);
    await ctx.route('https://api.groq.com/**', () => {});   // nunca responde
    await dictate(p); const t0 = Date.now();
    let free = false; for (let i = 0; i < 70; i++) { await p.waitForTimeout(1000); if (!(await p.evaluate(() => document.getElementById('mic').classList.contains('busy')))) { free = true; break; } }
    ok(free, `el micro se libera a los ${Math.round((Date.now() - t0) / 1000)} s · ${await p.textContent('#status')}`); await ctx.close(); }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close();
})();
