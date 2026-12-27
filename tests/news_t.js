// Novedades: se muestran una vez a quien ya usaba la app, no a quien la instala, y se pueden reabrir desde Ajustes.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const b = await chromium.launch();
  const mk = async (welcomed) => { const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([lic, dev, w]) => { if (localStorage.getItem('y')) return; localStorage.setItem('y', '1'); if (w) localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); }, [K.good, devRaw, welcomed]);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); return p; };
  const open = (p) => p.evaluate(() => document.getElementById('newsRoot').classList.contains('open'));
  let p = await mk(true); await p.waitForTimeout(5500);
  ok('quien ya usaba la app ve las novedades', await open(p), 0); await p.screenshot({ path: 'out/x-news.png' });
  const li = await p.evaluate(() => document.querySelectorAll('#newsRoot li').length); ok('con 5 novedades', li === 5, li);
  await p.evaluate(() => document.getElementById('newsOk').click()); await p.waitForTimeout(400);
  ok('«¡Entendido!» las cierra y lo recuerda', !(await open(p)) && (await p.evaluate(() => localStorage.getItem('dictado.newsSeen'))) === '"2026-12c"', await open(p));
  await p.reload(); await p.waitForTimeout(5500); ok('tras recargar no vuelven a salir', !(await open(p)), 0);
  await p.evaluate(() => document.getElementById('setBtn').click()); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById('newsOpen').click()); await p.waitForTimeout(500);
  ok('desde Ajustes se pueden volver a abrir', await open(p), 0); ok('sin errores', !p.errs.length, p.errs); await p.context().close();
  p = await mk(false); await p.waitForTimeout(5500);
  ok('quien instala por primera vez no las ve (y no se acumulan)', !(await open(p)) && (await p.evaluate(() => localStorage.getItem('dictado.newsSeen'))) === '"2026-12c"', 0); await p.context().close();
  // la ayuda, por secciones y con los nombres de tus contactos
  p = await mk(true); await p.evaluate(() => { localStorage.setItem('dictado.newsSeen', '"2026-12c"'); localStorage.setItem('dictado.favs', JSON.stringify('Mi mujer: 600111222\nLaura: 611222333\nOriol: 622333444')); }); await p.reload(); await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('vcOpen').click()); await p.waitForTimeout(500);
  const h = () => p.evaluate(() => { const r = document.getElementById('vcRoot'), s = r.querySelector('.sheet'); return { open: r.querySelectorAll('details[open]').length, all: r.querySelectorAll('details').length, li: r.querySelectorAll('li').length, x: r.textContent, wide: s.scrollWidth > s.clientWidth, tall: s.scrollHeight }; });
  let v = await h(); ok('seis secciones cerradas, todas a la vista', v.all === 6 && v.open === 0 && v.tall < 760 && v.li >= 22 && !v.wide, [v.all, v.open, v.li, v.wide]);
  ok('los ejemplos llevan tus contactos', /Dile a Laura que llego/.test(v.x) && /Dile a Laura y a Oriol/.test(v.x) && !/Marta|Jordi/.test(v.x), v.x.slice(0, 200));
  await p.click('#vcRoot details:nth-of-type(1) summary'); await p.click('#vcRoot details:nth-of-type(2) summary'); await p.waitForTimeout(300); v = await h(); ok('abrir una cierra la otra', v.open === 1 && await p.locator('#vcRoot details:nth-of-type(2) li').first().isVisible(), v.open);
  ok('sin errores en la ayuda', !p.errs.length, p.errs); await p.context().close();
  console.log(bad ? bad + ' FALLOS' : 'TODO OK'); await b.close(); })();
