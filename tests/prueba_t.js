// Ajustes → Manos libres → «Probar manos libres»: dice qué funciona y qué falta.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/silencio.wav'] });
  const run = async ({ perm = true, favs = 'Marta: 600111222', ans = 'sí', tts = 1200, nat = true, shot }) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, o]) => { const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12c'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', o.favs);
      window.__s = []; window.__acc = 0; if (o.nat) window.PerezNative = { canAutoSend: () => o.perm, armSend() {}, armSendText() {}, openAccessibility: () => window.__acc++, openAppInfo() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), o.tts); }, ttsStop() {}, srStop() {}, srStart: () => setTimeout(() => { if (o.ans) window.__pzSR.res([o.ans]); window.__pzSR.end(o.ans ? undefined : 'no-speech'); }, 300) };
      else { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; speechSynthesis.speak = (u) => { window.__s.push(u.text); setTimeout(() => u.onend && u.onend(), 1200); }; speechSynthesis.getVoices = () => [{}]; } }, [K.good, K.device.replace(/-/g, ''), { perm, favs, ans, tts, nat }]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"text":""}' }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1300); await p.click('#setBtn'); await p.waitForTimeout(600); await p.evaluate(() => document.getElementById('hfRow').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelectorAll('#setNav button')[2].click()); await p.click('#hfBtn'); await p.waitForFunction(() => document.querySelectorAll('#hfList li').length === 5 && !document.getElementById('hfBtn').disabled, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({ l: [...document.querySelectorAll('#hfList li')].map((x) => x.className + ':' + x.querySelector('span').textContent), last: window.__s.at(-1), wide: document.documentElement.scrollWidth > innerWidth, asking: document.getElementById('drive').classList.contains('asking'), hist: window.__s.length }));
    if (shot) { await p.evaluate(() => document.getElementById('hfRow').scrollIntoView({ block: 'center' })); await p.screenshot({ path: 'out/prueba.png' }); }
    await ctx.close(); return { ...r, errs };
  };
  const [a, c, d, e] = await Promise.all([run({}), run({ perm: false, favs: '', ans: null, shot: true }), run({ ans: 'mañana', tts: 5 }), run({ nat: false })]);
  const bad = (r) => r.l.filter((x) => x.startsWith('bad')).length;
  ok(a.l.length === 5 && !bad(a) && /Todo funciona/.test(a.last), 'todo bien → ' + JSON.stringify(a));
  ok(bad(c) === 3 && /3 cosas/.test(c.last) && /permiso para enviar/.test(c.l.join()) && /No te he oído/.test(c.l.join()) && /No tienes contactos/.test(c.l.join()), 'dice lo que falta → ' + JSON.stringify(c));
  ok(/no puede hablar/.test(d.l[0]) && /He oído «mañana»/.test(d.l[1]), 'voz que no suena y respuesta mal oída → ' + JSON.stringify(d));
  ok(/versión web/.test(e.l.join()), 'en la web explica que hace falta la app → ' + JSON.stringify(e));
  ok(![a, c, d, e].some((r) => r.errs.length || r.wide || r.asking), 'sin errores, sin desbordar y sin quedarse escuchando ' + JSON.stringify([a, c, d, e].map((r) => [r.errs, r.wide, r.asking])));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
