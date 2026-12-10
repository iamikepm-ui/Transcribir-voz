// Modo conducción + Preciso: al terminar de dictar, lee el mensaje, pregunta «¿Lo envío?» y escucha la respuesta. Con una voz «de verdad» (tarda, y al cancelarla avisa con error).
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  for (const [name, favs, engine] of [['un contacto, Preciso', 'Marta: 600 111 222', 'ai'], ['dos contactos, Preciso', 'Marta: 600 111 222\nJordi: 600 333 444', 'ai'], ['sin contactos, Preciso', '', 'ai']]) {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 412, height: 818 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, favs]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      localStorage.setItem('dictado.groqKey', JSON.stringify('gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV')); localStorage.setItem('dictado.model', JSON.stringify('groq'));
      localStorage.setItem('dictado.favs', JSON.stringify(favs));
      window.__srs = []; window.__spoken = []; window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; };
      class FakeSR { constructor() { window.__srs.push(this); } start() { this.started = true; } stop() { this.onend && this.onend(); } abort() { this.aborted = true; } }
      window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR;
      // voz parecida a la real: cada frase tarda; cancel() corta las pendientes y avisa con «interrupted»
      let q = [], timer = 0; const next = () => { if (timer || !q.length) return; const u = q[0]; timer = setTimeout(() => { timer = 0; q.shift(); u.onend && u.onend({}); next(); }, 300); };
      speechSynthesis.speak = (u) => { window.__spoken.push(u.text); q.push(u); next(); };
      speechSynthesis.cancel = () => { const old = q; q = []; clearTimeout(timer); timer = 0; for (const u of old) setTimeout(() => u.onerror && u.onerror({ error: 'interrupted' }), 0); };
    }, [K.good, dev, favs]);
    await ctx.route('https://api.groq.com/openai/v1/audio/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Llego en diez minutos.' }) }));
    await ctx.route('https://api.groq.com/openai/v1/chat/**', (r) => setTimeout(() => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: 'Llego en diez minutos.' } }] }) }), 400));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500);
    await p.click('#driveBtn'); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('mic2').click()); await p.waitForTimeout(1800); await p.evaluate(() => document.getElementById('mic2').click()); await p.waitForTimeout(6000);
    const s = await p.evaluate(() => ({ spoken: window.__spoken.slice(), listening: window.__srs.some((x) => x.started && !x.aborted), asking: document.getElementById('drive').classList.contains('asking'), text: document.getElementById('text').value, status: document.getElementById('status').textContent, dstatus: document.getElementById('dstatus').textContent, driving: document.body.classList.contains('driving') }));
    ok(s.driving && /Llego en diez minutos/.test(s.text) && s.spoken.some((x) => /env[ií]o/i.test(x)) && s.listening, `${name}: lee el mensaje, pregunta y escucha → ` + JSON.stringify(s));
    if (errs.length) ok(false, 'errores: ' + errs.join(' | '));
    await ctx.close();
  }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
