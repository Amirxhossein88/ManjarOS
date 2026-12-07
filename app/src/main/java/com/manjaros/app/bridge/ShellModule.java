package com.manjaros.app.bridge;

import android.content.ComponentName;
import android.content.Context;
import android.content.ServiceConnection;
import android.content.pm.PackageManager;
import android.os.IBinder;

import com.manjaros.app.J2;
import com.manjaros.app.MainActivity;
import com.manjaros.app.shell.IManjarShell;
import com.manjaros.app.shell.ShellUserService;
import com.manjaros.app.util.Exec;
import com.manjaros.app.util.J;

import org.json.JSONObject;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import rikka.shizuku.Shizuku;

/**
 * مسیرهای اجرای دسترسی بالا:
 * Shizuku (uid 2000) → Root (uid 0) → هیچ
 */
public class ShellModule implements NativeBridge.Module {

    private final MainActivity activity;
    private final NativeBridge bridge;

    private IManjarShell shizukuService;
    private final CountDownLatch shizukuLatch = new CountDownLatch(1);
    private volatile boolean shizukuBound = false;

    private final Shizuku.UserServiceArgs userServiceArgs;

    private final ServiceConnection shizukuConnection = new ServiceConnection() {
        @Override
        public void onServiceConnected(ComponentName componentName, IBinder binder) {
            if (binder != null && binder.pingBinder()) {
                shizukuService = IManjarShell.Stub.asInterface(binder);
                shizukuBound = true;
            }
            shizukuLatch.countDown();
        }

        @Override
        public void onServiceDisconnected(ComponentName componentName) {
            shizukuService = null;
            shizukuBound = false;
        }
    };

    public ShellModule(MainActivity activity, NativeBridge bridge) {
        this.activity = activity;
        this.bridge = bridge;
        this.userServiceArgs = new Shizuku.UserServiceArgs(
                new ComponentName(activity, ShellUserService.class))
                .daemon(false)
                .processNameSuffix("shell")
                .debuggable(false)
                .version(1);
    }

    @Override
    public JSONObject handle(String method, JSONObject args) throws Exception {
        switch (method) {
            case "shizukuStatus": return shizukuStatus();
            case "shizukuRequest": return shizukuRequest();
            case "shizukuExec": return shizukuExec(J.s(args, "cmd", ""));
            case "rootStatus": return rootStatus();
            case "rootExec": return rootExec(J.s(args, "cmd", ""));
            case "setAnimationScale": return setAnimationScale(J.d(args, "scale", 1.0));
            case "forceStop": return forceStop(J.s(args, "pkg", ""));
            case "disableApp": return pmEnable(J.s(args, "pkg", ""), false);
            case "enableApp": return pmEnable(J.s(args, "pkg", ""), true);
            default: throw new IllegalArgumentException(method);
        }
    }

    /* ---------------- Shizuku ---------------- */

    private boolean pingBinder() {
        try {
            return Shizuku.pingBinder();
        } catch (Throwable t) {
            return false;
        }
    }

    private JSONObject shizukuStatus() {
        JSONObject o = new JSONObject();
        try {
            boolean ping = pingBinder();
            boolean installed;
            try {
                activity.getPackageManager().getPackageInfo("moe.shizuku.privileged.api", 0);
                installed = true;
            } catch (Exception e) {
                installed = false;
            }
            boolean granted = false;
            int version = 0;
            if (ping) {
                try {
                    granted = Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED;
                    version = Shizuku.getVersion();
                } catch (Throwable ignored) {}
            }
            o.put("installed", installed);
            o.put("running", ping);
            o.put("granted", granted);
            o.put("version", version);
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject shizukuRequest() {
        JSONObject o = new JSONObject();
        try {
            boolean ping = pingBinder();
            if (!ping) {
                o.put("ok", false);
                o.put("granted", false);
                o.put("message", "Shizuku در دسترس نیست — ابتدا Shizuku را نصب و اجرا کنید");
                return o;
            }
            if (Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED) {
                bindShizukuService();
                o.put("ok", true);
                o.put("granted", true);
                return o;
            }
            Shizuku.addRequestPermissionResultListener((requestCode, grantResult) -> {
                try {
                    bridge.notifyEvent("permResult",
                            J2.permEvent("shizuku", grantResult == PackageManager.PERMISSION_GRANTED));
                } catch (Exception ignored) {}
                if (grantResult == PackageManager.PERMISSION_GRANTED) bindShizukuService();
            });
            Shizuku.requestPermission(4001);
            o.put("ok", true);
            o.put("granted", false);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private void bindShizukuService() {
        try {
            if (shizukuBound) return;
            if (Shizuku.getVersion() < 10) return;
            Shizuku.bindUserService(userServiceArgs, shizukuConnection);
        } catch (Throwable ignored) {}
    }

    /** اتصال با تایم‌اوت کوتاه؛ فقط در نخ کارگر صدا زده می‌شود */
    private boolean ensureShizukuService() {
        if (shizukuBound && shizukuService != null) return true;
        if (!pingBinder()) return false;
        if (Shizuku.checkSelfPermission() != PackageManager.PERMISSION_GRANTED) return false;
        bindShizukuService();
        try {
            shizukuLatch.await(4000, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            return false;
        }
        return shizukuBound && shizukuService != null;
    }

    public boolean isReady() {
        return shizukuBound && shizukuService != null;
    }

    private JSONObject shizukuExec(String cmd) {
        JSONObject o = new JSONObject();
        try {
            if (!ensureShizukuService()) {
                o.put("code", -1);
                o.put("stdout", "");
                o.put("stderr", "Shizuku متصل نیست");
                return o;
            }
            String result = shizukuService.exec(cmd);
            return new JSONObject(result);
        } catch (Exception e) {
            return J.err(e);
        }
    }

    public Exec.Result execDirect(String cmd) {
        Exec.Result r = new Exec.Result();
        try {
            if (ensureShizukuService()) {
                String result = shizukuService.exec(cmd);
                JSONObject parsed = new JSONObject(result);
                r.code = parsed.optInt("code", -1);
                r.stdout = parsed.optString("stdout", "");
                r.stderr = parsed.optString("stderr", "");
                return r;
            }
        } catch (Throwable ignored) {}
        /* fallback: روت */
        Exec.Result su = Exec.su(cmd, 15000);
        if (su.code == 0) return su;
        r.code = -1;
        r.stderr = "no privileged access";
        return r;
    }

    public void unbind() {
        try {
            if (shizukuBound) Shizuku.unbindUserService(userServiceArgs, shizukuConnection, true);
        } catch (Throwable ignored) {}
        shizukuBound = false;
    }

    /* ---------------- Root ---------------- */

    private JSONObject rootStatus() {
        JSONObject o = new JSONObject();
        try {
            Exec.Result r = Exec.su("id -u", 5000);
            o.put("rooted", r.code == 0 && r.stdout.contains("0"));
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject rootExec(String cmd) {
        JSONObject o = new JSONObject();
        try {
            Exec.Result r = Exec.su(cmd, 15000);
            o.put("code", r.code);
            o.put("stdout", r.stdout);
            o.put("stderr", r.stderr);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /* ---------------- عملیات پرکاربرد ---------------- */

    private JSONObject forceStop(String pkg) {
        JSONObject o = new JSONObject();
        try {
            String cmd = "am force-stop " + pkg;
            if (isReady()) {
                String res = shizukuService.exec(cmd);
                JSONObject parsed = new JSONObject(res);
                o.put("ok", parsed.optInt("code") == 0);
                o.put("via", "shizuku");
                if (parsed.optInt("code") != 0) o.put("message", parsed.optString("stderr", "ناموفق"));
                return o;
            }
            Exec.Result su = Exec.su(cmd, 8000);
            if (su.code == 0) {
                o.put("ok", true);
                o.put("via", "root");
                return o;
            }
            o.put("ok", false);
            o.put("via", "none");
            o.put("message", "توقف اجباری به Shizuku یا روت نیاز دارد");
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject pmEnable(String pkg, boolean enable) {
        JSONObject o = new JSONObject();
        try {
            String cmd = enable ? "pm enable " + pkg : "pm disable-user --user 0 " + pkg;
            if (isReady()) {
                String res = shizukuService.exec(cmd);
                JSONObject parsed = new JSONObject(res);
                o.put("ok", parsed.optInt("code") == 0);
                o.put("via", "shizuku");
                if (parsed.optInt("code") != 0) o.put("message", parsed.optString("stderr", "ناموفق"));
                return o;
            }
            Exec.Result su = Exec.su(cmd, 10000);
            if (su.code == 0) {
                o.put("ok", true);
                o.put("via", "root");
                return o;
            }
            o.put("ok", false);
            o.put("via", "none");
            o.put("message", enable ? "فعال‌سازی به Shizuku یا روت نیاز دارد"
                    : "غیرفعال‌سازی به Shizuku یا روت نیاز دارد");
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject setAnimationScale(double scale) {
        JSONObject o = new JSONObject();
        try {
            String s = String.valueOf(scale);
            String cmd = "settings put global window_animation_scale " + s
                    + " && settings put global window_transition_animation_scale " + s
                    + " && settings put global animator_duration_scale " + s;
            if (isReady()) {
                String res = shizukuService.exec(cmd);
                o.put("ok", new JSONObject(res).optInt("code") == 0);
                o.put("via", "shizuku");
                o.put("scale", scale);
                return o;
            }
            Exec.Result su = Exec.su(cmd, 10000);
            if (su.code == 0) {
                o.put("ok", true);
                o.put("via", "root");
                o.put("scale", scale);
                return o;
            }
            o.put("ok", false);
            o.put("via", "none");
            o.put("message", "برای تغییر انیمیشن‌ها به Shizuku یا روت نیاز است");
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }
}
