package com.yejian.reader;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.view.ActionMode;
import android.view.KeyEvent;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.FileNotFoundException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.UUID;

public final class ReaderActivity extends Activity {
    private static final String HOST = "reader.yejian.invalid";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int PICK_DOCUMENT = 1;
    private WebView reader;
    private SharedPreferences documents;
    private AiClient ai;
    private boolean picking;
    private boolean ready;
    private volatile boolean readerSelection;
    private volatile boolean volumePageTurn;
    private int heldPageKeys;
    private NoteEditor noteEditor;
    private NoteEditor.Palette palette = new NoteEditor.Palette(0xfffffdf8, 0xfffcfaf5,
        0xff2e352d, 0xff687064, 0xffe6ece1, 0xffe7e2d6, 0xff3e5b45);
    private boolean darkTheme;
    private JSONObject pickedDocument;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        documents = getSharedPreferences("documents", MODE_PRIVATE);
        ai = new AiClient(getSharedPreferences("ai", MODE_PRIVATE), this::send);
        reader = new WebView(this) {
            @Override public ActionMode startActionMode(ActionMode.Callback callback, int type) {
                return super.startActionMode(readerSelection && type == ActionMode.TYPE_FLOATING
                    ? new ReaderSelectionCallback(callback) : callback, type);
            }
        };
        reader.setBackgroundColor(0xfffcfaf5);
        reader.getSettings().setJavaScriptEnabled(true);
        reader.getSettings().setDomStorageEnabled(true);
        reader.getSettings().setAllowFileAccess(false);
        reader.getSettings().setAllowContentAccess(false);
        reader.getSettings().setTextZoom(100);
        reader.setWebChromeClient(new WebChromeClient());
        reader.addJavascriptInterface(new Bridge(), "AndroidReader");
        reader.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost()) ||
                        !"GET".equals(request.getMethod())) {
                    return error(403, "Blocked");
                }
                String path = uri.getPath();
                if (path == null || path.contains("..")) return error(404, "Missing");
                if (path.startsWith("/document/")) return openFile(path.substring("/document/".length()));
                if (!path.matches("/[a-zA-Z0-9_./-]+")) return error(404, "Missing");
                try {
                    InputStream stream = getAssets().open("reader" + path);
                    return new WebResourceResponse(mime(path), null, stream);
                } catch (Exception e) {
                    return error(404, "Missing");
                }
            }
        });
        getWindow().setStatusBarColor(0xfffcfaf5);
        getWindow().setNavigationBarColor(0xfffcfaf5);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        View content = reader;
        if (Build.VERSION.SDK_INT >= 35) {
            FrameLayout container = new FrameLayout(this);
            container.addView(reader, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
            container.setOnApplyWindowInsetsListener((view, insets) -> {
                int types = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() |
                    WindowInsets.Type.ime();
                android.graphics.Insets system = insets.getInsets(types);
                view.setPadding(system.left, system.top, system.right, system.bottom);
                return new WindowInsets.Builder(insets).setInsets(types, android.graphics.Insets.NONE).build();
            });
            content = container;
        }
        setContentView(content);
        content.requestApplyInsets();
        reader.loadUrl(HOME);
    }

    private static final class ReaderSelectionCallback extends ActionMode.Callback2 {
        private final ActionMode.Callback webView;

        ReaderSelectionCallback(ActionMode.Callback webView) {
            this.webView = webView;
        }

        @Override public boolean onCreateActionMode(ActionMode mode, Menu menu) {
            boolean created = webView.onCreateActionMode(mode, menu);
            menu.clear();
            return created;
        }

        @Override public boolean onPrepareActionMode(ActionMode mode, Menu menu) {
            webView.onPrepareActionMode(mode, menu);
            menu.clear();
            return true;
        }

        @Override public boolean onActionItemClicked(ActionMode mode, MenuItem item) { return false; }

        @Override public void onDestroyActionMode(ActionMode mode) {
            webView.onDestroyActionMode(mode);
        }
    }

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    private static WebResourceResponse error(int code, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", code, reason, Collections.emptyMap(),
            new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse openFile(String id) {
        String storedUri = documents.getString(id, null);
        if (storedUri == null) return error(404, "Missing");
        try {
            InputStream stream = getContentResolver().openInputStream(Uri.parse(storedUri));
            if (stream == null) return error(404, "Missing");
            return new WebResourceResponse("application/octet-stream", null, 200, "OK",
                Collections.singletonMap("Cache-Control", "no-store"), stream);
        } catch (FileNotFoundException | SecurityException e) {
            return error(410, "Unavailable");
        } catch (RuntimeException e) {
            return error(500, "Read failed");
        }
    }

    private void pickFile() {
        if (picking || isFinishing()) return;
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION |
                Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try {
            startActivityForResult(intent, PICK_DOCUMENT);
            picking = true;
        } catch (android.content.ActivityNotFoundException e) {
            send("fileError", "这台设备没有可用的系统文件选择器。");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_DOCUMENT) return;
        picking = false;
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            String name = uri.getLastPathSegment();
            try (Cursor row = getContentResolver().query(uri,
                    new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (row != null && row.moveToFirst() && row.getString(0) != null) name = row.getString(0);
            }
            String id = UUID.nameUUIDFromBytes(uri.toString().getBytes(StandardCharsets.UTF_8)).toString();
            documents.edit().putString(id, uri.toString()).apply();
            pickedDocument = new JSONObject().put("id", id).put("name", name);
            deliverPickedDocument();
        } catch (Exception e) {
            send("fileError", "无法取得文件的持续读取权限，请重新选择。");
        }
    }

    private void deliverPickedDocument() {
        if (!ready || pickedDocument == null) return;
        send("filePicked", pickedDocument);
        pickedDocument = null;
    }

    private void send(String method, Object value) {
        runOnUiThread(() -> {
            if (reader != null) {
                reader.evaluateJavascript("window.yejianNative && window.yejianNative." + method +
                    "(" + (value instanceof JSONObject ? value.toString() : JSONObject.quote(String.valueOf(value))) + ")", null);
            }
        });
    }

    private void editNote(String quote, String note) {
        if (noteEditor != null || isFinishing() || isDestroyed()) return;
        noteEditor = new NoteEditor(this, palette, darkTheme, quote, note, text -> send("noteSaved", text));
        noteEditor.setOnDismissListener(closed -> { noteEditor = null; send("noteClosed", ""); });
        noteEditor.show();
    }

    @Override protected void onPause() {
        if (reader != null) reader.evaluateJavascript("window.yejianNative && window.yejianNative.foreground(false)", null);
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (reader != null) reader.evaluateJavascript("window.yejianNative && window.yejianNative.foreground(true)", null);
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN) {
            int key = code == KeyEvent.KEYCODE_VOLUME_UP ? 1 : 2;
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                heldPageKeys &= ~key;
                if (volumePageTurn && noteEditor == null) {
                    heldPageKeys |= key;
                    send("volumePage", code == KeyEvent.KEYCODE_VOLUME_UP ? -1 : 1);
                }
            }
            if ((heldPageKeys & key) != 0) {
                if (event.getAction() == KeyEvent.ACTION_UP) heldPageKeys &= ~key;
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override public void onBackPressed() {
        reader.evaluateJavascript("!!(window.yejianNative && window.yejianNative.back())",
            handled -> { if (!"true".equals(handled)) ReaderActivity.super.onBackPressed(); });
    }

    @Override protected void onDestroy() {
        if (noteEditor != null) noteEditor.dismiss();
        ai.close();
        WebView view = reader;
        reader = null;
        view.destroy();
        super.onDestroy();
    }

    private final class Bridge {
        @JavascriptInterface public void ready() {
            runOnUiThread(() -> {
                ready = true;
                deliverPickedDocument();
            });
        }
        @JavascriptInterface public void pick() { runOnUiThread(ReaderActivity.this::pickFile); }
        @JavascriptInterface public void readerSelection(boolean enabled) { readerSelection = enabled; }
        @JavascriptInterface public void volumePageTurn(boolean enabled) { volumePageTurn = enabled; }
        @JavascriptInterface public void editNote(String quote, String note) {
            runOnUiThread(() -> ReaderActivity.this.editNote(quote, note));
        }
        @JavascriptInterface public String configuration() { return ai.configuration(); }
        @JavascriptInterface public String configure(String endpoint, String key, String model) {
            return ai.configure(endpoint, key, model);
        }
        @JavascriptInterface public void request(String id, String messages) { ai.request(id, messages); }
        @JavascriptInterface public void cancel(String id) { ai.cancel(id); }
        @JavascriptInterface public boolean reduceMotion() {
            return Settings.Global.getFloat(getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1) == 0;
        }
        @JavascriptInterface public void theme(String panel, String paper, String ink, String muted,
                String soft, String line, String accent, boolean dark) {
            int[] colors = new int[7];
            String[] values = {panel, paper, ink, muted, soft, line, accent};
            for (int i = 0; i < values.length; i++) {
                if (!values[i].matches("#[0-9a-fA-F]{6}")) return;
                colors[i] = android.graphics.Color.parseColor(values[i]);
            }
            runOnUiThread(() -> {
                int background = colors[0];
                palette = new NoteEditor.Palette(background, colors[1], colors[2], colors[3],
                    colors[4], colors[5], colors[6]);
                darkTheme = dark;
                if (reader != null) reader.setBackgroundColor(background);
                getWindow().setStatusBarColor(background);
                getWindow().setNavigationBarColor(background);
                if (Build.VERSION.SDK_INT >= 35) getWindow().getDecorView().setBackgroundColor(background);
                getWindow().getDecorView().setSystemUiVisibility(dark ? 0 :
                    View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            });
        }
    }
}
