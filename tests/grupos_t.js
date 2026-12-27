// Grupos con nombre («Dile a la familia que…»), «a todos» y crear, cambiar y borrar un grupo con el dedo.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const M = '34600111222', J = '34611222333', A = '34622333444', FAVS = 'Marta: 600111222\nJordi: 611222333\nAna: 622333444', G = [{ n: 'Familia', t: ['600111222', '622333444'] }];
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const mk = async (said, answers, gr, vp) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: vp || { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers, favs, gr]) => {
      if (localStorage.getItem('x')) return; localStorage.setItem('x', '1');
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12c'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', favs); S('groups', gr); S('optAiFix', false); S('silence', 0); S('optMore', false);
      window.__o = []; window.__s = []; window.__a = 0; let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid }); const hide = (v) => { hid = v; document.dispatchEvent(new Event('visibilitychange')); };
      if (!answers) return;
      window.open = (u) => { window.__o.push(u); hide(true); setTimeout(() => { window.__pzSent(true); setTimeout(() => hide(false), 200); }, 700); return {}; };
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 200); } };
    }, [K.good, K.device.replace(/-/g, ''), answers, FAVS, gr]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: said }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); return { ctx, p, errs };
  };
  const run = async (said, answers) => {
    const { ctx, p, errs } = await mk(said, answers, G); await p.click('#driveBtn'); await p.waitForTimeout(500); await p.click('#mic2'); await p.waitForTimeout(2300); await p.click('#mic2'); await p.waitForTimeout(12000);
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o, v: document.getElementById('text').value })); await ctx.close();
    return { ...r, errs, to: r.o.map((u) => (/wa\.me\/(\d*)/.exec(u) || [])[1]).join(), msg: r.o.map((u) => new URL(u).searchParams.get('text')).join('|') };
  };
  const cases = [
    ['a la familia', 'Dile a la familia que llego tarde.', ['Sí'], (r) => r.to === M + ',' + A && r.msg === 'Llego tarde.|Llego tarde.' && r.s.includes('¿Se lo envío a Marta y Ana?')],
    ['a todos: dice los nombres antes', 'Avisa a todos de que ya he llegado.', ['No'], (r) => !r.o.length && r.v === 'Ya he llegado.' && r.s.includes('¿Se lo envío a Marta, Jordi y Ana?')],
    ['«envíaselo a todos» pregunta antes de enviar', 'Llego tarde. Envíaselo a todos.', ['No', 'No'], (r) => !r.o.length && r.s.some((x) => /Marta, Jordi y Ana\?/.test(x))],
    ['pregunta de vosotros', 'Pregúntales a todos si vienen a cenar.', ['No'], (r) => !r.o.length && r.v === '¿Venís a cenar?'],
    ['«no, a la familia»', 'Dile a Jordi que llego tarde.', ['No, a la familia', 'Sí'], (r) => r.to === M + ',' + A],
    ['a los vecinos no es «a todos»', 'Dile a todos los vecinos que se callen.', ['No'], (r) => !r.o.length && /vecinos/.test(r.v)],
    ['al decir «no» no sale nada', 'Dile a la familia que llego tarde.', ['No'], (r) => !r.o.length && r.v === 'Llego tarde.'],
  ];
  for (let i = 0; i < cases.length; i += 3) for (const [c, r] of await Promise.all(cases.slice(i, i + 3).map(async (c) => [c, await run(c[1], c[2])]))) ok(c[3](r) && !r.errs.length, c[0] + ' → ' + JSON.stringify([r.to, r.msg, r.v, r.s, r.errs]));
  for (const vp of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    const { ctx, p, errs } = await mk('', null, [], vp), gs = () => p.evaluate(() => JSON.parse(localStorage.getItem('dictado.groups'))); await p.click('#setBtn'); await p.waitForTimeout(500);
    await p.click('#gAdd'); ok(!(await p.locator('#gDel').isVisible()), 'al crear no sale «Borrar»'); await p.click('#gForm [type=submit]'); ok(/nombre/.test(await p.textContent('#gMsg')), vp.width + ' · pide el nombre'); await p.fill('#gName', 'Marta'); await p.locator('#gPick button').nth(0).click(); await p.click('#gForm [type=submit]'); ok(/entre 2 y 5/.test(await p.textContent('#gMsg')), 'pide dos personas o más');
    await p.locator('#gPick button').nth(2).click(); await p.click('#gForm [type=submit]'); ok(/Ya tienes/.test(await p.textContent('#gMsg')), 'no deja repetir un nombre'); const fit = await p.evaluate(() => [...document.querySelectorAll('#gForm button, #gForm input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || r.right > innerWidth); }).map((e) => e.id || e.textContent)); ok(!fit.length, 'botones grandes y dentro de la pantalla ' + fit);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + vp.width + 'f.png' });
    await p.fill('#gName', 'Familia'); await p.click('#gForm [type=submit]'); await p.waitForTimeout(300); ok(JSON.stringify(await gs()) === JSON.stringify(G) && /Familia.*Marta, Ana/.test(await p.textContent('#gList')), 'se guarda y se ve en la lista → ' + await p.textContent('#gList'));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + vp.width + 'l.png' });
    await p.locator('#cList .crow').nth(0).click(); await p.fill('#cTel', '600 999 888'); await p.click('#cForm [type=submit]'); await p.waitForTimeout(300); ok((await gs())[0].t[0] === '600999888', 'si cambia el teléfono de Marta, sigue en el grupo');
    await p.reload(); await p.waitForTimeout(1200); await p.click('#setBtn'); await p.waitForTimeout(500); await p.locator('#gList .crow').click(); await p.click('#gDel'); ok(!(await gs()).length, 'se borra'); await p.click('#snackBtn'); ok((await gs()).length === 1, 'y «Deshacer» lo recupera'); ok(!errs.length, 'sin errores ' + errs.join()); await ctx.close();
  }
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
