// «Envía mi ubicación a Marta», «Dile a Marta cuánto me falta», «… y mándale mi ubicación»: todo por voz, y siempre pregunta antes de enviar.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const LINK = '📍 Estoy aquí: https://maps.google.com/?q=41.39000,2.16000', M = '34600111222', J = '34611222333';
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const run = async (said, answers, o = {}) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers, o]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', 'Marta: 600111222\nJordi: 611222333'); S('optAiFix', false); S('silence', 0); S('optMore', false); if (o.places) S('places', o.places);
      window.__o = []; window.__s = []; window.__a = 0; window.__g = 0; window.open = (u) => { window.__o.push(u); return {}; };
      const pos = { coords: { latitude: 41.39, longitude: 2.16, speed: 0 } };
      Object.defineProperty(navigator, 'geolocation', { get: () => ({ watchPosition: () => 1, clearWatch() {}, getCurrentPosition: (g, f, op) => { window.__g++; if (o.deny) return setTimeout(() => f({ code: 1 }), 50); if (o.tunnel && op.enableHighAccuracy) return setTimeout(() => f({ code: 3 }), 50); setTimeout(() => g(pos), o.slow || 100); } }) });
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 60); } };
    }, [K.good, K.device.replace(/-/g, ''), answers, o]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: said }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); if (!o.parked) { await p.click('#driveBtn'); await p.waitForTimeout(500); } const mic = o.parked ? '#mic' : '#mic2';
    await p.click(mic); await p.waitForTimeout(2300); await p.click(mic); await p.waitForTimeout(o.wait || 6500);
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o, v: document.getElementById('text').value.trim() })); await ctx.close();
    return { ...r, errs, to: r.o.map((u) => (/wa\.me\/(\d*)/.exec(u) || [])[1]).join(), msg: r.o.map((u) => new URL(u).searchParams.get('text')) };
  };
  const H = { places: { home: { a: 41.45, o: 2.25 } } }, one = (r, q) => r.s.filter((x) => q.test(x)).length === 1, loc = (to) => (r) => r.to === to && r.msg.every((m) => m === LINK) && one(r, /^Estoy aquí: enlace|^📍|enlace con tu ubicación/);
  const cases = [
    ['a un contacto', 'Envía mi ubicación a Marta.', ['Sí'], {}, (r) => loc(M)(r) && r.s.includes('¿Se lo envío a Marta?')],
    ['al revés', 'Envíale a Marta mi ubicación.', ['Sí'], {}, loc(M)],
    ['«dile dónde estoy»', 'Dile a Jordi dónde estoy.', ['Sí'], {}, loc(J)],
    ['a dos personas', 'Manda mi ubicación a Marta y a Jordi.', ['No'], {}, (r) => !r.o.length && r.s.includes('¿Se lo envío a Marta y Jordi?')],
    ['«no»: no sale', 'Envía mi ubicación a Marta.', ['No'], {}, (r) => !r.o.length && r.v === LINK],
    ['sin destinatario pregunta a quién', 'Mi ubicación.', ['Jordi', 'Sí'], {}, loc(J)],
    ['no está en contactos', 'Envía mi ubicación a Pedro.', ['A Jordi'], {}, (r) => r.to === J && r.s.some((x) => /No encuentro a Pedro/.test(x))],
    ['mensaje y ubicación, leído una sola vez', 'Dile a Marta que se me ha parado la moto y mándale mi ubicación.', ['Sí'], {}, (r) => r.to === M && r.msg[0] === 'Se me ha parado la moto.\n' + LINK && one(r, /moto/)],
    ['«añade mi ubicación» al preguntar', 'Dile a Marta que estoy parado.', ['Añade mi ubicación', 'Sí'], {}, (r) => r.to === M && r.msg[0] === 'Estoy parado.\n' + LINK],
    ['cuánto me falta', 'Dile a Marta cuánto me falta.', ['Sí'], H, (r) => r.to === M && /^Llego a casa en unos \d+ minutos\.$/.test(r.msg[0])],
    ['cuánto me falta, sin sitio guardado', 'Dile a Marta cuánto me falta para llegar a casa.', [], {}, (r) => !r.o.length && !r.v && r.s.some((x) => /Guarda antes ese sitio/.test(x))],
    ['GPS sin señal: usa la red', 'Envía mi ubicación a Marta.', ['Sí'], { tunnel: true }, loc(M)],
    ['GPS lento: avisa', 'Envía mi ubicación a Marta.', ['Sí'], { slow: 3500, wait: 10000 }, (r) => loc(M)(r) && one(r, /Un momento/)],
    ['sin permiso: lo dice y no envía nada', 'Envía mi ubicación a Marta.', ['Sí'], { deny: true }, (r) => !r.o.length && r.s.some((x) => /ubicación/.test(x))],
    ['sin permiso, pero con mensaje: lo dice y pregunta igual', 'Dile a Marta que estoy parado y mándale mi ubicación.', ['No'], { deny: true }, (r) => !r.o.length && r.v === 'Estoy parado.' && r.s.includes('¿Se lo envío a Marta?') && r.s.some((x) => /ubicación/.test(x))],
    ['sin conducir también', 'Envía mi ubicación a Marta.', ['Sí'], { parked: true }, loc(M)],
    ['si es parte del mensaje, no se toca', 'Dile a Marta que me diga dónde estoy apuntado.', ['Sí'], {}, (r) => r.to === M && r.msg[0] === 'Me diga dónde estoy apuntado.'],
    ['«dile a Marta que no sé dónde estoy»', 'Dile a Marta que no sé dónde estoy.', ['Sí'], {}, (r) => r.msg[0] === 'No sé dónde estoy.'],
  ].filter((c) => !process.env.ONLY || c[0].includes(process.env.ONLY));
  for (let i = 0; i < cases.length; i += 5) for (const [c, r] of await Promise.all(cases.slice(i, i + 5).map(async (c) => [c, await run(c[1], c[2], c[3])]))) ok(c[4](r) && !r.errs.length, c[0] + ' → ' + JSON.stringify([r.to, r.msg, r.v, r.s, r.errs]));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
