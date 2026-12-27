// Preguntas a la app, conduciendo: «Léeme mis notas», «¿Qué le dije a Marta?», «Ayuda»… Contesta en voz alta y nunca envía nada.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const run = async (said, answers, o = {}) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers, o]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12c'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', 'Marta: 600111222\nJordi: 611222333'); S('optAiFix', false); S('silence', 0); S('optMore', false); for (const k of ['notes', 'hist']) if (o[k]) S(k, o[k]);
      window.__o = []; window.__s = []; window.__a = 0; window.__g = 0; window.open = (u) => { window.__o.push(u); return {}; };
      const pos = { coords: { latitude: 41.39, longitude: 2.16, speed: 0 } };
      Object.defineProperty(navigator, 'geolocation', { get: () => ({ watchPosition: () => 1, clearWatch() {}, getCurrentPosition: (g, f, op) => { window.__g++; if (o.deny) return setTimeout(() => f({ code: 1 }), 50); if (o.tunnel && op.enableHighAccuracy) return setTimeout(() => f({ code: 3 }), 50); setTimeout(() => g(pos), o.slow || 100); } }) });
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 60); } };
    }, [K.good, K.device.replace(/-/g, ''), answers, o]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: said }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); if (!o.parked) { await p.click('#driveBtn'); await p.waitForTimeout(500); } const mic = o.parked ? '#mic' : '#mic2';
    await p.click(mic); await p.waitForTimeout(2300); await p.click(mic); await p.waitForTimeout(o.wait || 6500);
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o, v: document.getElementById('text').value.trim(), rec: document.getElementById('mic2').classList.contains('rec'), h: JSON.parse(localStorage.getItem('dictado.hist') || '[]') })); await ctx.close();
    return { ...r, errs, to: r.o.map((u) => (/wa\.me\/(\d*)/.exec(u) || [])[1]).join(), msg: r.o.map((u) => new URL(u).searchParams.get('text')) };
  };
  const now = Date.now(), N = { notes: [{ t: 'Comprar pan', d: 2 }, { t: 'Llamar al taller', d: 1 }] }, HI = { hist: [{ t: 'Favorito antiguo.', d: 5, to: 'Jordi', p: true }, { t: 'Llego tarde.', d: now, to: 'Marta', p: false }, { t: 'Cenamos fuera.', d: now - 9e7, to: 'Marta', all: ['Marta', 'Jordi'], p: false }] };
  const said = (r, ...q) => !r.o.length && !r.v && q.every((x) => r.s.some((y) => x.test(y)));
  const cases = [
    ['notas', 'Léeme mis notas.', [], N, (r) => said(r, /^Tienes 2 notas/, /^Comprar pan\.$/, /^Llamar al taller\.$/)],
    ['notas, sin ninguna', '¿Qué tengo apuntado?', [], {}, (r) => said(r, /^No tienes notas/)],
    ['qué le dije a Marta: el más reciente', '¿Qué le dije a Marta?', [], HI, (r) => said(r, /^Para Marta, \d/, /^Llego tarde\.$/) && !r.s.some((x) => /Cenamos/.test(x))],
    ['a Jordi, dentro de un grupo', 'Léeme el último mensaje a Jordi.', [], HI, (r) => said(r, /^Para Marta y Jordi, \d+ de/, /^Cenamos fuera\.$/)],
    ['el último, aunque haya favoritos', 'Léeme el último mensaje.', [], HI, (r) => said(r, /^Llego tarde\.$/)],
    ['sin mensajes', '¿Qué le envié a Marta?', [], {}, (r) => said(r, /No hay mensajes guardados para Marta/)],
    ['ayuda, y te escucha', 'Ayuda.', [], {}, (r) => said(r, /Dile a Marta que llego tarde/) && r.rec],
    ['contactos', '¿A quién puedo escribir?', [], {}, (r) => said(r, /Marta o Jordi/)],
    ['se guarda a quién se envió aunque lo digas al contestar', 'Llego tarde.', ['A Marta y a Jordi'], {}, (r) => /34600111222/.test(r.o[0]) && r.h[0].to === 'Marta' && r.h[0].all.join() === 'Marta,Jordi'],
    ['una pregunta normal se escribe', '¿Qué le dijo a Marta el médico?', ['No'], {}, (r) => /médico/.test(r.v)],
    ['«¿qué le dije a Pedro?», que no está: se escribe', '¿Qué le dije a Pedro?', ['No'], {}, (r) => /Pedro/.test(r.v)],
    ['«ayuda» dentro de una frase se escribe', 'Necesito ayuda con la moto.', ['No'], {}, (r) => /ayuda con la moto/.test(r.v)],
  ].filter((c) => !process.env.ONLY || c[0].includes(process.env.ONLY));
  for (let i = 0; i < cases.length; i += 5) for (const [c, r] of await Promise.all(cases.slice(i, i + 5).map(async (c) => [c, await run(c[1], c[2], c[3])]))) ok(c[4](r) && !r.errs.length, c[0] + ' → ' + JSON.stringify([r.to, r.msg, r.v, r.s, r.errs]));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
