// Modo Rápido (el de la prueba gratis): «punto» y «coma» son signos solo cuando se dictan como signos, y las preguntas llevan interrogantes.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
const ES = { 'estoy en el punto de encuentro': 'Estoy en el punto de encuentro.', 'está en coma en el hospital': 'Está en coma en el hospital.', 'dile que coma antes de venir': 'Dile que coma antes de venir.', 'son las diez en punto': 'Son las diez en punto.', 'estoy a punto de llegar': 'Estoy a punto de llegar.',
  'tengo dos puntos en la mano': 'Tengo dos puntos en la mano.', 'la nueva línea de metro': 'La nueva línea de metro.', 'no coma nada antes de la prueba': 'No coma nada antes de la prueba.', 'llego a las ocho punto voy con Marta': 'Llego a las ocho. Voy con Marta.', 'vale coma perfecto': 'Vale, perfecto.', 'no coma no puedo': 'No, no puedo.',
  'te digo dos puntos mañana no voy': 'Te digo: mañana no voy.', 'llego punto y coma espérame': 'Llego; espérame.', 'compra pan punto y aparte llama a Marta': 'Compra pan.\nLlama a Marta.', 'voy a casa punto': 'Voy a casa.', 'qué hora es': '¿Qué hora es?', 'dónde estás': '¿Dónde estás?', 'a qué hora llegas': '¿A qué hora llegas?', 'llego en diez minutos punto dónde estás': 'Llego en diez minutos. ¿Dónde estás?',
  'en qué punto estás': '¿En qué punto estás?', 'no sé qué hacer': 'No sé qué hacer.', 'qué bien me parece': 'Qué bien me parece.', 'cuánto tiempo sin verte': 'Cuánto tiempo sin verte.', 'como te dije ayer': 'Como te dije ayer.' };
const CA = { 'soc al punt de trobada': 'Soc al punt de trobada.', 'arribo a punt': 'Arribo a punt.', 'està en coma': 'Està en coma.', 'arribo tard punt vaig amb la Marta': 'Arribo tard. Vaig amb la Marta.', 'on ets': 'On ets?', 'què fas': 'Què fas?', 'què bé': 'Què bé.', 'no sé què fer': 'No sé què fer.' };
(async () => {
  let fails = 0; const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
  for (const [loc, T] of [['es', ES], ['ca', CA]]) {
    const ctx = await b.newContext({ locale: 'es-ES', serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([lic, dev, loc]) => { const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12b'); S('engine', 'live'); S('engineV2', true); S('optAiFix', false); S('optFormat', false); S('optAsk', false); S('dictLang', loc); S('lang', loc); localStorage.setItem('perezapp.trial', JSON.stringify({ start: Date.now(), seen: Date.now() }));
      window.__srs = []; class F { constructor() { window.__srs.push(this); } start() {} stop() { setTimeout(() => this.onend && this.onend(), 10); } abort() {} } window.webkitSpeechRecognition = window.SpeechRecognition = F; speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 5); }, [K.good, K.device.replace(/-/g, ''), loc]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200);
    for (const [x, want] of Object.entries(T)) {
      const got = await p.evaluate(async (x) => { const w = (n) => new Promise((r) => setTimeout(r, n)), t = document.getElementById('text'), mic = document.getElementById('mic'); t.value = ''; t.dispatchEvent(new Event('input')); mic.click(); await w(120); const sr = window.__srs.at(-1), r = [{ transcript: x }]; r.isFinal = true; sr.onresult({ results: [r], resultIndex: 0 }); await w(60); mic.click(); await w(700); return t.value.trim(); }, x);
      const c = got === want; if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + x + ' → ' + JSON.stringify(got) + (c ? '' : '  (esperado ' + JSON.stringify(want) + ')'));
    }
    if (errs.length) { fails++; console.log('FAIL errores ' + errs.join(' | ')); } await ctx.close();
  }
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
