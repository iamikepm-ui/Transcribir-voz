// Destinatarios habituales con avatar y copia de seguridad (guardar / cargar).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.addInitScript(([lic, dev]) => { if (!localStorage.getItem('x')) { localStorage.setItem('x', '1'); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_SECRETO999"'); localStorage.setItem('dictado.favs', '"Marta: 600111222\\nJordi: 611222333\\nAna García: 622333444\\nPau: 633444555\\nLaia: 644555666"'); localStorage.setItem('dictado.vocab', '"Vilafranca, Barça"'); localStorage.setItem('dictado.favUse', JSON.stringify({ 622333444: 5, 611222333: 2 })); } }, [K.good, devRaw]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2500);
  const pk = await p.evaluate(() => [...document.querySelectorAll('#toPick .pk')].map((b) => ({ n: b.textContent, ini: b.querySelector('.av').textContent, h: b.querySelector('.av').style.getPropertyValue('--h'), vis: !!b.offsetParent })));
  ok('3 destinatarios, los más usados primero', pk.length === 3 && pk[0].n === 'AGAna' && pk[1].n === 'JJordi' && pk.every((x) => x.vis), pk);
  ok('avatar con iniciales y color propio', pk[0].ini === 'AG' && new Set(pk.map((x) => x.h)).size === 3, pk);
  await p.screenshot({ path: 'out/x-chips.png' });
  await p.click('#toPick .pk:nth-child(2)'); await p.waitForTimeout(300);
  let st = await p.evaluate(() => ({ chip: document.getElementById('toChip').hidden ? '' : document.getElementById('toName').textContent, on: [...document.querySelectorAll('#toPick .pk.on')].map((b) => b.textContent), av: document.getElementById('toAv').textContent }));
  ok('un toque elige a Jordi (chip con avatar)', /Jordi/.test(st.chip) && st.on.join() === 'JJordi' && st.av === 'J', st);
  await p.click('#toPick .pk:nth-child(2)'); await p.waitForTimeout(300);
  st = await p.evaluate(() => ({ chip: document.getElementById('toChip').hidden, on: document.querySelectorAll('#toPick .pk.on').length })); ok('otro toque lo quita', st.chip === true && st.on === 0, st);
  // copia de seguridad
  await p.evaluate(() => document.getElementById('setBtn').click()); await p.waitForTimeout(600);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.evaluate(() => document.getElementById('bkSave').click())]);
  const file = await dl.path(); const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok('la copia lleva contactos, palabras e historial', j.app === 'perezapp' && /Marta/.test(j.data['dictado.favs']) && /Vilafranca/.test(j.data['dictado.vocab']), Object.keys(j.data));
  ok('la copia NO lleva la clave de Groq ni la licencia', !JSON.stringify(j).includes('SECRETO999') && !JSON.stringify(j).includes(K.good) && !('dictado.groqKey' in j.data), Object.keys(j.data));
  // borra y restaura
  await p.evaluate(() => { localStorage.setItem('dictado.favs', '"Otro: 600000000"'); localStorage.setItem('dictado.vocab', '""'); });
  const tmp = path.join('.tmp', 'copia-test.json'); fs.writeFileSync(tmp, JSON.stringify(j));
  await Promise.all([p.waitForNavigation({ timeout: 8000 }).catch(() => null), p.setInputFiles('#bkFile', tmp)]); await p.waitForTimeout(2500);
  const back = await p.evaluate(() => ({ favs: localStorage.getItem('dictado.favs'), vocab: localStorage.getItem('dictado.vocab'), key: localStorage.getItem('dictado.groqKey') }));
  ok('cargar la copia restaura contactos y palabras', /Marta/.test(back.favs) && /Vilafranca/.test(back.vocab), back); ok('y conserva la clave de Groq de este móvil', /SECRETO999/.test(back.key || ''), back);
  // un archivo que no es una copia
  fs.writeFileSync(tmp, '{"hola":1}'); await p.evaluate(() => document.getElementById('setBtn').click()); await p.waitForTimeout(500);
  await p.setInputFiles('#bkFile', tmp); await p.waitForTimeout(600);
  ok('un archivo ajeno se rechaza con aviso', /no es una copia|not a PerezApp/i.test(await p.evaluate(() => document.getElementById('toast').textContent)), await p.evaluate(() => document.getElementById('toast').textContent));
  ok('sin errores', !errs.length, errs); await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();
