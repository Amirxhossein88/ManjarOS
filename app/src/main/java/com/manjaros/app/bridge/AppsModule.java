package com.manjaros.app.bridge;

import android.app.ActivityManager;
import android.app.AppOpsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.os.storage.StorageManager;
import android.os.storage.StorageStats;
import android.os.storage.StorageStatsManager;
import android.provider.Settings;

import com.manjaros.app.MainActivity;
import com.manjaros.app.util.Exec;
import com.manjaros.app.util.J;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** مدیریت برنامه‌ها: لیست، آیکون، حجم واقعی، حذف، بهینه‌سازی و تحلیل مصرف */
public class AppsModule implements NativeBridge.Module {

    private final MainActivity activity;
    private final NativeBridge bridge;
    private final Map<String, String> iconCache = new HashMap<>();

    public AppsModule(MainActivity activity, NativeBridge bridge) {
        this.activity = activity;
        this.bridge = bridge;
    }

    @Override
    public JSONObject handle(String method, JSONObject args) throws Exception {
        switch (method) {
            case "listApps": return listApps(args);
            case "getAppUsage": return appUsage(J.i(args, "days", 7));
            case "getRunningApps": return runningApps();
            case "runApp": return runApp(J.s(args, "pkg", ""));
            case "openAppInfo": return openAppInfo(J.s(args, "pkg", ""));
            case "uninstallApp": return uninstallApp(args);
            case "killBackground": return killBackground(args);
            case "performBoost": return performBoost();
            case "getGamingApps": return gamingApps();
            case "debloatList": return debloatList();
            case "getActivityLog": return activityLog();
            default: throw new IllegalArgumentException(method);
        }
    }

    /* ---------------- دسترسی‌ها ---------------- */

    public boolean hasUsageAccess() {
        try {
            AppOpsManager ops = (AppOpsManager) activity.getSystemService(Context.APP_OPS_SERVICE);
            int mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
                    android.os.Process.myUid(), activity.getPackageName());
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) {
            return false;
        }
    }

    /* ---------------- لیست برنامه‌ها ---------------- */

    private JSONObject listApps(JSONObject args) {
        JSONObject o = new JSONObject();
        try {
            String type = J.s(args, "type", "all");
            String search = J.s(args, "search", "").toLowerCase();
            int offset = J.i(args, "offset", 0);
            int limit = J.i(args, "limit", 24);
            String sort = J.s(args, "sort", "name");

            PackageManager pm = activity.getPackageManager();
            List<PackageInfo> pkgs = pm.getInstalledPackages(0);

            List<PackageInfo> filtered = new ArrayList<>();
            for (PackageInfo pi : pkgs) {
                ApplicationInfo ai = pi.applicationInfo;
                if (ai == null) continue;
                boolean isSystem = (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
                if (type.equals("user") && isSystem) continue;
                if (type.equals("system") && !isSystem) continue;
                String label = String.valueOf(ai.loadLabel(pm));
                if (!search.isEmpty()
                        && !label.toLowerCase().contains(search)
                        && !pi.packageName.toLowerCase().contains(search)) continue;
                filtered.add(pi);
            }

            if (sort.equals("size")) {
                List<PackageInfo> fin = filtered;
                Collections.sort(fin, (a, b) -> Long.compare(sizeOf(b), sizeOf(a)));
            } else {
                Collections.sort(filtered, (a, b) -> String.valueOf(a.applicationInfo.loadLabel(pm))
                        .compareToIgnoreCase(String.valueOf(b.applicationInfo.loadLabel(pm))));
            }

            JSONArray arr = new JSONArray();
            int end = Math.min(filtered.size(), offset + limit);
            for (int i = offset; i < end; i++) {
                PackageInfo pi = filtered.get(i);
                ApplicationInfo ai = pi.applicationInfo;
                JSONObject app = new JSONObject();
                app.put("pkg", pi.packageName);
                app.put("label", String.valueOf(ai.loadLabel(pm)));
                app.put("versionName", pi.versionName == null ? "—" : pi.versionName);
                app.put("versionCode", pi.versionCode);
                app.put("isSystem", (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0);
                boolean isGame = false;
                if (Build.VERSION.SDK_INT >= 26) {
                    isGame = ai.category == ApplicationInfo.CATEGORY_GAME;
                }
                isGame |= (ai.flags & ApplicationInfo.FLAG_IS_GAME) != 0;
                app.put("isGame", isGame);
                app.put("enabled", ai.enabled);
                app.put("installTime", pi.firstInstallTime);
                app.put("updateTime", pi.lastUpdateTime);
                app.put("sizeBytes", sizeOf(pi));
                app.put("cacheBytes", cacheOf(pi));
                app.put("iconDataUrl", iconFor(pm, ai, pi.packageName));
                arr.put(app);
            }
            o.put("total", filtered.size());
            o.put("offset", offset);
            o.put("hasMore", end < filtered.size());
            o.put("apps", arr);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /** حجم واقعی با StorageStatsManager — نیازمند دسترسی Usage */
    private long sizeOf(PackageInfo pi) {
        StorageStats stats = statsFor(pi);
        if (stats == null) return 0;
        return stats.getAppBytes() + stats.getDataBytes() - stats.getCacheBytes();
    }

    private long cacheOf(PackageInfo pi) {
        StorageStats stats = statsFor(pi);
        return stats == null ? 0 : stats.getCacheBytes();
    }

    private StorageStats statsFor(PackageInfo pi) {
        if (!hasUsageAccess() || Build.VERSION.SDK_INT < 26) return null;
        try {
            StorageStatsManager ssm = activity.getSystemService(StorageStatsManager.class);
            StorageManager sm = activity.getSystemService(StorageManager.class);
            String uuidStr = android.os.storage.StorageManager.UUID_DEFAULT;
            return ssm.queryStatsForPackage(uuidStr, pi.packageName, Process.myUserHandle());
        } catch (Exception e) {
            return null;
        }
    }

    private String iconFor(PackageManager pm, ApplicationInfo ai, String pkg) {
        String cached = iconCache.get(pkg);
        if (cached != null) return cached;
        try {
            Drawable d = ai.loadIcon(pm);
            int size = 96;
            Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            d.setBounds(0, 0, size, size);
            d.draw(canvas);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.PNG, 70, bos);
            bmp.recycle();
            String data = android.util.Base64.encodeToString(bos.toByteArray(), android.util.Base64.NO_WRAP);
            String url = "data:image/png;base64," + data;
            if (iconCache.size() > 400) iconCache.clear();
            iconCache.put(pkg, url);
            return url;
        } catch (Exception e) {
            return null;
        }
    }

    /* ---------------- آمار مصرف ---------------- */

    private JSONObject appUsage(int days) {
        JSONObject o = new JSONObject();
        if (!hasUsageAccess()) {
            o.put("ok", false);
            o.put("message", "دسترسی «استفاده برنامه‌ها» داده نشده است");
            o.put("needPermission", "usageAccess");
            return o;
        }
        try {
            android.app.usage.UsageStatsManager usm =
                    (android.app.usage.UsageStatsManager) activity.getSystemService(Context.USAGE_STATS_SERVICE);
            long now = System.currentTimeMillis();
            long from = now - days * 86400000L;
            List<android.app.usage.UsageStats> stats =
                    usm.queryUsageStats(android.app.usage.UsageStatsManager.INTERVAL_BEST, from, now);
            if (stats == null) stats = new ArrayList<>();
            Map<String, Long> total = new HashMap<>();
            Map<String, Long> last = new HashMap<>();
            for (android.app.usage.UsageStats s : stats) {
                String pkg = s.getPackageName();
                if (pkg.startsWith("com.manjaros")) continue;
                Long prev = total.get(pkg);
                total.put(pkg, (prev == null ? 0 : prev) + s.getTotalTimeInForeground());
                Long prevLast = last.get(pkg);
                last.put(pkg, Math.max(prevLast == null ? 0 : prevLast, s.getLastTimeUsed()));
            }
            PackageManager pm = activity.getPackageManager();
            JSONArray items = new JSONArray();
            List<Map.Entry<String, Long>> sorted = new ArrayList<>(total.entrySet());
            Collections.sort(sorted, (a, b) -> Long.compare(b.getValue(), a.getValue()));
            int added = 0;
            for (Map.Entry<String, Long> e : sorted) {
                if (added >= 60) break;
                JSONObject it = new JSONObject();
                String pkg = e.getKey();
                it.put("pkg", pkg);
                try {
                    it.put("label", String.valueOf(pm.getApplicationInfo(pkg, 0).loadLabel(pm)));
                } catch (Exception ex) {
                    it.put("label", pkg);
                }
                it.put("totalMs", e.getValue());
                it.put("lastUsedTime", last.get(pkg) == null ? 0 : last.get(pkg));
                it.put("avgPerDayMs", e.getValue() / Math.max(1, days));
                items.put(it);
                added++;
            }
            o.put("days", days);
            o.put("items", items);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- برنامه‌های اخیراً فعال (پایه واقعی: UsageStats) ---------------- */

    private JSONObject runningApps() {
        JSONObject o = new JSONObject();
        try {
            android.app.usage.UsageStatsManager usm =
                    (android.app.usage.UsageStatsManager) activity.getSystemService(Context.USAGE_STATS_SERVICE);
            long now = System.currentTimeMillis();
            List<android.app.usage.UsageStats> stats;
            if (hasUsageAccess()) {
                stats = usm.queryUsageStats(android.app.usage.UsageStatsManager.INTERVAL_BEST,
                        now - 2 * 3600000L, now);
            } else {
                stats = new ArrayList<>();
            }
            PackageManager pm = activity.getPackageManager();
            Map<String, Long> lastUsed = new HashMap<>();
            if (stats != null) {
                for (android.app.usage.UsageStats s : stats) {
                    Long prev = lastUsed.get(s.getPackageName());
                    lastUsed.put(s.getPackageName(), Math.max(prev == null ? 0 : prev, s.getLastTimeUsed()));
                }
            }
            String self = activity.getPackageName();
            JSONArray arr = new JSONArray();
            List<Map.Entry<String, Long>> sorted = new ArrayList<>(lastUsed.entrySet());
            Collections.sort(sorted, (a, b) -> Long.compare(b.getValue(), a.getValue()));
            int added = 0;
            for (Map.Entry<String, Long> e : sorted) {
                if (added >= 20) break;
                String pkg = e.getKey();
                if (pkg.equals(self) || pkg.startsWith("com.android.systemui")) continue;
                long ago = now - e.getValue();
                JSONObject app = new JSONObject();
                app.put("pkg", pkg);
                try {
                    app.put("label", String.valueOf(pm.getApplicationInfo(pkg, 0).loadLabel(pm)));
                } catch (Exception ex) {
                    app.put("label", pkg);
                }
                int importance;
                String text;
                if (ago < 5 * 60000L) {
                    importance = 100;
                    text = "فعال اخیراً";
                } else if (ago < 30 * 60000L) {
                    importance = 300;
                    text = "سرویس پس‌زمینه";
                } else {
                    importance = 400;
                    text = "پس‌زمینه (کش)";
                }
                app.put("importance", importance);
                app.put("importanceText", text);
                app.put("lastAgoMs", ago);
                arr.put(app);
                added++;
            }
            o.put("apps", arr);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- اجرا و اطلاعات ---------------- */

    private JSONObject runApp(String pkg) {
        JSONObject o = new JSONObject();
        try {
            Intent i = activity.getPackageManager().getLaunchIntentForPackage(pkg);
            if (i == null) {
                o.put("ok", false);
                o.put("message", "این برنامه قابل اجرا نیست");
                return o;
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(i);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject openAppInfo(String pkg) {
        JSONObject o = new JSONObject();
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            i.setData(Uri.parse("package:" + pkg));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(i);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject uninstallApp(JSONObject args) {
        JSONObject o = new JSONObject();
        try {
            String pkg = J.s(args, "pkg", "");
            boolean useShizuku = J.b(args, "useShizuku", false);
            if (useShizuku && bridge.getShell().isReady()) {
                Exec.Result r = bridge.getShell().execDirect("pm uninstall --user 0 " + pkg);
                o.put("ok", r.code == 0);
                o.put("via", "shizuku");
                if (r.code != 0) o.put("message", "حذف با Shizuku ناموفق بود: " + r.stderr.trim());
                return o;
            }
            Intent i = new Intent(Intent.ACTION_UNINSTALL_PACKAGE);
            i.setData(Uri.parse("package:" + pkg));
            i.putExtra(Intent.EXTRA_RETURN_RESULT, true);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivityForResult(i, activity.uninstallRequestCode());
            o.put("ok", true);
            o.put("via", "system");
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- بستن پس‌زمینه ---------------- */

    private JSONObject killBackground(JSONObject args) {
        JSONObject o = new JSONObject();
        try {
            ActivityManager am = (ActivityManager) activity.getSystemService(Context.ACTIVITY_SERVICE);
            int killed = 0, failed = 0;
            JSONArray pkgs = args.optJSONArray("pkgs");
            List<String> list = new ArrayList<>();
            if (pkgs != null) {
                for (int i = 0; i < pkgs.length(); i++) list.add(pkgs.optString(i));
            } else {
                list.addAll(recentUserPackages(30 * 60000L));
            }
            String self = activity.getPackageName();
            for (String pkg : list) {
                if (pkg == null || pkg.isEmpty() || pkg.equals(self)) continue;
                try {
                    am.killBackgroundProcesses(pkg);
                    killed++;
                } catch (Exception e) {
                    failed++;
                }
            }
            o.put("killed", killed);
            o.put("failed", failed);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private List<String> recentUserPackages(long withinMs) {
        List<String> out = new ArrayList<>();
        try {
            if (!hasUsageAccess()) return out;
            android.app.usage.UsageStatsManager usm =
                    (android.app.usage.UsageStatsManager) activity.getSystemService(Context.USAGE_STATS_SERVICE);
            long now = System.currentTimeMillis();
            List<android.app.usage.UsageStats> stats =
                    usm.queryUsageStats(android.app.usage.UsageStatsManager.INTERVAL_BEST, now - withinMs, now);
            if (stats == null) return out;
            String self = activity.getPackageName();
            for (android.app.usage.UsageStats s : stats) {
                if (s.getPackageName().equals(self)) continue;
                if (!out.contains(s.getPackageName())) out.add(s.getPackageName());
            }
        } catch (Exception ignored) {}
        return out;
    }

    /* ---------------- بهینه‌سازی هوشمند ---------------- */

    private JSONObject performBoost() {
        JSONObject o = new JSONObject();
        try {
            ActivityManager am = (ActivityManager) activity.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo before = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(before);

            int killed = 0;
            List<String> targets = recentUserPackages(45 * 60000L);
            String self = activity.getPackageName();
            JSONArray notes = new JSONArray();
            for (String pkg : targets) {
                if (pkg.equals(self)) continue;
                try {
                    am.killBackgroundProcesses(pkg);
                    killed++;
                } catch (Exception ignored) {}
            }
            /* آزادسازی کش داخلی خود برنامه */
            long ownFreed = com.manjaros.app.worker.CacheWorker.clearOwnCaches(activity);

            try { Thread.sleep(500); } catch (InterruptedException ignored) {}
            ActivityManager.MemoryInfo after = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(after);

            long freed = Math.max(0, after.availMem - before.availMem);
            o.put("before", new JSONObject()
                    .put("availBytes", before.availMem)
                    .put("usedPct", before.totalMem > 0 ? Math.round((before.totalMem - before.availMem) * 100.0 / before.totalMem) : 0));
            o.put("after", new JSONObject()
                    .put("availBytes", after.availMem)
                    .put("usedPct", after.totalMem > 0 ? Math.round((after.totalMem - after.availMem) * 100.0 / after.totalMem) : 0));
            o.put("freedBytes", freed + ownFreed);
            o.put("killed", killed);
            notes.put("برنامه‌های پس‌زمینه با API رسمی اندروید متوقف شدند");
            if (ownFreed > 0) notes.put("کش داخلی برنامه پاک شد");
            notes.put("اندروید خودش حافظه را بازسازی می‌کند؛ نتیجه واقعی است");
            o.put("notes", notes);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- بازی‌ها ---------------- */

    private JSONObject gamingApps() {
        JSONObject o = new JSONObject();
        try {
            PackageManager pm = activity.getPackageManager();
            List<PackageInfo> pkgs = pm.getInstalledPackages(0);
            JSONArray games = new JSONArray();
            for (PackageInfo pi : pkgs) {
                ApplicationInfo ai = pi.applicationInfo;
                if (ai == null) continue;
                boolean isGame = false;
                if (Build.VERSION.SDK_INT >= 26) {
                    isGame = ai.category == ApplicationInfo.CATEGORY_GAME;
                }
                isGame |= (ai.flags & ApplicationInfo.FLAG_IS_GAME) != 0;
                if (!isGame) continue;
                JSONObject g = new JSONObject();
                g.put("pkg", pi.packageName);
                g.put("label", String.valueOf(ai.loadLabel(pm)));
                g.put("iconDataUrl", iconFor(pm, ai, pi.packageName));
                g.put("playedMs", 0);
                games.put(g);
            }
            o.put("games", games);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- فهرست Deblot (با احتیاط و قابل بازگشت) ---------------- */

    private JSONObject debloatList() {
        String[][] items = {
                {"com.facebook.appmanager", "Facebook App Manager", "دانلودکننده خودکار برنامه‌های فیس‌بوک در پس‌زمینه", "low", "فیس‌بوک"},
                {"com.facebook.services", "Facebook Services", "سرویس‌های پس‌زمینه فیس‌بوک", "low", "فیس‌بوک"},
                {"com.facebook.system", "Facebook App Installer", "نصب خودکار فیس‌بوک", "low", "فیس‌بوک"},
                {"com.microsoft.appmanager", "Microsoft App Manager", "مدیر برنامه مایکروسافت", "low", "مایکروسافت"},
                {"com.microsoft.skydrive", "OneDrive", "همگام‌سازی ابر در پس‌زمینه", "low", "مایکروسافت"},
                {"com.google.android.apps.tachyon", "Google Duo", "اپ تماس تصویری گوگل", "low", "گوگل"},
                {"com.google.android.apps.youtube.music", "YouTube Music", "اگر استفاده نمی‌کنید غیرفعال شود", "mid", "گوگل"},
                {"com.google.android.feedback", "Google Feedback", "ارسال گزارش خطا به گوگل", "low", "گوگل"},
                {"com.google.android.printservice.recommendation", "Print Service Rec", "پیشنهاد سرویس چاپ", "low", "گوگل"},
                {"com.google.android.apps.restore", "Android Restore", "بازیابی نسخه پشتیبان هنگام راه‌اندازی", "low", "گوگل"},
        };
        JSONObject o = new JSONObject();
        try {
            JSONArray arr = new JSONArray();
            for (String[] it : items) {
                JSONObject d = new JSONObject();
                d.put("pkg", it[0]);
                d.put("label", it[1]);
                d.put("desc", it[2]);
                d.put("risk", it[3]);
                d.put("group", it[4]);
                arr.put(d);
            }
            o.put("items", arr);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- گزارش فعالیت (از سمت Java) ---------------- */

    private JSONObject activityLog() {
        JSONObject o = new JSONObject();
        try {
            android.content.SharedPreferences sp = activity.getSharedPreferences("manjar", Context.MODE_PRIVATE);
            String raw = sp.getString("activity", "[]");
            org.json.JSONArray arr = new org.json.JSONArray(raw);
            o.put("items", arr);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    public static void pushActivity(Context ctx, String text, String type) {
        try {
            android.content.SharedPreferences sp = ctx.getSharedPreferences("manjar", Context.MODE_PRIVATE);
            org.json.JSONArray arr = new org.json.JSONArray(sp.getString("activity", "[]"));
            org.json.JSONObject ev = new org.json.JSONObject();
            ev.put("time", System.currentTimeMillis());
            ev.put("text", text);
            ev.put("type", type);
            org.json.JSONArray out = new org.json.JSONArray();
            out.put(ev);
            for (int i = 0; i < Math.min(arr.length(), 20); i++) out.put(arr.get(i));
            sp.edit().putString("activity", out.toString()).apply();
        } catch (Exception ignored) {}
    }
}
