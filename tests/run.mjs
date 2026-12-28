// Lanzador de pruebas de PerezApp (Node 18+ y Playwright). Uso:  node tests/run.mjs [filtro]
//   node tests/run.mjs            → todas
//   node tests/run.mjs lang       → solo las que contengan «lang» en el nombre
// Hace todo solo: crea claves de prueba nuevas, prepara una copia de la app apuntando a esas claves,
// la sirve en http://127.0.0.1:8770 y ejecuta cada prueba con el navegador simulado. Nada sale del ordenador.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const T = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(T, '..'), TMP = path.join(T, '.tmp'), APP = path.join(TMP, 'app'), PORT = 8770;
const filter = process.argv[2] || '';
const K = 'wr/keys2.json';
const TESTS = [
  ['formato_t.js'], ['sendvoice.js'], ['sendvoice2.js'], ['lang_t.js'], ['share_t.js'], ['reply_t.js'], ['take.js'], ['noise_t.js'], ['diag_t.js'], ['mode.js'], ['pad_t.js'], ['echo_t.js'], ['upd_t.js'],
  ['space.js', PORT, 'run'], ['design.js', K, PORT, 'run'], ['trial.js', K, PORT], ['live3.js', K, PORT], ['two.js', K, PORT], ['audit_t.js', K, PORT], ['max.js', K, 'voice/test-quiet.wav'], ['brand.js', K, PORT], ['llegada_t.js'], ['aviso_t.js'], ['pregunta_t.js'], ['extras_t.js'], ['hist_t.js'], ['news_t.js'], ['formats_t.js'], ['back_t.js', K, PORT], ['cmd2_t.js', K, PORT], ['fit_t.js', K, PORT], ['ask_t.js', K, PORT], ['feat_t.js', K, PORT], ['contactos_t.js', K, PORT], ['licencias_t.js'], ['autosend_t.js', K, PORT], ['respuestas_t.js', K, PORT], ['frases_t.js'], ['puntuacion_t.js'], ['avisos_t.js'], ['corregir_t.js'], ['vuelta_t.js'], ['voz_t.js'], ['lento_t.js'], ['prueba_t.js'], ['silencio_t.js'], ['varios_t.js'], ['ubica_t.js'], ['contestar_t.js'], ['preguntas_t.js'], ['micro_t.js'], ['tunel_t.js'], ['otro_t.js'], ['luego_t.js'], ['ajustes_t.js', K, PORT], ['grupos_t.js'], ['overflow_t.js', K, PORT],
  // ['emoji_t.js']  ← a veces el audio simulado cae en un hueco sin voz y el resultado sale vacío; se lanza a mano
];
// una prueba que no está en la lista, o un filtro que no encaja con ninguna, es un fallo: si no, parecería que ha pasado
const AMANO = ['emoji_t.js'], HERE = path.dirname(fileURLToPath(import.meta.url)), lost = fs.readdirSync(HERE).filter((f) => f.endsWith('.js') && !AMANO.includes(f) && !TESTS.some((x) => x[0] === f));
if (lost.length) { console.log('✗ Pruebas sin apuntar en run.mjs: ' + lost.join(', ')); process.exit(1); }
if (filter && !TESTS.some((x) => x[0].includes(filter))) { console.log('✗ Ninguna prueba se llama «' + filter + '»'); process.exit(1); }

const sh = (cmd, args, opt = {}) => spawnSync(cmd, args, { cwd: T, encoding: 'utf8', ...opt });
console.log('· Revisando que no haya claves reales en el código…');
const leak = sh('git', ['grep', '-nE', 'gsk_[A-Za-z0-9]{20,}', '--', ':!tests'], { cwd: ROOT });
if (leak.stdout && leak.stdout.trim()) { console.error('✗ HAY UNA CLAVE EN EL CÓDIGO:\n' + leak.stdout); process.exit(1); }

console.log('· Preparando claves de prueba y una copia de la app…');
fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(APP, { recursive: true }); fs.mkdirSync(path.join(T, 'wr'), { recursive: true });
const mk = sh(process.execPath, ['mklic.mjs', K]); if (mk.status !== 0) { console.error(mk.stderr || mk.stdout); process.exit(1); }
const keys = JSON.parse(fs.readFileSync(path.join(T, K), 'utf8'));
for (const f of fs.readdirSync(ROOT)) { const p = path.join(ROOT, f); if (fs.statSync(p).isFile() && !/\.(md)$/.test(f)) fs.copyFileSync(p, path.join(APP, f)); }
const patch = (f, fn) => { const p = path.join(APP, f); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
patch('licencia.js', (s) => s.replace(/const PUBLIC_KEY = '[^']*';/, `const PUBLIC_KEY = '${keys.pub}';`).replace(/const API_BASE = '[^']*';/, "const API_BASE = 'http://127.0.0.1:8787';"));
patch('index.html', (s) => s.replace("connect-src 'self' blob: data:", "connect-src 'self' blob: data: http://127.0.0.1:8787"));
// «Preguntar siempre» viene activado; en las pruebas se apaga (cada una comprueba otra cosa) y ask_t.js lo enciende a propósito
patch('index.html', (s) => s.replace('optAskAlways: true,', 'optAskAlways: false,'));
// sintaxis del script de la app
const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8'), scripts = [...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length);
fs.writeFileSync(path.join(TMP, 'inline.js'), scripts[0]); const chk = sh(process.execPath, ['--check', path.join(TMP, 'inline.js')]);
if (chk.status !== 0) { console.error('✗ El script de la app tiene un error de sintaxis:\n' + chk.stderr); process.exit(1); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); let f = path.join(APP, decodeURIComponent(u.pathname)); if (u.pathname.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(APP) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

let failed = 0, ran = 0; const t0 = Date.now();
for (const [file, ...args] of TESTS) {
  if (filter && !file.includes(filter)) continue; ran++;
  const t1 = Date.now(), r = await new Promise((resolve) => {   // asíncrono: el servidor de la app tiene que seguir respondiendo
    const c = spawn(process.execPath, [file, ...args.map(String)], { cwd: T }); let o = ''; c.stdout.on('data', (d) => o += d); c.stderr.on('data', (d) => o += d);
    const kill = setTimeout(() => c.kill('SIGKILL'), 300000); c.on('close', (code) => { clearTimeout(kill); resolve({ status: code, out: o }); });
  });
  const out = r.out, ok = r.status === 0 && /TODO OK/.test(out) && !/FAIL|✗|FALLOS/.test(out);
  console.log((ok ? '✓ ' : '✗ ') + file.padEnd(16) + ((Date.now() - t1) / 1000).toFixed(0).padStart(4) + ' s');
  if (!ok) { failed++; console.log(out.split('\n').filter((l) => /FAIL|✗|Error|FALLOS/.test(l)).slice(0, 8).map((l) => '    ' + l.slice(0, 220)).join('\n') + (process.env.PZ_DEBUG ? out.slice(-1500) : '') || out.slice(-600)); }
}
server.close();
console.log(`\n${failed ? '✗ ' + failed + ' con fallos' : '✓ Todo correcto'} · ${ran} pruebas · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
process.exit(failed ? 1 : 0);
