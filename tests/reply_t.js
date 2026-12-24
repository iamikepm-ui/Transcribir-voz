const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const wav = fs.readFileSync('voice/ca1.wav').toString('base64');
  async function run(label, reply, drive, body) {
    const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 }, permissions: ['microphone'] });
    await ctx.addInitScript(([lic, dev, drive]) => { if (!localStorage.getItem('x')) { localStorage.setItem('x', '1'); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_x"'); localStorage.setItem('dictado.optAiFix', 'false'); }
      if (drive) document.addEventListener('DOMContentLoaded', () => setTimeout(() => document.body.classList.add('driving'), 300)); window.__sp = []; window.__srs = []; speechSynthesis.speak = (u) => { window.__sp.push(u.text); setTimeout(() => u.onend && u.onend(), 20); };
      class FakeSR { constructor() { window.__srs.push(this); } start() { this.started = true; } stop() { this.onend && this.onend(); } abort() { this.aborted = true; } } window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR; }, [K.good, devRaw, drive]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: reply }) }));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2500); await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await p.reload(); await p.waitForTimeout(1800);
    await p.evaluate(async (b64) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const fd = new FormData(); fd.append('audio', new File([bin], 'a.opus', { type: 'audio/wav' })); await fetch('./share-target', { method: 'POST', body: fd, redirect: 'manual' }); }, wav);
    await p.goto('http://127.0.0.1:8770/?shared=1'); await p.waitForTimeout(3800);
    return { b, p };
  }
  // 1. no conducción, mismo idioma → te lo lee y pregunta con botones
  let { b, p } = await run('es', 'Hola, ¿vienes a cenar esta noche con nosotros?', false);
  let st = await p.evaluate(() => ({ sp: window.__sp.slice(), bar: !document.getElementById('askBar').hidden, btns: [...document.querySelectorAll('#askBtns button')].map((x) => x.textContent), text: document.getElementById('text').value }));
  ok('mismo idioma → lo lee y pregunta: Responder · Otra vez · No', st.sp.some((x) => /cenar/.test(x)) && st.bar && /Responder/.test(st.btns.join()) && /Otra vez/.test(st.btns.join()), st);
  await p.click('#askBtns button:has-text("Otra vez")'); await p.waitForTimeout(800);
  st = await p.evaluate(() => ({ n: window.__sp.filter((x) => /cenar/.test(x)).length, bar: !document.getElementById('askBar').hidden }));
  ok('«Otra vez» lo vuelve a leer y vuelve a preguntar', st.n === 2 && st.bar, st);
  await p.click('#askBtns button.yes'); await p.waitForTimeout(800);
  st = await p.evaluate(() => ({ text: document.getElementById('text').value, rec: !!document.querySelector('.chat.rec') }));
  ok('Responder limpia la burbuja y empieza a grabar', st.text === '' && st.rec, st); ok('sin errores', !p.errs.length, p.errs); await b.close();
  // 2. idioma distinto → snack Traducir
  ({ b, p } = await run('en', 'Hello, how are you? I will arrive at the station around six tonight.', false));
  st = await p.evaluate(() => ({ btn: document.getElementById('snackBtn').textContent, shown: document.getElementById('snack').classList.contains('show') }));
  ok('otro idioma → «Traducir»', st.shown && /Traducir|Translate/i.test(st.btn), st); await b.close();
  // 3. conducción: lo lee y pregunta; «sí» → graba
  ({ b, p } = await run('drive', 'Hola, ¿vienes a cenar esta noche con nosotros?', true));
  st = await p.evaluate(() => ({ sp: window.__sp.slice(), asking: document.getElementById('drive').classList.contains('asking'), srs: window.__srs.length, text: document.getElementById('text').value }));
  ok('conducción: lee el audio y pregunta si respondes', st.sp.some((x) => /cenar/.test(x)) && st.sp.some((x) => /respond/i.test(x)) && st.asking, st);
  await p.evaluate(() => { const sr = window.__srs.at(-1); const res = [{ transcript: 'sí' }]; res.isFinal = true; sr.onresult({ results: [res] }); sr.onend && sr.onend(); }); await p.waitForTimeout(800);
  st = await p.evaluate(() => ({ text: document.getElementById('text').value, rec: !!document.querySelector('.rec') }));
  ok('«sí» → bubble vacía y grabando', st.text === '' && st.rec, st); ok('sin errores', !p.errs.length, p.errs); await b.close();
  ({ b, p } = await run('drive-frase', 'Hola, ¿vienes a cenar esta noche con nosotros?', true));
  await p.evaluate(() => { const sr = window.__srs.at(-1); const res = [{ transcript: 'no llego hasta las ocho' }]; res.isFinal = true; sr.onresult({ results: [res] }); sr.onend && sr.onend(); }); await p.waitForTimeout(800);
  st = await p.evaluate(() => ({ text: document.getElementById('text').value })); ok('«No llego hasta las ocho» es la respuesta, no un «no»', /llego hasta las ocho/i.test(st.text), st); await b.close();
  ({ b, p } = await run('drive-no', 'Hola, ¿vienes a cenar esta noche con nosotros?', true));
  await p.evaluate(() => { const sr = window.__srs.at(-1); const res = [{ transcript: 'no' }]; res.isFinal = true; sr.onresult({ results: [res] }); sr.onend && sr.onend(); }); await p.waitForTimeout(600);
  st = await p.evaluate(() => ({ text: document.getElementById('text').value, rec: !!document.querySelector('.rec') }));
  ok('«no» → deja el audio escrito y no graba', /cenar/.test(st.text) && !st.rec, st); await b.close();
  // 3b. respuestas rápidas en la pregunta, y el aviso «Te escucho…»
  ({ b, p } = await run('qr', 'Hola, ¿vienes a cenar esta noche con nosotros?', true));
  st = await p.evaluate(() => ({ qr: [...document.querySelectorAll('#askBtns button.qr')].map((x) => x.textContent), listen: document.getElementById('askBar').classList.contains('listen'), l: getComputedStyle(document.getElementById('askQ'), '::after').content }));
  ok('ofrece dos respuestas rápidas y muestra «Te escucho…»', st.qr.length === 2 && st.listen && /escucho/.test(st.l), st);
  await p.click('#askBtns button.qr >> nth=0'); await p.waitForTimeout(900);
  st = await p.evaluate(() => ({ text: document.getElementById('text').value, asking: document.getElementById('drive').classList.contains('asking'), q: document.getElementById('askQ').textContent }));
  ok('un toque en la respuesta rápida la escribe y pregunta si la envía', /^Estoy conduciendo, te llamo en cuanto pueda\.\s*$/.test(st.text) && st.asking && /env/i.test(st.q), st);
  ok('sin errores', !p.errs.length, p.errs); await b.close();
  // 4. respuesta directa: «dile que…» o la respuesta sin más, sin pasar por «sí»
  for (const [said, want] of [['Dile que llego en diez minutos', 'Llego en diez minutos.'], ['vale nos vemos a las nueve', 'Vale, nos vemos a las nueve.']]) {
    ({ b, p } = await run('direct', 'Hola, ¿vienes a cenar esta noche con nosotros?', true));
    await p.evaluate((t) => { const sr = window.__srs.at(-1); const res = [{ transcript: t }]; res.isFinal = true; sr.onresult({ results: [res] }); sr.onend && sr.onend(); }, said); await p.waitForTimeout(900);
    st = await p.evaluate(() => ({ text: document.getElementById('text').value, rec: !!document.querySelector('.chat.rec'), sp: window.__sp.slice(-2), asking: document.getElementById('drive').classList.contains('asking'), hist: localStorage.getItem('dictado.hist') || '' }));
    ok(`«${said}» → respuesta escrita al momento y pregunta si la envía`, st.text.replace(/\s+$/, '') === want.replace(/,/, st.text.includes(',') ? ',' : '') .replace(/\s+$/, '') && !st.rec && st.asking && /cenar/.test(st.hist), st);
    ok('sin errores', !p.errs.length, p.errs); await b.close();
  }
  console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();
