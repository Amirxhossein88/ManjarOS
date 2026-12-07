package com.manjaros.app.bridge;

import android.app.ActivityManager;
import android.content.Context;
import android.content.pm.ConfigurationInfo;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.StatFs;
import android.provider.Settings;
import android.view.Display;

import com.manjaros.app.MainActivity;
import com.manjaros.app.util.J;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.RandomAccessFile;

/** مشخصات سخت‌افزار و وضعیت زنده گوشی — همه داده‌ها واقعی از سیستم */
public class InfoModule implements NativeBridge.Module {

    private final MainActivity activity;
    private final NativeBridge bridge;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private PowerManager.OnThermalStatusChangedListener thermalListener;
    private boolean thermalWatching = false;

    public InfoModule(MainActivity activity, NativeBridge bridge) {
        this.activity = activity;
        this.bridge = bridge;
    }

    @Override
    public JSONObject handle(String method, JSONObject args) throws Exception {
        switch (method) {
            case "getDeviceInfo": return deviceInfo();
            case "getMemory": return memory();
            case "getStorage": return storage();
            case "getCpu": return cpu();
            case "getBattery": return battery();
            case "getThermal": return thermal();
            case "getDisplayModes": return displayModes();
            case "setRefreshRate": return setRefreshRate(J.l(args, "rate", 60));
            default: throw new IllegalArgumentException(method);
        }
    }

    /* ---------------- مشخصات دستگاه ---------------- */

    private JSONObject deviceInfo() {
        JSONObject o = new JSONObject();
        try {
            o.put("manufacturer", Build.MANUFACTURER);
            o.put("brand", Build.BRAND);
            o.put("model", Build.MODEL);
            o.put("device", Build.DEVICE);
            o.put("board", Build.BOARD);
            o.put("hardware", Build.HARDWARE);
            String soc = "—";
            if (Build.VERSION.SDK_INT >= 31) {
                soc = (Build.SOC_MANUFACTURER != null ? Build.SOC_MANUFACTURER : "") +
                        (Build.SOC_MODEL != null ? " " + Build.SOC_MODEL : "");
                soc = soc.trim();
            }
            if (soc.isEmpty()) soc = Build.HARDWARE;
            o.put("soc", soc);
            o.put("abi", Build.SUPPORTED_ABIS != null && Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "—");
            o.put("androidVersion", Build.VERSION.RELEASE);
            o.put("apiLevel", Build.VERSION.SDK_INT);
            o.put("securityPatch", Build.VERSION.SECURITY_PATCH == null ? "—" : Build.VERSION.SECURITY_PATCH);
            o.put("kernel", System.getProperty("os.version", "—"));
            o.put("buildTags", Build.TAGS == null ? "—" : Build.TAGS);
            o.put("fingerprint", Build.FINGERPRINT == null ? "—" : Build.FINGERPRINT);

            Display display = activity.getWindowManager().getDefaultDisplay();
            android.util.DisplayMetrics dm = new android.util.DisplayMetrics();
            display.getRealMetrics(dm);
            JSONObject screen = new JSONObject();
            screen.put("width", dm.widthPixels);
            screen.put("height", dm.heightPixels);
            screen.put("densityDpi", dm.densityDpi);
            screen.put("refreshRate", Math.round(display.getRefreshRate() * 100) / 100.0);
            o.put("screen", screen);

            ActivityManager am = (ActivityManager) activity.getSystemService(Context.ACTIVITY_SERVICE);
            ConfigurationInfo cfg = am.getDeviceConfigurationInfo();
            JSONObject gpu = new JSONObject();
            String[] gl = queryGpuViaEgl();
            gpu.put("renderer", gl != null ? gl[0] : "—");
            gpu.put("vendor", gl != null ? gl[1]
                    : (cfg.getGlEsVersion() == null ? "—" : "GLES " + cfg.getGlEsVersion()));
            o.put("gpu", gpu);

            o.put("locale", java.util.Locale.getDefault().toString());
            o.put("uptimeMs", System.currentTimeMillis() - android.os.SystemClock.elapsedRealtime());
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /** خواندن نام GPU واقعی با ساخت کانتکست موقت EGL — بدون eglTerminate تا کانتکست WebView آسیب نبیند */
    private String[] queryGpuViaEgl() {
        try {
            android.opengl.EGLDisplay dpy =
                    android.opengl.EGL14.eglGetDisplay(android.opengl.EGL14.EGL_DEFAULT_DISPLAY);
            int[] ver = new int[2];
            if (dpy == null || dpy.equals(android.opengl.EGL14.EGL_NO_DISPLAY)
                    || !android.opengl.EGL14.eglInitialize(dpy, ver, 0, ver, 1)) return null;
            int[] cfgAttr = {android.opengl.EGL14.EGL_RENDERABLE_TYPE, 4, android.opengl.EGL14.EGL_NONE};
            android.opengl.EGLConfig[] cfg = new android.opengl.EGLConfig[1];
            int[] num = new int[1];
            if (!android.opengl.EGL14.eglChooseConfig(dpy, cfgAttr, 0, cfg, 0, 1, num, 0) || num[0] < 1)
                return null;
            int[] ctxAttr = {android.opengl.EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, android.opengl.EGL14.EGL_NONE};
            android.opengl.EGLContext ctx = android.opengl.EGL14.eglCreateContext(
                    dpy, cfg[0], android.opengl.EGL14.EGL_NO_CONTEXT, ctxAttr, 0);
            if (ctx == null || ctx.equals(android.opengl.EGL14.EGL_NO_CONTEXT)) return null;
            int[] surfAttr = {android.opengl.EGL14.EGL_WIDTH, 1,
                    android.opengl.EGL14.EGL_HEIGHT, 1, android.opengl.EGL14.EGL_NONE};
            android.opengl.EGLSurface surf =
                    android.opengl.EGL14.eglCreatePbufferSurface(dpy, cfg[0], surfAttr, 0);
            if (surf == null || surf.equals(android.opengl.EGL14.EGL_NO_SURFACE)) return null;
            android.opengl.EGL14.eglMakeCurrent(dpy, surf, surf, ctx);
            String renderer = android.opengl.GLES20.glGetString(android.opengl.GLES20.GL_RENDERER);
            String vendor = android.opengl.GLES20.glGetString(android.opengl.GLES20.GL_VENDOR);
            android.opengl.EGL14.eglMakeCurrent(dpy,
                    android.opengl.EGL14.EGL_NO_SURFACE,
                    android.opengl.EGL14.EGL_NO_SURFACE,
                    android.opengl.EGL14.EGL_NO_CONTEXT);
            android.opengl.EGL14.eglDestroySurface(dpy, surf);
            android.opengl.EGL14.eglDestroyContext(dpy, ctx);
            if (renderer == null) return null;
            return new String[]{renderer, vendor == null ? "—" : vendor};
        } catch (Throwable t) {
            return null;
        }
    }

    /* ---------------- حافظه رم ---------------- */

    private JSONObject memory() {
        JSONObject o = new JSONObject();
        try {
            ActivityManager am = (ActivityManager) activity.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            o.put("totalBytes", mi.totalMem);
            o.put("availBytes", mi.availMem);
            o.put("usedPct", mi.totalMem > 0 ? Math.round((mi.totalMem - mi.availMem) * 100.0 / mi.totalMem) : 0);
            o.put("low", mi.lowMemory);
            o.put("cachedBytes", mi.threshold > 0 ? Math.max(0, mi.availMem - mi.threshold) : 0);
            /* جزئیات /proc/meminfo */
            String meminfo = readSmallFile("/proc/meminfo");
            long swapTotal = 0, swapFree = 0;
            for (String line : meminfo.split("\n")) {
                if (line.startsWith("SwapTotal:")) swapTotal = parseKb(line);
                else if (line.startsWith("SwapFree:")) swapFree = parseKb(line);
            }
            o.put("swapTotalBytes", swapTotal * 1024L);
            o.put("swapFreeBytes", swapFree * 1024L);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private long parseKb(String line) {
        try {
            String[] parts = line.trim().split("\\s+");
            return Long.parseLong(parts[1]);
        } catch (Exception e) {
            return 0;
        }
    }

    public static String readSmallFile(String path) {
        try (java.io.BufferedReader br = new java.io.BufferedReader(new java.io.FileReader(path))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) sb.append(line).append('\n');
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    /* ---------------- ذخیره‌سازی ---------------- */

    private JSONObject storage() {
        JSONObject o = new JSONObject();
        try {
            File data = Environment.getDataDirectory();
            StatFs stat = new StatFs(data.getPath());
            long total = stat.getBlockCountLong() * stat.getBlockSizeLong();
            long free = stat.getAvailableBlocksLong() * stat.getBlockSizeLong();
            JSONObject internal = new JSONObject();
            internal.put("totalBytes", total);
            internal.put("freeBytes", free);
            internal.put("usedPct", total > 0 ? Math.round((total - free) * 100.0 / total) : 0);
            o.put("internal", internal);

            JSONArray vols = new JSONArray();
            JSONObject v1 = new JSONObject();
            v1.put("label", "حافظه داخلی");
            v1.put("totalBytes", total);
            v1.put("freeBytes", free);
            vols.put(v1);

            File sd = new File("/storage/emulated/1");
            if (sd.exists() && sd.canRead()) {
                try {
                    StatFs sdStat = new StatFs(sd.getPath());
                    long sTotal = sdStat.getBlockCountLong() * sdStat.getBlockSizeLong();
                    long sFree = sdStat.getAvailableBlocksLong() * sdStat.getBlockSizeLong();
                    JSONObject v2 = new JSONObject();
                    v2.put("label", "کارت SD");
                    v2.put("totalBytes", sTotal);
                    v2.put("freeBytes", sFree);
                    vols.put(v2);
                } catch (Exception ignored) {}
            }
            o.put("volumes", vols);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- پردازنده ---------------- */

    private JSONObject cpu() {
        JSONObject o = new JSONObject();
        try {
            int count = Runtime.getRuntime().availableProcessors();
            long[] s1 = parseProcStat(readSmallFile("/proc/stat"));
            try { Thread.sleep(180); } catch (InterruptedException ignored) {}
            long[] s2 = parseProcStat(readSmallFile("/proc/stat"));

            /* اندیس ۰ = مجموع، اندیس ۱..n = هسته‌ها؛ هر کدام ۵ مقدار */
            JSONArray cores = new JSONArray();
            double totalPct = pctOf(s1, s2, 0);
            for (int i = 1; i <= count; i++) {
                double pct = pctOf(s1, s2, i);
                cores.put(Math.round(pct));
            }
            o.put("count", count);
            o.put("totalPct", Math.round(totalPct));
            o.put("cores", cores);

            JSONArray freqs = new JSONArray();
            int minMhz = Integer.MAX_VALUE, maxMhz = 0;
            for (int i = 0; i < count; i++) {
                String f = readSmallFile("/sys/devices/system/cpu/cpu" + i + "/cpufreq/scaling_cur_freq");
                int mhz = 0;
                if (!f.isEmpty()) {
                    try { mhz = (int) (Long.parseLong(f.trim()) / 1000); } catch (Exception ignored) {}
                }
                freqs.put(mhz);
                minMhz = Math.min(minMhz, mhz > 0 ? mhz : Integer.MAX_VALUE);
                maxMhz = Math.max(maxMhz, mhz);
            }
            o.put("freqsMhz", freqs);
            o.put("minMhz", minMhz == Integer.MAX_VALUE ? 0 : minMhz);
            o.put("maxMhz", maxMhz);

            String gov = readSmallFile("/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor");
            o.put("governor", gov.isEmpty() ? "—" : gov.trim());
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private double pctOf(long[] s1, long[] s2, int idx) {
        if (s1 == null || s2 == null || idx >= s1.length || idx >= s2.length) return 0;
        long dIdle = s2[idx * 5 + 3] - s1[idx * 5 + 3];
        long dTotal = 0;
        for (int k = 0; k < 5; k++) dTotal += s2[idx * 5 + k] - s1[idx * 5 + k];
        if (dTotal <= 0) return 0;
        double pct = (1.0 - (double) dIdle / dTotal) * 100.0;
        return Math.max(0, Math.min(100, pct));
    }

    /** خروجی: هر CPU یک بلوک ۵تایی [user, nice, system, idle, iowait(+irq)]؛ اندیس ۰ = مجموع */
    private long[] parseProcStat(String stat) {
        try {
            String[] lines = stat.split("\n");
            java.util.List<long[]> blocks = new java.util.ArrayList<>();
            for (String line : lines) {
                if (!line.startsWith("cpu")) continue;
                String[] parts = line.trim().split("\\s+");
                if (parts.length < 5) continue;
                long user = Long.parseLong(parts[1]);
                long nice = Long.parseLong(parts[2]);
                long sys = Long.parseLong(parts[3]);
                long idle = Long.parseLong(parts[4]);
                long iowait = parts.length > 5 ? Long.parseLong(parts[5]) : 0;
                long irq = parts.length > 6 ? Long.parseLong(parts[6]) : 0;
                blocks.add(new long[]{user, nice, sys, idle, iowait + irq});
            }
            long[] out = new long[blocks.size() * 5];
            int idx = 0;
            for (long[] b : blocks) {
                System.arraycopy(b, 0, out, idx, 5);
                idx += 5;
            }
            return out;
        } catch (Exception e) {
            return new long[0];
        }
    }

    /* ---------------- باتری ---------------- */

    private JSONObject battery() {
        JSONObject o = new JSONObject();
        try {
            IntentFilter ifilter = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
            Intent bi = activity.registerReceiver(null, ifilter);
            int level = bi != null ? bi.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) : -1;
            int scale = bi != null ? bi.getIntExtra(BatteryManager.EXTRA_SCALE, -1) : -1;
            int status = bi != null ? bi.getIntExtra(BatteryManager.EXTRA_STATUS, -1) : -1;
            int health = bi != null ? bi.getIntExtra(BatteryManager.EXTRA_HEALTH, -1) : -1;
            int plugged = bi != null ? bi.getIntExtra(BatteryManager.EXTRA_PLUGGED, -1) : -1;
            int tempTenth = bi != null ? bi.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) : 0;
            int voltageMV = bi != null ? bi.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) : 0;
            String tech = bi != null ? bi.getStringExtra(BatteryManager.EXTRA_TECHNOLOGY) : null;

            BatteryManager bm = (BatteryManager) activity.getSystemService(Context.BATTERY_SERVICE);
            int currentUA = 0;
            long chargeUah = 0;
            try { currentUA = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW); } catch (Exception ignored) {}
            try { chargeUah = bm.getLongProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER); } catch (Exception ignored) {}
            int cycle = 0;
            if (Build.VERSION.SDK_INT >= 34) {
                try {
                    java.lang.reflect.Field f = BatteryManager.class.getField("BATTERY_PROPERTY_CYCLE_COUNT");
                    int key = (int) f.get(null);
                    cycle = bm.getIntProperty(key);
                    if (cycle == Integer.MIN_VALUE) cycle = 0;
                } catch (Throwable ignored) {
                    cycle = 0;
                }
            }

            boolean charging = plugged != 0 && status != BatteryManager.BATTERY_STATUS_DISCHARGING;
            o.put("levelPct", scale > 0 ? Math.round(level * 100.0 / scale) : 0);
            o.put("charging", charging || plugged == BatteryManager.BATTERY_PLUGGED_AC
                    || plugged == BatteryManager.BATTERY_PLUGGED_USB
                    || plugged == BatteryManager.BATTERY_PLUGGED_WIRELESS);
            String plug;
            switch (plugged) {
                case BatteryManager.BATTERY_PLUGGED_AC: plug = "ac"; break;
                case BatteryManager.BATTERY_PLUGGED_USB: plug = "usb"; break;
                case BatteryManager.BATTERY_PLUGGED_WIRELESS: plug = "wireless"; break;
                default: plug = "none";
            }
            o.put("plugged", plug);
            String statusText;
            switch (status) {
                case BatteryManager.BATTERY_STATUS_CHARGING: statusText = "در حال شارژ"; break;
                case BatteryManager.BATTERY_STATUS_FULL: statusText = "شارژ کامل"; break;
                case BatteryManager.BATTERY_STATUS_DISCHARGING: statusText = "در حال تخلیه"; break;
                case BatteryManager.BATTERY_STATUS_NOT_CHARGING: statusText = "شارژ نمی‌شود"; break;
                default: statusText = "—";
            }
            o.put("statusText", statusText);
            String healthText;
            switch (health) {
                case BatteryManager.BATTERY_HEALTH_GOOD: healthText = "سالم"; break;
                case BatteryManager.BATTERY_HEALTH_OVERHEAT: healthText = "داغ"; break;
                case BatteryManager.BATTERY_HEALTH_DEAD: healthText = "خراب"; break;
                case BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE: healthText = "ولتاژ بالا"; break;
                case BatteryManager.BATTERY_HEALTH_COLD: healthText = "سرد"; break;
                default: healthText = health == BatteryManager.BATTERY_HEALTH_UNSPECIFIED_FAILURE ? "نامشخص" : "—";
            }
            o.put("healthText", healthText);
            o.put("tempC", Math.round((tempTenth / 10.0) * 10) / 10.0);
            o.put("voltageV", Math.round((voltageMV / 1000.0) * 100) / 100.0);
            o.put("currentMA", currentUA / 1000.0);
            o.put("chargeCounterMAh", chargeUah / 1000L);
            o.put("cycleCount", cycle);
            o.put("technology", tech == null ? "—" : tech);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- حرارت ---------------- */

    private JSONObject thermal() {
        JSONObject o = new JSONObject();
        try {
            PowerManager pm = (PowerManager) activity.getSystemService(Context.POWER_SERVICE);
            int status = 0;
            if (Build.VERSION.SDK_INT >= 29) {
                try { status = pm.getCurrentThermalStatus(); } catch (Exception ignored) {}
            }
            String key, text;
            switch (status) {
                case 1: key = "light"; text = "ملایم"; break;
                case 2: key = "moderate"; text = "متوسط"; break;
                case 3: key = "severe"; text = "شدید"; break;
                case 4: key = "critical"; text = "بحرانی"; break;
                case 5: key = "emergency"; text = "اضطراری"; break;
                case 6: key = "shutdown"; text = "خاموشی"; break;
                default: key = "none"; text = "طبیعی";
            }
            o.put("statusKey", key);
            o.put("statusText", text);

            /* دمای باتری از رخداد باتری */
            IntentFilter ifilter = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
            Intent bi = activity.registerReceiver(null, ifilter);
            double batTemp = bi != null ? bi.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0 : 0;
            o.put("batteryTempC", Math.round(batTemp * 10) / 10.0);

            /* زون‌های حرارتی سیستم (در صورت دسترسی) */
            JSONArray zones = new JSONArray();
            File tzDir = new File("/sys/class/thermal");
            File[] tzFiles = tzDir.listFiles();
            if (tzFiles != null) {
                int added = 0;
                java.util.Arrays.sort(tzFiles);
                for (File f : tzFiles) {
                    if (added >= 10) break;
                    String name = f.getName();
                    if (!name.startsWith("thermal_zone")) continue;
                    String type = readSmallFile(new File(f, "type").getAbsolutePath()).trim();
                    String tempS = readSmallFile(new File(f, "temp").getAbsolutePath()).trim();
                    if (tempS.isEmpty()) continue;
                    try {
                        double c = Long.parseLong(tempS) / 1000.0;
                        if (c <= -50 || c > 150) continue;
                        JSONObject z = new JSONObject();
                        z.put("type", type.isEmpty() ? name : type);
                        z.put("tempC", Math.round(c * 10) / 10.0);
                        zones.put(z);
                        added++;
                    } catch (NumberFormatException ignored) {}
                }
            }
            o.put("zones", zones);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    public void startThermalWatch() {
        if (thermalWatching || Build.VERSION.SDK_INT < 29) return;
        try {
            PowerManager pm = (PowerManager) activity.getSystemService(Context.POWER_SERVICE);
            thermalListener = new PowerManager.OnThermalStatusChangedListener() {
                @Override
                public void onThermalStatusChanged(int status) {
                    try {
                        bridge.notifyEvent("thermal", thermal());
                    } catch (Exception ignored) {}
                }
            };
            pm.addThermalStatusListener(thermalListener);
            thermalWatching = true;
        } catch (Exception ignored) {}
    }

    public void stopThermalWatch() {
        if (!thermalWatching || Build.VERSION.SDK_INT < 29) return;
        try {
            PowerManager pm = (PowerManager) activity.getSystemService(Context.POWER_SERVICE);
            if (thermalListener != null) pm.removeThermalStatusListener(thermalListener);
        } catch (Exception ignored) {}
        thermalWatching = false;
    }

    /* ---------------- نرخ نوسازی ---------------- */

    private JSONObject displayModes() {
        JSONObject o = new JSONObject();
        try {
            Display display = activity.getWindowManager().getDefaultDisplay();
            Display.Mode cur = display.getMode();
            o.put("currentRate", Math.round(cur.getRefreshRate() * 100) / 100.0);
            JSONArray modes = new JSONArray();
            java.util.LinkedHashSet<String> seen = new java.util.LinkedHashSet<>();
            Display.Mode[] list = display.getSupportedModes();
            /* فقط بالاترین رزولوشن برای هر نرخ */
            java.util.Map<Integer, Display.Mode> byRate = new java.util.TreeMap<>();
            for (Display.Mode m : list) {
                Display.Mode prev = byRate.get(Math.round(m.getRefreshRate()));
                if (prev == null || (m.getPhysicalWidth() * (long) m.getPhysicalHeight())
                        > (prev.getPhysicalWidth() * (long) prev.getPhysicalHeight())) {
                    byRate.put(Math.round(m.getRefreshRate()), m);
                }
            }
            int id = 1;
            for (Display.Mode m : byRate.values()) {
                JSONObject mo = new JSONObject();
                mo.put("id", m.getModeId());
                mo.put("width", m.getPhysicalWidth());
                mo.put("height", m.getPhysicalHeight());
                mo.put("rate", Math.round(m.getRefreshRate() * 100) / 100.0);
                mo.put("isDefault", m.getModeId() == cur.getModeId());
                modes.put(mo);
                id++;
            }
            o.put("modes", modes);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject setRefreshRate(double rate) {
        JSONObject o = new JSONObject();
        try {
            Display display = activity.getWindowManager().getDefaultDisplay();
            Display.Mode best = null;
            Display.Mode cur = display.getMode();
            for (Display.Mode m : display.getSupportedModes()) {
                if (Math.abs(m.getRefreshRate() - rate) > 1.0) continue;
                if (best == null || (m.getPhysicalWidth() * (long) m.getPhysicalHeight())
                        > (best.getPhysicalWidth() * (long) best.getPhysicalHeight())) {
                    best = m;
                }
            }
            boolean ok = false;
            if (best != null) {
                final Display.Mode chosen = best;
                activity.runOnUi(() -> {
                    try {
                        android.view.WindowManager.LayoutParams lp = activity.getWindow().getAttributes();
                        lp.preferredDisplayModeId = chosen.getModeId();
                        activity.getWindow().setAttributes(lp);
                    } catch (Exception ignored) {}
                });
                ok = true;
            }
            /* تلاش برای تنظیم سراسری با مجوز WRITE_SETTINGS */
            if (Settings.System.canWrite(activity)) {
                try {
                    Settings.System.putInt(activity.getContentResolver(),
                            "peak_refresh_rate", (int) rate);
                    Settings.System.putInt(activity.getContentResolver(),
                            "min_refresh_rate", (int) rate);
                    ok = true;
                } catch (Exception ignored) {}
            }
            o.put("ok", ok);
            o.put("rate", rate);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }
}
