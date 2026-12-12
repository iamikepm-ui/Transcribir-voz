package app.perezapp;

/** Permiso de un solo uso para pulsar «Enviar»: lo da PerezApp al decir «sí» y caduca a los 25 s. */
final class Arm {
    private static volatile long until = 0;
    static void on() { until = System.currentTimeMillis() + 25000; }
    static void off() { until = 0; }
    static boolean active() { return System.currentTimeMillis() < until; }
    private Arm() {}
}
