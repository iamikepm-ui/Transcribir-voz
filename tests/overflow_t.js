// Textos cortados o que se salen de su botón, en los 7 idiomas y en pantalla estrecha (360 px): pantalla principal, Ajustes, historial, órdenes de voz, conducción.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const loc of ['es-ES', 'ca-ES', 'en-GB', 'fr-FR', 'it-IT', 'de-DE', 'pt-PT']) {
    const ctx = await b.newContext({ locale: loc, viewport: { width: 360, height: 740 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([l, d]) => { localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12c"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      localStorage.setItem('dictado.favs', JSON.stringify('Marta: 600 111 222\nJordi: 600 333 444')); }, [K.good, dev]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1800);
    const scan = (sel) => p.evaluate((sel) => {
      const root = document.querySelector(sel), out = [];
      for (const e of root.querySelectorAll('button, a.btn, label .lbl, h2, .chip, select, .tochip, small, b')) {
        if (!e.textContent.trim() || e.closest('.swatches, .colors, [role=radiogroup]')) continue;   // sin texto (colores): fila que se desplaza
        if (!e.offsetWidth || e.closest('[aria-hidden="true"]') || e.closest('.magic') || e.closest('.dest')) continue;   // los carruseles se desplazan a propósito
        const cs = getComputedStyle(e); if (cs.textOverflow === 'ellipsis' && e.scrollWidth <= e.clientWidth + 1) continue;
        const r = e.getBoundingClientRect();
        if (e.scrollWidth > e.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && e.tagName !== 'SELECT') out.push((e.id || e.className || e.tagName) + ': «' + e.textContent.trim().slice(0, 40) + '» ' + e.scrollWidth + '>' + e.clientWidth);
        else if (r.right > innerWidth + 1 || r.left < -1) out.push((e.id || e.className || e.tagName) + ': «' + e.textContent.trim().slice(0, 40) + '» fuera de pantalla');
      }
      return out;
    }, sel);
    const views = [['principal', null, 'main.app, .app'], ['Ajustes', '#setBtn', '#sheetRoot .sheet'], ['historial', '#histBtn', '#histRoot .sheet'], ['conducción', '#driveBtn', '#drive']];
    for (const [name, btn, sel] of views) {
      if (btn) { await p.evaluate((b) => document.querySelector(b).click(), btn); await p.waitForTimeout(500); }
      const bad = await scan(sel.split(',')[0]);
      if (name === 'Ajustes') for (let i = 1; i < 7; i++) {   // un apartado por pestaña: se miran todos
        await p.evaluate((i) => document.querySelectorAll('#setNav button')[i].click(), i); bad.push(...await scan(sel));
      }
      ok(!bad.length, `${loc.slice(0, 2)} · ${name}` + (bad.length ? ' → ' + bad.slice(0, 6).join(' | ') : ''));
      if (btn) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
    }
    if (errs.length) ok(false, 'errores: ' + errs.join(' | '));
    await ctx.close();
  }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
