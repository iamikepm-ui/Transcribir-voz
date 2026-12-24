package app.perezapp;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import java.util.List;

/** Pulsa el botón de enviar de WhatsApp, solo si PerezApp lo acaba de pedir y solo si lo escrito es tu mensaje. */
public class SendService extends AccessibilityService {
    static volatile boolean connected = false;
    private final Handler h = new Handler(Looper.getMainLooper());
    private boolean checking = false;   // ya se ha pulsado: esperando a ver si WhatsApp lo ha mandado

    @Override protected void onServiceConnected() { connected = true; }
    @Override public boolean onUnbind(Intent i) { connected = false; return super.onUnbind(i); }
    @Override public void onDestroy() { connected = false; super.onDestroy(); }
    @Override public void onInterrupt() {}

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (checking || !Arm.active(System.currentTimeMillis())) return;
        AccessibilityNodeInfo root = whatsapp();
        if (root == null) return;
        String want = Arm.text();
        AccessibilityNodeInfo box = box(root);
        // puede verse un instante otro chat con un borrador: solo se envía si pone exactamente lo que has dictado
        if (want != null && (box == null || !Arm.same(box.getText(), want))) return;
        AccessibilityNodeInfo send = send(root);
        if (send == null || !send.isEnabled()) return;
        if (!send.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return;   // no ha hecho caso: se intenta en el próximo cambio de pantalla
        Arm.off();   // un solo envío por «sí»
        checking = true;
        h.postDelayed(() -> check(want), 900);
    }

    /** Si el cuadro de WhatsApp ya no tiene el mensaje, se ha enviado. Se avisa a la web y se vuelve a PerezApp. */
    private void check(String want) {
        checking = false;
        AccessibilityNodeInfo root = whatsapp(), box = root == null ? null : box(root);
        boolean stuck = want != null && box != null && Arm.same(box.getText(), want);
        MainActivity.sent(!stuck);
        if (stuck) return;   // sigue ahí: te quedas en WhatsApp para verlo
        startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
    }

    private AccessibilityNodeInfo whatsapp() {
        AccessibilityNodeInfo r = getRootInActiveWindow();
        CharSequence p = r == null ? null : r.getPackageName();
        return p != null && ("com.whatsapp".contentEquals(p) || "com.whatsapp.w4b".contentEquals(p)) ? r : null;
    }

    private AccessibilityNodeInfo byId(AccessibilityNodeInfo root, String id) {
        List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByViewId(root.getPackageName() + ":id/" + id);
        return l == null || l.isEmpty() ? null : l.get(0);
    }

    private AccessibilityNodeInfo box(AccessibilityNodeInfo root) {
        AccessibilityNodeInfo n = byId(root, "entry");
        return n != null ? n : editable(root, 0);   // si WhatsApp cambia el nombre interno: el único cuadro donde se escribe
    }

    private AccessibilityNodeInfo editable(AccessibilityNodeInfo n, int depth) {
        if (n == null || depth > 40) return null;
        if (n.isEditable()) return n;
        for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo r = editable(n.getChild(i), depth + 1); if (r != null) return r; }
        return null;
    }

    private AccessibilityNodeInfo send(AccessibilityNodeInfo root) {
        AccessibilityNodeInfo s = byId(root, "send");
        if (s != null) return s;
        for (String d : new String[] { "Enviar", "Envia", "Send", "Envoyer", "Invia", "Senden" }) {
            List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByText(d);
            if (l != null) for (AccessibilityNodeInfo n : l)
                if (n.isClickable() && n.getContentDescription() != null && d.contentEquals(n.getContentDescription())) return n;
        }
        return null;
    }
}
