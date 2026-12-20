const { chromium } = require('playwright'); const fs = require('fs');
const K = JSON.parse(fs.readFileSync('wr/keys2.json')); const devRaw = K.device.replace(/-/g, '');
(async () => {
  const b = await chromium.launch(); let bad = 0;
  const ok = (n, c, i) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + n + (c ? '' : ' → ' + JSON.stringify(i))); if (!c) bad++; };
  // usuario antiguo: Rápido + 1 s guardados
  let ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lic, dev]) => { localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); localStorage.setItem('dictado.engine', '"live"'); localStorage.setItem('dictado.engineV2', 'true'); localStorage.setItem('dictado.silence', '1'); localStorage.setItem('dictado.silenceV2', 'true'); }, [K.good, devRaw]);
  let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(1800);
  let r = await p.evaluate(() => ({ eng: localStorage.getItem('dictado.engine'), sil: localStorage.getItem('dictado.silence'), segVisible: !!document.getElementById('modeSeg').offsetParent, rowVisible: !!document.getElementById('optEngine').offsetParent, selSil: document.getElementById('optSilence').value, whisperCls: document.getElementById('chat').classList.contains('eng-whisper') }));
  ok('migra a Preciso', r.eng === '"whisper"' && r.whisperCls, r); ok('silencio 3 s', r.sil === '3' && r.selSil === '3', r);
  ok('sin selector de modo', !r.segVisible && !r.rowVisible, r); ok('sin errores', !errs.length, errs);
  await p.screenshot({ path: 'c-main.png' }); await ctx.close();
  // nuevo usuario con licencia
  ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lic, dev]) => { localStorage.setItem('dictado.welcomed', 'true'); localStorage.setItem('dictado.newsSeen', '"2026-12b"'); localStorage.setItem('perezapp.license', lic); localStorage.setItem('perezapp.device', dev); }, [K.good, devRaw]);
  p = await ctx.newPage(); await p.goto('http://127.0.0.1:8770/'); await p.waitForTimeout(1500);
  r = await p.evaluate(() => ({ eng: localStorage.getItem('dictado.engine'), sil: localStorage.getItem('dictado.silence') }));
  ok('nuevo: Preciso y 3 s', r.eng === '"whisper"' && r.sil === '3', r); await ctx.close();
  await b.close(); console.log(bad ? bad + ' FALLOS' : 'TODO OK');
})();
