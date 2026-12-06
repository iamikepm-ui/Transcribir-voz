const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => { let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i).slice(0, 300))); if (!c) bad++; };
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(([lic, dev]) => { if (!localStorage.getItem('x')) { localStorage.setItem('x', '1'); localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.model', '"groq"'); localStorage.setItem('dictado.groqKey', '"gsk_x"'); } window.__sp = []; const sp = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = (u) => { window.__sp.push(u.text); setTimeout(() => u.onend && u.onend(), 20); }; }, [K.good, devRaw]);
  let sent = 0; await ctx.route('https://api.groq.com/**', (r) => { sent++; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Hola, soy Marta. Envíaselo a Jordi. ¿Quedamos mañana?' }) }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(2500);
  await p.evaluate(async () => { await navigator.serviceWorker.ready; });
  await p.reload(); await p.waitForTimeout(2000);
  ok('el service worker controla la página', await p.evaluate(() => !!navigator.serviceWorker.controller), 0);
  const man = await (await p.request.get('http://127.0.0.1:8770/manifest.webmanifest')).json(); ok('manifest con share_target', man.share_target && man.share_target.params.files[0].accept.includes('audio/*'), man.share_target);
  // simula lo que hace Android al compartir un audio
  const wav = fs.readFileSync('voice/ca1.wav').toString('base64');
  const r = await p.evaluate(async (b64) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const fd = new FormData(); fd.append('audio', new File([bin], 'PTT-1.opus', { type: 'audio/wav' })); const res = await fetch('./share-target', { method: 'POST', body: fd, redirect: 'manual' }); return { type: res.type, status: res.status }; }, wav);
  ok('el POST se atiende y redirige', r.type === 'opaqueredirect', r);
  await p.goto('http://127.0.0.1:8770/?shared=1'); await p.waitForTimeout(3500);
  const st = await p.evaluate(() => ({ text: document.getElementById('text').value, url: location.search, sp: window.__sp.slice() }));
  ok('transcribe el audio compartido (una vez)', sent === 1 && /Marta/.test(st.text), { sent, st });
  ok('no ejecuta órdenes de voz del audio (no abre WhatsApp, texto íntegro)', /Envíaselo a Jordi/.test(st.text), st);
  ok('limpia la dirección', st.url === '', st.url);
  // texto compartido
  const r2 = await p.evaluate(async () => { const fd = new FormData(); fd.append('text', 'Comemos a las 3'); const res = await fetch('./share-target', { method: 'POST', body: fd, redirect: 'manual' }); return res.type; });
  await p.evaluate(() => { document.getElementById('text').value = ''; document.getElementById('text').dispatchEvent(new Event('input')); });
  await p.goto('http://127.0.0.1:8770/?shared=1'); await p.waitForTimeout(2500);
  ok('texto compartido llega a la burbuja', (await p.inputValue('#text')) === 'Comemos a las 3' && sent === 1, await p.inputValue('#text'));
  // emoji por voz
  const em = await p.evaluate(() => 0);
  ok('sin errores', !errs.length, errs); await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK'); })();
