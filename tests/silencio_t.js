// Conduciendo y sin contestar: repite la pregunta (sin releer el mensaje), nunca envía, y al final lo dice. Fuera de conducción no insiste.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const run = async (answers, drive = true, favs = 'Marta: 600111222') => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers, favs]) => { const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', favs); S('optAiFix', false); S('silence', 0); S('optAskAlways', true); S('optMore', false);
      window.__o = []; window.__s = []; window.__a = 0; window.open = (u) => { window.__o.push(u); return {}; };
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(); }, 300); } };
    }, [K.good, K.device.replace(/-/g, ''), answers, favs]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"text":"Llego tarde."}' }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); if (drive) { await p.click('#driveBtn'); await p.waitForTimeout(400); } const m = drive ? '#mic2' : '#mic';
    await p.click(m); await p.waitForTimeout(2300); await p.click(m); await p.waitForTimeout(6500);
    const r = await p.evaluate(() => ({ o: window.__o, s: window.__s, a: window.__a, v: document.getElementById('text').value, asking: document.getElementById('drive').classList.contains('asking') })); await ctx.close(); r.errs = errs; return r;
  };
  const [a, c, d, e, f] = await Promise.all([run([]), run([null, 'Sí']), run([], false), run([null, null, 'a Jordi'], true, 'Marta: 600111222\nJordi: 611222333'), run(['trescientos', 'azul claro', 'Sí'])]);
  const n = (r, q) => r.s.filter((x) => q.test(x)).length;
  ok(n(a, /Se lo envío a Marta/) === 3 && n(a, /^Llego tarde/) === 1 && n(a, /No te oigo/) === 1 && !a.o.length && a.v && !a.asking && a.a === 3, 'sin contestar: pregunta tres veces, lo dice y no envía nada → ' + JSON.stringify(a));
  ok(c.o.length === 1 && c.a === 2, 'si contestas a la segunda, lo envía → ' + JSON.stringify(c));
  ok(d.a === 1 && !n(d, /No te oigo/) && !d.o.length, 'fuera de conducción no insiste → ' + JSON.stringify(d));
  ok(/611222333/.test(e.o[0] || ''), 'también con «¿A quién?» → ' + JSON.stringify(e)); ok(f.o.length === 1, 'dos respuestas mal oídas por el ruido y luego «sí» → ' + JSON.stringify(f));
  ok(![a, c, d, e, f].some((r) => r.errs.length), 'sin errores'); console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
