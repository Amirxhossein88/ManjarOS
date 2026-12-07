package com.manjaros.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.annotation.NonNull;

import com.manjaros.app.bridge.NativeBridge;

/**
 * میزبان WebView رابط کاربری + پل بومی.
 * تمام منطق UI در assets/www است و داده‌های واقعی از NativeBridge می‌آیند.
 */
public class MainActivity extends Activity {

    private WebView webView;
    private NativeBridge bridge;
    private final Handler ui = new Handler(Looper.getMainLooper());

    private static final int REQ_UNINSTALL = 2001;
    private boolean fpsEventsRunning = false;
    private long lastFrameNs = 0;
    private int frameCount = 0;
    private long frameWindowStart = 0;
    private long worstFrameMs = 0;

    private final Runnable fpsTicker = new Runnable() {
        @Override
        public void run() {
            pushFpsStats();
            if (fpsEventsRunning) ui.postDelayed(this, 1000);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#07080A"));
        w.setNavigationBarColor(Color.parseColor("#07080A"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#07080A"));
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);

        bridge = new NativeBridge(this, webView);
        webView.addJavascriptInterface(bridge, "NativeBridge");

        /* Worker پاکسازی خودکار از طریق این مرجع به Shizuku دسترسی دارد */
        com.manjaros.app.worker.CacheWorker.ShellRef.set(bridge.getShell());

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() == null ? "" : uri.getScheme();
                if (scheme.equals("file") || scheme.equals("about") || scheme.equals("data")) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {}
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(@NonNull ConsoleMessage m) {
                android.util.Log.d("ManjarOS.Web", "[" + m.messageLevel() + "] " + m.message());
                return true;
            }
        });

        setContentView(webView);
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    /* ---------------- چرخه رخدادهای زنده ---------------- */

    @Override
    protected void onResume() {
        super.onResume();
        startLiveEvents();
        /* بعد از بازگشت از تنظیمات، وضعیت تازه دسترسی‌ها به UI اعلام می‌شود
         * تا صفحه‌ها بتوانند خودکار اسکن/سرویس را از سر بگیرند */
        ui.postDelayed(this::emitPermSnapshot, 350);
    }

    private void emitPermSnapshot() {
        try {
            org.json.JSONObject snap = bridge.getMisc().permissionsSnapshot();
            org.json.JSONObject p = snap.optJSONObject("permissions");
            if (p == null) return;
            java.util.Iterator<String> it = p.keys();
            while (it.hasNext()) {
                String kind = it.next();
                bridge.notifyEvent("permResult", J2.permEvent(kind, p.optBoolean(kind)));
            }
        } catch (Exception ignored) {}
    }

    @Override
    protected void onPause() {
        super.onPause();
        stopLiveEvents();
    }

    private void startLiveEvents() {
        if (fpsEventsRunning) return;
        fpsEventsRunning = true;
        lastFrameNs = System.nanoTime();
        frameWindowStart = lastFrameNs;
        frameCount = 0;
        worstFrameMs = 0;
        ChoreographerHelper.start(new ChoreographerHelper.FrameListener() {
            @Override
            public void onFrame(long frameTimeNs) {
                if (!fpsEventsRunning) return;
                if (lastFrameNs > 0) {
                    long delta = (frameTimeNs - lastFrameNs) / 1_000_000L;
                    if (delta > worstFrameMs && delta < 1000) worstFrameMs = delta;
                }
                lastFrameNs = frameTimeNs;
                frameCount++;
            }
        });
        ui.postDelayed(fpsTicker, 1000);
        bridge.getMisc().startBatteryWatch();
        bridge.getInfo().startThermalWatch();
    }

    private void stopLiveEvents() {
        fpsEventsRunning = false;
        ui.removeCallbacks(fpsTicker);
        ChoreographerHelper.stop();
        bridge.getMisc().stopBatteryWatch();
        bridge.getInfo().stopThermalWatch();
    }

    private void pushFpsStats() {
        long now = System.nanoTime();
        long span = now - frameWindowStart;
        int frames = frameCount;
        frameWindowStart = now;
        frameCount = 0;
        double fps = span > 0 ? (frames * 1000.0) / (span / 1_000_000.0) : 0;
        if (fps > 240) fps = 240; /* محافظ در برابر مقادیر غیرواقعی */
        try {
            org.json.JSONObject ev = new org.json.JSONObject();
            ev.put("fps", Math.round(fps * 10) / 10.0);
            ev.put("frameMs", worstFrameMs);
            bridge.notifyEvent("fps", ev);
        } catch (Exception ignored) {}
        worstFrameMs = 0;
    }

    /* ---------------- API برای ماژول‌ها ---------------- */

    public WebView webView() {
        return webView;
    }

    public void runOnUi(Runnable r) {
        ui.post(r);
    }

    public void evalJs(String script) {
        runOnUi(() -> {
            if (webView != null) webView.evaluateJavascript(script, null);
        });
    }

    /* ---------------- مجوزهای زمان اجرا ---------------- */

    public void requestRuntime(String kind) {
        if (kind.equals("notifications")) {
            if (Build.VERSION.SDK_INT >= 33) {
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 3001);
            } else {
                bridge.notifyEvent("permResult", J2.permEvent("notifications",
                        getPackageManager().canRequestPackageInstalls() || areNotifEnabled()));
            }
            return;
        }
        if (kind.equals("storage")) {
            if (Build.VERSION.SDK_INT >= 30) {
                /* مسیر دسترسی همه فایل‌ها از طریق Settings — openPermission manageStorage */
                bridge.getMisc().openPermission("manageStorage");
                bridge.notifyEvent("permResult", J2.permEvent("manageStorage", isStorageGranted()));
                return;
            }
            requestPermissions(new String[]{
                    Manifest.permission.READ_EXTERNAL_STORAGE,
                    Manifest.permission.WRITE_EXTERNAL_STORAGE}, 3002);
            return;
        }
        bridge.notifyEvent("permResult", J2.permEvent(kind, false));
    }

    private boolean areNotifEnabled() {
        android.app.NotificationManager nm = getSystemService(android.app.NotificationManager.class);
        return nm != null && nm.areNotificationsEnabled();
    }

    public boolean isStorageGranted() {
        if (Build.VERSION.SDK_INT >= 30) return android.os.Environment.isExternalStorageManager();
        return checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        boolean granted = false;
        for (int g : grantResults) if (g == PackageManager.PERMISSION_GRANTED) granted = true;
        String kind = requestCode == 3001 ? "notifications" : "storage";
        bridge.notifyEvent("permResult", J2.permEvent(kind, granted));
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_UNINSTALL) {
            try {
                org.json.JSONObject ev = new org.json.JSONObject();
                ev.put("kind", "uninstall");
                ev.put("resultCode", resultCode);
                ev.put("status", resultCode == 0 ? "success" : "cancelled");
                bridge.notifyEvent("actionResult", ev);
            } catch (Exception ignored) {}
        }
    }

    public int uninstallRequestCode() {
        return REQ_UNINSTALL;
    }

    /* ---------------- دکمه بازگشت اندروید ---------------- */

    @Override
    public void onBackPressed() {
        /* UI تصمیم می‌گیرد؛ اگر مصرف نشد برنامه به پس‌زمینه می‌رود (نه بسته شدن) */
        webView.evaluateJavascript(
                "window.ManjarOS && typeof window.ManjarOS.onBack === 'function' ? !!window.ManjarOS.onBack() : false",
                value -> {
                    boolean consumed = value != null && value.contains("true");
                    if (!consumed) {
                        Intent i = new Intent(Intent.ACTION_MAIN);
                        i.addCategory(Intent.CATEGORY_HOME);
                        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    }
                });
    }

    @Override
    protected void onDestroy() {
        stopLiveEvents();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
