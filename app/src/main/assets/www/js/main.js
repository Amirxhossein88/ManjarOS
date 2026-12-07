/* ============================================================
 * ManjarOS — main.js : راه‌انداز نهایی
 * آخرین اسکریپتی که بارگذاری می‌شود؛ صفحات را ثبت و جریان ورود را
 * مدیریت می‌کند و رخدادهای سراسری پل را وصل می‌کند.
 * ============================================================ */
(function () {
  'use strict';

  /* ۱) راه‌اندازی پوسته */
  UI.init();

  /* ۲) ثبت همه صفحات تعریف‌شده در pages.js */
  var defs = window.Pages || {};
  Object.keys(defs).forEach(function (k) {
    try { UI.registerPage(k, defs[k]); } catch (e) { /* صفحه خراب نباید بقیه را بکشد */ }
  });

  /* ۳) رخدادهای سراسری از هسته اندروید */
  Native.on('fps', function (d) {
    if (d && typeof d.fps === 'number') UI.setFps(d.fps, d.frameMs);
  });

  Native.on('permResult', function (d) {
    if (d) UI._notifyPerm(d);
  });

  Native.on('actionResult', function (d) {
    if (!d) return;
    if (d.kind === 'uninstall') {
      /* resultCode 0 = کاربر حذف را تأیید و سیستم انجام داد */
      if (d.resultCode === 0 || d.status === 'success') UI.toast('حذف نصب انجام شد', 'ok');
      else if (d.status === 'shizuku_done') UI.toast('برنامه حذف شد', 'ok');
    }
  });

  /* ۴) دروازه ورود پس از splash */
  UI.authGate = function () {
    var s = null;
    try { s = Store.session(); } catch (e) {}
    if (!s || (!s.username && !s.guest)) {
      UI.navigate('login');
      return;
    }
    if (!Store.isOnboarded()) {
      UI.navigate('onboarding');
      return;
    }
    UI.navigate('home');
  };

  /* ۵) شروع */
  UI.navigate('splash');

  /* ۵.۵) همگام‌سازی وضعیت شمارنده شناور با سرویس واقعی اندروید */
  try { UI.syncOverlayState(); } catch (e) {}

  /* ۶) دکمه بازگشت اندروید از طریق Java صدا زده می‌شود */
  window.ManjarOS = {
    onBack: function () {
      try { return !!UI.handleBack(); } catch (e) { return false; }
    },
    isMock: function () { try { return !!Native.isMock(); } catch (e) { return false; } }
  };
})();
