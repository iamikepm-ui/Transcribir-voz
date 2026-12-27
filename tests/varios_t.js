// Varias personas a la vez, todo por voz: «Dile a Marta y a Jordi que…», «a los dos», «y también a Ana», «solo a Marta».
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const M = '34600111222', J = '34611222333', A = '34622333444', TWO = 'Marta: 600111222\nJordi: 611222333', THREE = TWO + '\nAna: 622333444';
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const run = async (said, answers, o = {}) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers, o, favs]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', favs); S('optAiFix', false); S('silence', 0); S('optMore', !!o.more);
      window.__o = []; window.__s = []; window.__a = 0; let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid }); const hide = (v) => { hid = v; document.dispatchEvent(new Event('visibilitychange')); };
      window.open = (u) => { window.__o.push(u); hide(true); const r = (o.sent || [])[window.__o.length - 1] !== false; setTimeout(() => { window.__pzSent(r); setTimeout(() => hide(false), 200); }, 700); return {}; };
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 60); } };
    }, [K.good, K.device.replace(/-/g, ''), answers, o, o.favs || TWO]);
    await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: said }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); await p.click('#driveBtn'); await p.waitForTimeout(500);
    await p.click('#mic2'); await p.waitForTimeout(2300); await p.click('#mic2'); await p.waitForTimeout(o.wait || 10500);
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o, v: document.getElementById('text').value })); await ctx.close();
    return { ...r, errs, to: r.o.map((u) => (/wa\.me\/(\d*)/.exec(u) || [])[1]).join(), msg: r.o.map((u) => new URL(u).searchParams.get('text')) };
  };
  const cases = [
    ['lista delante', 'Dile a Marta y a Jordi que llego tarde.', ['Sí'], {}, (r) => r.to === M + ',' + J && r.msg.every((m) => m === 'Llego tarde.') && r.s.includes('¿Se lo envío a Marta y Jordi?') && r.s.includes('Enviado a Marta y Jordi')],
    ['tres y sin repetir «a»', 'Avisa a Marta, Jordi y Ana de que llego tarde.', ['Sí'], { favs: THREE, wait: 13500 }, (r) => r.to === [M, J, A].join() && r.msg.every((m) => m === 'Llego tarde.')],
    ['«no»: a nadie', 'Dile a Marta y a Jordi que llego tarde.', ['No'], {}, (r) => !r.o.length && r.v === 'Llego tarde.'],
    ['«no, solo a Jordi»', 'Dile a Marta y a Jordi que llego tarde.', ['No, solo a Jordi', 'Sí'], {}, (r) => r.to === J],
    ['«quita a Marta»', 'Dile a Marta y a Jordi que llego tarde.', ['Quita a Marta', 'Sí'], {}, (r) => r.to === J],
    ['«sí, y también a Jordi»', 'Dile a Marta que llego tarde.', ['Sí, y también a Jordi', 'Sí'], {}, (r) => r.to === M + ',' + J && r.s.includes('¿A Marta y Jordi?')],
    ['«añade a Jordi»', 'Dile a Marta que llego tarde.', ['Añade a Jordi', 'Sí'], {}, (r) => r.to === M + ',' + J && r.msg[0] === 'Llego tarde.'],
    ['«¿a quién?» → «a los dos»', 'Llego tarde.', ['A los dos'], {}, (r) => r.to === M + ',' + J],
    ['«¿a quién?» → «Marta y Jordi»', 'Llego tarde.', ['Marta y Jordi'], {}, (r) => r.to === M + ',' + J],
    ['«a todos» se confirma con los nombres', 'Llego tarde.', ['A todos', 'No', 'No'], { favs: THREE }, (r) => !r.o.length && r.s.some((x) => /¿A .*Marta.*\?/.test(x) && /Jordi/.test(x) && /Ana/.test(x))],
    ['uno no está en contactos: no sale a medias', 'Dile a Marta y a Pedro que llego tarde.', ['No'], {}, (r) => !r.o.length && r.v === 'Llego tarde.' && r.s.some((x) => /No encuentro a Pedro/.test(x))],
    ['falla el segundo: repite solo ese', 'Dile a Marta y a Jordi que llego tarde.', ['Sí', 'Sí'], { sent: [true, false, true], wait: 14000 }, (r) => r.to === [M, J, J].join() && r.s.some((x) => /No se ha enviado a Jordi/.test(x))],
    ['falla el primero: el segundo no sale solo', 'Dile a Marta y a Jordi que llego tarde.', ['Sí', 'No'], { sent: [false] }, (r) => r.to === M && r.v === 'Llego tarde.'],
    ['«¿Otro mensaje?» → «lo mismo a Jordi»', 'Dile a Marta que llego tarde.', ['Sí', 'Lo mismo a Jordi', 'Sí'], { more: true, wait: 13500 }, (r) => r.to === M + ',' + J && r.msg[1] === 'Llego tarde.'],
    ['un nombre dentro del mensaje no es destinatario', 'Dile a Marta que Jordi y Ana llegan tarde.', ['Sí'], { favs: THREE }, (r) => r.to === M && /Jordi y Ana llegan tarde/.test(r.msg[0])],
    ['contacto que se llama «Ana y Luis»', 'Dile a Ana y Luis que llego tarde.', ['Sí'], { favs: 'Marta: 600111222\nAna y Luis: 622333444' }, (r) => r.to === A],
    ['dos encargos en una frase', 'Dile a Marta que llego tarde y dile a Jordi que empiece sin mí.', ['Sí', 'Sí'], { wait: 14000 }, (r) => r.to === M + ',' + J && r.msg[0] === 'Llego tarde.' && r.msg[1] === 'Empieza sin mí.' && r.s.includes('¿Se lo envío a Jordi?')],
    ['dos encargos: «no» al primero', 'Dile a Marta que llego tarde. Y pregúntale a Jordi si viene.', ['No', 'Sí'], { wait: 13000 }, (r) => r.to === J && r.msg[0] === '¿Vienes?'],
    ['dos encargos y nadie contesta: no sale nada', 'Dile a Marta que llego tarde y dile a Jordi que empiece sin mí.', [], {}, (r) => !r.o.length && r.v === 'Llego tarde.'],
    ['«… y dile a Pedro» sin tenerlo: no se pierde nada', 'Dile a Marta que llego tarde y dile a Pedro que venga.', ['No'], {}, (r) => /Pedro que venga/.test(r.v)],
    ['una sola persona, como siempre', 'Dile a Marta que compre pan y leche.', ['Sí'], {}, (r) => r.to === M && r.msg[0] === 'Compra pan y leche.' && r.s.includes('Enviado a Marta')],
  ].filter((c) => !process.env.ONLY || c[0].includes(process.env.ONLY));
  for (let i = 0; i < cases.length; i += 4) for (const [c, r] of await Promise.all(cases.slice(i, i + 4).map(async (c) => [c, await run(c[1], c[2], c[3])]))) ok(c[4](r) && !r.errs.length, c[0] + ' → ' + JSON.stringify([r.to, r.msg, r.v, r.s, r.errs]));
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
