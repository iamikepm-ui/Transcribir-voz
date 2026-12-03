// Claves de prueba + licencias + caja fuerte del generador (para probar anular licencias).
import { webcrypto as crypto } from 'node:crypto';
import fs from 'node:fs';
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', EPOCH = Date.UTC(2025, 0, 1), DAY = 86400000;
const b32 = (bytes) => { let bits = 0, val = 0, out = ''; for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += ALPHA[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits > 0) out += ALPHA[(val << (5 - bits)) & 31]; return out; };
const group = (s, n = 5) => s.match(new RegExp('.{1,' + n + '}', 'g')).join('-');
const b64u = (u) => Buffer.from(u).toString('base64url');
const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
const pk8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey));
async function device() { const u = new Uint8Array(8); crypto.getRandomValues(u.subarray(0, 7)); u[7] = new Uint8Array(await crypto.subtle.digest('SHA-256', u.slice(0, 7)))[0]; return u; }
async function lic({ name, dev, days, serial }) {
  const nb = new TextEncoder().encode(name), p = new Uint8Array(17 + nb.length);
  p[0] = 1; p[1] = (dev ? 1 : 0) | (days ? 2 : 0); if (dev) p.set(dev, 2); p[10] = days >> 8; p[11] = days & 255; p.set(serial, 12); p[16] = nb.length; p.set(nb, 17);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, p));
  const all = new Uint8Array(p.length + 64); all.set(p); all.set(sig, p.length); return 'PZ-' + group(b32(all));
}
// caja fuerte con el mismo formato que el generador (PBKDF2 600000 + AES-GCM)
const PW = 'Prueba-Segura-2026!', salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(PW), 'PBKDF2', false, ['deriveKey']);
const aes = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, pk8));
const vault = { v: 1, app: 'perezapp', created: new Date().toISOString(), pub, salt: b64u(salt), iv: b64u(iv), ct: b64u(ct), iter: 600000 };
const dev = await device(), today = Math.floor((Date.now() - EPOCH) / DAY);
const out = {
  pub, priv: b64u(pk8), pw: PW, vault, device: group(b32(dev), 4), otherDevice: group(b32(await device()), 4), third: group(b32(await device()), 4),
  good: await lic({ name: 'Prueba', dev, days: 0, serial: Uint8Array.from([1, 2, 3, 4]) }),
  anyDevice: await lic({ name: 'Cualquiera', dev: null, days: today + 30, serial: Uint8Array.from([5, 6, 7, 8]) }),
  expired: await lic({ name: 'Caducada', dev: null, days: today - 1, serial: Uint8Array.from([9, 9, 9, 9]) }),
  revoked: await lic({ name: 'Anulada', dev: null, days: 0, serial: Uint8Array.from([0xde, 0xad, 0xbe, 0xef]) }),
};
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
console.log('ok');
