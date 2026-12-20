// Modo Rápido: al parar no se pierde la última frase; «Gracias.» inventado con silencio; sin cobertura se guardan todas.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const mk = async (mode, init = {}) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, mode, init]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      localStorage.setItem('dictado.engine', JSON.stringify('live')); localStorage.setItem('dictado.engineV2', 'true'); localStorage.setItem('dictado.optAiFix', 'false');
      localStorage.setItem('dictado.groqKey', JSON.stringify('gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV')); localStorage.setItem('dictado.model', JSON.stringify('groq'));
      for (const [k, v] of Object.entries(init)) localStorage.setItem(k, v);
      if (!init['dictado.engine']) { localStorage.removeItem('perezapp.license'); localStorage.setItem('perezapp.trial', JSON.stringify({ start: Date.now(), seen: Date.now() })); }
      window.__srs = [];
      class FakeSR { constructor() { window.__srs.push(this); }
        start() { const me = this; setTimeout(() => { me.onstart && me.onstart();
          const r = [{ transcript: 'hola Marta llego en diez minutos' }]; r.isFinal = false; me.onresult && me.onresult({ results: [r] }); }, 200); }
        stop() { const me = this; setTimeout(() => {
          if (mode === 'final') { const r = [{ transcript: 'hola Marta llego en diez minutos' }]; r.isFinal = true; me.onresult && me.onresult({ results: [r] }); }
          me.onend && me.onend(); }, 300); }
        abort() {} }
      window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR;
    }, [K.good, dev, mode, init]);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500); return { ctx, p };
  };
  for (const [mode, label] of [['interim', 'Google no manda el resultado final al parar'], ['final', 'Google manda el final después de parar']]) {
    console.log('Rápido · ' + label);
    const { ctx, p } = await mk(mode, { 'dictado.silence': '0' });
    await p.click('#mic'); await p.waitForTimeout(700); await p.click('#mic'); await p.waitForTimeout(2200);
    const v = await p.inputValue('#text');
    ok(/Llego en diez minutos/.test(v) && (v.match(/diez/g) || []).length === 1, 'texto una sola vez: ' + JSON.stringify(v));
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close();
  }
  console.log('Whisper se inventa textos con ruido');
  for (const [said, exp] of [['Subtítulos realizados por la comunidad de Amara.org', ''], ['Llego en diez minutos. Subtítulos realizados por la comunidad de Amara.org', 'Llego en diez minutos.']]) {
    const { ctx, p } = await mk('x', { 'dictado.engine': JSON.stringify('whisper') });
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: said }) }));
    await p.click('#mic'); await p.waitForTimeout(1500); await p.click('#mic'); await p.waitForTimeout(2500);
    const v = await p.inputValue('#text'), st = await p.textContent('#status');
    ok(v.trim() === exp, `«${said}» → ${JSON.stringify(v)} · ${st}`); await ctx.close();
  }
  console.log('Sin cobertura: dos mensajes seguidos');
  { const { ctx, p } = await mk('x', { 'dictado.engine': JSON.stringify('whisper') }); let n = 0;
    await ctx.route('https://api.groq.com/**', (r) => { n++; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: n === 1 ? 'Primer mensaje.' : 'Segundo mensaje.' }) }); });
    await ctx.setOffline(true); await p.evaluate(() => Object.defineProperty(navigator, 'onLine', { get: () => window.__on, configurable: true }) || (window.__on = false));
    await p.evaluate(() => { window.__on = false; });
    for (let i = 0; i < 2; i++) { await p.click('#mic'); await p.waitForTimeout(1500); await p.click('#mic'); await p.waitForTimeout(1500); }
    ok(n === 0 && (await p.textContent('#status')).includes('Sin cobertura'), 'guardados: ' + await p.textContent('#status'));
    await ctx.setOffline(false); await p.evaluate(() => { window.__on = true; dispatchEvent(new Event('online')); }); await p.waitForTimeout(6000);
    const v = await p.inputValue('#text');
    ok(n === 2 && v.includes('Primer') && v.includes('Segundo'), 'al volver la señal escribe los dos: ' + JSON.stringify(v));
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close(); }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close();
})();
