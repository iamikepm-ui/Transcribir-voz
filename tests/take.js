// Preciso: pitido tras grabar, cola final, anillo de silencio, reintentar, aprender nombres, 429 → cola
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 400))); if (!c) bad++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block', permissions: ['microphone', 'clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(([lic, dev]) => {
    localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev);
    localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_fake"'); localStorage.setItem('dictado.optAiFix', 'false');
    window.__reqs = []; window.__beeps = 0; window.__stops = 0; window.__gum = 0;
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = (c) => { window.__gum++; return g(c); };
    const MS = MediaStreamTrack.prototype.stop; MediaStreamTrack.prototype.stop = function () { window.__stops++; return MS.call(this); };
    let mode = 'ok'; window.__mode = (m) => { mode = m; };
    const f = window.fetch.bind(window);
    window.fetch = async (u, o) => { if (String(u).includes('api.groq.com')) { const m = o.body.get('model'); window.__reqs.push(m); if (mode === '429') return new Response('{"error":{"message":"rate"}}', { status: 429 }); return new Response(JSON.stringify({ text: mode === 'name' ? 'Dile a Yordi que llego tarde' : 'Hola ' + m }), { status: 200 }); } return f(u, o); };
  }, [K.good, devRaw]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2500);
  await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(1200);
  ok('graba', await p.evaluate(() => !!document.querySelector('.chat.rec')), 0);
  const t0 = Date.now(); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(250);
  ok('al parar a mano espera la cola (aún no ha enviado a los 250 ms)', (await p.evaluate(() => window.__reqs.length)) === 0, 0);
  await p.waitForTimeout(1500);
  let st = await p.evaluate(() => ({ reqs: window.__reqs.slice(), text: document.getElementById('text').value, gum: window.__gum }));
  ok('transcribe con large-v3', st.reqs[0] === 'whisper-large-v3' && /Hola whisper-large-v3/.test(st.text), st);
  // reintentar → modelo turbo, sustituye el texto
  await p.waitForSelector('#snackBtn', { state: 'visible', timeout: 2000 }); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById('snackBtn').click()); await p.waitForTimeout(1500);
  st = await p.evaluate(() => ({ reqs: window.__reqs.slice(), text: document.getElementById('text').value }));
  ok('Reintentar usa turbo y sustituye', st.reqs[1] === 'whisper-large-v3-turbo' && /turbo/.test(st.text) && !/Hola whisper-large-v3 /.test(st.text) && !/large-v3\./.test(st.text.replace('turbo','')), st);
  // micro precalentado: segunda grabación sin nuevo getUserMedia
  await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(800); st = await p.evaluate(() => ({ gum: window.__gum, stops: window.__stops }));
  ok('segunda grabación reutiliza el micro', st.gum === 1, st);
  // anillo de silencio
  const sil = await p.evaluate(() => new Promise((r) => { const i = setInterval(() => { if (document.documentElement.classList.contains('sil')) { clearInterval(i); r(getComputedStyle(document.documentElement).getPropertyValue('--sil')); } }, 100); setTimeout(() => { clearInterval(i); r(null); }, 8000); }));
  ok('anillo de silencio aparece', sil !== null, sil);
  await p.waitForTimeout(12000); st = await p.evaluate(() => ({ rec: !!document.querySelector('.chat.rec'), sil: document.documentElement.classList.contains('sil') }));
  ok('para solo y quita el anillo', !st.rec && !st.sil, st);
  // aprender nombres
  await p.evaluate(() => { window.__mode('name'); document.getElementById('text').value = ''; document.getElementById('text').dispatchEvent(new Event('input')); });
  await p.evaluate(() => localStorage.setItem('dictado.favs', JSON.stringify('Jordi: 611222222')));
  await p.reload(); await p.waitForTimeout(1500);
  ok('sin errores', !errs.length, errs);
  await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK');
})();
