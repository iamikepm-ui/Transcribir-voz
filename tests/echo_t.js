const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/silencio.wav'] });
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 }, serviceWorkers: 'block', permissions: ['microphone'] });
  await ctx.addInitScript(([lic, dev]) => { localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_x"'); localStorage.setItem('dictado.optAiFix', 'false'); localStorage.setItem('dictado.silence', '0'); localStorage.setItem('dictado.favs', '"Marta: 600111222"'); localStorage.setItem('dictado.vocab', '"Vilafranca"'); }, [K.good, devRaw]);
  let req = null, say = 'Hola, amor. ¿Qué tal? Te escribo desde el coche.'; await ctx.route('https://api.groq.com/**', (r) => { req = r.request().postDataBuffer(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: say }) }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2400);
  const go = async () => { await p.evaluate(() => { const t = document.getElementById('text'); t.value = ''; t.dispatchEvent(new Event('input')); document.getElementById('mic').click(); }); await p.waitForTimeout(3000); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(2500); };
  await go();
  ok('audio sin voz: el ejemplo del prompt no se cuela en el mensaje', (await p.inputValue('#text')) === '', await p.inputValue('#text'));
  ok('sin errores', !errs.length, errs); await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();

