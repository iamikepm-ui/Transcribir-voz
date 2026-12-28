// Frases normales que no son órdenes: «Para Marta, llego tarde», «Llama a Jordi mañana temprano»… y las órdenes de verdad siguen valiendo.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
  await ctx.addInitScript(([l, d]) => {
    localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12c"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
    localStorage.setItem('dictado.groqKey', JSON.stringify('gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV')); localStorage.setItem('dictado.model', JSON.stringify('groq')); localStorage.setItem('dictado.optAiFix', 'false');
    localStorage.setItem('dictado.favs', JSON.stringify('Marta: 600 111 222\nJordi: 600 333 444'));
    window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; };
    speechSynthesis.speak = (u) => { setTimeout(() => u.onend && u.onend(), 20); };
  }, [K.good, dev]);
  let reply = ''; await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: reply }) }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500);
  const cls = (c) => p.waitForFunction((c) => { const m = document.getElementById('mic').classList; return c === 'rec' ? m.contains('rec') : !m.contains('rec') && !m.contains('busy'); }, c, { timeout: 20000 });
  // tras «Para Marta» la app se pone a escuchar sola: se para antes de dictar otra cosa, si no las pulsaciones se cruzan
  const idle = async () => { for (let i = 0; i < 5; i++) { await p.waitForTimeout(1300); await p.waitForFunction(() => !document.getElementById('mic').classList.contains('busy'), null, { timeout: 20000 }); if (!await p.evaluate(() => document.getElementById('mic').classList.contains('rec'))) return; reply = ''; await p.evaluate(() => document.getElementById('mic').click()); await cls('free'); } };
  const say = async (txt) => {
    await idle();
    await p.evaluate(() => { const x = document.getElementById('text'); x.value = ''; x.dispatchEvent(new Event('input')); document.getElementById('outRoot').classList.remove('open'); const c = document.getElementById('toClear'); if (c.offsetParent) c.click(); });
    reply = txt; // la grabación simulada tiene un tramo en silencio: si cae ahí, la app dice que no ha oído nada y se repite la frase
    for (let i = 0; i < 4; i++) { await p.evaluate(() => document.getElementById('mic').click()); await cls('rec'); await p.waitForTimeout(1500); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(1200); await cls('free'); if (!/No se ha oído/.test(await p.evaluate(() => document.getElementById('status').textContent))) break; await p.waitForTimeout(700); }
    await p.waitForTimeout(3300);
    return p.evaluate(() => ({ text: document.getElementById('text').value, to: document.getElementById('toChip').hidden ? '' : document.getElementById('toName').textContent, out: document.getElementById('outRoot').classList.contains('open') ? document.getElementById('outGo').getAttribute('href') : '' }));
  };
  let r = await say('Para Marta, llego tarde.');
  ok(/llego tarde/i.test(r.text), '«Para Marta, llego tarde»: el mensaje no se pierde → ' + JSON.stringify(r));
  r = await say('A Jordi le gusta el fútbol.');
  ok(/le gusta el fútbol/i.test(r.text), '«A Jordi le gusta el fútbol» se escribe → ' + JSON.stringify(r));
  r = await say('Llama a Jordi mañana temprano.');
  ok(/mañana temprano/i.test(r.text) && !/^tel:/.test(r.out), '«Llama a Jordi mañana temprano» se escribe y no llama → ' + JSON.stringify(r));
  r = await say('Para Marta.');
  ok(/Marta/.test(r.to) && !r.text.trim(), '«Para Marta» sigue eligiendo destinatario → ' + JSON.stringify(r));
  r = await say('Llama a Jordi.');
  if (!r.out) { await p.waitForFunction(() => document.getElementById('outRoot').classList.contains('open'), null, { timeout: 8000 }).catch(() => {}); r.out = await p.evaluate(() => document.getElementById('outGo').getAttribute('href')); }   // anuncia, lo intenta y a los 3,5 s ofrece el botón
  ok(/^tel:\+?34600333444/.test(r.out), '«Llama a Jordi» sigue llamando → ' + JSON.stringify(r));
  r = await say('Revisa el presupuesto. Envíalo.');
  const op1 = await p.evaluate(() => window.__opened.length);
  ok(/Envíalo/i.test(r.text) && !r.out, '«Revisa el presupuesto. Envíalo.» se escribe entero, no se envía → ' + JSON.stringify(r));
  r = await say('Para Marta, llego en diez minutos. Enviar.');
  await p.waitForTimeout(2500);
  const op2 = await p.evaluate(() => window.__opened.length), o2 = await p.evaluate(() => document.getElementById('outRoot').classList.contains('open'));
  ok(!/Enviar/i.test(r.text) && (op2 > op1 || o2 || r.out), '«… Enviar.» a secas sigue siendo la orden de enviar → ' + JSON.stringify([r, op1, op2, o2]));
  if (errs.length) ok(false, 'errores: ' + errs.join(' | '));
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
