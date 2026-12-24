# PerezApp para Android (envía por WhatsApp con tu «sí»)

Envuelve la web de PerezApp y añade un servicio de accesibilidad que **solo** pulsa «Enviar» en
WhatsApp cuando acabas de decir «sí» (permiso de un solo uso, caduca a los 25 s). No lee chats.

## Compilar (necesita Android Studio o el SDK de Android)
    cd android && gradle assembleDebug     # APK en app/build/outputs/apk/debug/
Instálalo en el móvil y activa: Ajustes → Accesibilidad → PerezApp: enviar por voz.

## Estado
Compila en GitHub al cambiar `android/`. El envío solo pulsa «Enviar» si en WhatsApp pone justo el texto dictado.
Sin probar en un móvil. El identificador del botón de WhatsApp (`id/send`) puede cambiar con sus versiones.
