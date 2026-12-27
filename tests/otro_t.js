// Dictas un mensaje, no lo envías, y dices «Dile a Jordi que…»: es otro mensaje. No se añade al de Marta ni le llega a ella.
const { chromium } = require('playwright'); const fs = require('fs'); const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const run = async (texts, answers, o = {}) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12c'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', 'Marta: 600111222\nJordi: 611222333'); S('optAiFix', false); S('silence', 0); S('optMore', false);
      window.__o = []; window.__s = []; window.__a = 0; window.__on = true; Object.defineProperty(navigator, 'onLine', { get: () => window.__on, configurable: true });
      let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid }); const vis = (h) => { hid = h; document.dispatchEvent(new Event('visibilitychange')); };
      window.open = (u) => { window.__o.push(u); setTimeout(() => vis(true), 150); setTimeout(() => vis(false), 1800); return {}; };
      Object.defineProperty(navigator, 'geolocation', { get: () => ({ watchPosition: () => 1, clearWatch() {}, getCurrentPosition: (g) => setTimeout(() => g({ coords: { latitude: 41.39, longitude: 2.16, speed: 0 } }), 80) }) });
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 500); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 900); } };
    }, [K.good, K.device.replace(/-/g, ''), answers]);
    let n = 0, bad = o.bad || 0; await ctx.route('https://api.groq.com/**', (r) => bad-- > 0 ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: texts[n++] || '' }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(1200); if (!o.parked) { await p.click('#driveBtn'); await p.waitForTimeout(500); }
    const mic = o.parked ? '#mic' : '#mic2', off = [];
    for (const _ of texts) { await p.click(mic); await p.waitForTimeout(2600); await p.click(mic); await p.waitForTimeout(o.gap || 7000); off.push(await p.evaluate(() => [document.getElementById('text').value, document.getElementById('mic2').classList.contains('rec')])); }
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o, v: document.getElementById('text').value.trim(), h: JSON.parse(localStorage.getItem('dictado.hist') || '[]') })); await ctx.close();
    return { ...r, off, n, errs, to: r.o.map((u) => (/wa\.me\/(\d*)/.exec(u) || [])[1]).join(), msg: r.o.map((u) => new URL(u).searchParams.get('text')).join('|') };
  };
  const M = 'Dile a Marta que llego tarde.', J = 'Dile a Jordi que cenamos fuera.';
  const cases = [
    ['«no» a Marta y luego a Jordi', [M, J], ['No', 'Sí'], {}, (r) => r.to === '34611222333' && r.msg === 'Cenamos fuera.' && r.h.some((x) => x.t === 'Llego tarde.' && x.to === 'Marta')],
    ['pregunta para otro', [M, 'Pregúntale a Jordi si viene.'], ['No', 'Sí'], {}, (r) => r.to === '34611222333' && r.msg === '¿Vienes?'],
    ['«Marta, llego tarde»: pregunta por Marta y el texto no cambia', ['Marta, llego tarde.'], ['Sí'], {}, (r) => r.to === '34600111222' && r.msg === 'Marta, llego tarde.' && r.s.some((x) => /a Marta/.test(x))],
    ['parado, igual', [M, J], ['No', 'Sí'], { parked: true }, (r) => r.to === '34611222333' && r.msg === 'Cenamos fuera.'],
    ['uno sin destinatario y luego a Jordi', ['Llego tarde.', J], ['No', 'Sí'], {}, (r) => r.to === '34611222333' && r.msg === 'Cenamos fuera.'],
    ['a la misma persona: se añade', [M, 'Dile a Marta que compre pan.'], ['No', 'Sí'], {}, (r) => r.to === '34600111222' && r.msg === 'Llego tarde. Compra pan.'],
    ['a alguien que no está en contactos', [M, 'Envía un mensaje a Pedro diciendo que cenamos fuera.'], ['No'], {}, (r) => !r.o.length && /cenamos fuera/i.test(r.v) && !/Llego tarde/.test(r.v)],
    ['mi ubicación para Jordi', [M, 'Envía mi ubicación a Jordi.'], ['No', 'Sí'], {}, (r) => r.to === '34611222333' && !/Llego tarde/.test(r.msg)],
    ['una continuación normal se añade', [M, 'Cenamos fuera.'], ['No', 'Sí'], {}, (r) => r.to === '34600111222' && r.msg === 'Llego tarde. Cenamos fuera.'],
    ['nombrar a Jordi no cambia de persona', [M, 'He quedado con Jordi a las nueve.'], ['No', 'Sí'], {}, (r) => r.to === '34600111222' && /^Llego tarde\. He quedado con Jordi/.test(r.msg)],
  ].filter((c) => !process.env.ONLY || c[0].includes(process.env.ONLY));
  for (let i = 0; i < cases.length; i += 5) for (const [c, r] of await Promise.all(cases.slice(i, i + 5).map(async (c) => [c, await run(c[1], c[2], c[3])]))) ok(c[4](r) && !r.errs.length, c[0] + ' → ' + JSON.stringify([r.to, r.msg, r.v, r.s, r.off, r.n, r.errs]));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
