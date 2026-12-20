const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const mk = async (locale, extra = {}) => { const ctx = await b.newContext({ locale, viewport: { width: 390, height: 800 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([lic, dev, extra]) => { if (!localStorage.getItem('x')) { localStorage.setItem('x', '1'); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_x"'); localStorage.setItem('dictado.optAiFix', 'false'); localStorage.setItem('dictado.silence', '0'); for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v); } window.__sp = []; speechSynthesis.speak = (u) => { window.__sp.push(u.lang + ':' + u.text); setTimeout(() => u.onend && u.onend(), 20); }; }, [K.good, devRaw, extra]);
    const langs = []; await ctx.route('https://api.groq.com/**', (r) => { const m = r.request().postData() || ''; langs.push((/name="language"\r\n\r\n(\w+)/.exec(m) || [])[1] || 'auto'); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: window_say }) }); });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.langs = langs; await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2400); return p; };
  let window_say = 'Hola.';
  const st = (p) => p.evaluate(() => ({ dict: localStorage.getItem('dictado.dictLang'), on: [...document.querySelectorAll('#chat .langseg button.on')].map((b) => b.textContent), more: document.getElementById('langPill').textContent }));
  // 1. migración: móvil en castellano → castellano fijo
  let p = await mk('es-ES'); let s = await st(p); ok('móvil en castellano → «Castellano» activo', s.dict === '"es"' && s.on.join() === 'Castellano', s);
  await p.click('#chat .langseg button[data-l=ca]'); await p.waitForTimeout(300); s = await st(p); ok('un toque en «Català» lo cambia y se guarda', s.dict === '"ca"' && s.on.join() === 'Català', s);
  await p.reload(); await p.waitForTimeout(2200); s = await st(p); ok('se recuerda tras recargar', s.on.join() === 'Català', s);
  window_say = 'Hola, bon dia.'; await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(4500); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(2500);
  ok('Whisper recibe language=ca', p.langs.at(-1) === 'ca', p.langs);
  // 2. «⋯» abre la lista y muestra otro idioma
  await p.evaluate(() => { const t = document.getElementById('text'); t.value = ''; t.dispatchEvent(new Event('input')); }); await p.waitForTimeout(500);
  await p.click('#langPill'); await p.waitForTimeout(300); ok('«⋯» abre la lista de idiomas', await p.evaluate(() => document.getElementById('lgRoot').classList.contains('open')), 0);
  await p.click('#lgList button:nth-child(4)'); await p.waitForTimeout(300); s = await st(p); ok('otro idioma (EN) se muestra en el botón', s.on.join() === s.more && s.more !== '⋯', s);
  ok('sin errores', !p.errs.length, p.errs); await p.context().close();
  // 2b. móvil en inglés se queda en automático
  p = await mk('en-US'); s = await st(p); ok('móvil en inglés: automático (🌐)', s.dict === 'null' || s.dict === '"auto"' || s.dict === null, s); await p.context().close();
  // 3. por voz: «en catalán» y «pasa a castellano»
  window_say = 'En catalán'; p = await mk('es-ES');
  await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(4500); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(2500); s = await st(p);
  ok('«En catalán» por voz → Català (y no se escribe)', s.on.join() === 'Català' && !(await p.inputValue('#text')), [s, await p.inputValue('#text')]);
  window_say = 'Passa a castellà'; await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(4500); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(2500); s = await st(p);
  ok('«Passa a castellà» → Castellano', s.on.join() === 'Castellano', s);
  window_say = 'Hablamos en catalán mañana.'; await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(4500); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(2500); s = await st(p);
  ok('«Hablamos en catalán mañana» NO cambia el idioma', s.on.join() === 'Castellano' && /catalán/.test(await p.inputValue('#text')), [s, await p.inputValue('#text')]);
  // 4. selector en modo conducción
  await p.click('#driveBtn'); await p.waitForTimeout(500);
  const vis = await p.evaluate(() => { const g = document.querySelector('#drive .langseg'); const r = g.getBoundingClientRect(); return { w: r.width, h: r.height, vis: !!g.offsetParent, on: [...g.querySelectorAll('button.on')].map((b) => b.textContent) }; });
  ok('selector visible en conducción', vis.vis && vis.h >= 44 && vis.on.join() === 'Castellano', vis);
  await p.click('#drive .langseg button[data-l=ca]'); await p.waitForTimeout(300); s = await st(p); ok('desde conducción cambia a Català', s.on.join() === 'Català', s);
  await p.screenshot({ path: 'l-drive.png' }); ok('sin errores', !p.errs.length, p.errs); await p.context().close();
  await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();
