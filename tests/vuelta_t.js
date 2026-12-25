// Al volver de WhatsApp (app Android): «¿Otro mensaje?» si se ha enviado; si no, el mensaje sigue ahí y pregunta si lo intenta otra vez.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const run = async (answers, results, opt = {}) => {   // answers: lo que contestas; results: si WhatsApp lo manda o no, por orden
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers, results, opt]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', 'Marta: 600111222\nJordi: 611222333'); S('optAiFix', false); S('silence', 0); for (const k in opt) S(k, opt[k]);
      window.__o = []; window.__s = []; window.__a = 0; let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid }); const hide = (v) => { hid = v; document.dispatchEvent(new Event('visibilitychange')); };
      window.open = (u) => { window.__o.push(u); hide(true); const r = results[window.__o.length - 1]; setTimeout(() => { window.__pzSent(r); setTimeout(() => hide(false), 300); }, 1500); return {}; };
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 60); } };
    }, [K.good, K.device.replace(/-/g, ''), answers, results, opt]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Llego tarde.' }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); await p.click('#driveBtn'); await p.waitForTimeout(500);
    await p.click('#mic2'); await p.waitForTimeout(2300); await p.click('#mic2'); await p.waitForTimeout(9500);
    const r = await p.evaluate(() => ({ o: window.__o.map(decodeURIComponent), s: window.__s, text: document.getElementById('text').value, rec: document.getElementById('mic2').classList.contains('rec'), to: document.getElementById('toPick') ? document.body.innerText.includes('Jordi') : null, asking: document.getElementById('drive').classList.contains('asking') })); await ctx.close(); r.errs = errs; return r;
  };
  const [a, c, d, e, f, g] = await Promise.all([run(['a Marta', 'Sí'], [true]), run(['a Marta', 'No'], [true]), run(['a Marta', 'Sí, a Jordi'], [true]), run(['a Marta', 'Sí', 'No'], [false, true]), run(['a Marta', 'No'], [false]), run(['a Marta'], [true], { optMore: false })]);
  const n = (r, q) => r.s.filter((x) => q.test(x)).length;
  ok(n(a, /Otro mensaje/) === 1 && a.rec && !a.text, '«sí»: se pone a escuchar el siguiente, con la hoja limpia → ' + JSON.stringify(a));
  ok(n(c, /Otro mensaje/) === 1 && !c.rec && !c.asking && c.o.length === 1, '«no»: se queda tranquila → ' + JSON.stringify(c));
  ok(n(d, /Para Jordi/) === 1 && d.rec, '«Sí, a Jordi»: ya es para Jordi → ' + JSON.stringify(d));
  ok(n(e, /intento otra vez/) === 1 && e.o.length === 2 && e.o[0] === e.o[1] && n(e, /^Enviado a Marta/) === 1, 'no salió y dices «sí»: lo repite igual y a la misma persona → ' + JSON.stringify(e));
  ok(f.o.length === 1 && /Llego tarde/.test(f.text), 'no salió y dices «no»: el mensaje no se pierde → ' + JSON.stringify(f));
  ok(!n(g, /Otro mensaje/) && !g.rec, 'con la opción apagada no pregunta → ' + JSON.stringify(g.s));
  ok(![a, c, d, e, f, g].some((r) => r.errs.length), 'sin errores ' + [a, c, d, e, f, g].map((r) => r.errs.join()).join(''));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
