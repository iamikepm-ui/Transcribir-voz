// Contactos con formulario: añadir, cambiar, principal, borrar y deshacer, avisos claros; agenda de la app Android; y el primer toque al abrir no se pierde.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const mk = async (favs, native) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, favs, native]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      localStorage.setItem('dictado.groqKey', JSON.stringify('gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV')); localStorage.setItem('dictado.model', JSON.stringify('groq'));
      if (localStorage.getItem('dictado.favs') === null) localStorage.setItem('dictado.favs', JSON.stringify(favs));
      if (native) window.PerezNative = { canAutoSend: () => false, pickContact: () => setTimeout(() => window.__pzPick('Laura: Taller', '+34 622 000 111'), 50) };
    }, [K.good, dev, favs, native]);
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); return p;
  };
  const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('dictado.favs')));
  const rows = (p) => p.evaluate(() => [...document.querySelectorAll('#cList .crow')].map((r) => r.innerText.replace(/\s*\n\s*/g, '|')));

  let p = await mk(''); await p.waitForTimeout(650);
  await p.evaluate(() => { const r = document.getElementById('mic').getBoundingClientRect(); window.__hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('#mic') !== null; });
  ok(await p.evaluate(() => window.__hit), 'poco después de abrir, el micro ya recibe el toque (la bienvenida no lo tapa)');
  await p.waitForTimeout(700); await p.click('#toPick .add'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => document.activeElement.id === 'cName'), '«Añadir contacto» abre el formulario con el nombre listo para escribir');
  await p.click('#cForm [type=submit]'); ok(/nombre/.test(await p.textContent('#cMsg')), 'sin nombre avisa: ' + await p.textContent('#cMsg'));
  await p.fill('#cName', 'Amor'); await p.fill('#cTel', '601'); await p.click('#cForm [type=submit]'); ok(/teléfono/.test(await p.textContent('#cMsg')), 'teléfono corto avisa: ' + await p.textContent('#cMsg'));
  await p.fill('#cTel', '601901483'); await p.screenshot({ path: 'out/contactos-form.png' }); await p.click('#cForm [type=submit]'); await p.waitForTimeout(600);
  ok(await saved(p) === 'Amor: 601901483', 'se guarda: ' + JSON.stringify(await saved(p)));
  ok(!(await p.evaluate(() => document.getElementById('sheetRoot').classList.contains('open'))) && /Amor/.test(await p.textContent('#toPick')), 'vuelve a la pantalla principal y el contacto ya está ahí');
  await p.click('#setBtn'); await p.waitForTimeout(500); await p.click('#cAdd'); await p.fill('#cName', 'Jordi'); await p.fill('#cAlias', 'Jefe, el jefe'); await p.fill('#cTel', '+34 601 90 14 83'); await p.click('#cForm [type=submit]');
  ok(/Amor/.test(await p.textContent('#cMsg')), 'teléfono repetido avisa: ' + await p.textContent('#cMsg'));
  await p.fill('#cTel', '611 111 111'); await p.click('#cForm [type=submit]'); await p.waitForTimeout(300);
  ok(await saved(p) === 'Amor: 601901483\nJordi / Jefe / el jefe: 611 111 111', 'segundo contacto con otros nombres: ' + JSON.stringify(await saved(p)));
  await p.click('#cList li:nth-child(2) .crow'); ok(await p.inputValue('#cAlias') === 'Jefe, el jefe' && await p.inputValue('#cTel') === '611 111 111', 'al tocarlo se abre con sus datos');
  await p.click('#cFirst'); await p.waitForTimeout(200); let r = await rows(p); ok(/^J\|Jordi.*Principal$/i.test(r[0]) && !/Principal/.test(r[1]), 'pasa a ser el principal: ' + JSON.stringify(r));
  await p.screenshot({ path: 'out/contactos-lista.png' });
  await p.click('#cList li:nth-child(1) .crow'); await p.click('#cDel'); await p.waitForTimeout(300); ok(await saved(p) === 'Amor: 601901483', 'se borra');
  await p.click('#snackBtn'); await p.waitForTimeout(300); ok(/^Jordi/.test(await saved(p)), '«Deshacer» lo devuelve a su sitio');
  ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await p.ctx.close();

  p = await mk('Amor\nAmor 601901483'); await p.waitForTimeout(1300); await p.click('#setBtn'); await p.waitForTimeout(500); r = await rows(p);
  ok(r.length === 2 && /Falta el teléfono/.test(r[0]) && /601901483/.test(r[1]), 'una línea sin teléfono se ve y se explica: ' + JSON.stringify(r)); await p.ctx.close();

  p = await mk('Marta: 600 111 222', true); await p.waitForTimeout(1300); await p.click('#setBtn'); await p.waitForTimeout(500); await p.click('#pickContacts'); await p.waitForTimeout(500);
  ok(await saved(p) === 'Marta: 600 111 222\nLaura Taller: +34 622 000 111', 'app Android: elige de la agenda del móvil → ' + JSON.stringify(await saved(p)));
  ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await p.ctx.close();
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
