const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const dev = K.device.replace(/-/g, '');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => { const b = await chromium.launch();
  // pantalla de clave (sin licencia)
  { const p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'es-ES', deviceScaleFactor: 2 }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(400); await p.screenshot({ path: 'b-splash.png', clip: { x: 0, y: 250, width: 390, height: 300 } });
    await p.waitForTimeout(1600);
    const r = await p.evaluate(() => [...document.querySelectorAll('.pzapp')].filter((e) => e.offsetWidth).map((e) => (e.closest('h2,small,b,p,div,h1') || e).textContent.trim().slice(0, 60)));
    ok(r.length >= 2, 'pantalla de clave, «App» en verde en: ' + JSON.stringify(r));
    await p.screenshot({ path: 'b-lock.png', clip: { x: 0, y: 0, width: 390, height: 330 } });
    await p.click('#trialGo'); await p.waitForTimeout(700); await p.screenshot({ path: 'b-welcome.png', clip: { x: 0, y: 60, width: 390, height: 200 } });
    await p.click('#welcomeOk'); await p.waitForTimeout(300);
    await p.click('#setBtn'); await p.waitForTimeout(600); await p.screenshot({ path: 'b-ajustes.png', clip: { x: 0, y: 60, width: 390, height: 360 } });
    // cambiar de idioma varias veces: sin «AppApp»
    await p.evaluate(() => document.querySelectorAll('#setNav button')[1].click()); for (const l of ['ca', 'de', 'en', 'es']) { await p.selectOption('#optUiLang', l); await p.waitForTimeout(250); }
    const txt = await p.evaluate(() => document.body.innerText);
    ok(!/AppApp|PerezPerez/.test(txt), 'tras cambiar 4 veces de idioma no se duplica: ' + (txt.match(/[^\n]{0,25}PerezApp[^\n]{0,25}/g) || []).slice(0, 4).join(' | '));
    ok(await p.evaluate(() => document.querySelector('.sharecard b').textContent) === '🎁 Recomienda PerezApp', 'Ajustes en castellano otra vez: ' + await p.evaluate(() => document.querySelector('.sharecard b').textContent));
    await p.selectOption('#optUiLang', 'de'); await p.waitForTimeout(300); await p.screenshot({ path: 'b-ajustes-de.png', clip: { x: 0, y: 60, width: 390, height: 360 } });
    await p.selectOption('#optUiLang', 'es');
    await p.evaluate(() => { const t = document.getElementById('toast'); t.textContent = '✓ PerezApp activada'; t.classList.add('show'); }); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !!document.querySelector('#toast .pzapp')), 'aviso: ' + await p.textContent('#toast'));
    await p.screenshot({ path: 'b-toast.png', clip: { x: 0, y: 0, width: 390, height: 80 } });
    // el mensaje del usuario nunca se colorea
    await p.evaluate(() => { const x = document.getElementById('text'); x.value = 'Prueba PerezApp'; x.dispatchEvent(new Event('input')); });
    ok(!errs.length, 'sin errores ' + errs.join(' | ')); await p.close(); }
  { const p = await b.newPage({ viewport: { width: 390, height: 400 }, deviceScaleFactor: 2 }); await p.goto('http://127.0.0.1:8770/privacidad.html'); await p.screenshot({ path: 'b-priv.png' }); await p.close(); }
  { const p = await b.newPage({ viewport: { width: 390, height: 200 }, deviceScaleFactor: 2 }); await p.goto('http://127.0.0.1:8770/generador/'); await p.waitForTimeout(500); await p.screenshot({ path: 'b-gen.png', clip: { x: 0, y: 0, width: 390, height: 90 } }); await p.close(); }
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); })();
