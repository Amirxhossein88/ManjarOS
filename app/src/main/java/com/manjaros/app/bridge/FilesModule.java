package com.manjaros.app.bridge;

import android.content.Context;
import android.os.Environment;

import com.manjaros.app.MainActivity;
import com.manjaros.app.util.Exec;
import com.manjaros.app.util.J;
import com.manjaros.app.worker.CacheWorker;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;

/** اسکن عمیق فایل‌های زائد و پاکسازی واقعی حافظه */
public class FilesModule implements NativeBridge.Module {

    private static final String[] TEMP_EXT = {".tmp", ".log", ".bak", ".cache", ".dmp", ".crash"};

    private final MainActivity activity;
    private final NativeBridge bridge;
    private final List<JSONObject> junkItems = new ArrayList<>();
    private final java.util.Set<String> junkSeen = new HashSet<>();

    public FilesModule(MainActivity activity, NativeBridge bridge) {
        this.activity = activity;
        this.bridge = bridge;
    }

    @Override
    public JSONObject handle(String method, JSONObject args) throws Exception {
        switch (method) {
            case "scanJunk": return scanJunk(args);
            case "deletePaths": return deletePaths(args);
            case "clearAppCache": return clearAppCache(args);
            case "setAutoClean": return setAutoClean(args);
            case "getAutoClean": return getAutoClean();
            default: throw new IllegalArgumentException(method);
        }
    }

    public boolean hasAllFilesAccess() {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            return Environment.isExternalStorageManager();
        }
        return activity.checkSelfPermission(android.Manifest.permission.READ_EXTERNAL_STORAGE)
                == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    /* ---------------- اسکن عمیق ---------------- */

    /** قانون یکسان حذف درخت /Android برای هر سه گذر — تا درصد پیشرفت واقعی بماند */
    private boolean skipPath(String path) {
        return path.contains("/Android/") || path.endsWith("/Android");
    }

    private JSONObject scanJunk(JSONObject args) {
        JSONObject o = new JSONObject();
        try {
            if (!hasAllFilesAccess()) {
                o.put("ok", false);
                o.put("message", "برای اسکن عمیق، دسترسی «همه فایل‌ها» لازم است");
                o.put("needPermission", "manageStorage");
                return o;
            }
            long minLarge = J.l(args, "minLargeBytes", 50L * 1024 * 1024);
            File root = Environment.getExternalStorageDirectory();
            junkItems.clear();
            junkSeen.clear();

            String[] phases = {
                    "بررسی کش برنامه‌ها", "جستجوی فایل‌های نصب قدیمی",
                    "اسکن فایل‌های حجیم", "شناسایی فایل‌های تکراری",
                    "بررسی پوشه‌های خالی", "فایل‌های موقت و لاگ"
            };

            /* گذر ۱: شمارش برای درصد واقعی پیشرفت */
            final int[] totalFiles = {0};
            walk(root, 0, f -> {
                if (!skipPath(f.getAbsolutePath())) totalFiles[0]++;
            });
            int counted = Math.max(1, totalFiles[0]);

            /* گذر ۲: پردازش واقعی */
            final int[] scanned = {0};
            final int[] phaseIdx = {0};
            final long[] foundBytes = {0};
            Map<Long, List<File>> bySize = new HashMap<>();
            List<File> emptyDirs = new ArrayList<>();
            int selfPkgLen = activity.getPackageName().length();

            walk(root, 0, f -> {
                String path0 = f.getAbsolutePath();
                if (skipPath(path0)) return;
                scanned[0]++;
                if (scanned[0] % 120 == 0 || scanned[0] == counted) {
                    int pct = Math.min(99, (int) (scanned[0] * 100.0 / counted));
                    emitPhase(phases[phaseIdx[0]], pct, foundBytes[0]);
                }
                String name = f.getName().toLowerCase();
                String path = path0;
                if (f.isDirectory()) {
                    if (path.endsWith("/.thumbnails") || path.endsWith("/.cache")) {
                        addItems("temp", f, path);
                    }
                    return;
                }
                long size = f.length();
                if (name.endsWith(".apk")) {
                    addItems("apk", f, path);
                    foundBytes[0] += size;
                }
                if (size >= minLarge) {
                    addItems("large", f, path);
                    foundBytes[0] += size;
                }
                for (String ext : TEMP_EXT) {
                    if (name.endsWith(ext)) {
                        addItems("temp", f, path);
                        foundBytes[0] += size;
                        break;
                    }
                }
                if (size > 1024 * 1024) {
                    List<File> group = bySize.get(size);
                    if (group == null) {
                        group = new ArrayList<>();
                        bySize.put(size, group);
                    }
                    group.add(f);
                }
                int newPhase = Math.min(5, (int) (scanned[0] * 6.0 / counted));
                if (newPhase != phaseIdx[0]) phaseIdx[0] = newPhase;
            });

            /* پوشه‌های خالی */
            walk(root, 0, f -> {
                if (f.isDirectory()) {
                    String path = f.getAbsolutePath();
                    if (skipPath(path)) return;
                    File[] children = f.listFiles();
                    if (children != null && children.length == 0 && !path.contains(".thumbnails")) {
                        emptyDirs.add(f);
                        if (emptyDirs.size() <= 150) addItems("empty", f, path);
                    }
                }
            });

            /* فایل‌های تکراری */
            int dupGroup = 1;
            for (List<File> group : bySize.values()) {
                if (group.size() < 2 || dupGroup > 60) continue;
                Map<String, List<File>> byHash = new HashMap<>();
                for (File f : group) {
                    String h = quickHash(f);
                    if (h == null) continue;
                    List<File> hl = byHash.get(h);
                    if (hl == null) {
                        hl = new ArrayList<>();
                        byHash.put(h, hl);
                    }
                    hl.add(f);
                }
                for (List<File> hl : byHash.values()) {
                    if (hl.size() < 2) continue;
                    for (File f : hl) {
                        JSONObject it = new JSONObject();
                        it.put("path", f.getAbsolutePath());
                        it.put("sizeBytes", f.length());
                        it.put("groupKey", "گروه " + dupGroup);
                        synchronized (junkItems) { junkItems.add(it); }
                    }
                    dupGroup++;
                }
            }

            emitPhase("done", 100, foundBytes[0]);

            /* ساخت دسته‌ها */
            String[][] catMeta = {
                    {"cache", "کش برنامه‌ها"}, {"apk", "فایل‌های نصب (APK)"},
                    {"large", "فایل‌های حجیم"}, {"dup", "فایل‌های تکراری"},
                    {"empty", "پوشه‌های خالی"}, {"temp", "فایل‌های موقت"}
            };
            JSONArray cats = new JSONArray();
            long grandTotal = 0;
            for (String[] cm : catMeta) {
                JSONArray items = new JSONArray();
                long total = 0;
                synchronized (junkItems) {
                    for (JSONObject it : junkItems) {
                        if (it.optString("catKey").equals(cm[0])) {
                            it.remove("catKey");
                            items.put(it);
                            total += it.optLong("sizeBytes");
                        }
                    }
                }
                if (items.length() == 0) continue;
                JSONObject cat = new JSONObject();
                cat.put("key", cm[0]);
                cat.put("title", cm[1]);
                cat.put("items", items);
                cat.put("totalBytes", total);
                cats.put(cat);
                grandTotal += total;
            }
            o.put("categories", cats);
            o.put("totalBytes", grandTotal);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private void emitPhase(String phase, int pct, long foundBytes) {
        try {
            JSONObject ev = new JSONObject();
            ev.put("__tag", "scanJunk");
            ev.put("phase", phase.equals("done") ? "done" : phase);
            ev.put("detail", phase);
            ev.put("foundBytes", foundBytes);
            ev.put("pct", pct);
            bridge.notifyEvent("stream", ev);
        } catch (Exception ignored) {}
    }

    private void addItems(String catKey, File f, String path) {
        try {
            synchronized (junkItems) {
                if (junkSeen.contains(path)) return;
                if (junkItems.size() >= 1500) return;
                JSONObject it = new JSONObject();
                it.put("path", path);
                it.put("sizeBytes", f.isDirectory() ? dirSize(f) : f.length());
                it.put("catKey", catKey);
                junkSeen.add(path);
                junkItems.add(it);
            }
        } catch (Exception ignored) {}
    }

    /** حجم واقعی یک پوشه — برای نمایش درست «آزاد می‌شود» */
    private static long dirSize(File dir) {
        long size = 0;
        try {
            File[] children = dir.listFiles();
            if (children != null) {
                for (File c : children) {
                    if (c.isDirectory()) size += dirSize(c);
                    else size += c.length();
                }
            }
        } catch (Exception ignored) {}
        return size;
    }

    interface FileVisitor {
        void visit(File f);
    }

    private void walk(File dir, int depth, FileVisitor visitor) {
        if (depth > 12) return;
        File[] children = dir.listFiles();
        if (children == null) return;
        for (File f : children) {
            try {
                visitor.visit(f);
                if (f.isDirectory()) walk(f, depth + 1, visitor);
            } catch (Exception ignored) {}
        }
    }

    private String quickHash(File f) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            try (java.io.RandomAccessFile raf = new java.io.RandomAccessFile(f, "r")) {
                long len = raf.length();
                byte[] head = new byte[4096];
                int n = raf.read(head);
                if (n > 0) md.update(head, 0, n);
                raf.seek(Math.max(0, len - 4096));
                n = raf.read(head);
                if (n > 0) md.update(head, 0, n);
            }
            byte[] digest = md.digest();
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return null;
        }
    }

    /* ---------------- حذف ---------------- */

    private JSONObject deletePaths(JSONObject args) {
        JSONObject o = new JSONObject();
        try {
            JSONArray paths = args.optJSONArray("paths");
            int deleted = 0, failed = 0;
            long freed = 0;
            if (paths != null) {
                for (int i = 0; i < paths.length(); i++) {
                    String p = paths.optString(i);
                    if (p.isEmpty()) continue;
                    /* محافظت: هرگز خارج از حافظه عمومی حذف نمی‌کنیم */
                    if (!p.startsWith("/storage/emulated/0")) { failed++; continue; }
                    File f = new File(p);
                    long size = f.isDirectory() ? dirSize(f) : f.length();
                    boolean ok = f.isDirectory() ? f.delete() : f.delete();
                    if (ok) {
                        deleted++;
                        freed += size;
                    } else {
                        /* حذف بازگشتی برای پوشه‌های خالی‌شده */
                        ok = deleteRecursive(f);
                        if (ok) { deleted++; freed += size; } else failed++;
                    }
                }
            }
            o.put("deleted", deleted);
            o.put("failed", failed);
            o.put("freedBytes", freed);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private boolean deleteRecursive(File f) {
        if (f == null) return false;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) deleteRecursive(c);
            }
        }
        return f.delete();
    }

    /* ---------------- پاکسازی کش ---------------- */

    private JSONObject clearAppCache(JSONObject args) {
        JSONObject o = new JSONObject();
        try {
            boolean all = J.b(args, "all", false);
            long ownFreed = CacheWorker.clearOwnCaches(activity);
            String scope = "own";
            long freed = ownFreed;

            if (all && bridge.getShell().isReady()) {
                android.os.StatFs stat = new android.os.StatFs(Environment.getDataDirectory().getPath());
                long before = stat.getAvailableBytes();
                Exec.Result r = bridge.getShell().execDirect("pm trim-caches 999999999999999");
                if (r.code == 0) {
                    stat = new android.os.StatFs(Environment.getDataDirectory().getPath());
                    long after = stat.getAvailableBytes();
                    long freedAll = Math.max(0, after - before);
                    freed = Math.max(freed, freedAll);
                    scope = "all";
                }
            }
            o.put("freedBytes", freed);
            o.put("scope", scope);
            o.put("ok", true);
            AppsModule.pushActivity(activity,
                    "پاکسازی کش — " + J.fmtBytes(freed) + " آزاد شد", "clean");
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- پاکسازی خودکار ---------------- */

    private JSONObject setAutoClean(JSONObject args) {
        JSONObject o = new JSONObject();
        try {
            boolean enabled = J.b(args, "enabled", false);
            int minutes = Math.max(15, J.i(args, "intervalMin", 15));
            CacheWorker.schedule(activity, enabled, minutes);
            /* کش همه برنامه‌ها فقط با دسترسی ممتاز ممکن است */
            activity.getSharedPreferences("manjar", Context.MODE_PRIVATE)
                    .edit().putBoolean("autoclean_all", enabled && bridge.getShell().isReady()).apply();
            o.put("ok", true);
            o.put("enabled", enabled);
            o.put("intervalMin", minutes);
            if (enabled) {
                AppsModule.pushActivity(activity, "پاکسازی خودکار فعال شد", "clean");
            }
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject getAutoClean() {
        JSONObject o = new JSONObject();
        try {
            android.content.SharedPreferences sp = activity.getSharedPreferences("manjar", Context.MODE_PRIVATE);
            o.put("enabled", sp.getBoolean("autoclean_on", false));
            o.put("intervalMin", sp.getInt("autoclean_min", 15));
            o.put("lastRunTime", sp.getLong("last_clean_time", 0));
            o.put("lastFreedBytes", sp.getLong("last_clean_freed", 0));
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }
}
