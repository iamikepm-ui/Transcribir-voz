// Envío por voz sin tocar: elegir destinatario hablando.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
const FAVS = 'Marta: 600111111\nJordi / Jefe: 611222222\nAna García: 622333333\nAna López: 633444444';
let fails = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
  async function page(drive, favs) {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([lic, dev, favs]) => {
      localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.trial', JSON.stringify({ start: Date.now(), seen: Date.now() })); localStorage.setItem('dictado.optAiFix', 'false'); localStorage.setItem('dictado.engine', JSON.stringify('live')); localStorage.setItem('dictado.engineV2', 'true');
      localStorage.setItem('dictado.favs', JSON.stringify(favs));
      window.__srs = []; window.__spoken = []; window.__opened = [];
      class FakeSR { constructor() { window.__srs.push(this); } start() { this.started = true; } stop() { this.onend && this.onend(); } abort() { this.aborted = true; } }
      window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR;
      speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 30); };
      window.open = (u) => { window.__opened.push(u); return {}; };
    }, [K.good, devRaw, favs]);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(1500);
    if (drive) { await p.click('#driveBtn'); await p.waitForTimeout(300); await p.click('#mic2'); } else await p.click('#mic');
    await p.waitForTimeout(200);
    p.say = (arr) => p.evaluate((arr) => { const sr = window.__srs.at(-1); for (const t of arr) { const x = [{ transcript: t }]; x.isFinal = true; (sr.__r = sr.__r || []).push(x); sr.onresult({ results: sr.__r }); } }, arr);
    p.answer = async (alts) => { await p.evaluate((alts) => { const sr = window.__srs.at(-1); const res = alts.map((t) => ({ transcript: t })); res.isFinal = true; sr.onresult({ results: [res] }); sr.onend && sr.onend(); }, alts); await p.waitForTimeout(900); };
    p.st = () => p.evaluate(() => ({ spoken: window.__spoken.slice(), opened: window.__opened.slice(), text: document.getElementById('text').value, to: document.getElementById('toChip').hidden ? '' : document.getElementById('toName').textContent, status: document.getElementById('status') ? document.getElementById('status').textContent : '' }));
    p.ctx = ctx; return p;
  }
  const check = (name, ok, info) => { console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name + (ok ? '' : ' → ' + JSON.stringify(info).slice(0, 500))); if (!ok) fails++; };
  const stopMic = async (p, drive) => { await p.click(drive ? '#mic2' : '#mic'); await p.waitForTimeout(1500); };

  // 1. conducción, sin destinatario, 4 contactos → pregunta a quién; «Yordi» → Jordi
  let p = await page(true, FAVS);
  await p.say(['hola llego tarde']); await p.waitForTimeout(3800);
  let s = await p.st(); check('1 pregunta a quién', s.spoken.some((x) => /A quién se lo envío/.test(x)), s);
  await p.answer(['Yordi', 'yo di']); s = await p.st();
  check('1 «Yordi» → Jordi', s.opened.some((u) => u.includes('wa.me/34611222222')), s); check('1 sin errores', !p.errs.length, p.errs); await p.ctx.close();

  // 2. «sí» → repite con nombres; «el jefe» → Jordi (alias)
  p = await page(true, FAVS);
  await p.say(['vale nos vemos']); await p.waitForTimeout(3800);
  await p.answer(['sí']); s = await p.st();
  check('2 «sí» → pregunta con nombres', s.spoken.some((x) => /Marta, Jordi/.test(x)), s.spoken);
  await p.answer(['al jefe']); s = await p.st();
  check('2 «al jefe» → Jordi', s.opened.some((u) => u.includes('wa.me/34611222222')), s); await p.ctx.close();

  // 3. «Para Marta» al empezar → chip; dicta; «¿Se lo envío a Marta?» → «sí»
  p = await page(true, FAVS);
  await p.say(['para Marta']); await p.waitForTimeout(300); s = await p.st();
  check('3 chip Para Marta', /Marta/.test(s.to) && !s.text.trim(), s);
  await p.say(['llego en cinco minutos']); await p.waitForTimeout(3800); s = await p.st();
  check('3 pregunta «¿Se lo envío a Marta?»', s.spoken.some((x) => /envío a Marta/.test(x)), s.spoken);
  await p.answer(['sí']); s = await p.st();
  check('3 abre WhatsApp a Marta', s.opened.some((u) => u.includes('wa.me/34600111111')), s); await p.ctx.close();

  // 4. sin conducción: «Envíaselo a Pedro» → no lo encuentra, pregunta; «elegir» → WhatsApp sin número
  p = await page(false, FAVS);
  await p.say(['hola qué tal.', 'Envíaselo a Pedro']); await p.waitForTimeout(600); s = await p.st();
  check('4 no escribe la orden', !/Pedro/.test(s.text) && /qué tal/.test(s.text), s);
  await p.waitForTimeout(2500); s = await p.st();
  check('4 «No encuentro a pedro»', s.spoken.some((x) => /No encuentro a pedro/i.test(x)), s.spoken);
  await p.answer(['elegir']); s = await p.st();
  check('4 «elegir» → wa.me sin número', s.opened.some((u) => /wa\.me\/\?text=/.test(u)), s); await p.ctx.close();

  // 5. ambiguo: «Envíaselo a Ana» → «¿Ana García o Ana López?» → «López»
  p = await page(false, FAVS);
  await p.say(['mañana te llamo.', 'Envíaselo a Ana']); await p.waitForTimeout(3000); s = await p.st();
  check('5 pregunta cuál Ana', s.spoken.some((x) => /Ana García o Ana López/.test(x)), s.spoken);
  await p.answer(['López']); s = await p.st();
  check('5 «López» → Ana López', s.opened.some((u) => u.includes('wa.me/34633444444')), s); await p.ctx.close();

  // 6. nombre mal oído en la orden: «mándaselo a Martha» → Marta directo
  p = await page(false, FAVS);
  await p.say(['ya estoy aquí.', 'Mándaselo a Martha']); await p.waitForTimeout(3000); s = await p.st();
  check('6 «Martha» → Marta', s.opened.some((u) => u.includes('wa.me/34600111111')), s); await p.ctx.close();

  // 7. «Para mañana compra pan» no se toma como destinatario
  p = await page(false, 'Mariana: 644555555\n' + FAVS);
  await p.say(['para mañana compra pan']); await p.waitForTimeout(500); s = await p.st();
  check('7 «para mañana…» se escribe', /mañana compra pan/i.test(s.text) && !s.to, s); await p.ctx.close();

  // 8. un solo contacto: «enviar» lo manda a ese sin preguntar
  p = await page(false, 'Marta: 600111111');
  await p.say(['hola.', 'Enviar']); await p.waitForTimeout(3000); s = await p.st();
  check('8 un contacto → directo', s.opened.some((u) => u.includes('wa.me/34600111111')), s); await p.ctx.close();

  // 9. cambiar destinatario a mitad: «mejor a Jordi»
  p = await page(false, FAVS);
  await p.say(['dile a Marta que llego tarde']); await p.waitForTimeout(300);
  await p.say(['mejor a Jordi']); await p.waitForTimeout(400); s = await p.st();
  check('9 cambia a Jordi', /Jordi/.test(s.to) && !/Jordi/.test(s.text), s); await p.ctx.close();

  await b.close(); console.log(fails ? fails + ' FALLOS' : 'TODO OK');
})();
