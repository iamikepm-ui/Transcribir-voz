// «Enviado a…» / «No se ha enviado…» en grande, sin tapar el mensaje ni parar los toques; se quita solo; y mientras lee en voz alta se nota en pantalla
const { chromium } = require('playwright'); const fs = require('fs'); const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
(async () => { const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };
  await Promise.all([[390, 844, 0], [360, 640, 0], [390, 844, 1], [360, 640, 1], [740, 360, 1]].map(async ([w, h, dr]) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([l, d]) => { const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12c'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('favs', 'Marta: 600111222'); S('optMore', false); S('optAskAlways', false);
      window.__ids = []; window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => window.__ids.push(id), ttsStop() {}, srStop() {}, srStart() {} }; }, [K.good, K.device.replace(/-/g, '')]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(1300); const id = w + '×' + h + (dr ? ' conducción: ' : ' normal: ');
    await p.evaluate(() => { const x = document.getElementById('text'); x.value = 'Llego tarde.'; x.dispatchEvent(new Event('input')); }); if (dr) { await p.click('#driveBtn'); await p.waitForTimeout(400); }
    await p.evaluate((d) => document.getElementById(d ? 'dRead' : 'speak').click(), dr); await p.waitForTimeout(500); const on = await p.evaluate(() => document.body.classList.contains('saying'));
    await p.evaluate(() => window.__ids.splice(0).forEach((i) => window.__pzTTS.end(i))); await p.waitForTimeout(700); ok(on && !await p.evaluate(() => document.body.classList.contains('saying')), id + 'se marca mientras lee y se quita al acabar');
    for (const good of [true, false]) { await p.evaluate((g) => window.__pzSent(g), good); await p.waitForTimeout(600);
      const r = await p.evaluate(() => { const f = document.getElementById('sentCard'), a = f.getBoundingClientRect(), m = document.querySelector(document.body.classList.contains('driving') ? '#dtext .dmsg' : '#text').getBoundingClientRect(), x = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2);
        return { show: !f.hidden, cls: f.className, t: f.textContent.trim(), out: a.top < 0 || a.left < 0 || a.right > innerWidth || a.bottom > innerHeight, over: innerHeight > innerWidth && m.height > 0 && m.bottom > a.top + 2 && m.top < a.bottom, pass: !f.contains(x) }; });
      ok(r.show && r.cls === (good ? 'ok' : 'bad') && (good ? /^Enviado/ : /^No se ha enviado/).test(r.t) && !r.out && !r.over && r.pass, id + (good ? 'enviado' : 'no enviado') + ' → ' + JSON.stringify(r)); }
    await p.waitForTimeout(5000); ok(await p.evaluate(() => document.getElementById('sentCard').hidden) && !errs.length, id + 'el aviso se quita solo ' + errs.join('|')); await ctx.close();
  })); await b.close(); console.log(bad ? 'FALLOS: ' + bad : 'TODO OK'); process.exit(bad ? 1 : 0); })();
