// Tarjeta de inicio en varios tamaños: ¿cabe entera? ¿usa el ancho? Capturas.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770; const TAG = process.argv[4] || 'n';
const OUT = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const cases = [[412, 760, 'es-ES', {}], [412, 760, 'es-ES', { trial: 1 }], [360, 640, 'es-ES', {}], [360, 640, 'de-DE', { trial: 1 }], [390, 844, 'es-ES', {}], [412, 915, 'es-ES', {}], [375, 667, 'ca-ES', { light: 1 }], [800, 380, 'es-ES', {}]];
  for (const [w, h, loc, o] of cases) {
    const ctx = await b.newContext({ locale: loc, viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(([l, d, o]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"');
      if (o.trial) { const n = Date.now(); localStorage.setItem('perezapp.trial', JSON.stringify({ start: n, seen: n })); }
      else { localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); }
      if (o.light) localStorage.setItem('dictado.theme', JSON.stringify('light'));
    }, [K.good, dev, o]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2200);
    const m = await p.evaluate(() => {
      const card = document.getElementById('hint'), chat = document.getElementById('chat'), c = card.getBoundingClientRect(), ch = chat.getBoundingClientRect();
      const cut = [...card.querySelectorAll('button, b, span, img')].filter((e) => e.offsetWidth && (e.getBoundingClientRect().bottom > ch.bottom + 0.5 || e.getBoundingClientRect().right > ch.right + 0.5));
      const trunc = [...card.querySelectorAll('.hintwrite, .trialchip span')].filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
      return { cardW: Math.round(c.width), chatW: Math.round(ch.width), screenW: innerWidth, fits: card.scrollHeight <= card.clientHeight + 1 && c.bottom <= ch.bottom + 0.5, cut: cut.length, trunc,
        status: getComputedStyle(document.getElementById('status')).display, logo: getComputedStyle(card.querySelector('img')).display, desc: getComputedStyle(card.querySelector(':scope > span')).display, chatH: Math.round(ch.height) };
    });
    const name = `${TAG}-${w}x${h}${o.trial ? '-prueba' : ''}${o.light ? '-claro' : ''}-${loc.slice(0, 2)}`;
    ok(m.fits && !m.cut && !m.trunc.length, `${name}: tarjeta ${m.cardW}/${m.chatW} px de ancho (pantalla ${m.screenW}), recuadro ${m.chatH} px de alto, cabe=${m.fits}, cortados=${m.cut}, textos cortados=${JSON.stringify(m.trunc)} · logo ${m.logo} · explicación ${m.desc} · línea de estado ${m.status}`);
    if (errs.length) ok(false, 'errores ' + errs.join(' | '));
    await p.screenshot({ path: OUT + 'd-' + name + '.png' });
    await ctx.close();
  }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close();
})();
