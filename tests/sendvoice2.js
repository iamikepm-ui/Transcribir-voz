const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
const FAVS = 'Marta: 600111111\nJordi / Jefe: 611222222\nAna García: 622333333\nAna López: 633444444';
let fails = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
  async function page(o) {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([lic, dev, favs, ls]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.trial', JSON.stringify({ start: Date.now(), seen: Date.now() })); localStorage.setItem('dictado.optAiFix', 'false'); localStorage.setItem('dictado.engine', JSON.stringify('live')); localStorage.setItem('dictado.engineV2', 'true');
      localStorage.setItem('dictado.favs', JSON.stringify(favs));
      for (const [k, v] of Object.entries(ls || {})) localStorage.setItem('dictado.' + k, JSON.stringify(v));
      window.__srs = []; window.__spoken = []; window.__opened = [];
      class FakeSR { constructor() { window.__srs.push(this); } start() { this.started = true; } stop() { this.onend && this.onend(); } abort() { this.aborted = true; } }
      window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR;
      speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 30); };
      window.open = (u) => { window.__opened.push(u); return {}; };
    }, [K.good, devRaw, o.favs || FAVS, o.ls]);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.goto('http://127.0.0.1:8770/' + (o.q || '')); await p.waitForTimeout(1500);
    if (o.drive) { await p.click('#driveBtn'); await p.waitForTimeout(300); }
    if (o.mic) { await p.click(o.drive ? '#mic2' : '#mic'); await p.waitForTimeout(200); }
    p.say = (arr) => p.evaluate((arr) => { const sr = window.__srs.at(-1); for (const t of arr) { const x = [{ transcript: t }]; x.isFinal = true; (sr.__r = sr.__r || []).push(x); sr.onresult({ results: sr.__r, resultIndex: sr.__r.length - 1 }); } }, arr);
    p.answer = async (alts) => { await p.evaluate((alts) => { const sr = window.__srs.at(-1); const res = alts.map((t) => ({ transcript: t })); res.isFinal = true; sr.onresult({ results: [res], resultIndex: 0 }); sr.onend && sr.onend(); }, alts); await p.waitForTimeout(900); };
    p.st = () => p.evaluate(() => ({ spoken: window.__spoken.slice(), opened: window.__opened.slice(), text: document.getElementById('text').value, to: document.getElementById('toChip').hidden ? '' : document.getElementById('toName').textContent, rec: document.querySelector('.rec') ? true : false, srs: window.__srs.map((s) => ({ c: !!s.continuous, st: !!s.started, ab: !!s.aborted })), last: localStorage.getItem('dictado.lastTo') }));
    p.ctx = ctx; return p;
  }
  const check = (name, ok, info) => { console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name + (ok ? '' : ' → ' + JSON.stringify(info).slice(0, 700))); if (!ok) fails++; };

  // 10/11. nombre oído a medias → «¿A Jordi?»
  let p = await page({ mic: true });
  await p.say(['hola.', 'Mándaselo a Jordin']); await p.waitForTimeout(3000); let s = await p.st();
  check('10 confirma «¿A Jordi?»', s.spoken.includes('¿A Jordi?') && !s.opened.length, s);
  await p.answer(['sí']); s = await p.st(); check('10 «sí» → Jordi', s.opened.some((u) => u.includes('wa.me/34611222222')), s);
  check('10 guarda último', /611222222/.test(s.last || ''), s.last); check('10 sin errores', !p.errs.length, p.errs); await p.ctx.close();
  p = await page({ mic: true });
  await p.say(['hola.', 'Mándaselo a Jordin']); await p.waitForTimeout(3000);
  await p.answer(['no a Marta']); s = await p.st(); check('11 «no, a Marta» → Marta', s.opened.some((u) => u.includes('wa.me/34600111111')), s); await p.ctx.close();

  // 12. «Respóndele que…» y «Envíaselo al mismo»
  p = await page({ mic: true, ls: { lastTo: { n: 'Marta', t: '600111111' } } });
  await p.say(['respóndele que voy para allá']); await p.waitForTimeout(300); s = await p.st();
  check('12 «Respóndele que…» → Para Marta', /Marta/.test(s.to) && /^Voy para allá/.test(s.text), s);
  await p.ctx.close();
  p = await page({ mic: true, ls: { lastTo: { n: 'Marta', t: '600111111' } } });
  await p.say(['llego en diez.', 'Envíaselo al mismo']); await p.waitForTimeout(3000); s = await p.st();
  check('12 «al mismo» → Marta', s.opened.some((u) => u.includes('wa.me/34600111111')) && !/mismo/.test(s.text), s); await p.ctx.close();
  p = await page({ mic: true, ls: { lastTo: { n: 'Marta', t: '600111111' } } });
  await p.say(['ok.', 'otra vez a Jordi']); await p.waitForTimeout(3000); s = await p.st();
  check('12 «otra vez a Jordi»', s.opened.some((u) => u.includes('wa.me/34611222222')), s); await p.ctx.close();

  // 13. orden por uso
  p = await page({ drive: true, mic: true, ls: { favUse: { '633444444': 7, '611222222': 3 } } });
  await p.say(['nos vemos']); await p.waitForTimeout(3800); s = await p.st();
  check('13 nombra primero a los más usados', s.spoken.some((x) => /¿Ana López, Jordi, Marta o Ana García\?/.test(x)), s.spoken); await p.ctx.close();

  // 14. escucha continua en conducción
  p = await page({ drive: true, ls: { optWake: true } }); await p.waitForTimeout(1800); s = await p.st();
  const w = s.srs.at(-1); check('14 escucha sin tocar', w && w.c && w.st && !w.ab, s.srs);
  await p.say(['dile a Ana López que llego tarde']); await p.waitForTimeout(600); s = await p.st();
  check('14 «dile a Ana López que…» → dicta para Ana', /Ana López/.test(s.to) && /Llego tarde/.test(s.text) && s.rec, s);
  check('14 sin errores', !p.errs.length, p.errs); await p.ctx.close();
  p = await page({ drive: true, ls: { optWake: true } }); await p.waitForTimeout(1800);
  await p.say(['qué buen día hace']); await p.waitForTimeout(400); s = await p.st();
  check('14 ignora conversación normal', !s.text && !s.rec, s);
  await p.say(['PerezApp']); await p.waitForTimeout(400); s = await p.st(); check('14 «PerezApp» → graba', s.rec, s); await p.ctx.close();
  p = await page({ drive: false, ls: { optWake: true } }); await p.waitForTimeout(1800); s = await p.st();
  check('14 fuera de conducción no escucha', !s.srs.some((x) => x.c && x.st && !x.ab), s.srs); await p.ctx.close();

  // 15. acceso directo «Al último»
  p = await page({ q: '?go=ultimo', ls: { lastTo: { n: 'Jordi', t: '611222222' } } }); await p.waitForTimeout(1500); s = await p.st();
  check('15 ?go=ultimo → Para Jordi grabando', /Jordi/.test(s.to) && s.rec, s); await p.ctx.close();

  await b.close(); console.log(fails ? fails + ' FALLOS' : 'TODO OK');
})();
