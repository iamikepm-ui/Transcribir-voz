package app.perezapp;

/** Permiso de un solo uso para pulsar «Enviar»: lo da PerezApp al decir «sí», vale para ESE texto y caduca a los 20 s. */
final class Arm {
    static final long MS = 20000;
    private static long until = 0;
    private static String text = null;
    private static int id = 0;

    /** Devuelve el número de este permiso, para que el aviso de caducidad de uno no apague el siguiente. */
    static synchronized int on(String t, long now) { until = now + MS; text = t; return ++id; }
    static synchronized void off() { until = 0; text = null; }
    static synchronized boolean active(long now) { return now < until; }
    static synchronized String text() { return text; }
    /** true si el permiso «n» sigue sin usarse: lo apaga. */
    static synchronized boolean expire(int n) { if (n != id || until == 0) return false; off(); return true; }

    /** ¿Lo que hay escrito en WhatsApp es justo lo que has dictado? Sin mirar espacios: WhatsApp puede cambiarlos. */
    static boolean same(CharSequence written, String wanted) {
        if (wanted == null) return true;   // versión antigua de la web: no manda el texto
        String a = squash(written), b = squash(wanted);
        return !b.isEmpty() && a.equals(b);
    }
    private static String squash(CharSequence s) {
        if (s == null) return "";
        StringBuilder o = new StringBuilder();
        s.toString().codePoints().filter(c -> !Character.isWhitespace(c) && !Character.isSpaceChar(c) && c != 0xFE0F && Character.getType(c) != Character.FORMAT).forEach(o::appendCodePoint);
        return o.toString();
    }
    private Arm() {}
}
