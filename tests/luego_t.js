// «¿Lo envío?» → «Envíalo luego», «Pregúntame en diez minutos»: lo guarda, vuelve a preguntar y nunca envía sin un «sí».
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
    if (o.jump) { await p.evaluate((m) => { const n = Date.now.bind(Date); Date.now = () => n() + m * 60000; }, o.jump); await p.waitForTimeout(8500); }
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o, v: document.getElementById('text').value.trim(), l: JSON.parse(localStorage.getItem('dictado.late') || '[]'), sn: document.body.innerText })); await ctx.close();
    return { ...r, off, n, errs, to: r.o.map((u) => (/wa\.me\/(\d*)/.exec(u) || [])[1]).join(), msg: r.o.map((u) => new URL(u).searchParams.get('text')).join('|') };
  };
  const M = 'Dile a Marta que llego tarde.', J = 'Dile a Jordi que cenamos fuera.';
  const cases = [
    ['luego: a los 10 minutos pregunta otra vez y con «sí» sale', [M], ['Envíalo luego', 'Sí'], { jump: 11 }, (r) => r.to === '34600111222' && r.msg === 'Llego tarde.' && r.s.includes('Vale. Te lo pregunto en 10 minutos.') && r.s.includes('Dejaste este mensaje para luego.') && !r.l.length],
    ['antes de tiempo no pregunta ni envía', [M], ['Pregúntame en veinte minutos', 'Sí'], { jump: 15 }, (r) => !r.o.length && !r.v && r.l.length === 1 && r.s.some((x) => /en 20 minutos/.test(x))],
    ['«mejor más tarde» y luego «no»: no sale', [M], ['Mejor más tarde', 'No'], { jump: 11 }, (r) => !r.o.length && !r.l.length && r.v === 'Llego tarde.'],
    ['a dos personas', ['Dile a Marta y a Jordi que llego tarde.'], ['Envíaselo dentro de media hora', null], { jump: 31 }, (r) => !r.o.length && r.s.some((x) => /en 30 minutos/.test(x)) && r.s.some((x) => /^¿Se lo envío a Marta y Jordi\?$/.test(x))],
    ['si estás con otro mensaje, espera', [M, J], ['Luego', null], { jump: 11 }, (r) => !r.o.length && r.v === 'Cenamos fuera.' && r.l.length === 1],
    ['parado: avisa sin hablar', [M], ['Luego'], { parked: true, jump: 11 }, (r) => !r.o.length && !r.v && r.l.length === 1 && /Dejaste un mensaje/.test(r.sn)],
    ['«no, en diez minutos» corrige la hora, no lo aplaza', ['Dile a Marta que llego en cinco minutos.'], ['No, en diez minutos', 'No'], {}, (r) => !r.o.length && !r.l.length && !r.s.some((x) => /Te lo pregunto/.test(x))],
    ['«por supuesto que no»', [M], ['Por supuesto que no'], {}, (r) => !r.o.length && r.s.includes('Vale, no lo envío.')],
  ].filter((c) => !process.env.ONLY || c[0].includes(process.env.ONLY));
  for (let i = 0; i < cases.length; i += 5) for (const [c, r] of await Promise.all(cases.slice(i, i + 5).map(async (c) => [c, await run(c[1], c[2], c[3])]))) ok(c[4](r) && !r.errs.length, c[0] + ' → ' + JSON.stringify([r.to, r.msg, r.v, r.s, r.off, r.n, r.errs]));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
