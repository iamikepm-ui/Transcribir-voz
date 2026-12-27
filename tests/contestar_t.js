// Respuestas a «¿Lo envío?» dichas como en la calle, y frases en catalán. Primero la tabla (rápida) y luego unas cuantas de principio a fin.
const { chromium } = require('playwright'); const fs = require('fs'); const PORT = 8770; const K = JSON.parse(fs.readFileSync('wr/keys2.json'));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const CA = {"Digues a la Marta que compri pa.": "para|Marta|compra pa.",
  "Digues-li a la Marta que em truqui quan pugui.": "para|Marta|truca'm quan puguis.",
  "Digues-li a en Jordi que vingui a buscar-me.": "para|Jordi|vine a buscar-me.",
  "Digues a la Marta que no m'esperi.": "para|Marta|no m'esperis.",
  "Pregunta-li a la Marta si arriba tard.": "para|Marta|Arribes tard?",
  "Pregunta a la Marta si vol que compri pa.": "para|Marta|Vols que compri pa?",
  "Pregunta-li a la Marta quan arriba.": "para|Marta|Quan arribes?",
  "Pregunta-li a la Marta on és.": "para|Marta|On ets?",
  "Pregunta-li a en Jordi si ve a sopar.": "para|Jordi|Véns a sopar?",
  "Recorda-li a la Marta que té metge.": "para|Marta|Recorda que tens metge.",
  "Recorda-li a la Marta que porti pa.": "para|Marta|Recorda: porta pa.",
  "Dona les gràcies a la Marta pel sopar.": "para|Marta|Gràcies pel sopar.",
  "Felicita la Marta pel seu aniversari.": "para|Marta|Per molts anys!",
  "Felicita a la Marta.": "para|Marta|Felicitats!",
  "Escolta, digues a la Marta que arribo tard.": "para|Marta|arribo tard.",
  "Si us plau, digues a la Marta que arribo tard.": "para|Marta|arribo tard.",
  "Pots dir a la Marta que arribo tard?": "para|Marta|arribo tard.",
  "Pots dir-li al Jordi que arribo tard?": "para|Jordi|arribo tard.",
  "Vull dir-li a la Marta que arribo tard.": "para|Marta|arribo tard.",
  "Avisa la Marta que arribo tard.": "para|Marta|arribo tard.",
  "Avisa a la Marta que arribo tard.": "para|Marta|arribo tard.",
  "Avisa el Jordi que arribo tard.": "para|Jordi|arribo tard.",
  "Envia un missatge a la Marta que arribo tard.": "para|Marta|arribo tard.",
  "Envia un missatge a la Marta dient-li que arribo tard.": "para|Marta|arribo tard.",
  "Envia-li un missatge a la Marta i digues-li que arribo tard.": "para|Marta|arribo tard.",
  "Envia un WhatsApp al Jordi.": "to|Jordi|",
  "Envia la meva ubicació a la Marta.": "geo|Marta|loc|",
  "Digues a la Marta on soc.": "geo|Marta|loc|",
  "Digues a la Marta quant em falta.": "geo|Marta|home|",
  "Digues al meu pare que arribo tard.": "para|Papá|arribo tard.",
  "Digues a la meva dona que l'estimo.": "para|Laura|t'estimo.",
  "Truca a la Marta.": "call|Marta|",
  "Truca al Jordi.": "call|Jordi|",
  "Per a la Marta: arribo tard.": "para|Marta|arribo tard.",
  "Missatge per a la Marta. Arribo tard.": "para|Marta|Arribo tard.",
  "Arribo tard. Envia-ho a la Marta.": "send|Marta|Arribo tard.",
  "Arribo tard. Envia-li-ho a la Marta.": "send|Marta|Arribo tard.",
  "Arribo tard i envia-ho a la Marta.": "pregunta|Marta|Arribo tard.",
  "Digues a la Marta que ja he sortit. Envia-ho.": "para|Marta|ja he sortit.",
  "Demà a les vuit i mitja a la porta.": "nada||Demà a les vuit i mitja a la porta.",
  "Has comprat el pa i la llet?": "nada||Has comprat el pa i la llet?"};
// mensaje para Marta: «Llego tarde, a las ocho y media. Compra pan.»
const ANS = {"Sí": "ENVIA Marta",
  "Sí, mándalo": "ENVIA Marta",
  "Sí, dale": "ENVIA Marta",
  "Sí, sí, mándaselo": "ENVIA Marta",
  "Vale, mándaselo a Marta": "ENVIA Marta",
  "Correcto, envíalo": "ENVIA Marta",
  "Está perfecto": "ENVIA Marta",
  "Perfecto, envíalo ya": "ENVIA Marta",
  "Sí, está bien": "ENVIA Marta",
  "Muy bien, adelante": "ENVIA Marta",
  "Bien": "ENVIA Marta",
  "De acuerdo": "ENVIA Marta",
  "Por supuesto": "ENVIA Marta",
  "Afirmativo": "ENVIA Marta",
  "Envíalo por favor": "ENVIA Marta",
  "Sí, por WhatsApp": "ENVIA Marta",
  "Que sí": "ENVIA Marta",
  "Sí claro": "ENVIA Marta",
  "No": "dice Vale, no lo envío.",
  "No, cancela": "dice Vale, no lo envío.",
  "No, bórralo": "cmd clear",
  "Bórralo": "cmd clear",
  "No, está mal": "dice Vale, no lo envío.",
  "Mal": "dice Vale, no lo envío.",
  "No, repite": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "Léemelo otra vez": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "Repite por favor": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "¿Qué has escrito?": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "¿Qué pone?": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "Espera": "dice Vale, no lo envío.",
  "Espera un momento": "dice Vale, no lo envío.",
  "Un segundo": "dice Vale, no lo envío.",
  "Para": "dice Vale, no lo envío.",
  "Cancela": "dice Vale, no lo envío.",
  "Olvídalo": "dice Vale, no lo envío.",
  "Déjalo": "dice Vale, no lo envío.",
  "No, a las nueve": "relee: Llego tarde, a las nueve. Compra pan.",
  "A las nueve no, a las ocho": "relee: Llego tarde, a las nueve y media. Compra pan.",
  "No, a las nueve y media": "relee: Llego tarde, a las nueve y media. Compra pan.",
  "No, he dicho a las nueve": "relee: Llego tarde, a las nueve. Compra pan.",
  "Mejor a las nueve": "relee: Llego tarde, a las nueve. Compra pan.",
  "Cambia ocho por nueve": "relee: Llego tarde, a las nueve y media. Compra pan.",
  "Son las nueve, no las ocho": "relee: Llego tarde, a las nueve y media. Compra pan.",
  "No, pan no, leche": "relee: Llego tarde, a las ocho y media. Compra leche.",
  "Quita lo del pan": "relee: Llego tarde, a las ocho y media.",
  "Sin lo del pan": "relee: Llego tarde, a las ocho y media.",
  "Añade que llevo vino": "relee: Llego tarde, a las ocho y media. Compra pan. Llevo vino.",
  "Y añade que llevo vino": "relee: Llego tarde, a las ocho y media. Compra pan. Llevo vino.",
  "Pon también que llevo vino": "relee: Llego tarde, a las ocho y media. Compra pan. Llevo vino.",
  "Dile también que llevo vino": "relee: Llego tarde, a las ocho y media. Compra pan. Llevo vino.",
  "Y dile que llevo vino": "relee: Llego tarde, a las ocho y media. Compra pan. Llevo vino.",
  "Empieza de nuevo": "sigue",
  "Cómo no": "dice No te he entendido. ¿Lo envío?",
  "Casi que no": "dice Vale, no lo envío.",
  "Cambia la hora a las nueve": "relee: Llego tarde, a las nueve. Compra pan.",
  "No, media no, y cuarto": "relee: Llego tarde, a las ocho y cuarto. Compra pan.",
  "Quita la hora": "relee: Llego tarde. Compra pan.",
  "Va, envia": "ENVIA Marta",
  "Millor al Jordi": "confirma Jordi",
  "Torna-ho a llegir": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "Cámbialo": "sigue",
  "¿Qué has dicho?": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "No te entiendo": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "Más despacio": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "¿Cómo dices?": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "Pon una carita sonriente": "relee: Llego tarde, a las ocho y media. Compra pan. 😊",
  "Añade una carita de beso": "relee: Llego tarde, a las ocho y media. Compra pan. 😘",
  "Otra vez": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "Hazlo de nuevo": "sigue",
  "Quiero repetirlo": "sigue",
  "Lo repito": "sigue",
  "Vuelve a empezar": "sigue",
  "Borra y empieza otra vez": "sigue",
  "Sí, pero cambia ocho por nueve": "relee: Llego tarde, a las nueve y media. Compra pan.",
  "Sí, pero a Jordi": "ENVIA Jordi",
  "No, para Jordi": "confirma Jordi",
  "A Jordi mejor": "confirma Jordi",
  "Jordi": "confirma Jordi",
  "Mándaselo a Jordi": "ENVIA Jordi",
  "También a Jordi": "confirma Marta y Jordi",
  "Y a Jordi": "confirma Marta y Jordi",
  "Por SMS": "ENVIA Marta",
  "Envíalo por SMS": "ENVIA Marta",
  "Por Telegram": "ENVIA Marta",
  "Ponle un corazón": "relee: Llego tarde, a las ocho y media. Compra pan. ❤️",
  "Añade un corazón": "relee: Llego tarde, a las ocho y media. Compra pan. ❤️",
  "Más corto": "cmd short",
  "Hazlo más formal": "cmd formal",
  "Tradúcelo al inglés": "cmd tr:en",
  "Vaya tráfico hay hoy": "dice No te he entendido. ¿Lo envío?",
  "A la derecha en doscientos metros": "dice No te he entendido. ¿Lo envío?",
  "Sí hombre": "dice No te he entendido. ¿Lo envío?",
  "Sí que hace frío": "dice No te he entendido. ¿Lo envío?",
  "No sé": "dice Vale, no lo envío.",
  "Sí, envia-ho": "ENVIA Marta",
  "Endavant": "ENVIA Marta",
  "No, esborra-ho": "cmd clear",
  "Llegeix-ho": "relee: Llego tarde, a las ocho y media. Compra pan.",
  "Canvia vuit per nou": "relee: Llego tarde, a las nou y media. Compra pan.",
  "I també al Jordi": "confirma Marta y Jordi",
  "Només al Jordi": "ENVIA Jordi",
  "Torna a començar": "sigue",
  "A Pedro": "quien? No encuentro a Pedro en tus contactos.",
  "No, a Pedro": "quien? No encuentro a Pedro en tus contactos.",
  "Hazlo más corto": "cmd short"};
const NOTO = {"Marta": "ENVIA Marta",
  "A Marta": "ENVIA Marta",
  "A mi mujer": "ENVIA Laura",
  "Al jefe": "ENVIA Jordi",
  "A Marta por favor": "ENVIA Marta",
  "Mándaselo a Marta": "ENVIA Marta",
  "Para Marta": "ENVIA Marta",
  "Pues a Marta": "ENVIA Marta",
  "Eh, a Marta": "ENVIA Marta",
  "A Pedro": "quien? No encuentro a Pedro en tus contactos.",
  "Sí": "quien? ",
  "No": "dice Vale, no lo envío.",
  "A nadie": "dice Vale, no lo envío.",
  "A Marta y Jordi": "ENVIA Marta y Jordi",
  "A la primera": "quien? No te he entendido.",
  "Al último": "quien? No te he entendido."};
const INCA = new Set(["Canvia vuit per no", "Endavan", "I també al Jord", "Llegeix-h", "No, esborra-h", "Només al Jord", "Sí, envia-h", "Torna a comença"]);
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=voice/test-quiet.wav'] });
  const ctx = await b.newContext({ locale: 'es-ES', serviceWorkers: 'block' }); await ctx.addInitScript(() => localStorage.setItem('dictado.favs', JSON.stringify('Marta: 600111222\nJordi / Jefe: 611222333\nLaura / Mi mujer: 622333444\nPapá: 633444555\nMontse: 644555666')));
  const p = await ctx.newPage(), HOOK = '  let asking = null, askTries = 0;'; p.on('pageerror', (e) => ok(false, e.message));
  await p.route(`http://127.0.0.1:${PORT}/`, async (r) => { const res = await r.fetch(); let t = await res.text(); if (!t.includes(HOOK)) throw new Error('falta el punto de enganche'); t = t.replace(HOOK, HOOK + `
  const R0 = () => { toWho = sendWho = sendAmb = toPick = callWho = null; missTo = sendMiss = callMiss = ''; sendMore = []; geoJob = null; geoHold = false; };
  window.__p = (x, l) => { setLang(l); setText('', false); R0(); const r = splitCommand(x), m = r.cmd || toWho ? null : matchRecipient(x), u = r.cmd || toWho || m ? null : unknownTo(x);
    if (u) return 'falta|' + u.n + '|' + u.rest; if (r.cmd === 'geo') return 'geo|' + (geoJob.f ? nameOf(geoJob.f) : geoJob.miss) + '|' + geoJob.k + '|' + r.text; if (r.cmd === 'nocontact') return 'nocontact|' + callMiss;
    return m ? 'para|' + (m.f ? nameOf(m.f) : 'miss ' + m.miss) + '|' + m.rest : [r.cmd || (toWho ? 'pregunta' : 'nada'), nameOf(sendWho || (toPick && toPick[0]) || callWho || toWho), r.text].join('|'); };
  window.__a = (x, l, cur, who) => { setLang(l); R0(); setText(cur, false); toWho = who ? favs()[0] : null; askTries = 0; const L = [], S = [doSend, confirmTo, askWho, askToSend, runCmd, start, speak, deliver, addLocation, speakSeq, askUi];
    doSend = () => L.push('ENVIA ' + nameOf(sendWho || toWho)); confirmTo = (f) => L.push('confirma ' + nameOf(f)); askWho = (q) => L.push('quien? ' + q); askToSend = () => { L.push('relee: ' + text.value); return true; }; runCmd = (c) => L.push('cmd ' + c); start = () => L.push('sigue'); speak = (s) => L.push('dice ' + s); deliver = (f, v, k) => L.push('abre ' + (f ? f.n : 'elegir')); addLocation = () => L.push('ubicacion'); speakSeq = (s) => L.push('dice ' + s.map((y) => y[0]).join('/')); askUi = () => {};
    try { handleAnswer([x]); } catch (e) { L.push('ERROR ' + e.message); } [doSend, confirmTo, askWho, askToSend, runCmd, start, speak, deliver, addLocation, speakSeq, askUi] = S; return L.join(' + '); };`); await r.fulfill({ response: res, body: t }); });
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(700);
  const cmp = (x, g, w) => ok(g === w, x + ' → ' + g + (g === w ? '' : '  (esperado: ' + w + ')'));
  for (const [x, w] of Object.entries(CA)) cmp(x, await p.evaluate((x) => window.__p(x, 'ca'), x), w);
  for (const [x, w] of Object.entries(ANS)) cmp('¿Lo envío? ' + x, await p.evaluate(([x, l]) => window.__a(x, l, 'Llego tarde, a las ocho y media. Compra pan.', true), [x, INCA.has(x) ? 'ca' : 'es']), w);
  for (const [x, w] of Object.entries(NOTO)) cmp('¿A quién? ' + x, await p.evaluate((x) => window.__a(x, 'es', 'Llego tarde.', false), x), w);
  await ctx.close();
  // de principio a fin, conduciendo
  const run = async (said, answers) => {
    const ctx = await b.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['microphone'] });
    await ctx.addInitScript(([l, d, answers]) => { const S = (k, v) => localStorage.setItem('dictado.' + k, JSON.stringify(v)); S('welcomed', true); S('newsSeen', '2026-12c'); localStorage.setItem('perezapp.license', l); localStorage.setItem('perezapp.device', d); S('groqKey', 'gsk_x'); S('model', 'groq'); S('favs', 'Marta: 600111222\nJordi: 611222333'); S('optAiFix', false); S('silence', 0); S('optMore', false);
      window.__o = []; window.__s = []; window.__a = 0; window.open = (u) => { window.__o.push(u); return {}; };
      window.PerezNative = { canAutoSend: () => true, armSend() {}, armSendText() {}, ttsSpeak: (x, l, id) => { window.__s.push(x); setTimeout(() => window.__pzTTS.end(id), 20); }, ttsStop() {}, srStop() {}, srStart: () => { const a = answers[window.__a++]; setTimeout(() => { if (a) window.__pzSR.res([a]); window.__pzSR.end(a ? undefined : 'no-speech'); }, 60); } };
    }, [K.good, K.device.replace(/-/g, ''), answers]);
    await ctx.route(/api\.groq\.com|\/v1\/chat/, (r) => /chat/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Tardo un poco.', choices: [{ message: { content: 'Tardo un poco.' } }] }) }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: said }) }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(1200); await p.click('#driveBtn'); await p.waitForTimeout(500);
    await p.click('#mic2'); await p.waitForTimeout(2300); await p.click('#mic2'); await p.waitForTimeout(6500);
    const r = await p.evaluate(() => ({ s: window.__s, o: window.__o.map((u) => [new URL(u).pathname.slice(1), new URL(u).searchParams.get('text')]), v: document.getElementById('text').value, rec: document.getElementById('mic2').classList.contains('rec') })); await ctx.close(); r.errs = errs; return r;
  };
  const S = 'Dile a Marta que llego a las ocho.', [a, c, d, e] = await Promise.all([run(S, ['No, a las nueve', 'Sí']), run(S, ['Más corto', 'Está perfecto']), run(S, ['Empieza de nuevo']), run(S, ['Dile también que llevo vino', 'Sí'])]);
  const j = JSON.stringify, n = (r) => r.s.filter((x) => /Se lo envío a Marta/.test(x)).length;
  ok(a.o.length === 1 && a.o[0][0] === '34600111222' && /9:00|a las nueve/.test(a.o[0][1]) && n(a) === 2, '«No, a las nueve»: lo cambia, lo lee y pregunta otra vez → ' + j(a));
  ok(c.o.length === 1 && c.o[0][1] === 'Tardo un poco.' && n(c) === 2, '«Más corto»: lo acorta, lo lee y pregunta → ' + j(c));
  ok(!d.o.length && d.rec && !d.v, '«Empieza de nuevo»: hoja limpia y escuchando → ' + j(d));
  ok(e.o.length === 1 && /Llevo vino\.$/.test(e.o[0][1]), '«Dile también que…» → ' + j(e));
  ok(![a, c, d, e].some((r) => r.errs.length), 'sin errores');
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
