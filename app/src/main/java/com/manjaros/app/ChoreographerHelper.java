package com.manjaros.app;

import android.view.Choreographer;

/** شمارش فریم‌های واقعی رندر UI برای رخداد fps */
final class ChoreographerHelper {
    private ChoreographerHelper() {}

    interface FrameListener {
        void onFrame(long frameTimeNs);
    }

    private static Choreographer.FrameCallback callback;
    private static boolean running = false;

    synchronized static void start(final FrameListener listener) {
        if (running) return;
        running = true;
        callback = new Choreographer.FrameCallback() {
            @Override
            public void doFrame(long frameTimeNanos) {
                if (!running) return;
                try {
                    listener.onFrame(frameTimeNanos);
                } catch (Exception ignored) {}
                Choreographer.getInstance().postFrameCallback(this);
            }
        };
        Choreographer.getInstance().postFrameCallback(callback);
    }

    synchronized static void stop() {
        running = false;
        if (callback != null) {
            Choreographer.getInstance().removeFrameCallback(callback);
            callback = null;
        }
    }
}
