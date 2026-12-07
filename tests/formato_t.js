// Formato del mensaje (saludo, cuerpo, despedida) sin navegador: casos concretos y que formatear dos veces no cambie nada.
const F = require('../format.js'); let bad = 0;
const CASES = [
  ['es', 'Hola Marta, ya estoy saliendo de Vilafranca. Llegaré sobre las siete y media. Un abrazo.', 'Hola Marta,\nYa estoy saliendo de Vilafranca. Llegaré sobre las siete y media.\nUn abrazo.'],
  ['es', 'Hola Marta. ¿Qué tal? Ya estoy saliendo, llego a las siete. Nos vemos luego.', null],
  ['es', 'Hola amor llego tarde', 'Hola amor,\nLlego tarde'],
  ['es', 'Hola, amor. Te echo de menos.', 'Hola amor,\nTe echo de menos.'],
  ['es', 'Hola mi vida llego en diez minutos un beso', 'Hola mi vida,\nLlego en diez minutos.\nUn beso.'],
  ['es', 'Hola mi amor, qué tal el día', 'Hola mi amor,\nQué tal el día'],
  ['es', 'Hola amor, ¿cómo estás? Estoy llegando ya.', 'Hola amor, ¿cómo estás?\nEstoy llegando ya.'],
  ['es', 'Hola Marta, ¿qué tal? Llego a las 10:30.', 'Hola Marta, ¿qué tal?\nLlego a las 10:30.'],
  ['es', 'Hola, qué tal si quedamos mañana', 'Hola,\nQué tal si quedamos mañana'],
  ['es', 'Oye, acuérdate de que el jueves cerramos a las 4. Ah, y compra hielo.', null],
  ['es', 'Buenas noches mi vida, que descanses. Te quiero mucho. Mañana hablamos.', 'Buenas noches mi vida,\nQue descanses. Te quiero mucho. Mañana hablamos.'],
  ['es', 'Te mando la factura. Hablamos mañana.', null],
  ['es', 'Hola hola, ¿estás ahí?', 'Hola hola,\n¿Estás ahí?'],
  ['es', 'Hola mi niña, ya estoy aquí. Abre la puerta.', 'Hola mi niña,\nYa estoy aquí. Abre la puerta.'],
  ['es', 'Hola buenos días Ana te paso la dirección: calle Mayor número cinco. Un abrazo fuerte.', 'Hola buenos días Ana,\nTe paso la dirección: calle Mayor número cinco.\nUn abrazo fuerte.'],
  ['ca', 'Bona nit amor meu, descansa. T\'estimo molt. Demà parlem.', 'Bona nit amor meu,\nDescansa. T\'estimo molt. Demà parlem.'],
  ['ca', 'Bon dia amor, arribo tard', 'Bon dia amor,\nArribo tard'],
  ['ca', 'Hola Jordi, com estàs? Arribo a les set. Una abraçada.', null],
  ['en', 'Hello darling I will be late', 'Hello darling,\nI will be late'],
];
for (const [l, t, exp] of CASES) {
  const o = F.formatMessage(t, l), idem = F.formatMessage(o, l) === o;
  const ok = (exp === null || o === exp) && idem; if (!ok) bad++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + JSON.stringify(t).slice(0, 70) + (ok ? '' : ' → ' + JSON.stringify(o) + (idem ? '' : ' (no es idempotente)') + (exp ? ' · esperado ' + JSON.stringify(exp) : '')));
}
console.log(bad ? bad + ' FALLOS' : 'TODO OK'); process.exit(bad ? 1 : 0);
