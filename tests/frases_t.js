// Órdenes dichas como las diría una persona, y frases normales que NO deben tomarse por órdenes.
const { chromium } = require('playwright'); const PORT = 8770;
const T = { // orden | persona | texto que queda
  'Llego tarde. Envíaselo a Marta.': 'send|Marta|Llego tarde.', 'Llego tarde. Envíaselo a mi mujer por favor.': 'send|Laura|Llego tarde.', 'Llego tarde. Enviar ahora.': 'send||Llego tarde.',
  'Llego tarde. Envía el mensaje a Marta.': 'pregunta|Marta|Llego tarde.', 'Llego tarde. Quiero enviárselo a Marta.': 'pregunta|Marta|Llego tarde.', 'Llego tarde, envíaselo a Marta.': 'pregunta|Marta|Llego tarde.', 'Llego tarde y envíaselo a Marta': 'pregunta|Marta|Llego tarde.',
  'Envía un WhatsApp a Marta diciendo que llego tarde.': 'para|Marta|llego tarde.', 'Mándale un guasap a mi mujer y dile que llego tarde.': 'para|Laura|llego tarde.', 'Avisa a Marta de que llego tarde.': 'para|Marta|llego tarde.', 'Contéstale a Marta que sí.': 'para|Marta|sí.', 'Dile a Marta que llego tarde.': 'para|Marta|llego tarde.',
  'Envia un missatge a la Marta dient que arribo tard.': 'para|Marta|arribo tard.', "Send a WhatsApp to Marta saying I'm late.": "para|Marta|I'm late.",
  'Envía un WhatsApp a Marta.': 'to|Marta|', 'Quiero enviar un mensaje a mi mujer.': 'to|Laura|', 'Envia un WhatsApp a la Marta.': 'to|Marta|', 'Quiero llamar a Marta.': 'call|Marta|', 'Envía un WhatsApp a Pedro diciendo que llego tarde.': 'falta|Pedro|llego tarde.', 'Envía un mensaje a Pedro García: llego tarde.': 'falta|Pedro García|llego tarde.', 'Envía un WhatsApp a Pedro.': 'nocontact|Pedro|', 'Llama a mi mujer.': 'call|Laura|' };
for (const x of ['Revisa el presupuesto. Envíalo.', 'El paquete se lo he dado. Envíale el informe a Marta.', 'Envía recuerdos a Marta.', 'Avisa a tu madre que llego tarde.', 'Avisa a Pedro de que llego tarde.', 'Pon un mensaje en la puerta que diga cerrado.', 'Le envié un mensaje a Marta y no contesta.', 'He visto a Marta que venía contigo.', 'Quiero llamar mañana.', 'Dile a Pedro que llego tarde.', 'Envía un mensaje a todos.', 'Envía un mensaje a los clientes diciendo que cerramos.', 'Llama a tu hermano cuando puedas.', 'Envíame las fotos.', 'Marta, llego tarde.', 'Para mañana necesito el coche.', 'Responde a los correos, que son urgentes.']) T[x] = 'nada||' + x;
const Q = { yes: ['sí', 'Sí, envíalo.', 'sí, por favor', 'claro que sí', 'vale, envíalo', 'está bien', 'sí, sí, envíaselo', "d'acord", 'sí, envia-ho', 'yes please'], no: ['no', 'no, espera', 'no lo envíes', 'todavía no', 'que no', 'sí, no, espera', 'encara no', "don't send it"], null: ['mañana', 'gracias', 'qué tal', 'sigue recto'] };
(async () => {
  let fails = 0; const b = await chromium.launch(), ctx = await b.newContext({ locale: 'es-ES', serviceWorkers: 'block' });
  await ctx.addInitScript(() => localStorage.setItem('dictado.favs', JSON.stringify('Marta: 600111222\nJordi / Jefe: 611222333\nLaura / Mi mujer / Cariño: 622333444')));
  const p = await ctx.newPage(); const HOOK = "  let asking = null, askTries = 0;";
  await p.route(`http://127.0.0.1:${PORT}/`, async (r) => { const res = await r.fetch(); let t = await res.text(); if (!t.includes(HOOK)) throw new Error('falta el punto de enganche');
    t = t.replace(HOOK, `  window.__ask = (x) => matchAsk(x);
  window.__p = (x) => { sendWho = null; sendMiss = ''; sendAmb = null; sendVia = ''; toPick = null; callWho = null; sendMore = []; toWho = null; const r = splitCommand(x), m = r.cmd || toWho ? null : matchRecipient(x), u = r.cmd || toWho || m ? null : unknownTo(x);
    if (u) return 'falta|' + u.n + '|' + u.rest; if (r.cmd === 'nocontact') return 'nocontact|' + callMiss + '|';
    return m ? 'para|' + m.f.n + '|' + m.rest : [r.cmd || (toWho ? 'pregunta' : 'nada'), (sendWho || (toPick && toPick[0]) || callWho || toWho || { n: '' }).n, r.text].join('|'); };\n` + HOOK); await r.fulfill({ response: res, body: t }); });
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(800);
  const got = await p.evaluate((l) => l.map((x) => window.__p(x)), Object.keys(T));
  Object.entries(T).forEach(([x, want], i) => { const c = got[i] === want; if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + x + ' → ' + got[i] + (c ? '' : '  (esperado: ' + want + ')')); });
  for (const [k, l] of Object.entries(Q)) { const r = await p.evaluate((l) => l.map((x) => String(window.__ask(x)).replace('send', 'yes').replace('stop', 'no')), l); l.forEach((x, i) => { const c = r[i] === k; if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + '¿Lo envío? «' + x + '» → ' + r[i]); }); }
  console.log(fails ? fails + ' FALLOS' : 'TODO OK'); await b.close(); process.exit(fails ? 1 : 0);
})();
