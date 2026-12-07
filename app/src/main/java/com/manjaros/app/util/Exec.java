package com.manjaros.app.util;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.concurrent.TimeUnit;

/** اجرای دستورات شل با تایم‌اوت و خواندن خروجی */
public final class Exec {
    private Exec() {}

    public static class Result {
        public int code;
        public String stdout = "";
        public String stderr = "";

        @Override
        public String toString() {
            return "exit=" + code + " out=" + stdout + " err=" + stderr;
        }
    }

    public interface StreamConsumer {
        void accept(String line);
    }

    public static Result run(String[] cmd, long timeoutMs) {
        Result r = new Result();
        Process p = null;
        try {
            p = Runtime.getRuntime().exec(cmd);
            final Process fp = p;
            Thread errT = new Thread(() -> {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(fp.getErrorStream()))) {
                    StringBuilder sb = new StringBuilder();
                    String line;
                    while ((line = br.readLine()) != null) {
                        if (sb.length() < 60000) sb.append(line).append('\n');
                    }
                    synchronized (r) { r.stderr = sb.toString(); }
                } catch (Exception ignored) {}
            });
            errT.setDaemon(true);
            errT.start();
            StringBuilder out = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                String line;
                while ((line = br.readLine()) != null) {
                    if (out.length() < 120000) out.append(line).append('\n');
                }
            }
            if (!p.waitFor(timeoutMs, TimeUnit.MILLISECONDS)) {
                p.destroyForcibly();
                r.code = -2;
                synchronized (r) { r.stderr = "timeout after " + timeoutMs + "ms"; }
            } else {
                r.code = p.exitValue();
            }
            r.stdout = out.toString();
            errT.join(1000);
            synchronized (r) { /* stderr already set by thread */ }
        } catch (Exception e) {
            r.code = -1;
            r.stderr = String.valueOf(e);
            if (p != null) p.destroyForcibly();
        }
        return r;
    }

    public static Result sh(String command, long timeoutMs) {
        return run(new String[]{"sh", "-c", command}, timeoutMs);
    }

    public static Result su(String command, long timeoutMs) {
        return run(new String[]{"su", "-c", command}, timeoutMs);
    }
}
