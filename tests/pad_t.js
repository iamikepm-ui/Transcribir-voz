const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 }, serviceWorkers: 'block', permissions: ['microphone'] });
  await ctx.addInitScript(([lic, dev]) => { localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_x"'); localStorage.setItem('dictado.optAiFix', 'false'); localStorage.setItem('dictado.silence', '0'); localStorage.setItem('dictado.favs', '"Marta: 600111222"'); localStorage.setItem('dictado.vocab', '"Vilafranca"'); }, [K.good, devRaw]);
  let req = null, say = 'Hola amor, llego tarde.'; await ctx.route('https://api.groq.com/**', (r) => { req = r.request().postDataBuffer(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: say }) }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2400);
  const go = async () => { await p.evaluate(() => { const t = document.getElementById('text'); t.value = ''; t.dispatchEvent(new Event('input')); document.getElementById('mic').click(); }); await p.waitForTimeout(3000); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(2500); };
  await go();
  const txt = req.toString('latin1'); const pr = /name="prompt"\r\n\r\n([\s\S]*?)\r\n--/.exec(txt);
  ok('el prompt lleva la frase de ejemplo, tus palabras y tus contactos', pr && /Hola, amor\. ¿Qué tal\?/.test(Buffer.from(pr[1], 'latin1').toString('utf8')) && /Vilafranca/.test(pr[1]) && /Marta/.test(pr[1]), pr && Buffer.from(pr[1], 'latin1').toString('utf8'));
  const i = req.indexOf('RIFF'); const dsz = req.readUInt32LE(i + 40), sr = req.readUInt32LE(i + 24); const first = []; for (let k = 0; k < 8000; k++) first.push(Math.abs(req.readInt16LE(i + 44 + k * 2)));
  ok('el WAV empieza con 0,5 s de silencio', Math.max(...first) <= 3 && sr === 16000, { max: Math.max(...first), sr });
  const last = []; for (let k = 0; k < 4800; k++) last.push(Math.abs(req.readInt16LE(i + 44 + dsz - 2 - k * 2))); ok('y acaba con 0,3 s de silencio', Math.max(...last) <= 3, Math.max(...last));
  const mid = []; for (let k = 8000; k < dsz / 2 - 4800; k += 7) mid.push(Math.abs(req.readInt16LE(i + 44 + k * 2))); ok('el audio real queda en medio (hay voz)', Math.max(...mid) > 2000, Math.max(...mid));
  ok('el texto «Hola amor» llega entero', /Hola amor/.test(await p.inputValue('#text')), await p.inputValue('#text'));
  // si Whisper devuelve el ejemplo con un audio sin voz, se descarta
  say = 'Hola, amor. ¿Qué tal? Te escribo desde el coche.'; await ctx.setOffline(false);
  await p.evaluate(() => { const t = document.getElementById('text'); t.value = ''; t.dispatchEvent(new Event('input')); });
  // sigues un mensaje: Whisper recibe su final como contexto (para mantener el hilo)
  const prev = 'Mañana paso a recoger el coche al taller sobre las diez.'; req = null; say = 'Y luego te llamo.';
  await p.evaluate((v) => { const t = document.getElementById('text'); t.value = v; t.dispatchEvent(new Event('input')); t.focus(); t.setSelectionRange(v.length, v.length); t.blur(); document.getElementById('mic').click(); }, prev); await p.waitForTimeout(3000); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(3000);
  const pr2 = /name="prompt"\r\n\r\n([\s\S]*?)\r\n--/.exec(req ? req.toString('latin1') : ''); const pr2t = pr2 ? Buffer.from(pr2[1], 'latin1').toString('utf8') : '';
  ok('el prompt acaba con el final del mensaje que sigues', pr2t.endsWith(prev) && pr2t.length <= 600, [pr2t, await p.textContent('#status')]);
  ok('lo nuevo se añade detrás', /taller sobre las diez\.\s*Y luego te llamo/.test(await p.inputValue('#text')), await p.inputValue('#text'));
  ok('sin errores', !errs.length, errs); await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();
