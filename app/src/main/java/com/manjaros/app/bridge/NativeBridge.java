package com.manjaros.app.bridge;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.manjaros.app.MainActivity;
import com.manjaros.app.util.J;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * پل بین رابط وب و هسته بومی.
 * JS:  window.NativeBridge.call(method, argsJson, callbackId)
 * پاسخ: window.Native._resolve(callbackId, {...})
 * رخدادها: window.Native._event(name, {...})
 */
public class NativeBridge {

    public interface Module {
        JSONObject handle(String method, JSONObject args) throws Exception;
    }

    private final MainActivity activity;
    private WebView webView;
    private final ExecutorService exec = Executors.newSingleThreadExecutor();

    private final InfoModule infoModule;
    private final AppsModule appsModule;
    private final FilesModule filesModule;
    private final NetModule netModule;
    private final ShellModule shellModule;
    private final MiscModule miscModule;

    @SuppressLint("SetJavaScriptEnabled")
    public NativeBridge(MainActivity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
        this.infoModule = new InfoModule(activity, this);
        this.appsModule = new AppsModule(activity, this);
        this.filesModule = new FilesModule(activity, this);
        this.netModule = new NetModule(activity, this);
        this.shellModule = new ShellModule(activity, this);
        this.miscModule = new MiscModule(activity, this);
    }

    public MainActivity activity() {
        return activity;
    }

    public Context context() {
        return activity.getApplicationContext();
    }

    public void runOnUi(Runnable r) {
        activity.runOnUi(r);
    }

    public void notifyEvent(String name, JSONObject data) {
        runOnUi(() -> {
            WebView wv = webView;
            if (wv == null) return;
            String payload = data == null ? "{}" : J.sanitizeJs(data.toString());
            String script = "window.Native._event('" + name + "'," + payload + ")";
            wv.evaluateJavascript(script, null);
        });
    }

    public InfoModule getInfo() { return infoModule; }
    public AppsModule getApps() { return appsModule; }
    public FilesModule getFiles() { return filesModule; }
    public NetModule getNet() { return netModule; }
    public ShellModule getShell() { return shellModule; }
    public MiscModule getMisc() { return miscModule; }

    /* ورودی از سمت JS — روی نخ اختصاصی اجرا می‌شود تا UI هیچ‌وقت بلاک نشود */
    @JavascriptInterface
    public String call(final String method, final String argsJson, final String callbackId) {
        exec.execute(() -> {
            JSONObject result;
            try {
                JSONObject args = new JSONObject(argsJson == null || argsJson.isEmpty() ? "{}" : argsJson);
                result = dispatch(method, args);
            } catch (Throwable t) {
                result = J.err(t);
            }
            final JSONObject fr = result;
            runOnUi(() -> {
                WebView wv = webView;
                if (wv == null) return;
                String payload = fr == null ? "{}" : J.sanitizeJs(fr.toString());
                wv.evaluateJavascript(
                        "window.Native._resolve('" + callbackId + "'," + payload + ")", null);
            });
        });
        return "accepted";
    }

    private JSONObject dispatch(String method, JSONObject args) throws Exception {
        switch (method) {
            case "ping": {
                JSONObject o = J.obj();
                o.put("ok", true);
                o.put("name", "ManjarOS");
                o.put("version", "1.0.0");
                o.put("mock", false);
                return o;
            }
            /* Info */
            case "getDeviceInfo":
            case "getMemory":
            case "getStorage":
            case "getCpu":
            case "getBattery":
            case "getThermal":
            case "getDisplayModes":
            case "setRefreshRate":
                return infoModule.handle(method, args);
            /* Apps */
            case "listApps":
            case "getAppUsage":
            case "getRunningApps":
            case "runApp":
            case "openAppInfo":
            case "uninstallApp":
            case "killBackground":
            case "performBoost":
            case "getGamingApps":
            case "debloatList":
            case "getActivityLog":
                return appsModule.handle(method, args);
            /* Files */
            case "scanJunk":
            case "deletePaths":
            case "clearAppCache":
            case "setAutoClean":
            case "getAutoClean":
                return filesModule.handle(method, args);
            /* Net */
            case "pingTest":
            case "dnsTest":
            case "speedTest":
            case "wifiInfo":
                return netModule.handle(method, args);
            /* Shell */
            case "shizukuStatus":
            case "shizukuRequest":
            case "shizukuExec":
            case "rootStatus":
            case "rootExec":
            case "setAnimationScale":
            case "forceStop":
            case "disableApp":
            case "enableApp":
                return shellModule.handle(method, args);
            /* Misc */
            case "getPermissions":
            case "openPermission":
            case "requestRuntimePerm":
            case "overlayStart":
            case "overlayStop":
            case "vibrate":
            case "toast":
            case "shareText":
            case "openUrl":
            case "setGamingMode":
                return miscModule.handle(method, args);
            default:
                throw new IllegalArgumentException("متد ناشناخته: " + method);
        }
    }

    /* اجرای دستور با بهترین مسیر در دسترس: Shizuku → روت → sh کاربر */
    public JSONObject execBest(String command) {
        return shellModule.execBest(command);
    }

    public void destroy() {
        exec.shutdownNow();
        webView = null;
        infoModule.stopThermalWatch();
        miscModule.stopBatteryWatch();
        shellModule.unbind();
    }
}
