// App Android: el «sí» arma el envío con el texto exacto, dice la verdad (enviado / no enviado / falta el permiso) y el segundo destinatario también sale solo.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2])); const dev = K.device.replace(/-/g, ''); const PORT = process.argv[3] || 8770;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const mk = async (perm, favs, reply, answer) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, perm, favs, answer]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d);
      S('groqKey', 'gsk_PRUEBA_ABCDEFGHIJKLMNOPQRSTUV'); S('model', 'groq'); S('favs', favs); S('optAiFix', false); S('optAskAlways', true); S('silence', 0);
      window.__armed = []; window.__said = []; window.__opened = []; window.__acc = [];
      window.PerezNative = { canAutoSend: () => perm, armSend: () => window.__armed.push(null), armSendText: (x) => window.__armed.push(x), openAccessibility: () => window.__acc.push('acc'), openAppInfo: () => window.__acc.push('app'),
        ttsSpeak: (x, l, id) => { window.__said.push(x); setTimeout(() => window.__pzTTS && window.__pzTTS.end(id), 20); }, ttsStop() {}, srStart: () => setTimeout(() => { window.__pzSR.res([answer]); window.__pzSR.end(); }, 60), srStop() {} };
      window.open = (u) => { window.__opened.push(u); window.__hide(true); return {}; };
      let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid }); window.__hide = (v) => { hid = v; document.dispatchEvent(new Event('visibilitychange')); };
    }, [K.good, dev, perm, favs, answer]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: reply }) }));
    const p = await ctx.newPage(); p.ctx = ctx; p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1300);
    p.st = () => p.evaluate(() => ({ armed: __armed, said: __said, opened: __opened, status: document.getElementById('status').textContent, snack: document.getElementById('snack').classList.contains('show') ? document.getElementById('snackMsg').textContent : '' }));
    return p;
  };
  const dictate = async (p) => { await p.click('#mic'); await p.waitForTimeout(2500); await p.click('#mic'); await p.waitForFunction(() => window.__opened.length, null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(300); };

  const MSG = 'Llego en 10 minutos & te llamo. ¿Vale?';
  let p = await mk(true, 'Marta: 600111222', MSG, 'sí'); await dictate(p); let s = await p.st();
  ok(s.armed.length === 1 && s.armed[0] === await p.inputValue('#text') && /10 minutos & te llamo/.test(s.armed[0]), 'con permiso, arma el envío con el texto exacto → ' + JSON.stringify(s.armed));
  ok(/wa\.me\/34600111222/.test(s.opened[0]) && s.said.some((x) => /Enviando a Marta/.test(x)), 'y abre el chat de Marta');
  await p.evaluate(() => window.__pzSent(true)); await p.waitForTimeout(200); s = await p.st(); ok(/Enviado a Marta/.test(s.status) && s.said.some((x) => x === 'Enviado a Marta'), 'cuando WhatsApp lo manda, lo dice: ' + s.status);
  await p.evaluate(() => window.__pzSent(false)); await p.waitForTimeout(200); s = await p.st(); ok(/No se ha enviado/.test(s.status) && s.said.some((x) => /No se ha enviado/.test(x)), 'si no se ha mandado, también: ' + s.status);
  ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await p.ctx.close();

  p = await mk(false, 'Marta: 600111222', 'Llego tarde.', 'sí'); await dictate(p); s = await p.st();
  ok(!s.armed.length && s.said.some((x) => /Falta que toques Enviar/.test(x)) && !s.said.some((x) => /Enviando/.test(x)), 'sin permiso no dice que lo envía → ' + JSON.stringify(s.said));
  await p.evaluate(() => window.__hide(false)); await p.waitForTimeout(1300); s = await p.st(); ok(/falta un permiso/.test(s.snack), 'al volver avisa de que falta el permiso: ' + s.snack);
  await p.click('#snackBtn'); await p.waitForTimeout(1300);
  ok(await p.evaluate(() => { const r = document.getElementById('autoSteps').getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }), '«Activar» lleva a los pasos del permiso'); await p.screenshot({ path: 'out/permiso.png' });
  await p.click('#autoBtn'); await p.click('#autoApp'); ok((await p.evaluate(() => __acc.join())) === 'acc,app', 'los dos botones abren su pantalla del móvil');
  ok(!p.errs.length, 'sin errores ' + p.errs.join(' | ')); await p.ctx.close();
  // el aviso del permiso está a la vista en la pantalla principal, y conduciendo la pregunta no tapa el mensaje
  for (const perm of [false, true]) {
    p = await mk(perm, 'Marta: 600111222', 'Llego tarde.', 'sí'); ok(await p.locator('#autoChip').isVisible() === !perm, perm ? 'con permiso, sin aviso' : 'sin permiso, aviso en la pantalla principal');
    if (perm) { await p.click('#driveBtn'); for (const [w, h] of [[390, 844], [320, 568], [740, 360]]) { await p.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await p.waitForTimeout(300); await p.setViewportSize({ width: w, height: h });
      const r = await p.evaluate(async () => { const x = document.getElementById('text'); x.value = 'Hola Marta,\nLlego a las ocho y media, hay atasco en la ronda y no sé si podré pasar por el pan.'; x.dispatchEvent(new Event('input')); document.getElementById('drive').classList.add('asking'); document.getElementById('askQ').textContent = '¿Se lo envío a Marta?'; document.getElementById('askBtns').innerHTML = '<button class="yes">Sí</button><button class="no">No</button>'; document.getElementById('askBar').hidden = false; await new Promise((f) => setTimeout(f, 700));
        const m = document.querySelector('#dtext .dmsg').getBoundingClientRect(), a = document.getElementById('askBar').getBoundingClientRect(); return { over: m.right > a.left && m.left < a.right && m.bottom > a.top + 1 && m.top < a.bottom, in: a.bottom <= innerHeight && a.top >= 0, m: [m.top, m.bottom], a: [a.top, a.bottom] }; }); ok(!r.over && r.in, `la pregunta no tapa el mensaje a ${w}×${h} → ` + JSON.stringify(r)); } }
    else { await p.click('#autoChip'); await p.waitForTimeout(1200); ok(await p.locator('#autoBtn').isVisible(), '«Activar» lleva al permiso'); }
    await p.ctx.close();
  }
  p = await mk(true, 'Marta: 600111222\nJordi: 611222333', 'Llego tarde. Envíaselo a Marta y a Jordi.', 'sí'); await dictate(p);
  await p.evaluate(() => { window.__pzSent(true); window.__hide(false); }); await p.waitForTimeout(2200); s = await p.st();
  ok(s.armed.length === 2 && /34611222333/.test(s.opened[1] || ''), 'a dos personas: el segundo también se envía solo → ' + JSON.stringify([s.armed, s.opened.map((u) => u.slice(0, 26)), s.said]));
  await p.ctx.close();
  // reinstalar: se copian los datos en una app y se pegan en la pantalla de licencia de la nueva
  p = await mk(true, 'Marta: 600111222', '', 'sí'); await p.evaluate(() => document.getElementById('xferCopy').click()); await p.waitForTimeout(300); const code = await p.inputValue('#xferBox'); await p.ctx.close();
  { const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); p = await ctx.newPage(); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1300);
    ok(await p.locator('#licInput').count() === 1 && !(await p.evaluate(() => localStorage.getItem('perezapp.license'))), 'app recién instalada: sin licencia');
    await p.evaluate(() => document.querySelector('[aria-controls=paneHave], #tabHave').click()); await p.fill('#licInput', code); await p.click('#licGo'); await p.waitForTimeout(3000);
    const r = await p.evaluate(() => ({ f: JSON.parse(localStorage.getItem('dictado.favs')), ok: document.getElementById('mic').getBoundingClientRect().width > 0 && document.elementFromPoint(innerWidth / 2, document.getElementById('mic').getBoundingClientRect().top + 40).closest('#mic') !== null }));
    ok(r.f === 'Marta: 600111222' && r.ok, 'pegando los datos entra con licencia y contactos → ' + JSON.stringify(r)); await ctx.close(); }
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
