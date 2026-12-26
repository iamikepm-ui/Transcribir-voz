// Lo que se oye: enlaces, emojis y teléfonos bien leídos; y el eco de la propia pregunta (casco Bluetooth) nunca cuenta como respuesta.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const T = [['📍 Estoy aquí: https://maps.google.com/?q=41.38506,2.17340', 'Estoy aquí: enlace con tu ubicación'], ['Mira https://www.youtube.com/watch?v=abc&x=1 y dime', 'Mira enlace de youtube.com y dime'], ['¡Felicidades! 🎉🎂👨‍👩‍👧 Un beso ❤️', '¡Felicidades! Un beso'], ['Mi número es el 612345678.', 'Mi número es el 612, 345, 678.'], ['Llama al +34 612 345 678', 'Llama al +34, 612, 345, 678'],
  ['Hola Marta,\nLlego tarde\nUn beso', 'Hola Marta, Llego tarde. Un beso'], ['Son 1.250,50 euros a las 20:30.', 'Son 1.250,50 euros a las 20:30.'], ['Es *muy* importante', 'Es muy importante'], ['👍👍', 'solo emojis'], ['El 3 de 5 y 2 * 3', 'El 3 de 5 y 2 * 3'], ['Total 612345678901', 'Total 612345678901']];
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const c0 = await b.newContext({ locale: 'es-ES', serviceWorkers: 'block' }), p0 = await c0.newPage(), HOOK = "  let lastSaid = '', echoN = 0;";
  await p0.route(`http://127.0.0.1:${PORT}/`, async (r) => { const res = await r.fetch(), x = await res.text(); if (!x.includes(HOOK)) throw new Error('falta el punto de enganche'); await r.fulfill({ response: res, body: x.replace(HOOK, HOOK + ' window.__say = sayable;') }); });
  await p0.goto(`http://127.0.0.1:${PORT}/`); await p0.waitForTimeout(700);
  for (const [x, want] of T) { const g = await p0.evaluate((x) => window.__say(x), x); ok(g === want, JSON.stringify(x) + ' → ' + JSON.stringify(g) + (g === want ? '' : ' (esperado ' + JSON.stringify(want) + ')')); }
  const run = async (favs, answers, late = 60) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, favs, answers, late]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', favs); S('optAiFix', false); S('silence', 0); S('optAskAlways', true);
      window.__o = []; window.__s = []; window.__a = 0; window.open = (u) => { window.__o.push(u); return {}; };
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, late); } };
    }, [K.good, K.device.replace(/-/g, ''), favs, answers, late]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Llego tarde.' }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); await p.click('#mic'); await p.waitForTimeout(2300); await p.click('#mic'); await p.waitForTimeout(5500 + late * 2);
    const r = await p.evaluate(() => ({ o: window.__o, s: window.__s, a: window.__a })); await ctx.close(); r.errs = errs; return r;
  };
  const one = 'Marta: 600111222', two = 'Marta: 600111222\nJordi: 611222333';
  const [e1, e2, e3, e4, e5] = await Promise.all([run(one, ['a Marta', 'No']), run(one, ['envío a Marta', 'Sí']), run(two, ['Jordi', 'No']), run(two, ['Jordi', 'Sí']), run(two, ['Jordi'], 2200)]);
  ok(!e1.o.length && e1.a === 2, 'el eco «a Marta» no envía nada y sigue escuchando → ' + JSON.stringify(e1));
  ok(e2.o.length === 1 && e2.a === 2, 'tras el eco, tu «sí» sí cuenta → ' + JSON.stringify(e2));
  ok(!e3.o.length && e3.s.some((x) => /¿A Jordi\?/.test(x)), '«¿Marta o Jordi?» y oye «Jordi» al instante: lo confirma antes → ' + JSON.stringify(e3));
  ok(e4.o.length === 1 && /611222333/.test(e4.o[0]), 'y con «sí» lo envía a Jordi → ' + JSON.stringify(e4));
  ok(e5.o.length === 1 && !e5.s.some((x) => /¿A Jordi\?/.test(x)), 'si contestas a tu ritmo, no pregunta dos veces → ' + JSON.stringify(e5));
  ok(![e1, e2, e3, e4, e5].some((r) => r.errs.length), 'sin errores'); console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
