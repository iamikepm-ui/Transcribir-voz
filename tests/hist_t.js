// Historial con destinatario, favoritos ⭐ y búsqueda; notas por voz («Apunta…»); resumir audios largos.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 320))); if (!c) bad++; };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const old = []; for (let i = 0; i < 31; i++) old.push({ t: 'Mensaje antiguo número ' + i, d: Date.now() - (i + 1) * 60000 }); old[30].t = 'El código del garaje es 4471';
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', permissions: ['microphone'] });
  await ctx.addInitScript(([lic, dev, old]) => { if (localStorage.getItem('x')) return; localStorage.setItem('x', '1'); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12c"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_x"'); localStorage.setItem('dictado.optAiFix', 'false'); localStorage.setItem('dictado.silence', '0'); localStorage.setItem('dictado.favs', '"Marta: 600111222\\nJordi: 611222333"'); localStorage.setItem('dictado.hist', JSON.stringify(old.slice(0, 30))); window.open = () => ({}); }, [K.good, devRaw, old]);
  let say = 'Hola.'; const chat = []; await ctx.route('https://api.groq.com/**', (r) => { const u = r.request().url(); if (/chat/.test(u)) { chat.push(1); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: 'Resumen corto.' } }] }) }); } r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: say }) }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2400);
  const dict = async (t) => { say = t; await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(3200); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(2600); };
  const H = () => p.evaluate(() => JSON.parse(localStorage.getItem('dictado.hist') || '[]'));
  // favorito antiguo que no caduca
  await p.evaluate(() => document.getElementById('histBtn').click()); await p.waitForTimeout(500);
  ok('con más de 5 mensajes aparece el buscador', await p.evaluate(() => !document.getElementById('histQ').hidden), 0);
  await p.fill('#histQ', 'numero 29'); await p.waitForTimeout(300);
  let rows = await p.evaluate(() => [...document.querySelectorAll('#hist li')].map((l) => l.textContent.slice(0, 40)));
  ok('la búsqueda filtra (sin tildes)', rows.length === 1 && /número 29/.test(rows[0]), rows);
  await p.click('#hist li .hmore'); await p.click('#hist li .star'); await p.waitForTimeout(300); await p.fill('#histQ', ''); await p.waitForTimeout(300);
  rows = await p.evaluate(() => [...document.querySelectorAll('#hist li')].map((l) => ({ pin: l.classList.contains('pin'), t: l.textContent.slice(0, 30) })));
  ok('⭐ lo sube arriba del todo', rows[0].pin && /número 29/.test(rows[0].t), rows[0]);
  await p.screenshot({ path: 'out/x-hist.png' });
  await p.evaluate(() => document.getElementById('histClose').click());
  // dictado con destinatario → queda en el historial con su nombre
  await dict('Dile a Marta que llego en diez minutos'); await p.evaluate(() => document.getElementById('wa').addEventListener('click', (e) => e.preventDefault(), { capture: true })); await p.evaluate(() => document.getElementById('wa').click()); await p.waitForTimeout(400);
  let h = await H(); ok('el historial guarda para quién era', h.some((x) => /Llego en diez/.test(x.t) && x.to === 'Marta'), h.slice(0, 2));
  ok('el favorito antiguo sigue ahí aunque haya más de 30', h.some((x) => x.p && /número 29/.test(x.t)) && h.filter((x) => !x.p).length <= 30, h.length);
  // notas por voz
  await p.evaluate(() => { const t = document.getElementById('text'); t.value = ''; t.dispatchEvent(new Event('input')); }); await p.waitForTimeout(300);
  await dict('Apunta comprar pan y leche.');
  let st = await p.evaluate(() => ({ text: document.getElementById('text').value, notes: JSON.parse(localStorage.getItem('dictado.notes') || '[]'), snack: document.getElementById('snackMsg').textContent, n: document.getElementById('notesN').textContent }));
  ok('«Apunta…» guarda una nota y no escribe mensaje', st.text === '' && st.notes.length === 1 && st.notes[0].t === 'Comprar pan y leche' && st.n === '1', st);
  await dict('Recuérdame que llame al taller mañana'); st = await p.evaluate(() => JSON.parse(localStorage.getItem('dictado.notes'))); ok('«Recuérdame que…» también', st.length === 2 && st[0].t === 'Llame al taller mañana', st);
  await p.evaluate(() => document.getElementById('snackBtn').click()); await p.waitForTimeout(400);
  st = await p.evaluate(() => ({ text: document.getElementById('text').value, notes: JSON.parse(localStorage.getItem('dictado.notes')).length })); ok('«Al mensaje» lo devuelve al mensaje y quita la nota', /Recuérdame que llame al taller/.test(st.text) && st.notes === 1, st);
  await dict('y apunta la matrícula'); st = await p.evaluate(() => ({ text: document.getElementById('text').value, notes: JSON.parse(localStorage.getItem('dictado.notes')).length })); ok('a mitad de un mensaje, «apunta» es texto normal', st.notes === 1 && /apunta la matrícula/i.test(st.text), st);
  await p.evaluate(() => { document.getElementById('histBtn').click(); document.getElementById('tabNotes').click(); }); await p.waitForTimeout(400);
  ok('la pestaña Notas muestra la nota', await p.evaluate(() => !document.getElementById('notes').hidden && /Comprar pan y leche/.test(document.getElementById('notes').textContent) && document.getElementById('hist').hidden), 0);
  await p.screenshot({ path: 'out/x-notes.png' });
  await p.click('#notes li .hmore'); await p.click('#notes li .hdel'); await p.waitForTimeout(300); ok('✓ borra la nota', (await p.evaluate(() => JSON.parse(localStorage.getItem('dictado.notes')).length)) === 0, 0);
  ok('sin errores', !errs.length, errs); await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();
