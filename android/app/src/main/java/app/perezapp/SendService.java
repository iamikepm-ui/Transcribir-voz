package app.perezapp;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import java.util.List;

/** Pulsa el botón de enviar de WhatsApp, solo si PerezApp lo ha pedido hace menos de 25 s. */
public class SendService extends AccessibilityService {
    static volatile boolean connected = false;

    @Override protected void onServiceConnected() { connected = true; }
    @Override public boolean onUnbind(Intent i) { connected = false; return super.onUnbind(i); }
    @Override public void onInterrupt() {}

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (!Arm.active()) return;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return;
        AccessibilityNodeInfo send = find(root);
        if (send == null || !send.isEnabled()) return;
        Arm.off();   // un solo envío por «sí»
        send.performAction(AccessibilityNodeInfo.ACTION_CLICK);
        // vuelve a PerezApp para seguir sin tocar nada
        new android.os.Handler(getMainLooper()).postDelayed(() -> {
            Intent b = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            startActivity(b);
        }, 900);
    }

    private AccessibilityNodeInfo find(AccessibilityNodeInfo root) {
        for (String pkg : new String[] { "com.whatsapp", "com.whatsapp.w4b" }) {
            List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByViewId(pkg + ":id/send");
            if (l != null && !l.isEmpty()) return l.get(0);
        }
        for (String d : new String[] { "Enviar", "Send", "Envoyer", "Invia", "Senden", "Enviar" }) {
            List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByText(d);
            if (l != null) for (AccessibilityNodeInfo n : l)
                if (n.isClickable() && d.contentEquals(n.getContentDescription() == null ? "" : n.getContentDescription())) return n;
        }
        return null;
    }
}
