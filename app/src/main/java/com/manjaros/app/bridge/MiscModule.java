package com.manjaros.app.bridge;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;

import com.manjaros.app.FpsOverlayService;
import com.manjaros.app.MainActivity;
import com.manjaros.app.util.J;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;

/** دسترسی‌ها، حالت گیمینگ، شمارنده شناور و ابزارهای جانبی */
public class MiscModule implements NativeBridge.Module {

    private final MainActivity activity;
    private final NativeBridge bridge;
    private double savedBrightness = -1;
    private final android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable batteryTicker = new Runnable() {
        @Override
        public void run() {
            try {
                bridge.notifyEvent("battery", bridge.getInfo().handle("getBattery", new JSONObject()));
            } catch (Exception ignored) {}
            if (batteryWatching) handler.postDelayed(this, 5000);
        }
    };
    private boolean batteryWatching = false;

    public MiscModule(MainActivity activity, NativeBridge bridge) {
        this.activity = activity;
        this.bridge = bridge;
    }

    @Override
    public JSONObject handle(String method, JSONObject args) throws Exception {
        switch (method) {
            case "getPermissions": return permissionsSnapshot();
            case "openPermission": return openPermission(J.s(args, "kind", ""));
            case "requestRuntimePerm": return requestRuntimePerm(J.s(args, "kind", ""));
            case "overlayStart": return overlayStart();
            case "overlayStop": return overlayStop();
            case "getOverlayState": return overlayState();
            case "vibrate": return vibrate(J.l(args, "ms", 15));
            case "toast": return toast(J.s(args, "msg", ""));
            case "shareText": return shareText(J.s(args, "text", ""));
            case "openUrl": return openUrl(J.s(args, "url", ""));
            case "setGamingMode": return setGamingMode(args);
            default: throw new IllegalArgumentException(method);
        }
    }

    /* ---------------- دسترسی‌ها ---------------- */

    /** نقشه وضعیت همه دسترسی‌ها — برای MainActivity و UI */
    public JSONObject permissionsSnapshot() {
        JSONObject o = new JSONObject();
        try {
            JSONObject p = new JSONObject();
            p.put("manageStorage", hasStorage());
            p.put("usageAccess", hasUsageAccess());
            p.put("notifications", areNotificationsEnabled());
            p.put("overlay", Settings.canDrawOverlays(activity));
            p.put("writeSettings", Settings.System.canWrite(activity));
            p.put("dndAccess", hasDndAccess());
            o.put("permissions", p);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private boolean hasStorage() {
        if (Build.VERSION.SDK_INT >= 30) return Environment.isExternalStorageManager();
        return activity.checkSelfPermission(android.Manifest.permission.READ_EXTERNAL_STORAGE)
                == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasUsageAccess() {
        return bridge.getApps().hasUsageAccess();
    }

    private boolean areNotificationsEnabled() {
        NotificationManager nm = activity.getSystemService(NotificationManager.class);
        if (nm != null && nm.areNotificationsEnabled() && Build.VERSION.SDK_INT >= 33) {
            return activity.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                    == android.content.pm.PackageManager.PERMISSION_GRANTED;
        }
        return nm != null && nm.areNotificationsEnabled();
    }

    private boolean hasDndAccess() {
        try {
            NotificationManager nm = activity.getSystemService(NotificationManager.class);
            return nm != null && nm.isNotificationPolicyAccessGranted();
        } catch (Exception e) {
            return false;
        }
    }

    public JSONObject openPermission(String kind) {
        JSONObject o = new JSONObject();
        try {
            Intent i;
            switch (kind) {
                case "manageStorage":
                    if (Build.VERSION.SDK_INT >= 30) {
                        try {
                            i = new Intent(android.provider.Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                                    Uri.parse("package:" + activity.getPackageName()));
                        } catch (Exception e) {
                            i = new Intent(android.provider.Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
                        }
                    } else {
                        i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                    }
                    break;
                case "usageAccess":
                    i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
                    break;
                case "notifications":
                    i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
                    break;
                case "overlay":
                    try {
                        i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                Uri.parse("package:" + activity.getPackageName()));
                    } catch (Exception e) {
                        i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION);
                    }
                    break;
                case "writeSettings":
                    i = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS);
                    i.setData(Uri.parse("package:" + activity.getPackageName()));
                    break;
                case "dndAccess":
                    i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
                    break;
                case "batteryOpt":
                    i = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                    break;
                case "batterySaver":
                    i = new Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS);
                    break;
                case "shizuku":
                    o.put("ok", true);
                    o.put("kind", kind);
                    return o;
                case "appInfo":
                default:
                    i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                    i.setData(Uri.parse("package:" + activity.getPackageName()));
                    break;
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(i);
            o.put("ok", true);
            o.put("kind", kind);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject requestRuntimePerm(String kind) {
        activity.requestRuntime(kind);
        JSONObject o = new JSONObject();
        try {
            o.put("ok", true);
            o.put("requested", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- شمارنده FPS شناور ---------------- */

    private JSONObject overlayStart() {
        JSONObject o = new JSONObject();
        try {
            if (!Settings.canDrawOverlays(activity)) {
                o.put("ok", false);
                o.put("needPermission", "overlay");
                o.put("message", "دسترسی «نمایش روی برنامه‌های دیگر» داده نشده است");
                return o;
            }
            Intent i = new Intent(activity, FpsOverlayService.class);
            if (Build.VERSION.SDK_INT >= 26) {
                activity.startForegroundService(i);
            } else {
                activity.startService(i);
            }
            o.put("ok", true);
            o.put("running", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject overlayStop() {
        JSONObject o = new JSONObject();
        try {
            activity.stopService(new Intent(activity, FpsOverlayService.class));
            o.put("ok", true);
            o.put("running", false);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /** وضعیت واقعی شمارنده شناور (حتی بعد از بسته‌شدن برنامه) */
    private JSONObject overlayState() {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", true);
            o.put("running", FpsOverlayService.isActive());
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- ابزار ---------------- */

    private JSONObject vibrate(long ms) {
        JSONObject o = new JSONObject();
        try {
            Vibrator v = activity.getSystemService(Vibrator.class);
            if (v != null) {
                if (Build.VERSION.SDK_INT >= 26) {
                    v.vibrate(VibrationEffect.createOneShot(Math.min(500, Math.max(5, ms)),
                            VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(Math.min(500, Math.max(5, ms)));
                }
            }
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject toast(String msg) {
        JSONObject o = new JSONObject();
        try {
            android.widget.Toast.makeText(activity, msg, android.widget.Toast.LENGTH_SHORT).show();
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject shareText(String text) {
        JSONObject o = new JSONObject();
        try {
            android.content.ClipboardManager cm =
                    (android.content.ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) {
                cm.setPrimaryClip(android.content.ClipData.newPlainText("ManjarOS", text));
                android.widget.Toast.makeText(activity, "در حافظه موقت کپی شد",
                        android.widget.Toast.LENGTH_SHORT).show();
            }
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject openUrl(String url) {
        JSONObject o = new JSONObject();
        try {
            if (!url.startsWith("http")) url = "https://" + url;
            activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- حالت گیمینگ ---------------- */

    private JSONObject setGamingMode(JSONObject args) throws Exception {
        JSONObject o = new JSONObject();
        JSONArray applied = new JSONArray();
        JSONArray errors = new JSONArray();
        boolean on = J.b(args, "on", false);
        JSONObject opt = args.optJSONObject("options");
        boolean killBg = opt != null && opt.optBoolean("killBg", true);
        boolean dnd = opt != null && opt.optBoolean("dnd", false);
        boolean bright = opt != null && opt.optBoolean("brightnessBoost", false);
        boolean keepAwake = opt != null && opt.optBoolean("keepAwake", true);

        if (on) {
            if (killBg) {
                try {
                    JSONObject r = bridge.getApps().handle("killBackground", new JSONObject());
                    applied.put("متوقف‌سازی پس‌زمینه (" + r.optInt("killed", 0) + " برنامه)");
                } catch (Exception e) {
                    errors.put("متوقف‌سازی پس‌زمینه ناموفق بود");
                }
            }
            if (dnd) {
                if (hasDndAccess()) {
                    NotificationManager nm = activity.getSystemService(NotificationManager.class);
                    if (nm != null) {
                        nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
                        applied.put("مزاحم نشو فعال شد");
                    }
                } else {
                    errors.put("دسترسی «مزاحم نشو» داده نشده است");
                }
            }
            if (bright) {
                if (Settings.System.canWrite(activity)) {
                    try {
                        if (savedBrightness < 0) {
                            savedBrightness = Settings.System.getInt(activity.getContentResolver(),
                                    Settings.System.SCREEN_BRIGHTNESS);
                        }
                        Settings.System.putInt(activity.getContentResolver(),
                                Settings.System.SCREEN_BRIGHTNESS, 255);
                        applied.put("روشنایی حداکثر شد");
                    } catch (Exception e) {
                        errors.put("تغییر روشنایی ناموفق بود");
                    }
                } else {
                    errors.put("دسترسی «تغییر تنظیمات سیستم» داده نشده است");
                }
            }
            if (keepAwake) {
                activity.runOnUi(() -> activity.getWindow().addFlags(
                        android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON));
                applied.put("روشن ماندن صفحه");
            }
            AppsModule.pushActivity(activity, "حالت گیمینگ فعال شد", "game");
        } else {
            if (savedBrightness >= 0 && Settings.System.canWrite(activity)) {
                try {
                    Settings.System.putInt(activity.getContentResolver(),
                            Settings.System.SCREEN_BRIGHTNESS, (int) savedBrightness);
                } catch (Exception ignored) {}
                savedBrightness = -1;
            }
            activity.runOnUi(() -> activity.getWindow().clearFlags(
                    android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON));
            NotificationManager nm = activity.getSystemService(NotificationManager.class);
            if (nm != null && nm.isNotificationPolicyAccessGranted()) {
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL);
            }
            applied.put("حالت بازی خاموش شد");
        }
        o.put("ok", true);
        o.put("active", on);
        o.put("applied", applied);
        o.put("errors", errors);
        return o;
    }

    /* ---------------- مشاهده باتری زنده ---------------- */

    public void startBatteryWatch() {
        if (batteryWatching) return;
        batteryWatching = true;
        handler.postDelayed(batteryTicker, 1000);
    }

    public void stopBatteryWatch() {
        batteryWatching = false;
        handler.removeCallbacks(batteryTicker);
    }
}
