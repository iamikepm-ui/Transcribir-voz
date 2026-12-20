const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const orig = fs.readFileSync('.tmp/app/sw.js', 'utf8');
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(([lic, dev]) => { if (!localStorage.getItem('x')) { localStorage.setItem('x', '1'); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); } }, [K.good, devRaw]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2500); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(2500);
  ok('primera instalación: no avisa', !(await p.evaluate(() => document.getElementById('snack').classList.contains('show') && /versión nueva|new version/i.test(document.getElementById('snackMsg').textContent))), 0);
  try {
    fs.writeFileSync('.tmp/app/sw.js', orig + '\n// cambio ' + Date.now() + '\n');   // «publica» una versión nueva
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); }); await p.waitForTimeout(3000);
    const st = await p.evaluate(() => ({ shown: document.getElementById('snack').classList.contains('show'), msg: document.getElementById('snackMsg').textContent, btn: document.getElementById('snackBtn').textContent }));
    ok('versión nueva: aparece «Actualizar»', st.shown && /versión nueva|new version/i.test(st.msg) && /Actualizar|Refresh/i.test(st.btn), st);
    await Promise.all([p.waitForNavigation({ timeout: 8000 }).catch(() => null), p.evaluate(() => document.getElementById('snackBtn').click())]); await p.waitForTimeout(2000);
    ok('el botón recarga la app', await p.evaluate(() => !!document.getElementById('mic')), 0);
  } finally { fs.writeFileSync('.tmp/app/sw.js', orig); }
  ok('sin errores', !errs.length, errs); await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();
