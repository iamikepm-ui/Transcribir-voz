// Ajustes por pestañas (un apartado cada vez) e historial en filas: tocar el mensaje lo usa y «⋮» enseña el resto.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[320, 568], [390, 844]]) {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([l, d]) => { if (localStorage.getItem('x')) return; localStorage.setItem('x', '1'); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12c"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      localStorage.setItem('dictado.favs', '"Marta: 600111222\\nJordi: 611222333"'); localStorage.setItem('dictado.hist', JSON.stringify([{ t: 'Llego tarde.', d: Date.now() }, { t: 'Compra pan.', d: Date.now() - 6e4 }])); }, [K.good, dev]);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1300);
    const tabs = () => p.evaluate(() => [...document.querySelectorAll('#setNav button')].map((x) => { const r = x.getBoundingClientRect(); return { n: x.textContent, on: x.classList.contains('on'), h: r.height, fit: r.left >= 0 && r.right <= innerWidth }; }));
    await p.click('#setBtn'); await p.waitForTimeout(600); let ts = await tabs();
    ok(ts.length === 7 && ts.every((x) => x.fit && x.h >= 44), w + ' · las 7 pestañas se ven enteras y se pulsan bien → ' + ts.map((x) => x.n).join(', '));
    ok(ts[0].on && await p.locator('#favBox').isVisible() && !(await p.locator('#optTheme').isVisible()), 'empieza en los contactos y solo se ve ese apartado');
    const want = ['cAdd', 'optUiLang', 'hfBtn', 'optFresh', 'optTheme', 'bkSave', 'vcOpen'], seen = [];
    for (let i = 0; i < 7; i++) { await p.locator('#setNav button').nth(i).click(); seen.push(await p.evaluate((ids) => ids.filter((x) => (document.getElementById(x).closest('.opt') || document.getElementById(x)).offsetWidth).join(), want)); }
    ok(seen.join() === want.join(), 'cada pestaña enseña lo suyo → ' + seen.join());
    const lost = await p.evaluate(() => { const s = document.querySelector('#sheetRoot .sheet'), bs = [...document.querySelectorAll('#setNav button')], els = [...s.querySelectorAll('.opt')].filter((e) => !e.hidden && getComputedStyle(e).display !== 'none'); const got = new Set(); bs.forEach((x) => { x.click(); els.forEach((e) => e.offsetWidth && got.add(e)); }); return els.filter((e) => !got.has(e)).map((e) => e.textContent.trim().slice(0, 30)); });
    ok(!lost.length, 'ningún ajuste se queda sin pestaña ' + lost.join(' | '));
    await p.click('#setClose'); await p.waitForTimeout(400); await p.click('#setBtn'); await p.waitForTimeout(500); ok((await tabs())[0].on, 'al volver a abrir, otra vez en los contactos');
    await p.click('#setClose'); await p.waitForTimeout(400); await p.click('#histBtn'); await p.waitForTimeout(500);
    const li = p.locator('#histRoot li:not(.empty)').first(); ok(!(await li.locator('.del').isVisible().catch(() => false)), 'historial: el botón de borrar no estorba');
    await li.locator('.hmore').click(); const y = await li.evaluate((e) => ({ m: e.querySelector('.hmore').getBoundingClientRect().top - e.getBoundingClientRect().top, vis: [...e.querySelectorAll('.chip')].filter((x) => x.offsetWidth && x.offsetHeight >= 44).length }));
    ok(y.vis === 4 && y.m < 5, '«⋮» enseña favorito, usar y borrar, y no se mueve de sitio ' + JSON.stringify(y));
    await li.locator('.hmore').click(); await p.locator('#histRoot li:not(.empty)').nth(1).locator('.t').click(); await p.waitForTimeout(500);
    ok((await p.inputValue('#text')) === 'Compra pan.', 'tocar un mensaje lo vuelve a poner → ' + await p.inputValue('#text'));
    ok(!errs.length, 'sin errores ' + errs.join()); await ctx.close();
  }
  await b.close(); console.log(fails ? fails + ' FALLOS' : 'TODO OK'); process.exit(fails ? 1 : 0);
})();
