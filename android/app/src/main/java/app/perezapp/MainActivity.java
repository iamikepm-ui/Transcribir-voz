package app.perezapp;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.database.Cursor;
import android.provider.ContactsContract;
import org.json.JSONObject;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;
import java.util.ArrayList;
import org.json.JSONArray;
import android.webkit.*;

/** Envuelve la PWA de PerezApp y le da un puente para pedir el envío automático en WhatsApp. */
public class MainActivity extends Activity {
    static final String URL = "https://iamikepm-ui.github.io/Transcribir-voz/";
    private WebView web;
    private SpeechRecognizer sr;
    private ValueCallback<Uri[]> fileCb;
    private TextToSpeech tts;
    private boolean ttsOk = false;

    private void initTts() {
        tts = new TextToSpeech(this, st -> ttsOk = st == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            public void onStart(String id) {}
            public void onDone(String id) { js("window.__pzTTS&&__pzTTS.end('" + id + "')"); }
            public void onError(String id) { js("window.__pzTTS&&__pzTTS.end('" + id + "')"); }
        });
    }

    private void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }

    private static MainActivity me;
    /** Resultado del envío: la web lo dice en voz alta. */
    static void sent(boolean ok) { MainActivity m = me; if (m != null) m.js("window.__pzSent&&__pzSent(" + ok + ")"); }
    private void arm(String text) {
        if (!SendService.connected) return;
        final int n = Arm.on(text, System.currentTimeMillis());
        new Handler(Looper.getMainLooper()).postDelayed(() -> { if (Arm.expire(n)) sent(false); }, Arm.MS);
    }

    /** Reconocimiento de voz de Android para las preguntas («¿lo envío?», «¿a quién?»). */
    private void listen(String lang) {
        runOnUiThread(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(this)) { js("window.__pzSR&&__pzSR.end('service-not-allowed')"); return; }
            if (sr != null) sr.destroy();
            sr = SpeechRecognizer.createSpeechRecognizer(this);
            sr.setRecognitionListener(new RecognitionListener() {
                public void onResults(Bundle r) {
                    ArrayList<String> a = r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (a != null && !a.isEmpty()) js("window.__pzSR&&__pzSR.res(" + new JSONArray(a) + ")");
                    js("window.__pzSR&&__pzSR.end()");
                }
                public void onError(int e) { js("window.__pzSR&&__pzSR.end(" + (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "'no-speech'" : "'audio-capture'") + ")"); }
                public void onReadyForSpeech(Bundle b) {}
                public void onBeginningOfSpeech() {}
                public void onRmsChanged(float v) {}
                public void onBufferReceived(byte[] b) {}
                public void onEndOfSpeech() {}
                public void onPartialResults(Bundle b) {}
                public void onEvent(int t, Bundle b) {}
            });
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 4)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
            sr.startListening(i);
        });
    }

    public class Bridge {
        @JavascriptInterface public void armSend() { arm(null); }
        /** Permite pulsar «Enviar» una vez, y solo si en WhatsApp pone este texto. */
        @JavascriptInterface public void armSendText(String text) { arm(text); }
        /** Ficha de PerezApp en los ajustes del móvil: ahí está «Permitir ajustes restringidos». */
        @JavascriptInterface public void openAppInfo() {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        @JavascriptInterface public void ttsSpeak(String text, String lang, String id) {
            runOnUiThread(() -> {
                if (!ttsOk) { js("window.__pzTTS&&__pzTTS.end('" + id + "')"); return; }
                tts.setLanguage(Locale.forLanguageTag(lang));
                tts.setSpeechRate(1.05f);
                tts.speak(text, TextToSpeech.QUEUE_ADD, null, id);
            });
        }
        @JavascriptInterface public void ttsStop() { runOnUiThread(() -> { if (tts != null) tts.stop(); }); }
        @JavascriptInterface public void share(String text) {
            runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "PerezApp")));
        }
        @JavascriptInterface public void keepScreenOn(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        @JavascriptInterface public void srStart(String lang) { listen(lang); }
        @JavascriptInterface public void srStop() { runOnUiThread(() -> { if (sr != null) sr.stopListening(); }); }
        /** Abre la agenda del móvil para elegir un teléfono. Android solo deja leer el contacto elegido: no hace falta permiso. */
        @JavascriptInterface public void pickContact() {
            runOnUiThread(() -> {
                try { startActivityForResult(new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI), 78); }
                catch (Exception e) { js("window.__pzPick&&__pzPick('','')"); }
            });
        }
        @JavascriptInterface public boolean canAutoSend() { return SendService.connected; }
        @JavascriptInterface public void openAccessibility() {
            startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO, Manifest.permission.ACCESS_FINE_LOCATION }, 1);
        initTts();
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "PerezNative");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try { startActivityForResult(p.createIntent(), 77); } catch (Exception e) { fileCb = null; return false; }
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest r) {
                runOnUiThread(() -> r.grant(r.getResources()));
            }
            @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback c) { c.invoke(o, true, false); }
        });
        web.setWebViewClient(new WebViewClient() {
            // si Android cierra el visor por falta de memoria, se vuelve a abrir en vez de cerrarse la app
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.getHost() != null && u.getHost().equals("iamikepm-ui.github.io")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) {}   // wa.me, tel:, sms:…
                return true;
            }
        });
        me = this;
        web.loadUrl(handle(getIntent()));
    }

    @Override protected void onDestroy() {
        if (me == this) me = null;
        if (sr != null) sr.destroy();
        if (tts != null) tts.shutdown();
        super.onDestroy();
    }

    private String handle(Intent i) {
        if (i != null && Intent.ACTION_SEND.equals(i.getAction()) && i.getStringExtra(Intent.EXTRA_TEXT) != null)
            return URL + "?text=" + Uri.encode(i.getStringExtra(Intent.EXTRA_TEXT));
        return URL;
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == 77 && fileCb != null) { fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data)); fileCb = null; }
        if (req == 78) {
            String name = "", tel = "";
            if (res == RESULT_OK && data != null && data.getData() != null) {
                try (Cursor k = getContentResolver().query(data.getData(), new String[] { ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER }, null, null, null)) {
                    if (k != null && k.moveToFirst()) { name = k.getString(0); tel = k.getString(1); }
                } catch (Exception e) {}
            }
            js("window.__pzPick&&__pzPick(" + JSONObject.quote(name == null ? "" : name) + "," + JSONObject.quote(tel == null ? "" : tel) + ")");
        }
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (Intent.ACTION_SEND.equals(i.getAction())) web.loadUrl(handle(i)); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
