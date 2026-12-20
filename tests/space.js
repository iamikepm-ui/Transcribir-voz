const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[2] || 8770; const TAG = process.argv[3] || 'a';
const TXT = 'Hola, buenas noches,\nEstoy aquí echando un cigarrito, ahora me tomo un batidito y luego me lavo los dientes.';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, txt, nm] of [[412, 915, TXT, 'corto'], [360, 640, TXT, 'corto'], [412, 915, (TXT + ' ').repeat(9), 'largo'], [412, 915, 'Vale.', 'mini'], [800, 380, TXT, 'corto']]) {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.addInitScript(([l, d, txt]) => { localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); localStorage.setItem('dictado.draft', JSON.stringify(txt)); }, [K.good, dev, txt]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1500); await p.evaluate((v) => { const x = document.getElementById('text'); x.value = v; x.dispatchEvent(new Event('input')); }, txt); await p.waitForTimeout(800);
    const m = await p.evaluate(() => { const t = document.getElementById('text'), bu = document.getElementById('bubble'), sc = document.getElementById('scroll'), c = document.getElementById('chat');
      const r = bu.getBoundingClientRect(), cr = c.getBoundingClientRect();
      return { taScroll: t.scrollTop, taHidden: t.scrollHeight - t.clientHeight, fs: getComputedStyle(t).fontSize, bubbleW: Math.round(r.width), chatW: Math.round(cr.width), used: Math.round((r.height) / sc.clientHeight * 100), scTop: sc.scrollTop, scMax: sc.scrollHeight - sc.clientHeight }; });
    ok(m.taScroll === 0 && m.taHidden <= 1 && !errs.length, `${nm} ${w}x${h}: ${JSON.stringify(m)} ${errs.join('|')}`);
    await p.screenshot({ path: `sp-${TAG}-${nm}-${w}x${h}.png` }); await ctx.close();
  }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close();
})();
