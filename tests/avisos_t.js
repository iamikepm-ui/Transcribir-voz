// Conduciendo, los fallos se dicen en voz alta; si no te ha oído, vuelve a escuchar sola una vez; y los reintentos no se repiten en voz alta.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
async function run({ wav = 'test-quiet.wav', reply, status = 200, noMic, drive = true, second }) {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/' + wav] });
  const c = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 }, serviceWorkers: 'block', permissions: ['microphone'] });
  await c.addInitScript(([l, d, noMic]) => { const s = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); s('welcomed', true); s('newsSeen', '2026-12b'); s('model', 'groq'); s('groqKey', 'gsk_x'); s('optAiFix', false); s('favs', 'Marta: 600111222'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
    window.__s = []; speechSynthesis.speak = (u) => { window.__s.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }; window.open = () => ({}); if (noMic) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')); }, [K.good, K.device.replace(/-/g, ''), noMic]);
  let n = 0; await c.route('https://api.groq.com/**', (r) => { n++; return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status === 200 ? { text: reply } : { error: { message: 'x' } }) }); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); if (drive) { await p.click('#driveBtn'); await p.waitForTimeout(500); }
  await p.evaluate(() => { window.__s = []; }); const mic = drive ? '#mic2' : '#mic'; const rec = () => p.evaluate((m) => document.querySelector(m).classList.contains('rec'), mic);
  await p.click(mic); await p.waitForTimeout(2400); if (!noMic) await p.click(mic); await p.waitForTimeout(2600);
  const r = { said: await p.evaluate(() => window.__s.slice()), rec: await rec(), n, errs };
  if (second) { if (r.rec) await p.click(mic); await p.waitForTimeout(3000); r.said2 = await p.evaluate(() => window.__s.slice()); r.rec2 = await rec(); }
  if (status !== 200) { await p.waitForTimeout(17000); r.said2 = await p.evaluate(() => window.__s.slice()); r.n2 = n; }
  await b.close(); return r;
}
(async () => {
  const [a, m, q, f] = await Promise.all([run({ reply: '', second: true }), run({ noMic: true, reply: '' }), run({ reply: '', drive: false }), run({ status: 500 })]);
  ok(/No te he oído\. Dilo otra vez/.test(a.said.join()) && a.rec, 'no te ha oído: lo dice y vuelve a escuchar sola → ' + JSON.stringify([a.said, a.rec]));
  ok(/Pulsa el botón/.test(a.said2.join()) && !a.rec2, 'a la segunda ya no insiste → ' + JSON.stringify([a.said2, a.rec2]));
  ok(/No puedo usar el micrófono/.test(m.said.join()) && !m.rec, 'sin permiso de micro: lo dice → ' + JSON.stringify(m.said));
  ok(!q.said.length && !q.rec, 'fuera del modo conducción no habla ni graba sola → ' + JSON.stringify(q.said));
  ok(/No llego al servidor/.test(f.said.join()) && !/cobertura/.test(f.said.join()), 'si falla el servidor no dice «sin cobertura» → ' + JSON.stringify(f.said));
  ok(f.n2 > f.n && f.said2.filter((x) => /servidor/.test(x)).length === 1, 'lo reintenta sin repetir el aviso → ' + JSON.stringify([f.n, f.n2, f.said2]));
  ok(![a, m, q, f].some((x) => x.errs.length), 'sin errores ' + [a, m, q, f].map((x) => x.errs.join()).join(''));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); process.exit(fails ? 1 : 0);
})();
