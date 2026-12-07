package com.manjaros.app.shell;

import android.os.SystemClock;

import com.manjaros.app.util.Exec;

import org.json.JSONObject;

import java.util.concurrent.atomic.AtomicBoolean;

/**
 * درون فرآیند Shizuku اجرا می‌شود (uid 2000 یا 0).
 * فقط یک متد exec دارد تا سطح دسترسی حداقلی بماند.
 */
public class ShellUserService extends IManjarShell.Stub {

    private static final AtomicBoolean alive = new AtomicBoolean(false);

    public ShellUserService() {
        alive.set(true);
    }

    @Override
    public String exec(String command) {
        JSONObject o = new JSONObject();
        try {
            if (!alive.get()) {
                o.put("code", -3);
                o.put("stdout", "");
                o.put("stderr", "service stopped");
                return o.toString();
            }
            Exec.Result r = Exec.sh(command, 15000);
            o.put("code", r.code);
            o.put("stdout", r.stdout);
            o.put("stderr", r.stderr);
        } catch (Exception e) {
            try {
                o.put("code", -1);
                o.put("stdout", "");
                o.put("stderr", String.valueOf(e));
            } catch (Exception ignored) {}
        }
        return o.toString();
    }

    @Override
    public void exit() {
        System.exit(0);
    }

    @Override
    public void destroy() {
        alive.set(false);
        System.exit(0);
    }
}
