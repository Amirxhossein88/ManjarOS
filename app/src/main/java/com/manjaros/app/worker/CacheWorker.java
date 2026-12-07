package com.manjaros.app.worker;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Environment;

import androidx.annotation.NonNull;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.io.File;
import java.util.concurrent.TimeUnit;

/**
 * پاکسازی خودکار هر ۱۵ دقیقه (حداقل مجاز WorkManager):
 * کش خود برنامه همیشه؛ کش همه برنامه‌ها فقط اگر Shizuku متصل باشد.
 */
public class CacheWorker extends Worker {

    public CacheWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        long freed = clearOwnCaches(ctx);
        freed += trimAllCachesIfPossible(ctx);

        android.content.SharedPreferences sp = ctx.getSharedPreferences("manjar", Context.MODE_PRIVATE);
        sp.edit()
                .putLong("last_clean_time", System.currentTimeMillis())
                .putLong("last_clean_freed", freed)
                .apply();

        if (freed > 1024 * 1024) {
            notifyResult(ctx, freed);
            com.manjaros.app.bridge.AppsModule.pushActivity(ctx,
                    "پاکسازی خودکار انجام شد — " + humanBytes(freed) + " آزاد شد", "clean");
        }
        return Result.success();
    }

    /** حذف کش خود برنامه (همیشه مجاز) */
    public static long clearOwnCaches(Context ctx) {
        long freed = 0;
        try {
            freed += dirSizeAndDelete(ctx.getCacheDir());
            File ext = ctx.getExternalCacheDir();
            if (ext != null) freed += dirSizeAndDelete(ext);
            File codeCache = ctx.getCodeCacheDir();
            if (codeCache != null && codeCache.exists()) freed += dirSizeAndDelete(codeCache);
        } catch (Exception ignored) {}
        return freed;
    }

    /** کش همه برنامه‌ها — فقط با Shizuku متصل (pm trim-caches) */
    public static long trimAllCachesIfPossible(Context ctx) {
        try {
            android.content.SharedPreferences sp = ctx.getSharedPreferences("manjar", Context.MODE_PRIVATE);
            if (!sp.getBoolean("autoclean_all", false)) return 0;
            com.manjaros.app.bridge.ShellModule shell = getShell(ctx);
            if (shell == null || !shell.isReady()) return 0;
            android.os.StatFs stat = new android.os.StatFs(Environment.getDataDirectory().getPath());
            long before = stat.getAvailableBytes();
            com.manjaros.app.util.Exec.Result r = shell.execDirect("pm trim-caches 999999999999999");
            if (r.code != 0) return 0;
            stat = new android.os.StatFs(Environment.getDataDirectory().getPath());
            long after = stat.getAvailableBytes();
            return Math.max(0, after - before);
        } catch (Exception e) {
            return 0;
        }
    }

    private static com.manjaros.app.bridge.ShellModule getShell(Context ctx) {
        try {
            if (ctx instanceof com.manjaros.app.MainActivity) {
                return null; /* worker context نیست */
            }
        } catch (Exception ignored) {}
        return ShellRef.get();
    }

    /** نگه‌دارنده مرجع شل برای Worker (برقراری اتصال از سمت UI) */
    public static class ShellRef {
        private static volatile com.manjaros.app.bridge.ShellModule shell;
        public static void set(com.manjaros.app.bridge.ShellModule s) { shell = s; }
        public static com.manjaros.app.bridge.ShellModule get() { return shell; }
    }

    private static long dirSizeAndDelete(File dir) {
        if (dir == null || !dir.exists()) return 0;
        long size = 0;
        File[] children = dir.listFiles();
        if (children != null) {
            for (File f : children) {
                if (f.isDirectory()) {
                    size += dirSizeAndDelete(f);
                } else {
                    long len = f.length();
                    if (f.delete()) size += len;
                }
            }
        }
        return size;
    }

    private static String humanBytes(long b) {
        if (b < 1024) return b + "B";
        if (b < 1024 * 1024) return String.format("%.0fKB", b / 1024.0);
        if (b < 1024L * 1024 * 1024) return String.format("%.1fMB", b / 1048576.0);
        return String.format("%.2fGB", b / 1073741824.0);
    }

    private void notifyResult(Context ctx, long freed) {
        try {
            if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return;
            }
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            androidx.core.app.NotificationCompat.Builder b =
                    new androidx.core.app.NotificationCompat.Builder(ctx, com.manjaros.app.App.CH_GENERAL)
                            .setSmallIcon(com.manjaros.app.R.drawable.ic_stat)
                            .setContentTitle("ManjarOS")
                            .setContentText("پاکسازی خودکار انجام شد — " + humanBytes(freed) + " آزاد شد")
                            .setAutoCancel(true)
                            .setPriority(androidx.core.app.NotificationCompat.PRIORITY_LOW);
            nm.notify(21, b.build());
        } catch (Exception ignored) {}
    }

    /* ---------------- زمان‌بندی ---------------- */

    public static void schedule(Context ctx, boolean enabled, int minutes) {
        WorkManager wm = WorkManager.getInstance(ctx);
        if (!enabled) {
            wm.cancelUniqueWork("manjar_auto_clean");
            android.content.SharedPreferences sp = ctx.getSharedPreferences("manjar", Context.MODE_PRIVATE);
            sp.edit().putBoolean("autoclean_on", false).apply();
            return;
        }
        android.content.SharedPreferences sp = ctx.getSharedPreferences("manjar", Context.MODE_PRIVATE);
        sp.edit().putBoolean("autoclean_on", true).putInt("autoclean_min", minutes).apply();
        PeriodicWorkRequest req =
                new PeriodicWorkRequest.Builder(CacheWorker.class, Math.max(15, minutes), TimeUnit.MINUTES)
                        .build();
        wm.enqueueUniquePeriodicWork("manjar_auto_clean",
                ExistingPeriodicWorkPolicy.KEEP, req);
    }
}
