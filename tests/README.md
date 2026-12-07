# Pruebas de PerezApp

Simulan un móvil con Chrome (Playwright): voz falsa, Groq simulado, licencias de prueba. **No usan claves reales ni internet.**

## Cómo lanzarlas
1. Node 18+ y Playwright: `npm i -g playwright && npx playwright install chromium`
2. Desde la carpeta del proyecto: `node tests/run.mjs` (todas, ~15 min) o `node tests/run.mjs lang` (solo las que contengan «lang»).

El lanzador crea claves de prueba nuevas en cada ejecución (`tests/wr/`, no se sube), prepara una copia de la app en `tests/.tmp/` apuntando a ellas y la sirve en `127.0.0.1:8770`. Al final dice si todo está correcto.

## Qué cubre
| Prueba | Qué comprueba |
|---|---|
| `formato_t.js` | Formato del mensaje: saludo, cuerpo y despedida (sin navegador, instantánea) |
| `sendvoice.js`, `sendvoice2.js` | Elegir destinatario por voz, nombres mal oídos, «¿A quién?», último contacto, escucha continua |
| `lang_t.js` | Selector Castellano / Català, cambio por voz, idioma que recibe Whisper |
| `share_t.js`, `reply_t.js` | Compartir audios y textos con la app, responder y traducir |
| `take.js`, `pad_t.js`, `echo_t.js` | Grabación: micro precalentado, silencio delante y detrás, prompt, reintentar, anillo de 3 s |
| `noise_t.js`, `diag_t.js` | Aviso de ruido y pantalla de diagnóstico |
| `extras_t.js` | Destinatarios habituales con avatar y copia de seguridad (guardar y cargar) |
| `formats_t.js` | Audios compartidos en .opus, .mp3, .m4a (y uno ilegible); necesita ffmpeg |
| `hist_t.js` | Historial con destinatario, favoritos y búsqueda; notas por voz |
| `news_t.js` | «Novedades» una sola vez tras actualizar, y reabrir desde Ajustes |
| `mode.js` | Solo modo Preciso y 3 s de silencio por defecto |
| `upd_t.js` | Aviso «Hay una versión nueva» |
| `space.js`, `design.js` | Que todo cabe y no se corta en 360×640, 390×844, 412×915 y horizontal |
| `trial.js`, `brand.js`, `two.js`, `live3.js`, `audit_t.js`, `max.js` | Prueba gratis, colores, dos móviles, Rápido de la prueba, auditoría general |

`emoji_t.js` (emojis por voz) no está en la lista automática: el audio simulado a veces cae en un hueco sin voz y deja el resultado vacío. Se lanza a mano con `node tests/emoji_t.js` con el servidor del lanzador activo.

## Si algo falla
Cada fallo se imprime con la línea que no cumplió. Las capturas de pantalla quedan en `tests/out/`.
