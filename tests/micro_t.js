// Ajustes → «Micrófono para dictar»: elegir micro, oírse, y no quedarse sin micro si el casco se apaga.
const { chromium } = require('playwright'); const fs = require('fs'); const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
(async () => {
  const run = async (wav, saved, fn) => {
    const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', ...(wav ? ['--use-file-for-fake-audio-capture=' + wav] : [])] });
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 360, height: 740 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, w]) => { const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); if (!localStorage.y) { localStorage.y = 1; S('welcomed', true); S('newsSeen', '2026-12c'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); if (w) S('mic', w); }
      const md = navigator.mediaDevices, g = md.getUserMedia.bind(md), en = md.enumerateDevices.bind(md); window.__ask = []; window.__plays = 0;
      window.__got = []; window.__busy = false;
      md.getUserMedia = async (c) => { const id = c.audio && c.audio.deviceId ? c.audio.deviceId.exact : ''; window.__ask.push(id); if (id && window.__busy) throw new DOMException('x', 'NotReadableError'); const s = await g(c); window.__got.push(s.getAudioTracks()[0].getSettings().deviceId); return s; };
      md.enumerateDevices = async () => (await en()).map((x) => x.kind === 'audioinput' && /Input 2/.test(x.label) ? { kind: x.kind, deviceId: x.deviceId, label: 'Bluetooth headset' } : x);
      const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__plays++; return pl.call(this); }; }, [K.good, K.device.replace(/-/g, ''), saved]);
    let nets = 0; await ctx.route('https://api.groq.com/**', (r) => { nets++; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"text":"Hola."}' }); });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(1200);
    const o = { opts: () => p.evaluate(() => [...document.getElementById('optMic').options].map((x) => x.textContent)), msg: () => p.textContent('#micMsg'), ask: () => p.evaluate(() => window.__ask), got: () => p.evaluate(() => window.__got), mic: () => p.evaluate(() => JSON.parse(localStorage.getItem('dictado.mic') || 'null')), nets: () => nets,
      open: async () => { await p.click('#setBtn'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelectorAll('#setNav button')[2].click()); }, tryit: async () => { await p.evaluate(() => { document.getElementById('micMsg').textContent = ''; document.getElementById('micTry').click(); }); await p.waitForFunction(() => /Así se|No se ha/.test(document.getElementById('micMsg').textContent), null, { timeout: 12000 }).catch(() => {}); },
      idle: () => p.waitForFunction(() => !document.getElementById('micTry').disabled, null, { timeout: 12000 }).then(() => true, () => false), rec: async () => { await p.evaluate(() => { document.getElementById('sheetRoot').classList.remove('open'); document.getElementById('mic2').click(); }); await p.waitForTimeout(900); await p.evaluate(() => document.getElementById('mic2').click()); await p.waitForTimeout(500); } };
    await fn(p, o); ok(!errs.length, 'sin errores ' + JSON.stringify(errs)); await b.close();
  };
  await Promise.all([
    run('', null, async (p, o) => {
      await o.open(); const l = await o.opts(); ok(/^Automático/.test(l[0]) && l.includes('Casco o auriculares Bluetooth') && !l.some((x) => /Default/.test(x)), 'lista de micros → ' + JSON.stringify(l));
      await p.evaluate(() => document.getElementById('micRow').scrollIntoView({ block: 'center' })); await p.selectOption('#optMic', { label: 'Casco o auriculares Bluetooth' }); await p.waitForTimeout(300);
      const w = await o.mic(); ok(w && w.id && w.label === 'Bluetooth headset', 'se guarda el elegido → ' + JSON.stringify(w));
      await o.tryit(); ok(/Así se te oye/.test(await o.msg()) && (await p.evaluate(() => window.__plays)) === 1, 'te graba y te lo pone → ' + await o.msg()); await p.screenshot({ path: 'out/micro.png' });
      ok(await o.idle() && o.nets() === 0, 'la prueba termina y no sale del móvil'); ok((await o.got()).at(-1) === w.id, 'graba de verdad con el elegido → ' + JSON.stringify([w.id, await o.got()]));
      ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'sin desbordar');
      await o.rec(); ok((await o.ask()).length === 2 && (await o.got()).at(-1) === w.id, 'al dictar también lo usa → ' + JSON.stringify(await o.got()));
      await p.waitForTimeout(500); await p.evaluate(() => { window.__busy = true; }); await o.open(); await o.tryit(); ok(/Así se te oye/.test(await o.msg()) && (await o.ask()).at(-1) === '' && (await o.got()).at(-1) !== w.id, 'si el casco falla, graba con otro → ' + await o.msg()); await o.idle(); await p.evaluate(() => document.getElementById('sheetRoot').classList.remove('open'));
      await o.open(); await p.selectOption('#optMic', ''); await p.waitForTimeout(300); ok((await o.mic()) === null, 'volver a automático');
    }),
    run('', { id: 'apagado', label: 'Mi casco' }, async (p, o) => {
      await o.open(); ok((await o.opts()).includes('Mi casco (no conectado)') && (await p.inputValue('#optMic')) === 'apagado', 'avisa de que no está conectado');
      await o.rec(); ok((await o.ask()).join() === '' && (await o.ask()).length === 1 && (await o.mic()).id === 'apagado', 'graba con el del móvil sin olvidar el casco → ' + JSON.stringify(await o.ask()));
    }),
    run('voice/silencio.wav', null, async (p, o) => { await o.open(); await o.tryit(); ok(/No se ha oído nada/.test(await o.msg()), 'micro mudo → ' + await o.msg()); ok(await o.idle(), 'y se puede repetir'); await o.rec(); ok((await o.ask()).every((x) => x === ''), 'en automático no se fuerza ninguno'); }),
  ]);
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); process.exit(fails ? 1 : 0);
})();
