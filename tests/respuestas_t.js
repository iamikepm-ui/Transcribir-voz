// «¿Lo envío?»: respuestas naturales, el micro libre antes de escuchar y el plan B si el reconocimiento del móvil falla.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  // answers: lo que «oye» Android en cada pregunta (null = el reconocimiento falla); heard: lo que devuelve la nube en cada envío
  const run = async (answers, heard, mode = 'native') => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers, mode]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      S('groqKey', 'gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV'); S('model', 'groq'); S('favs', 'Marta: 600111222' + (mode === 'dos' ? '\nJordi: 611222333' : '')); S('optAiFix', false); S('silence', 0); S('optAskAlways', true);
      window.__opened = []; window.__said = []; window.__busyMic = []; window.__tracks = []; window.__asks = 0;
      const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (c) => { const s = await gum(c); window.__tracks.push(...s.getTracks()); return s; };
      window.open = (u) => { window.__opened.push(u); return {}; };
      if (mode === 'sin') { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }; return; }
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__said.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {},
        srStart: () => { window.__busyMic.push(window.__tracks.some((t) => t.readyState === 'live')); const a = answers[window.__asks++]; setTimeout(() => { if (a) { window.__pzSR.res([a]); window.__pzSR.end(); } else window.__pzSR.end('audio-capture'); }, 60); } };
    }, [K.good, dev, answers, mode]);
    let n = 0; await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: heard[Math.min(n++, heard.length - 1)] }) }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200);
    if (mode === 'dos') await p.evaluate(() => [...document.querySelectorAll('#toPick button')].find((x) => x.textContent.includes('Marta')).click());
    await p.click('#mic'); await p.waitForTimeout(2300); await p.click('#mic');
    await p.waitForFunction(() => window.__opened.length || /Vale, no lo/.test(document.getElementById('status').textContent), null, { timeout: 16000 }).catch(() => {}); await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ opened: window.__opened, said: window.__said, busy: window.__busyMic, status: document.getElementById('status').textContent })); await ctx.close(); return { ...r, sent: n, errs };
  };
  const M = 'Llego en diez minutos.';
  const res = await Promise.all([run(['Sí, envíalo'], [M]), run(['Claro que sí'], [M]), run(['No, espera'], [M]), run(['Todavía no lo envíes'], [M])]);
  for (const [i, w, si] of [[0, '«Sí, envíalo»', 1], [1, '«Claro que sí»', 1], [2, '«No, espera»', 0], [3, '«Todavía no lo envíes»', 0]]) ok(res[i].opened.length === si && !res[i].errs.length, w + (si ? ' lo envía' : ' no lo envía') + ' → ' + JSON.stringify([res[i].opened, res[i].status, res[i].errs]));
  ok(res[0].busy.length === 1 && !res[0].busy[0], 'el micro está libre cuando Android empieza a escuchar');
  const [d, f, g, h] = await Promise.all([run(['No, a Jordi', 'Sí'], [M], 'dos'), run([null], [M, 'Sí, envíalo.']), run([null], [M, 'No, gracias.']), run([], [M, 'Sí.'], 'sin')]);
  ok(/34611222333/.test(d.opened[0] || '') && d.said.some((x) => /A Jordi/.test(x)), '«No, a Jordi» cambia de persona y lo confirma → ' + JSON.stringify([d.opened, d.said]));
  ok(f.opened.length === 1 && f.sent === 2, 'si Android no puede escuchar, el «sí» se oye por el plan B → ' + JSON.stringify([f.sent, f.opened, f.status, f.errs]));
  ok(!g.opened.length && g.sent === 2, 'y el «no» también → ' + JSON.stringify([g.sent, g.status]));
  ok(h.opened.length === 1, 'en navegadores sin reconocimiento de voz también se contesta hablando → ' + JSON.stringify([h.sent, h.opened, h.status, h.errs]));
  const q = await run(['A Marta'], ['Envía un WhatsApp a Pedro diciendo que llego tarde.']);
  ok(q.said.some((x) => /Llego tarde\. No encuentro a Pedro/.test(x)) && /34600111222.*Llego%20tarde/.test(q.opened[0] || ''), 'si Pedro no está guardado, te lo lee, lo avisa y pregunta a quién → ' + JSON.stringify([q.said, q.opened, q.errs]));
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
