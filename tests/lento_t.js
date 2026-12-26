// Conduciendo con mala cobertura: la corrección lenta no retrasa la lectura, avisa si la transcripción tarda y lo guarda si no llega.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type' };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const run = async (trMs, fixMs, wait) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d]) => { const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', 'Marta: 600111222'); S('optAiFix', true); S('silence', 0);
      window.__s = []; window.PerezNative = { canAutoSend: () => true, ttsSpeak: (x, l, id) => { window.__s.push([Math.round(performance.now() - window.__t0), x]); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStart() {}, srStop() {} }; }, [K.good, K.device.replace(/-/g, '')]);
    let chats = 0; await ctx.route(/api\.groq\.com|\/v1\/chat/, async (r) => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H }); const chat = /chat/.test(q.url()); if (chat) chats++; await new Promise((f) => setTimeout(f, chat ? fixMs : trMs)); await r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(chat ? { text: 'Llego tarde, hay atasco en la ronda.', choices: [{ message: { content: 'Llego tarde, hay atasco en la ronda.' } }] } : { text: 'Llego tarde hay atasco en la ronda.' }) }).catch(() => {}); });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); await p.click('#driveBtn'); await p.waitForTimeout(400);
    await p.click('#mic2'); await p.waitForTimeout(2300); await p.evaluate(() => { window.__t0 = performance.now(); window.__s = []; }); await p.click('#mic2'); await p.waitForTimeout(wait);
    const r = await p.evaluate(() => ({ s: window.__s, v: document.getElementById('text').value })); await ctx.close(); return { ...r, chats, errs };
  };
  const [a, c, d] = await Promise.all([run(300, 500, 4000), run(300, 12000, 15500), run(9000, 300, 13000)]);
  const at = (r, q) => (r.s.find((x) => q.test(x[1])) || [1e9])[0];
  ok(a.chats === 1 && at(a, /^Llego tarde, hay/) < 3000, 'con buena red, lee el texto ya corregido → ' + JSON.stringify(a));
  ok(at(c, /^Llego tarde hay/) < 7500 && c.v === 'Llego tarde hay atasco en la ronda.', 'con la corrección lenta, lo lee sin esperar y no cambia después → ' + JSON.stringify(c));
  ok(at(d, /poca cobertura/) < 9000 && at(d, /^Llego tarde/) > at(d, /poca cobertura/) && at(d, /^Llego tarde/) < 1e9, 'si la transcripción tarda, avisa y luego lo lee → ' + JSON.stringify(d));
  ok(at(a, /poca cobertura/) === 1e9, 'con buena red no avisa de nada'); ok(![a, c, d].some((r) => r.errs.length), 'sin errores');
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
