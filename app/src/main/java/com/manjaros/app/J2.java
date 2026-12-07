package com.manjaros.app;

import org.json.JSONObject;

/** سازنده رویدادهای کوتاه JSON */
public final class J2 {
    private J2() {}

    public static JSONObject permEvent(String kind, boolean granted) {
        JSONObject o = new JSONObject();
        try {
            o.put("kind", kind);
            o.put("granted", granted);
        } catch (Exception ignored) {}
        return o;
    }
}
