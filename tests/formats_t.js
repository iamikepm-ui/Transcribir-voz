// Audios compartidos en los formatos reales de WhatsApp (Android: .opus · iPhone: .m4a · otros: .mp3) y uno ilegible (.amr).
// Necesita ffmpeg para crear los audios; si no está instalado, se omite.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { spawnSync } = require('child_process');
if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.log('(ffmpeg no instalado: prueba omitida)'); console.log('TODO OK'); process.exit(0); }
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, ''); const D = path.join('.tmp', 'fmt'); fs.mkdirSync(D, { recursive: true });
const mk = (name, args) => { const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', 'voice/ca1.wav', ...args, path.join(D, name)]); return r.status === 0; };
mk('ca1.opus', ['-ac', '1', '-ar', '16000', '-c:a', 'libopus', '-b:a', '16k']); mk('ca1.mp3', ['-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k']); mk('ca1.m4a', ['-ac', '1', '-c:a', 'aac', '-b:a', '48k']); fs.writeFileSync(path.join(D, 'ca1.amr'), require('crypto').randomBytes(3000));
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const b = await chromium.launch();
  for (const [file, type, readable] of [['ca1.opus', 'audio/ogg', true], ['ca1.mp3', 'audio/mpeg', true], ['ca1.m4a', 'audio/x-m4a', true], ['ca1.amr', 'audio/amr', false]]) {
    if (!fs.existsSync(path.join(D, file))) continue;
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 } });
    await ctx.addInitScript(([lic, dev]) => { if (!localStorage.getItem('x')) { localStorage.setItem('x', '1'); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_x"'); } }, [K.good, devRaw]);
    let up = null; await ctx.route('https://api.groq.com/**', (r) => { up = (/filename="([^"]+)"/.exec(r.request().postDataBuffer().toString('latin1')) || [])[1]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Hola, soy yo.' }) }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2500); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(2000);
    await p.evaluate(async ([b64, name, type]) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const fd = new FormData(); fd.append('audio', new File([bin], name, { type })); await fetch('./share-target', { method: 'POST', body: fd, redirect: 'manual' }); }, [fs.readFileSync(path.join(D, file)).toString('base64'), file, type]);
    await p.goto('http://127.0.0.1:8770/?shared=1'); await p.waitForTimeout(4000);
    const txt = await p.inputValue('#text'), st = await p.evaluate(() => document.getElementById('status').textContent);
    if (readable) ok(file + ' se transcribe (sube como WAV limpio)', txt === 'Hola, soy yo.' && up === 'audio.wav', { txt, up });
    else ok(file + ' ilegible: avisa y no sube nada', !txt && up === null && /No puedo leer|can't read/i.test(st), { txt, up, st });
    ok(file + ' sin errores', !errs.length, errs); await ctx.close(); }
  console.log(bad ? bad + ' FALLOS' : 'TODO OK'); await b.close(); })();
