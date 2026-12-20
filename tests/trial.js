// Prueba gratis: activar, dictar con el modo Rápido, IA → pedir clave, días, caducidad, reloj atrasado, activar licencia.
const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync(process.argv[2]));
const OUT = require('path').join(__dirname, 'out') + '/'; require('fs').mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
const DAY = 86400000;
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
  await ctx.addInitScript(() => {
    window.__shared = null; navigator.share = async (d) => { window.__shared = d; };
    class FakeSR { start() { setTimeout(() => { const r = [{ transcript: 'hola Marta llego en diez minutos' }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); }, 300); }
      stop() { setTimeout(() => this.onend && this.onend(), 10); } abort() {} }
    window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR;
  });
  const net = []; ctx.on('request', (r) => { const u = r.url(); if (/127\.0\.0\.1:8787|groq\.com|workers\.dev/.test(u)) net.push(u); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const vis = (id) => p.evaluate((id) => { const e = document.getElementById(id); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && e.offsetWidth > 0; }, id);
  const go = async () => { await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(1600); };

  console.log('1) Usuario nuevo');
  await go();
  ok(await vis('lock'), 'pantalla de clave'); ok(await vis('trialBox'), 'botón de prueba gratis: ' + await p.textContent('#trialGo'));
  await p.screenshot({ path: OUT + 't-lock.png' });
  await p.click('#trialGo'); await p.waitForTimeout(600);
  ok(!(await vis('lock')), 'prueba activada: se abre la app'); ok(await vis('welcome'), 'sale la bienvenida');
  await p.click('#welcomeOk'); await p.waitForTimeout(1000);
  ok(await p.evaluate(() => document.getElementById('tourRoot').classList.contains('open')), 'tras la bienvenida salen los primeros pasos'); await p.click('#tourOk'); await p.waitForTimeout(400);
  ok(await vis('trialChip'), 'aviso: ' + await p.textContent('#trialChip'));
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('dictado.engine'))) === 'live', 'modo Rápido');
  await p.screenshot({ path: OUT + 't-main.png' });

  console.log('2) Dictar en la prueba');
  await p.click('#mic'); await p.waitForTimeout(900); await p.click('#mic'); await p.waitForTimeout(800);
  ok((await p.inputValue('#text')).includes('Marta'), 'dicta: ' + JSON.stringify(await p.inputValue('#text')));
  ok(!net.length, 'sin llamadas al servidor ni a Groq ' + net.join(' '));

  console.log('3) IA → pedir clave');
  await p.evaluate(() => document.querySelector('#magic [data-act=fix]').click()); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.getElementById('snack').classList.contains('show')), 'aviso: ' + await p.textContent('#snackMsg') + ' · ' + await p.textContent('#snackBtn'));
  await p.screenshot({ path: OUT + 't-upsell.png' });
  await p.click('#snackBtn'); await p.waitForTimeout(500);
  ok(await vis('lock') && await vis('lockBack') && !(await vis('trialBox')), 'pantalla de clave con «' + (await p.textContent('#lockBack')).trim() + '»');
  ok(await p.evaluate(() => document.getElementById('tabWant').classList.contains('on')), 'pestaña «Quiero mi clave»');
  await p.screenshot({ path: OUT + 't-pedir.png' });
  await p.click('#lockBack'); await p.waitForTimeout(300); ok(!(await vis('lock')), 'vuelve a la app');
  await p.click('#mic'); await p.waitForTimeout(700); ok(await p.evaluate(() => document.getElementById('chat').classList.contains('rec')), 'y sigue dictando'); await p.click('#mic'); await p.waitForTimeout(500);
  ok(!net.length, 'sigue sin usar el servidor');

  console.log('4) Recomendar');
  await p.click('#setBtn'); await p.waitForTimeout(400);
  ok((await p.textContent('#shareSub')).includes('7 días'), 'Ajustes: ' + await p.textContent('#shareSub'));
  ok((await p.textContent('#licInfo')).includes('quedan 7 días'), 'Licencia: ' + await p.textContent('#licInfo') + ' · ' + await p.textContent('#licRenew'));
  await p.click('#shareApp'); await p.waitForTimeout(300);
  ok(((await p.evaluate(() => window.__shared)) || {}).text.includes('Pruébala gratis 7 días'), 'mensaje: ' + ((await p.evaluate(() => window.__shared)) || {}).text);
  await p.click('#setClose');

  console.log('5) Días que quedan');
  const setTrial = (d) => p.evaluate((d) => localStorage.setItem('perezapp.trial', JSON.stringify(d)), d);
  await go(); ok(!(await vis('lock')) && await vis('trialChip'), 'al reabrir sigue la prueba');
  await setTrial({ start: Date.now() - 6.5 * DAY, seen: Date.now() - DAY }); await go();
  ok((await p.textContent('#trialChip')).includes('Último día gratis'), 'último día: ' + await p.textContent('#trialChip'));
  await p.waitForTimeout(1200); ok(await p.evaluate(() => document.getElementById('snack').classList.contains('show')), 'aviso: ' + await p.textContent('#snackMsg'));

  console.log('6) Fin de la prueba');
  await setTrial({ start: Date.now() - 8 * DAY, seen: Date.now() - DAY }); await go();
  ok(await vis('lock') && !(await vis('trialBox')) && !(await vis('lockBack')), 'bloqueada, sin volver a ofrecer la prueba');
  ok(await vis('lockWhy') && (await p.textContent('#lockWhy')).includes('ha terminado'), 'mensaje visible: ' + await p.textContent('#lockWhy'));
  ok(await p.evaluate(() => document.getElementById('tabWant').classList.contains('on')), 'pestaña «Quiero mi clave»');
  await p.screenshot({ path: OUT + 't-fin.png' });
  // pulsar el micro tampoco deja
  console.log('7) Reloj del móvil atrasado');
  await setTrial({ start: Date.now() - 3 * DAY, seen: Date.now() + 10 * DAY }); await go();
  ok(await vis('lock'), 'atrasar la fecha no alarga la prueba');
  console.log('7b) Reloj adelantado al empezar, o atrasado después');
  await setTrial({ start: Date.now() + 365 * DAY, seen: Date.now() + 365 * DAY, el: 2 * DAY, last: Date.now() + 365 * DAY }); await go();
  ok(!(await vis('lock')) && (await p.textContent('#trialChip')).includes('5 días'), 'volver a la fecha real no congela la prueba: ' + await p.textContent('#trialChip'));
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('perezapp.trial')).el) >= 2 * DAY, 'el tiempo usado se conserva');
  await setTrial({ start: Date.now() - 2 * DAY, seen: Date.now(), el: 2 * DAY, last: Date.now() - 8 * DAY }); await go();
  ok(await vis('lock'), 'el tiempo que pasa con la app cerrada también cuenta');
  await setTrial({ start: Date.now() - 2 * DAY, seen: Date.now(), el: 2 * DAY, last: Date.now(), ss: Date.now() - 9 * DAY }); await go(); await p.waitForTimeout(1500);
  ok(await vis('lock'), 'con conexión, la hora del servidor corrige un reloj atrasado a escondidas');
  ok(await p.evaluate(() => /pzt=\d+_\d+/.test(document.cookie)), 'la cookie guarda también el tiempo usado');
  console.log('8) Borrar solo los datos de la app (queda la cookie)');
  await p.evaluate(() => { localStorage.removeItem('perezapp.trial'); document.cookie = 'pzt=' + (Date.now() - 9 * 86400000) + '; path=/'; }); await go();
  ok(await vis('lock') && !(await vis('trialBox')), 'no se puede empezar otra prueba');
  console.log('9) Prueba en marcha y llega la clave');
  await p.evaluate(() => { document.cookie = 'pzt=; max-age=0; path=/'; localStorage.removeItem('perezapp.trial'); }); await go();
  await p.click('#trialGo'); await p.waitForTimeout(400);
  await p.evaluate(() => { localStorage.setItem('perezapp.device', '__DEV__'); });
  await p.evaluate((d) => localStorage.setItem('perezapp.device', d), K.device.replace(/-/g, ''));
  await go();   // con el código de móvil de las claves de prueba
  await p.click('#trialChip'); await p.waitForTimeout(400); await p.click('#tabHave'); await p.fill('#licInput', K.good); await p.click('#licGo'); await p.waitForTimeout(1500);
  ok(!(await vis('lock')) && !(await vis('trialChip')), 'activada: sin aviso de prueba');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('dictado.engine'))) === 'whisper', 'pasa al modo Preciso');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('perezapp.trial')).used === true), 'la prueba queda gastada');
  await p.evaluate(() => localStorage.removeItem('perezapp.license')); await go();
  ok(await vis('lock') && !(await vis('trialBox')), 'si quita la licencia, no hay otra prueba');
  console.log('10) Pantalla pequeña');
  await p.evaluate(() => { document.cookie = 'pzt=; max-age=0; path=/'; localStorage.clear(); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); }); await p.setViewportSize({ width: 360, height: 640 }); await go();
  await p.screenshot({ path: OUT + 't-lock360.png' }); await p.click('#trialGo'); await p.waitForTimeout(4500);
  ok(await p.evaluate(() => { const c = document.getElementById('trialChip'), sp = c.querySelector('span'); return sp.scrollWidth <= sp.clientWidth + 1 && c.getBoundingClientRect().bottom <= document.getElementById('chat').getBoundingClientRect().bottom; }), 'aviso entero y dentro de la tarjeta a 360×640');
  await p.screenshot({ path: OUT + 't-main360.png' });
  ok(!errs.length, 'sin errores ' + errs.join(' | '));
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); await b.close();
})();
