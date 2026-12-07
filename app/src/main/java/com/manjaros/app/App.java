package com.manjaros.app;

import android.app.Application;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.os.Build;

/** کانال‌های اعلان و راه‌اندازی سراسری */
public class App extends Application {
    public static final String CH_GENERAL = "manjar_general";

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                NotificationChannel ch = new NotificationChannel(
                        CH_GENERAL,
                        getString(R.string.fps_channel_name),
                        NotificationManager.IMPORTANCE_LOW);
                ch.setDescription("شمارنده FPS شناور و گزارش پاکسازی خودکار");
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
        }
    }
}
