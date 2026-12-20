const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, '');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
  await ctx.addInitScript(([l, d]) => {
    localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
    localStorage.setItem('dictado.groqKey', JSON.stringify('gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV')); localStorage.setItem('dictado.model', JSON.stringify('groq')); localStorage.setItem('dictado.optAiFix', 'false');
    localStorage.setItem('dictado.favs', JSON.stringify('Marta: 600 111 222'));
    window.__on = !sessionStorage.getItem('off'); Object.defineProperty(navigator, 'onLine', { get: () => window.__on, configurable: true });
    window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; };   // «abre» pero la página sigue visible (como si el navegador lo bloqueara)
    speechSynthesis.speak = (u) => { setTimeout(() => u.onend && u.onend(), 20); };
  }, [K.good, dev]);
  let n = 0, reply = () => (++n === 1 ? 'Primer mensaje.' : 'Segundo mensaje.');
  await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: reply() }) }));
  const dictate = async (p) => { await p.click('#mic'); await p.waitForTimeout(1500); await p.click('#mic'); await p.waitForTimeout(2500); };

  console.log('1) Sin cobertura y Android cierra la app');
  let p = await ctx.newPage(); await p.goto('http://127.0.0.1:8770/'); await p.evaluate(() => sessionStorage.setItem('off', '1')); await p.reload(); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => navigator.onLine === false), 'sin cobertura');
  await dictate(p); await dictate(p);
  ok(n === 0 && (await p.textContent('#status')).includes('Sin cobertura'), 'dos mensajes guardados');
  const stored = await p.evaluate(() => new Promise((ok) => { const rq = indexedDB.open('perezapp', 1); rq.onsuccess = () => { const g = rq.result.transaction('audio').objectStore('audio').getAll(); g.onsuccess = () => ok(g.result.length); }; }));
  ok(stored === 2, 'guardados en el móvil: ' + stored);
  await p.close();   // Android cierra la app
  p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:8770/'); await p.evaluate(() => sessionStorage.removeItem('off')); await p.reload(); await p.waitForTimeout(9000);
  const v = await p.inputValue('#text');
  ok(n === 2 && v.includes('Primer mensaje') && v.includes('Segundo mensaje'), 'al abrir con cobertura escribe los dos: ' + JSON.stringify(v));
  const left = await p.evaluate(() => new Promise((ok) => { const rq = indexedDB.open('perezapp', 1); rq.onsuccess = () => { const g = rq.result.transaction('audio').objectStore('audio').getAll(); g.onsuccess = () => ok(g.result.length); }; }));
  ok(left === 0, 'y los borra del móvil: quedan ' + left);

  console.log('2) Enviar con la voz y el navegador no abre WhatsApp');
  await p.evaluate(() => { const x = document.getElementById('text'); x.value = ''; x.dispatchEvent(new Event('input')); });
  reply = () => 'Llego en diez minutos. Envíaselo a Marta.';
  await dictate(p); await p.waitForTimeout(2800);
  const o = await p.evaluate(() => ({ open: document.getElementById('outRoot').classList.contains('open'), label: document.getElementById('outGo').textContent, href: document.getElementById('outGo').href }));
  ok(o.open && o.href.startsWith('https://wa.me/34600111222?text=Llego'), 'botón: ' + o.label + ' → ' + o.href.slice(0, 40));
  await p.screenshot({ path: 'two-boton.png' });
  await p.click('#outClose'); await p.waitForTimeout(400);
  console.log('3) Si WhatsApp sí se abre, no sale el botón');
  await p.evaluate(() => { const x = document.getElementById('text'); x.value = ''; x.dispatchEvent(new Event('input')); window.open = (u) => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); return {}; }; });
  await dictate(p); await p.waitForTimeout(2800);
  ok(!(await p.evaluate(() => document.getElementById('outRoot').classList.contains('open'))), 'sin botón');
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); });
  console.log('4) «Llama a Marta» bloqueado');
  await p.evaluate(() => { const x = document.getElementById('text'); x.value = ''; x.dispatchEvent(new Event('input')); });
  reply = () => 'Llama a Marta.'; await dictate(p); await p.waitForTimeout(3500);
  const c = await p.evaluate(() => ({ open: document.getElementById('outRoot').classList.contains('open'), label: document.getElementById('outGo').textContent, href: document.getElementById('outGo').getAttribute('href') }));
  ok(c.open && c.href === 'tel:+34600111222', 'botón: ' + c.label + ' → ' + c.href);
  ok(!errs.length, 'sin errores ' + errs.join(' | '));
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close();
})();
