package com.manjaros.app;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.provider.Settings;
import android.view.Choreographer;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.TextView;

/**
 * شمارنده FPS شناور — واقعاً روی همه صفحات گوشی نمایش داده می‌شود.
 * نرخ فریم رندر رابط سیستم (نرخ vsync فعال) را نشان می‌دهد و قابل جابجایی است.
 */
public class FpsOverlayService extends Service {

    private WindowManager wm;
    private View overlayView;
    private TextView fpsText;
    private HandlerThread workerThread;
    private Handler handler;
    private volatile boolean running = false;

    private long lastFrameNs = 0;
    private int frameCount = 0;
    private long windowStart = 0;

    private final Choreographer.FrameCallback frameCallback = new Choreographer.FrameCallback() {
        @Override
        public void doFrame(long frameTimeNanos) {
            if (!running) return;
            if (lastFrameNs > 0 && frameTimeNanos - windowStart > 0) frameCount++;
            if (lastFrameNs == 0) windowStart = frameTimeNanos;
            lastFrameNs = frameTimeNanos;
            Choreographer.getInstance().postFrameCallback(this);
        }
    };

    private final Runnable updater = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            long now = System.nanoTime();
            double sec = (now - windowStart) / 1_000_000_000.0;
            double fps = sec > 0.05 ? frameCount / sec : 0;
            frameCount = 0;
            windowStart = now;
            if (fps > 240) fps = 240;
            if (fpsText != null) {
                int rounded = (int) Math.round(fps);
                fpsText.setText(String.valueOf(rounded));
                int color = rounded >= 55 ? 0xFF3ADFA0 : rounded >= 40 ? 0xFFFFB020 : 0xFFFF5252;
                fpsText.setTextColor(color);
            }
            handler.postDelayed(this, 500);
        }
    };

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (!Settings.canDrawOverlays(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        startAsForeground();
        if (!running) showOverlay();
        return START_STICKY;
    }

    private void startAsForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        Intent tap = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 10, tap,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new Notification.Builder(this, App.CH_GENERAL);
        } else {
            b = new Notification.Builder(this);
        }
        b.setContentTitle("ManjarOS")
                .setContentText("شمارنده FPS فعال است")
                .setSmallIcon(R.drawable.ic_stat)
                .setContentIntent(pi)
                .setOngoing(true);
        Notification n = b.build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(11, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else if (Build.VERSION.SDK_INT >= 29) {
            startForeground(11, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(11, n);
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    private void showOverlay() {
        try {
            wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
            int sizeDp = 46;
            float density = getResources().getDisplayMetrics().density;
            int sizePx = (int) (sizeDp * density);

            overlayView = android.view.LayoutInflater.from(this).inflate(R.layout.fps_overlay, null);
            fpsText = overlayView.findViewById(R.id.fpsOverlayText);

            final WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                    sizePx, sizePx,
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                            | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                            | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                    PixelFormat.TRANSLUCENT);
            params.gravity = Gravity.TOP | Gravity.START;
            params.x = (int) (10 * density);
            params.y = (int) (10 * density);

            /* جابجایی با کشیدن */
            final float[] downPos = new float[2];
            final int[] startPos = new int[2];
            overlayView.setOnTouchListener((v, ev) -> {
                switch (ev.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downPos[0] = ev.getRawX();
                        downPos[1] = ev.getRawY();
                        startPos[0] = params.x;
                        startPos[1] = params.y;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        params.x = startPos[0] + (int) (ev.getRawX() - downPos[0]);
                        params.y = startPos[1] + (int) (ev.getRawY() - downPos[1]);
                        try { wm.updateViewLayout(overlayView, params); } catch (Exception ignored) {}
                        return true;
                }
                return false;
            });

            wm.addView(overlayView, params);
            running = true;

            workerThread = new HandlerThread("FpsOverlay");
            workerThread.start();
            handler = new Handler(workerThread.getLooper());

            /* شمارش فریم روی نخ اصلی */
            Handler main = new Handler(getMainLooper());
            main.post(() -> {
                windowStart = System.nanoTime();
                lastFrameNs = 0;
                frameCount = 0;
                Choreographer.getInstance().postFrameCallback(frameCallback);
            });
            handler.post(updater);
        } catch (Exception e) {
            stopSelf();
        }
    }

    @Override
    public void onDestroy() {
        running = false;
        Choreographer.getInstance().removeFrameCallback(frameCallback);
        if (handler != null) handler.removeCallbacks(updater);
        if (workerThread != null) workerThread.quitSafely();
        if (overlayView != null && wm != null) {
            try { wm.removeView(overlayView); } catch (Exception ignored) {}
            overlayView = null;
        }
        super.onDestroy();
    }
}
