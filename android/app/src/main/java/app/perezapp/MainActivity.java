package app.perezapp;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.*;

/** Envuelve la PWA de PerezApp y le da un puente para pedir el envío automático en WhatsApp. */
public class MainActivity extends Activity {
    static final String URL = "https://iamikepm-ui.github.io/Transcribir-voz/";
    private WebView web;

    public class Bridge {
        @JavascriptInterface public void armSend() { if (SendService.connected) Arm.on(); }
        @JavascriptInterface public boolean canAutoSend() { return SendService.connected; }
        @JavascriptInterface public void openAccessibility() {
            startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO, Manifest.permission.ACCESS_FINE_LOCATION }, 1);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "PerezNative");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                runOnUiThread(() -> r.grant(r.getResources()));
            }
            @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback c) { c.invoke(o, true, false); }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.getHost() != null && u.getHost().equals("iamikepm-ui.github.io")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) {}   // wa.me, tel:, sms:…
                return true;
            }
        });
        web.loadUrl(handle(getIntent()));
    }

    private String handle(Intent i) {
        if (i != null && Intent.ACTION_SEND.equals(i.getAction()) && i.getStringExtra(Intent.EXTRA_TEXT) != null)
            return URL + "?text=" + Uri.encode(i.getStringExtra(Intent.EXTRA_TEXT));
        return URL;
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (Intent.ACTION_SEND.equals(i.getAction())) web.loadUrl(handle(i)); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
