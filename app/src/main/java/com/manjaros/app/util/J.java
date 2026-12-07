package com.manjaros.app.util;

import org.json.JSONObject;

/** ابزارهای کوچک JSON و امنیت کاراکترها برای پل WebView */
public final class J {
    private J() {}

    public static JSONObject obj() {
        return new JSONObject();
    }

    public static JSONObject err(String message) {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", false);
            o.put("error", message == null ? "unknown" : message);
        } catch (Exception ignored) {}
        return o;
    }

    public static JSONObject err(Throwable t) {
        return err(t == null ? "unknown" : String.valueOf(t.getMessage() == null ? t.toString() : t.getMessage()));
    }

    public static String s(JSONObject o, String key, String def) {
        if (o == null) return def;
        String v = o.optString(key, def);
        return v == null ? def : v;
    }

    public static int i(JSONObject o, String key, int def) {
        return o == null ? def : o.optInt(key, def);
    }

    public static long l(JSONObject o, String key, long def) {
        return o == null ? def : o.optLong(key, def);
    }

    public static double d(JSONObject o, String key, double def) {
        return o == null ? def : o.optDouble(key, def);
    }

    public static boolean b(JSONObject o, String key, boolean def) {
        return o == null ? def : o.optBoolean(key, def);
    }

    /** کاراکترهای مجاز در literal جاوااسکریپت نیستند؛ پیش از تزریق پاکسازی می‌شود */
    public static String sanitizeJs(String json) {
        if (json == null) return "{}";
        return json.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029").replace("\r\n", "\\n").replace("\n", "\\n");
    }

    public static String fmtBytes(long bytes) {
        if (bytes < 0) return "0";
        double kb = bytes / 1024.0;
        if (kb < 1024) return String.format("%.0fKB", kb);
        double mb = kb / 1024.0;
        if (mb < 1024) return String.format("%.1fMB", mb);
        return String.format("%.2fGB", mb / 1024.0);
    }
}
