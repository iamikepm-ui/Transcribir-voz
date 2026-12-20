// Botones «Sí/No» en pantalla, varios destinatarios, respuestas rápidas en conducción, «llego a casa» y primeros pasos.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  let reply = 'Llego en diez minutos.';
  const mk = async (store = {}) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 412, height: 818 }, serviceWorkers: 'block', permissions: ['microphone', 'geolocation'], geolocation: { latitude: 41.39, longitude: 2.16 } });
    await ctx.addInitScript(([l, d, st]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      localStorage.setItem('dictado.groqKey', JSON.stringify('gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV')); localStorage.setItem('dictado.model', JSON.stringify('groq')); localStorage.setItem('dictado.optAiFix', 'false');
      localStorage.setItem('dictado.favs', JSON.stringify('Marta: 600 111 222\nJordi: 600 333 444'));
      for (const [k, v] of Object.entries(st)) localStorage.setItem('dictado.' + k, JSON.stringify(v));
      window.__srs = []; window.__spoken = []; window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; };
      class FakeSR { constructor() { window.__srs.push(this); } start() { this.started = true; } stop() { this.onend && this.onend(); } abort() { this.aborted = true; } }
      window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR;
      speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend({}), 150); };
    }, [K.good, dev, store]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: reply }) }));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500); p.ctx = ctx; return p;
  };
  const dictate = async (p, mic = 'mic') => { await p.evaluate((m) => document.getElementById(m).click(), mic); await p.waitForTimeout(1500); await p.evaluate((m) => document.getElementById(m).click(), mic); await p.waitForTimeout(4500); };
  const st = (p) => p.evaluate(() => ({ bar: !document.getElementById('askBar').hidden, q: document.getElementById('askQ').textContent, btns: [...document.querySelectorAll('#askBtns button')].map((x) => x.textContent), text: document.getElementById('text').value,
    opened: window.__opened.slice(), out: document.getElementById('outRoot').classList.contains('open') ? [document.getElementById('outGo').textContent, document.getElementById('outGo').getAttribute('href')] : null, spoken: window.__spoken.slice() }));
  const urls = (s) => [...s.opened, s.out ? s.out[1] : ''].map((u) => decodeURIComponent(u));

  console.log('1) Pregunta en pantalla con botones');
  let p = await mk({ optAskAlways: true }); reply = 'Llego en diez minutos.'; await dictate(p);
  let s = await st(p);
  ok(s.bar && s.btns.some((x) => /Marta/.test(x)) && s.btns.some((x) => /Jordi/.test(x)) && s.btns.some((x) => /No/.test(x)), 'con dos contactos pregunta a quién, con un botón por persona → ' + JSON.stringify([s.bar, s.q, s.btns]));
  await p.click('#askBtns button:has-text("Jordi")'); await p.waitForTimeout(3200); s = await st(p);
  ok(!s.bar && urls(s).some((u) => /34600333444/.test(u) && /Llego en diez/.test(u)), 'tocar «Jordi» abre WhatsApp para Jordi y quita la pregunta → ' + JSON.stringify([s.bar, urls(s)]));
  await p.ctx.close();
  p = await mk({ optAskAlways: true, favs: 'Marta: 600 111 222' }); await dictate(p); s = await st(p);
  ok(s.bar && /Marta/.test(s.q) && s.btns.length === 2, 'con un contacto: «¿Se lo envío a Marta?» con Sí y No → ' + JSON.stringify([s.q, s.btns]));
  await p.click('#askBtns button.no'); await p.waitForTimeout(800); s = await st(p);
  ok(!s.bar && !s.opened.length && !s.out && /Llego/.test(s.text), '«No» no envía y deja el mensaje → ' + JSON.stringify([s.bar, s.opened, s.text]));
  ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await p.ctx.close();

  console.log('2) Varios destinatarios');
  p = await mk(); reply = 'Llego en diez minutos. Envíaselo a Marta y a Jordi.'; await dictate(p); await p.waitForTimeout(2500); s = await st(p);
  ok(urls(s).some((u) => /34600111222/.test(u)) && !/Envíaselo/.test(s.text), 'primero a Marta → ' + JSON.stringify([urls(s), s.text]));
  await p.evaluate(() => { document.getElementById('outRoot').classList.remove('open'); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(1500); s = await st(p);
  ok(s.out && /Jordi/.test(s.out[0]) && /34600333444/.test(s.out[1]) && /Llego en diez/.test(decodeURIComponent(s.out[1])), 'al volver, botón para Jordi con el mismo mensaje → ' + JSON.stringify(s.out));
  ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await p.ctx.close();

  console.log('3) Conducción: respuestas rápidas y «llego a casa»');
  p = await mk({ favs: 'Marta: 600 111 222', places: { home: { a: 41.45, o: 2.25 } } });
  await p.click('#driveBtn'); await p.waitForTimeout(600);
  for (const [w, h] of [[412, 818], [360, 740], [393, 760]]) { await p.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await p.waitForTimeout(200); await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300);
    const g = await p.evaluate(() => { const d = document.getElementById('dtext'); return [d.scrollHeight, d.clientHeight, d.querySelectorAll('.dguide li').length]; });
    ok(g[2] === 3 && g[0] <= g[1] + 1, `la guía de tres pasos se lee entera sin bajar (${w}×${h}) → ` + JSON.stringify(g)); }
  await p.setViewportSize({ width: 412, height: 818 }); await p.waitForTimeout(300);
  const chips = await p.evaluate(() => [...document.querySelectorAll('#dPhr button')].filter((x) => x.offsetWidth).map((x) => x.textContent));
  ok(chips.length >= 3 && /casa/i.test(chips[0]), 'hay respuestas rápidas y «Llego a casa en…» → ' + JSON.stringify(chips.slice(0, 4)));
  await p.click('#dPhr button >> nth=1'); await p.waitForTimeout(1500); s = await st(p);
  ok(s.text.length > 5 && s.bar && /Marta/.test(s.q), 'un toque escribe la frase y pregunta si la envía → ' + JSON.stringify([s.text, s.q]));
  await p.click('#askBtns button.no'); await p.waitForTimeout(600);
  await p.evaluate(() => document.getElementById('dClear').click()); await p.waitForTimeout(600);
  await p.click('#dPhr button >> nth=0'); await p.waitForTimeout(2500); s = await st(p);
  ok(/^Llego a casa en unos \d+ minutos\.$/.test(s.text.trim()), '«Llego a casa en…» calcula los minutos → ' + JSON.stringify(s.text));
  const mins = +(/\d+/.exec(s.text) || [0])[0]; ok(mins >= 10 && mins <= 40, '≈ 10 km en línea recta a 35 km/h: entre 10 y 40 minutos → ' + mins);
  ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await p.ctx.close();
  p = await mk({ places: { home: { a: 41.45, o: 2.25 } } }); reply = 'Llego a casa.'; await dictate(p); await p.waitForTimeout(2000); s = await st(p);
  ok(/^Llego a casa en unos \d+ minutos\.$/.test(s.text.trim()), 'por voz «llego a casa» → ' + JSON.stringify(s.text)); await p.ctx.close();
  p = await mk(); reply = 'Llego a casa.'; await dictate(p); s = await st(p);
  ok(s.text.trim() === 'Llego a casa.', 'sin sitio guardado, «Llego a casa.» es un mensaje normal → ' + JSON.stringify(s.text)); await p.ctx.close();

  console.log('3b) Atajos propios');
  for (const [say, why] of [['Mi dirección.', 'solo el atajo'], ['Pon mi dirección.', 'con «pon»']]) {
    p = await mk({ snips: 'Mi dirección: Calle Mayor 5, 3º B, Barcelona' }); reply = say; await dictate(p); await p.waitForTimeout(1500); s = await st(p);
    ok(s.text.trim() === 'Calle Mayor 5, 3º B, Barcelona', `atajo «${say}» (${why}) escribe la frase → ` + JSON.stringify(s.text)); await p.ctx.close();
  }
  p = await mk({ snips: 'Mi dirección: Calle Mayor 5' }); reply = 'Mi dirección es otra.'; await dictate(p); s = await st(p);
  ok(/otra/.test(s.text) && !/Mayor/.test(s.text), 'una frase que solo contiene el atajo no lo dispara → ' + JSON.stringify(s.text)); await p.ctx.close();

  console.log('3c) App Android: aviso del envío sin tocar');
  for (const on of [false, true]) {
    p = await mk(); await p.addInitScript((on) => { window.__armed = 0; window.PerezNative = { canAutoSend: () => on, armSend: () => { window.__armed++; }, openAccessibility: () => { window.__acc = 1; } }; }, on);
    await p.reload(); await p.waitForTimeout(1500); await p.click('#setBtn'); await p.waitForTimeout(600);
    const r = await p.evaluate(() => ({ vis: !document.getElementById('autoRow').hidden, btn: !document.getElementById('autoBtn').hidden, info: document.getElementById('autoInfo').textContent }));
    ok(r.vis && r.btn === !on && (on ? /Activado/.test(r.info) : /Desactivado/.test(r.info)), `Ajustes muestra el estado del envío sin tocar (${on ? 'activado' : 'desactivado'}) → ` + JSON.stringify(r));
    await p.ctx.close();
  }

  p = await mk(); await p.addInitScript(() => { window.__shared = []; window.PerezNative = { share: (t) => window.__shared.push(t), canAutoSend: () => true }; });
  await p.reload(); await p.waitForTimeout(1500); await p.click('#setBtn'); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById('shareApp').click()); await p.waitForTimeout(600);
  { const sh = await p.evaluate(() => window.__shared); ok(sh.length === 1 && /PerezApp/.test(sh[0]) && /https?:\/\//.test(sh[0]), 'en la app Android, «Compartir» usa el menú del móvil → ' + JSON.stringify(sh).slice(0, 120)); }
  await p.evaluate(() => document.getElementById('bkSave').click()); await p.waitForTimeout(400);
  { const sh = await p.evaluate(() => window.__shared); ok(sh.length === 2 && /"app":"perezapp"/.test(sh[1]), 'la copia de seguridad se manda por el menú de compartir (el WebView no descarga) → ' + sh.length); }
  await p.ctx.close();

  p = await mk({ snips: 'Fecha de hoy: Hoy es {fecha}, son las {hora}.' }); reply = 'Fecha de hoy.'; await dictate(p); await p.waitForTimeout(1500); s = await st(p);
  ok(/^Hoy es \d{1,2} de [a-záéíóú]+ de 20\d\d, son las \d{1,2}:\d\d\.$/.test(s.text.trim()), 'el atajo sustituye {fecha} y {hora} → ' + JSON.stringify(s.text)); await p.ctx.close();

  p = await mk(); await p.addInitScript(() => { window.__awake = []; window.PerezNative = { keepScreenOn: (v) => window.__awake.push(v) }; });
  await p.reload(); await p.waitForTimeout(1500); await p.click('#driveBtn'); await p.waitForTimeout(800);
  { const a2 = await p.evaluate(() => window.__awake); ok(a2.includes(true), 'en la app Android, el modo conducción mantiene la pantalla encendida → ' + JSON.stringify(a2)); }
  await p.ctx.close();

  console.log('4) Primeros pasos');
  p = await mk(); await p.click('#setBtn'); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById('tourOpen').click()); await p.waitForTimeout(600);
  ok(await p.evaluate(() => document.getElementById('tourRoot').classList.contains('open') && !document.getElementById('sheetRoot').classList.contains('open')), 'se abre desde Ajustes');
  await p.click('#tourDrive'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => document.body.classList.contains('driving') && !document.getElementById('tourRoot').classList.contains('open')), 'el paso 3 abre el modo conducción');
  ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await p.ctx.close();

  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
