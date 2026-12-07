package com.manjaros.app.shell;

/** سرویس کاربر Shizuku — دستورات با مجوز shell (uid 2000) اجرا می‌شوند */
interface IManjarShell {

    void destroy() = 16777114; // متد استاندارد پایان سرویس در Shizuku

    String exec(String command) = 1; // خروجی: JSON {code, stdout, stderr}

    void exit() = 2;
}
