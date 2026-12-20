// La app cabe entera en cualquier móvil: nada cortado abajo, nada fuera de la pantalla. Y, en Android, hueco para la barra de botones cuando tapa la app.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
const AND = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  // [ancho, alto de la app, alto de la pantalla (0 = no Android), hueco esperado]
  const cases = [[320, 568, 0, 0], [360, 640, 0, 0], [360, 740, 0, 0], [375, 667, 0, 0], [393, 780, 0, 0], [412, 818, 0, 0], [430, 932, 0, 0],
    [412, 818, 906, 0],    // Android normal: el sistema ya quita su barra (906 − 818 = 88)
    [412, 861, 906, 48],   // Android con la barra de botones encima de la app (906 − 861 = 45: solo falta la barra de estado)
    [360, 700, 740, 48], [384, 760, 832, 0]];
  for (const [w, h, sh, pad] of cases) for (const text of ['', 'Hola Marta, llego en diez minutos. ¿Quieres que pase a por pan?']) {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: w, height: h }, serviceWorkers: 'block', ...(sh ? { userAgent: AND } : {}) });
    await ctx.addInitScript(([l, d, sh]) => { localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      if (sh) Object.defineProperty(screen, 'height', { get: () => sh }); }, [K.good, dev, sh]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1600);
    if (text) { await p.evaluate((v) => { const t = document.getElementById('text'); t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); }, text); await p.waitForTimeout(500); }
    const m = await p.evaluate(() => {
      const R = (e) => e.getBoundingClientRect(), app = document.querySelector('.app'), chat = document.getElementById('chat');
      const parts = [...app.children].filter((e) => e.offsetHeight && !e.classList.contains('sr'));
      const low = Math.max(...[...app.querySelectorAll('button, a, span, canvas, textarea')].filter((e) => e.offsetWidth && !e.closest('#scroll')).map((e) => R(e).bottom));
      const wide = [...app.querySelectorAll('.dock *, header *, .dest > *')].filter((e) => e.offsetWidth && (R(e).right > innerWidth + 0.5 || R(e).left < -0.5)).length;
      const clipped = parts.filter((e) => e !== chat && e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflowY !== 'visible').map((e) => e.id || e.className);
      return { low: Math.round(low), ih: innerHeight, pad: getComputedStyle(document.documentElement).getPropertyValue('--navpad').trim() || '0px', chat: Math.round(R(chat).height), wide, clipped, doc: document.documentElement.scrollHeight };
    });
    const limit = m.ih - pad;
    ok(m.low <= limit + 0.5 && m.pad === pad + 'px' && !m.wide && !m.clipped.length && m.doc <= m.ih && m.chat >= Math.min(230, h * 0.36),
      `${w}×${h}${sh ? ' (Android, pantalla ' + sh + ')' : ''}${text ? ' con texto' : ''}: lo último acaba en ${m.low} de ${limit} · mensajes ${m.chat} px (${Math.round(m.chat / h * 100)} %) · hueco ${m.pad}` + (m.wide ? ' · ' + m.wide + ' fuera por los lados' : '') + (m.clipped.length ? ' · cortados: ' + m.clipped : ''));
    if (errs.length) ok(false, 'errores: ' + errs.join(' | '));
    if (!text && (w === 412 && h === 861 || w === 360 && h === 640)) await p.screenshot({ path: require('path').join(__dirname, 'out', `fit-${w}x${h}.png`) });
    await ctx.close();
  }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
