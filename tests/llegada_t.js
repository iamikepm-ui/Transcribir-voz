// «Avisa a Marta cuando llegue a casa»: se guarda, al llegar pregunta y solo sale con un «sí». GPS simulado que se mueve.
const { chromium } = require('playwright'); const fs = require('fs'); const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const PORT = 8770;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const HOME = { a: 41.45, o: 2.25 }, WORK = { a: 41.38, o: 2.12 }, FAR = { a: 41.42, o: 2.19 }, P2 = { home: HOME, work: WORK };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  // said: lo que dictas · answers: lo que contestas a «¿Lo envío?» · path: sitios por los que pasas después
  const run = async (said, answers, o = {}) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers, o, FAR]) => {
      const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12c'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', 'Marta: 600111222\nJordi: 611222333'); S('optAiFix', false); S('silence', 0); S('optMore', false); S('places', o.places || {});
      window.__o = []; window.__s = []; window.__a = 0; window.open = (u) => { window.__o.push(u); return {}; };
      const W = {}; let n = 0, here = o.at || FAR; const pos = () => ({ coords: { latitude: here.a, longitude: here.o, speed: 0, accuracy: 12 }, timestamp: Date.now() }); window.__w = () => Object.keys(W).length;
      window.__go = (x) => { here = x; Object.values(W).forEach((f) => f(pos())); };
      Object.defineProperty(navigator, 'geolocation', { get: () => ({ watchPosition: (g, f) => { const i = ++n; if (o.deny) { setTimeout(() => f({ code: 1 }), 50); return i; } W[i] = g; setTimeout(() => W[i] && g(pos()), 60); return i; }, clearWatch: (i) => { delete W[i]; }, getCurrentPosition: (g) => setTimeout(() => g(pos()), 60) }) });
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 60); } };
    }, [K.good, K.device.replace(/-/g, ''), answers, o, FAR]);
    let i = 0; const L = [].concat(said); await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: L[i++] || '' }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1300); await p.click('#driveBtn'); await p.waitForTimeout(400);
    for (const _ of L) { await p.click('#mic2'); await p.waitForTimeout(2600); await p.click('#mic2'); await p.waitForTimeout(3500); }
    const mid = await p.evaluate(() => ({ o: window.__o.length, w: window.__w(), chip: [...document.querySelectorAll('#dPhr button')].map((x) => x.textContent).find((x) => /Al llegar/.test(x)) || '', n: JSON.parse(localStorage.getItem('dictado.late') || '[]').length }));
    for (const x of o.path || []) { await p.evaluate((x) => window.__go(x), x); await p.waitForTimeout(900); } if (o.path) await p.waitForTimeout(6500);
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o, w: window.__w(), v: document.getElementById('text').value.trim(), n: JSON.parse(localStorage.getItem('dictado.late') || '[]').length })); await ctx.close();
    return { ...r, mid, errs, to: r.o.map((u) => (/wa\.me\/(\d*)/.exec(u) || [])[1]).join(), msg: r.o.map((u) => new URL(u).searchParams.get('text')).join('|') };
  };
  const has = (r, re) => r.s.some((x) => re.test(x)), M = '34600111222', J = '34611222333';
  const cases = [
    ['al llegar pregunta y con «sí» sale', 'Avisa a Marta cuando llegue a casa.', ['Sí'], { places: P2, path: [WORK, HOME] }, (r) => !r.mid.o && r.mid.w === 1 && /Marta/.test(r.mid.chip) && has(r, /Al llegar te pregunto si se lo envío a Marta/) && has(r, /Ya has llegado/) && r.to === M && r.msg === 'Ya he llegado a casa.' && r.w === 0 && r.n === 0],
    ['con «no» no sale', 'Avisa a Marta cuando llegue a casa.', ['No'], { places: P2, path: [HOME] }, (r) => !r.o.length && r.v === 'Ya he llegado a casa.'],
    ['sin contestar no sale', 'Avisa a Marta cuando llegue a casa.', [], { places: P2, path: [HOME] }, (r) => !r.o.length],
    ['de camino no pregunta', 'Avisa a Marta cuando llegue a casa.', ['Sí'], { places: P2, path: [{ a: 41.44, o: 2.24 }, WORK] }, (r) => !r.o.length && r.n === 1 && !has(r, /Ya has llegado/)],
    ['con un mensaje tuyo', 'Cuando llegue al trabajo, dile a Jordi que ya puede bajar.', ['Sí'], { places: P2, path: [WORK] }, (r) => r.to === J && /ya puedes bajar/i.test(r.msg)],
    ['delante o detrás', 'Cuando llegue a casa avisa a Jordi.', ['Sí'], { places: P2, path: [HOME] }, (r) => r.to === J && r.msg === 'Ya he llegado a casa.'],
    ['sin decir dónde: el primer sitio al que llegues, no donde ya estás', 'Avisa a Marta cuando llegue.', ['Sí'], { places: P2, at: HOME, path: [HOME, FAR, WORK] }, (r) => !r.mid.o && r.to === M && r.msg === 'Ya he llegado.'],
    ['a dos personas', 'Avisa a Marta y a Jordi cuando llegue a casa.', ['No'], { places: P2, path: [HOME] }, (r) => !r.o.length && has(r, /Marta y Jordi/)],
    ['sin el sitio guardado lo dice', 'Avisa a Marta cuando llegue a casa.', [], {}, (r) => r.n === 0 && has(r, /Guarda antes ese sitio/)],
    ['quien no está en contactos', 'Avisa a Pedro cuando llegue a casa.', [], { places: P2 }, (r) => r.n === 0 && has(r, /No encuentro a Pedro/)],
    ['sin permiso de ubicación lo dice', 'Avisa a Marta cuando llegue a casa.', [], { places: P2, deny: true }, (r) => r.n === 0 && has(r, /Sin permiso de ubicación/)],
    ['se puede cancelar por voz', ['Avisa a Marta cuando llegue a casa.', 'Cancela el aviso.'], [], { places: P2, path: [HOME] }, (r) => !r.o.length && r.n === 0 && r.w === 0 && has(r, /aviso cancelado/)],
    ['no se confunde: el paquete', 'Avisa a Marta cuando llegue el paquete.', [], { places: P2 }, (r) => r.n === 0 && /paquete/.test(r.v)],
    ['no se confunde: que me avise', 'Dile a Marta que me avise cuando llegue a casa.', [], { places: P2 }, (r) => r.n === 0 && /avísame cuando llegue/i.test(r.v)],
  ];
  const Q = cases.slice(); await Promise.all([1, 2, 3, 4].map(async () => { for (let c; (c = Q.shift());) { const r = await run(c[1], c[2], c[3]).catch((e) => ({ errs: [e.message], o: [], s: [] })); ok(!r.errs.length && c[4](r), c[0] + (r.errs.length || !c[4](r) ? ' → ' + JSON.stringify(r) : '')); } }));
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
