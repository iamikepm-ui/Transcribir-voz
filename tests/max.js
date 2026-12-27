// Pruebas de las mejoras: mensaje nuevo tras enviar, «Llama a…», accesos directos, conducción automática y estadísticas.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, '');
const OUT = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + process.argv[3]] });
  const mk = async (heard, opts = {}) => {
    const ctx = await b.newContext({ locale: opts.locale || 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, o]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12c"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      localStorage.setItem('dictado.groqKey', JSON.stringify('gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV')); localStorage.setItem('dictado.model', JSON.stringify('groq')); localStorage.setItem('dictado.optAiFix', 'false');
      localStorage.setItem('dictado.favs', JSON.stringify('Marta: 600 111 222\nJordi Puig: 611 222 333'));
      if (o.autoDrive) localStorage.setItem('dictado.optAutoDrive', 'true');
      window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; }; window.__spoken = [];
      speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 20); };
      class FakeSR { start() {} stop() { this.onend && this.onend(); } abort() {} } window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR;
      // visibilidad controlable
      window.__vis = 'visible';
      Object.defineProperty(document, 'hidden', { get: () => window.__vis === 'hidden' });
      Object.defineProperty(document, 'visibilityState', { get: () => window.__vis });
      window.__setVis = (v) => { window.__vis = v; document.dispatchEvent(new Event('visibilitychange')); };
      // GPS falso
      window.__geo = []; const g = { watchPosition: (cb) => { window.__geo.push(cb); return 7; }, clearWatch: () => { window.__geo = []; }, getCurrentPosition: (cb) => cb({ coords: { latitude: 41, longitude: 2, accuracy: 10, speed: 0 }, timestamp: Date.now() }) };
      Object.defineProperty(navigator, 'geolocation', { get: () => g });
    }, [K.good, dev, opts]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r.request().url().includes('audio') ? { text: heard() } : { choices: [{ message: { content: 'x' } }] }) }));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.goto('http://127.0.0.1:8770/' + (opts.qs || '')); await p.waitForTimeout(opts.wait || 1500);
    return { ctx, p };
  };
  const dictate = async (p) => { await p.click('#mic'); await p.waitForTimeout(1500); await p.click('#mic'); await p.waitForTimeout(3500); };
  const val = (p) => p.evaluate(() => document.getElementById('text').value);

  console.log('1) Enviar por WhatsApp y volver');
  { let said = 'Hola Marta, llego en diez minutos.'; const { ctx, p } = await mk(() => said);
    await dictate(p); ok((await val(p)).startsWith('Hola Marta'), 'dictado: ' + await val(p));
    await p.click('#wa'); await p.evaluate(() => window.__setVis('hidden')); await p.waitForTimeout(1500); await p.evaluate(() => window.__setVis('visible')); await p.waitForTimeout(400);
    ok((await val(p)) === '', 'al volver, texto vacío');
    ok(await p.evaluate(() => document.getElementById('snack').classList.contains('show') && document.getElementById('snackBtn').textContent), 'aviso con botón: ' + await p.evaluate(() => document.getElementById('snackMsg').textContent + ' · ' + document.getElementById('snackBtn').textContent));
    ok(await p.evaluate(() => document.getElementById('chat').classList.contains('idle')), 'pantalla vacía lista (tarjeta de inicio)');
    await p.screenshot({ path: OUT + 'm-volver.png' });
    await p.click('#snackBtn'); await p.waitForTimeout(300); ok((await val(p)).startsWith('Hola Marta'), 'Recuperar devuelve el texto');
    // otra vez: enviar y volver muy rápido (menos de 1,2 s: p. ej. un aviso del sistema) no borra
    await p.click('#wa'); await p.evaluate(() => { window.__setVis('hidden'); window.__setVis('visible'); }); await p.waitForTimeout(300);
    ok((await val(p)).startsWith('Hola Marta'), 'una ida y vuelta instantánea no borra');
    // dictar de nuevo sin salir de la app: empieza mensaje nuevo
    said = 'Segundo mensaje para Jordi.'; await dictate(p);
    ok((await val(p)) === 'Segundo mensaje para Jordi.', 'al dictar tras enviar, mensaje nuevo: ' + await val(p));
    // copiar no cuenta como enviado
    await p.click('#copy').catch(() => {}); await p.evaluate(() => { window.__setVis('hidden'); }); await p.waitForTimeout(1300); await p.evaluate(() => window.__setVis('visible')); await p.waitForTimeout(300);
    ok((await val(p)) === 'Segundo mensaje para Jordi.', 'copiar y volver no borra');
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('dictado.stats')));
    ok(st && st.m === 2 && st.w === 10, 'estadísticas: ' + JSON.stringify(st));
    await p.click('#setBtn'); await p.waitForTimeout(600); await p.screenshot({ path: OUT + 'm-ajustes.png' });
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close(); }

  console.log('2) «Llama a…»');
  for (const [loc, said, exp] of [['es-ES', 'Llama a Marta.', 'Llamando a Marta'], ['es-ES', 'Llámale a Jordi.', 'Llamando a Jordi Puig'], ['ca-ES', 'Truca a la Marta.', 'Trucant a Marta'],
    ['en-GB', 'Call Jordi.', 'Calling Jordi Puig'], ['de-DE', 'Ruf Marta an.', 'Marta wird angerufen'], ['es-ES', 'Llama a Pedro.', 'No encuentro a Pedro en tus contactos'], ['es-ES', 'Llama cuando puedas.', '']]) {
    const { ctx, p } = await mk(() => said, { locale: loc }); let nav = '';
    p.on('request', (r) => { if (r.url().startsWith('tel:')) nav = r.url(); });
    await dictate(p); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({ dicho: window.__spoken.slice(-1)[0] || '', texto: document.getElementById('text').value, estado: document.getElementById('status').textContent }));
    ok(exp ? r.dicho === exp && !r.texto : r.texto === said && !r.dicho, `${loc} «${said}» → ${JSON.stringify(r)}`);
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close();
  }

  console.log('3) Accesos directos del icono');
  { const { ctx, p } = await mk(() => 'Prueba de acceso directo.', { qs: '?go=dictar', wait: 1600 });
    ok(await p.evaluate(() => document.getElementById('chat').classList.contains('rec')), '?go=dictar empieza a escuchar');
    ok(await p.evaluate(() => !location.search), 'la dirección queda limpia: ' + await p.evaluate(() => location.href));
    await p.click('#mic'); await p.waitForTimeout(3000); ok((await val(p)) === 'Prueba de acceso directo.', 'y escribe: ' + await val(p));
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close(); }
  { const { ctx, p } = await mk(() => '', { qs: '?go=conducir', wait: 1600 });
    ok(await p.evaluate(() => document.body.classList.contains('driving')), '?go=conducir abre el modo conducción');
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close(); }
  { const m = JSON.parse(fs.readFileSync(require('path').join(__dirname, '..', 'manifest.webmanifest'))); ok(m.shortcuts.length === 3 && m.shortcuts.every((s) => fs.existsSync(require('path').join(__dirname, '..', s.icons[0].src))), 'manifiesto con 3 accesos e iconos'); }

  console.log('4) Modo conducción automático');
  { const { ctx, p } = await mk(() => '', { autoDrive: true, wait: 2200 });
    ok(await p.evaluate(() => window.__geo.length === 1), 'GPS vigilando con la app abierta');
    const fix = (sp, lat) => p.evaluate(([sp, lat]) => window.__geo[0] && window.__geo[0]({ coords: { latitude: lat, longitude: 2, accuracy: 8, speed: sp }, timestamp: Date.now() }), [sp, lat]);
    await fix(2, 41); await fix(3, 41); ok(!(await p.evaluate(() => document.body.classList.contains('driving'))), 'andando (10 km/h): no se activa');
    await fix(9, 41); await p.waitForTimeout(100); await fix(11, 41); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.body.classList.contains('driving')), 'a 32-40 km/h: se activa');
    ok((await p.evaluate(() => window.__spoken.slice(-1)[0])) === 'Modo conducción activado', 'lo dice en voz alta');
    await p.click('#driveExit'); await fix(12, 41); await fix(12, 41); await p.waitForTimeout(200);
    ok(!(await p.evaluate(() => document.body.classList.contains('driving'))), 'si lo cierras (vas de copiloto) no vuelve a saltar');
    // sin velocidad del GPS: la calcula con la distancia
    await p.evaluate(() => window.__setVis('hidden')); ok(await p.evaluate(() => window.__geo.length === 0), 'en segundo plano deja de usar el GPS');
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close(); }
  { const { ctx, p } = await mk(() => '', { autoDrive: true, wait: 2200 });
    const t0 = Date.now(); const fix = (lat, dt) => p.evaluate(([lat, ts]) => window.__geo[0]({ coords: { latitude: lat, longitude: 2, accuracy: 8, speed: null }, timestamp: ts }), [lat, t0 + dt]);
    await fix(41, 0); await fix(41.0003, 2000); await fix(41.0006, 4000); await p.waitForTimeout(300);   // ~33 m cada 2 s ≈ 60 km/h
    ok(await p.evaluate(() => document.body.classList.contains('driving')), 'sin velocidad del GPS, la calcula por distancia');
    ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await ctx.close(); }

  console.log('5) Ayuda y ajustes');
  { const { ctx, p } = await mk(() => ''); await p.click('#setBtn'); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('vcOpen').scrollIntoView()); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'm-manoslibres.png' });
    await p.evaluate(() => document.querySelectorAll('#setNav button')[6].click()); await p.click('#vcOpen'); await p.waitForTimeout(500); await p.screenshot({ path: OUT + 'm-ayuda.png' });
    ok(await p.evaluate(() => document.querySelector('#vcRoot').textContent.includes('Llama a Marta')), 'ayuda con «Llama a Marta»'); await ctx.close(); }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close();
})();
