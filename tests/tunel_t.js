// Varios mensajes dictados sin cobertura (túnel): al volver la señal salen de uno en uno, cada uno a su persona, sin mezclarse.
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
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 500); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 900); } };
    }, [K.good, K.device.replace(/-/g, ''), answers]);
    let n = 0, bad = o.bad || 0; await ctx.route('https://api.groq.com/**', (r) => bad-- > 0 ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: texts[n++] || '' }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(1200); if (!o.parked) { await p.click('#driveBtn'); await p.waitForTimeout(500); }
    await p.evaluate(() => { window.__on = false; }); const mic = o.parked ? '#mic' : '#mic2';
    for (const _ of texts) { await p.click(mic); await p.waitForTimeout(1500); await p.click(mic); await p.waitForTimeout(2000); }
    const off = await p.evaluate(() => window.__s.splice(0));
    await p.evaluate(() => { window.__on = true; dispatchEvent(new Event('online')); }); await p.waitForTimeout(o.wait || 14000);
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o, v: document.getElementById('text').value.trim() })); await ctx.close();
    return { ...r, off, n, errs, to: r.o.map((u) => (/wa\.me\/(\d*)/.exec(u) || [])[1]).join(), msg: r.o.map((u) => new URL(u).searchParams.get('text')).join('|') };
  };
  const M = 'Dile a Marta que llego tarde.', J = 'Dile a Jordi que cenamos fuera.';
  const cases = [
    ['dos mensajes: cada uno a su persona', [M, J], ['Sí', 'Sí'], {}, (r) => r.to === '34600111222,34611222333' && r.msg === 'Llego tarde.|Cenamos fuera.'],
    ['el primero espera respuesta: el segundo no se mete', [M, J], [], { wait: 6000 }, (r) => !r.o.length && r.v === 'Llego tarde.'],
    ['«no» al primero: el segundo no se junta', [M, J], ['No'], {}, (r) => !r.o.length && !/tarde[\s\S]*fuera/.test(r.v)],
    ['tres seguidos', [M, J, 'Dile a Marta que compre pan.'], ['Sí', 'Sí', 'Sí'], { wait: 24000 }, (r) => r.to === '34600111222,34611222333,34600111222' && r.msg === 'Llego tarde.|Cenamos fuera.|Compra pan.'],
    ['parado, dos personas: no se mezclan', [M, J], [], { parked: true, wait: 9000 }, (r) => !r.o.length && r.v === 'Llego tarde.'],
    ['si el servidor falla al volver, no cambia el orden', [M, J], ['Sí', 'Sí'], { bad: 1, wait: 34000 }, (r) => r.to === '34600111222,34611222333' && r.msg === 'Llego tarde.|Cenamos fuera.'],
    ['parado, un mensaje por partes se sigue juntando', ['Hola, ya he salido.', 'Llego en diez minutos.'], [], { parked: true, wait: 7000 }, (r) => /ya he salido/i.test(r.v) && /diez minutos/.test(r.v)],
  ].filter((c) => !process.env.ONLY || c[0].includes(process.env.ONLY));
  for (const [c, r] of await Promise.all(cases.map(async (c) => [c, await run(c[1], c[2], c[3])]))) ok(c[4](r) && !r.errs.length, c[0] + ' → ' + JSON.stringify([r.to, r.msg, r.v, r.s, r.off, r.n, r.errs]));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
