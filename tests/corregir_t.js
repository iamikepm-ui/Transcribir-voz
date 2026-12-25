// Corregir el mensaje hablando: qué se cambia, qué no se toca y el recorrido «¿Lo envío?» → corrección → lo lee otra vez → «sí».
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const A = 'Llego a las ocho con pan y vino.', B = 'Hola Marta,\nLlego a las 8:30. Compra pan, leche y huevos.';
const T = [ // mensaje, lo que dices, resultado ('?x' = no encuentra x, null = no es una corrección)
  [A, 'Cambia ocho por nueve.', 'Llego a las nueve con pan y vino.'], [A, 'Cambia 8 por 9', 'Llego a las 9 con pan y vino.'], [A, 'No, cambia las ocho por las nueve y media.', 'Llego a las nueve y media con pan y vino.'], [A, 'No a las ocho, sino a las nueve.', 'Llego a las nueve con pan y vino.'], [A, 'No es vino, es cerveza', 'Llego a las ocho con pan y cerveza.'],
  [A, 'Pon cerveza en vez de vino.', 'Llego a las ocho con pan y cerveza.'], [A, 'En vez de vino pon cerveza', 'Llego a las ocho con pan y cerveza.'], [A, 'Donde pone pan pon queso', 'Llego a las ocho con queso y vino.'], [A, 'Cambia llego por salgo', 'Salgo a las ocho con pan y vino.'], [A, 'Cambia vino por Coca-Cola.', 'Llego a las ocho con pan y Coca-Cola.'],
  [A, 'Añade que lleve servilletas.', 'Llego a las ocho con pan y vino. Lleve servilletas.'], [A, 'Sí, pero añade un beso', 'Llego a las ocho con pan y vino. Un beso.'], [A, 'Quita y vino.', 'Llego a las ocho con pan.'], [A, 'Cambia tomate por queso', '?tomate'], [A, 'Quita lo del queso', '?queso'],
  [B, 'Cambia las ocho y media por las nueve', 'Hola Marta,\nLlego a las 9. Compra pan, leche y huevos.'], [B, 'Cambia las ocho por las nueve', 'Hola Marta,\nLlego a las 9:30. Compra pan, leche y huevos.'], [B, 'Quita leche', 'Hola Marta,\nLlego a las 8:30. Compra pan y huevos.'], [B, 'Cambia guevos por queso', 'Hola Marta,\nLlego a las 8:30. Compra pan, leche y queso.'],
  ['Arribo a les vuit.', 'Canvia vuit per nou', 'Arribo a les nou.'], ['Arribo a les vuit.', 'Afegeix que porto vi', 'Arribo a les vuit. Porto vi.'], ["I'll be there at eight.", 'Change eight to nine', "I'll be there at nine."],
  [A, 'Sí', null], [A, 'No', null], [A, 'No, espera', null], [A, 'No, a Jordi', null], [A, 'No es verdad', null], [A, 'Mañana hablamos', null], ['', 'Cambia ocho por nueve', null]];
const D = [[A, 'Cambia ocho por nueve.', 'Llego a las nueve con pan y vino.'], [A, 'Cambia la rueda por una nueva.', null], [A, 'Quita el pan de la mesa.', null], [A, 'Añade que lleve vino.', null], [A, 'Quita la palabra vino.', 'Llego a las ocho con pan.'], [A, 'No a las ocho, sino a las nueve.', null]];   // dictando, sin pregunta: solo lo inequívoco
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const c0 = await b.newContext({ locale: 'es-ES', serviceWorkers: 'block' }), p0 = await c0.newPage(); const HOOK = "  let editTo = '';";
  await p0.route(`http://127.0.0.1:${PORT}/`, async (r) => { const res = await r.fetch(); const x = await res.text(); if (!x.includes(HOOK)) throw new Error('falta el punto de enganche'); await r.fulfill({ response: res, body: x.replace(HOOK, HOOK + "\n  window.__e = (c, x, k) => { const r = voiceEdit(x, c, k); return r ? r.v !== undefined ? r.v : '?' + r.miss : null; };") }); });
  await p0.goto(`http://127.0.0.1:${PORT}/`); await p0.waitForTimeout(700);
  for (const [L, ask] of [[T, true], [D, false]]) for (const [c, x, want] of L) { const g = await p0.evaluate(([c, x, k]) => window.__e(c, x, k), [c, x, ask]); ok(g === want, (ask ? '' : '(dictando) ') + '«' + x + '» → ' + JSON.stringify(g) + (g === want ? '' : '  (esperado ' + JSON.stringify(want) + ')')); }
  const run = async (answers) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', 'Marta: 600111222'); S('optAiFix', false); S('silence', 0); S('optAskAlways', true);
      window.__o = []; window.__s = []; window.__a = 0; window.open = (u) => { window.__o.push(u); return {}; };
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 60); } };
    }, [K.good, K.device.replace(/-/g, ''), answers]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Llego a las ocho.' }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); await p.click('#mic'); await p.waitForTimeout(2300); await p.click('#mic');
    await p.waitForFunction((n) => window.__a >= n, answers.length, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => [window.__o.map(decodeURIComponent), window.__s]); await ctx.close(); return [...r, errs];
  };
  const [r1, r2, r3] = await Promise.all([run(['Cambia ocho por nueve', 'Sí']), run(['Cambia tomate por queso', 'No']), run(['Cambia ocho por nueve', 'Añade que llevo vino', 'Sí, envíalo'])]);
  ok(r1[0].length === 1 && /Llego a las nueve\./.test(r1[0][0]) && r1[1].some((x) => /Llego a las nueve/.test(x)) && !r1[2].length, 'corrige, lo lee otra vez y con «sí» envía lo corregido → ' + JSON.stringify(r1));
  ok(!r2[0].length && r2[1].some((x) => /No encuentro «tomate»/.test(x)) && !r2[2].length, 'si no está en el mensaje, lo dice y no envía nada → ' + JSON.stringify(r2));
  ok(r3[0].length === 1 && /Llego a las nueve\. Llevo vino\./.test(r3[0][0]), 'dos correcciones seguidas → ' + JSON.stringify(r3));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
