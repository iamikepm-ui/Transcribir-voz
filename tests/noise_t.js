const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0;
 for (const [file, expectNoisy] of [['test-quiet.wav', false], ['ruido12.wav', false], ['ruido0.wav', true], ['test-motor.wav', false]]) {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/' + file] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block', permissions: ['microphone', 'clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(([lic, dev]) => { localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_x"'); localStorage.setItem('dictado.optAiFix', 'false'); localStorage.setItem('dictado.silence', '0'); const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = (c) => g({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }, [K.good, devRaw]);
  await ctx.route('https://api.groq.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Hola Marta.' }) }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2300);
  await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(6000); await p.evaluate(() => document.getElementById('mic').click()); await p.waitForTimeout(3200);
  const m = await p.evaluate(() => ({ snack: document.getElementById('snackMsg').textContent, shown: document.getElementById('snack').classList.contains('show'), text: document.getElementById('text').value }));
  const noisy = m.shown && /ruido|noisy/i.test(m.snack);
  console.log((noisy === expectNoisy && !errs.length ? 'OK  ' : 'FAIL') + ' ' + file + ' aviso de ruido=' + noisy + ' (esperado ' + expectNoisy + ') ' + JSON.stringify(m.snack) + (errs.length ? errs : ''));
  if (noisy !== expectNoisy || errs.length) bad++;
  await b.close(); }
 console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();
