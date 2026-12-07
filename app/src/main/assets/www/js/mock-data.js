/* ============================================================
 * ManjarOS — MockAPI (فقط برای پیش‌نمایش دسکتاپ)
 * داخل APK هیچ‌وقت اجرا نمی‌شود؛ پل واقعی bridge.js با Java کار می‌کند.
 * شکل داده‌ها دقیقاً مطابق قرارداد BRIDGE.md است تا UI هر دو حالت
 * را بدون تغییر رندر کند.
 * ============================================================ */
(function () {
  'use strict';

  var LS = window.localStorage;
  function lsGet(k, d) { try { var v = LS.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { LS.setItem(k, String(v)); } catch (e) {} }
  function rint(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }

  var MB = 1048576, GB = 1073741824;

  /* ---------- وضعیت پویا ---------- */
  var state = {
    bootTime: Date.now(),
    ramTotal: 12 * GB,
    ramAvail: 4.6 * GB,
    storageTotal: 512 * GB,
    storageFree: 84.2 * GB,
    refreshRate: 120,
    gamingOn: false,
    mockOverlayOn: false,
    fpsHistory: []
  };

  var perms = {
    manageStorage: lsGet('mj_p_manageStorage', '0') === '1',
    usageAccess: lsGet('mj_p_usageAccess', '0') === '1',
    notifications: lsGet('mj_p_notifications', '0') === '1',
    overlay: lsGet('mj_p_overlay', '0') === '1',
    writeSettings: lsGet('mj_p_writeSettings', '0') === '1',
    dndAccess: lsGet('mj_p_dndAccess', '0') === '1'
  };
  var shizukuOn = lsGet('mj_p_shizuku', '0') === '1';
  var rootOn = lsGet('mj_p_root', '0') === '1';

  /* ---------- مجموعه برنامه‌ها (نمونه) ---------- */
  function app(pkg, label, size, cache, isSystem, isGame, days) {
    var now = Date.now();
    return {
      pkg: pkg, label: label,
      versionName: isSystem ? '14.0.9' : rint(1, 9) + '.' + rint(0, 9) + '.' + rint(0, 9),
      versionCode: rint(1000, 99999),
      isSystem: !!isSystem, isGame: !!isGame,
      enabled: true,
      installTime: now - days * 86400000 - rint(0, 86400000),
      updateTime: now - rint(1, 40) * 86400000,
      sizeBytes: size, cacheBytes: cache,
      iconDataUrl: null
    };
  }
  var APPS = [
    app('org.telegram.messenger', 'تلگرام', 318 * MB, 210 * MB, false, false, 900),
    app('com.whatsapp', 'واتس‌اپ', 240 * MB, 96 * MB, false, false, 1200),
    app('com.instagram.android', 'اینستاگرام', 428 * MB, 340 * MB, false, false, 800),
    app('com.google.android.youtube', 'یوتیوب', 396 * MB, 280 * MB, false, false, 1000),
    app('com.spotify.music', 'اسپاتیفای', 187 * MB, 74 * MB, false, false, 700),
    app('com.android.chrome', 'کروم', 154 * MB, 120 * MB, false, false, 1100),
    app('com.google.android.apps.maps', 'گوگل مپس', 210 * MB, 88 * MB, false, false, 900),
    app('com.tencent.ig', 'PUBG MOBILE', 2.7 * GB, 460 * MB, false, true, 600),
    app('com.supercell.clashroyale', 'Clash Royale', 620 * MB, 130 * MB, false, true, 500),
    app('com.dts.freefireth', 'Free Fire', 1.4 * GB, 240 * MB, false, true, 400),
    app('com.zhiliaoapp.musically', 'تیک‌تاک', 512 * MB, 390 * MB, false, false, 450),
    app('com.snapchat.android', 'اسنپ‌چت', 190 * MB, 110 * MB, false, false, 350),
    app('com.discord', 'دیسکورد', 148 * MB, 62 * MB, false, false, 500),
    app('com.digikala', 'دیجی‌کالا', 96 * MB, 44 * MB, false, false, 300),
    app('snapp.superapp', 'اسنپ', 124 * MB, 51 * MB, false, false, 280),
    app('com.microsoft.office.word', 'Word', 380 * MB, 60 * MB, false, false, 650),
    app('ir.divar.divar', 'دیوار', 88 * MB, 38 * MB, false, false, 260),
    app('com.pushbullet.android', 'Pushbullet', 22 * MB, 8 * MB, false, false, 210),
    app('org.mozilla.firefox', 'فایرفاکس', 120 * MB, 82 * MB, false, false, 480),
    app('com.zarinpal.browser', 'زرین‌پال', 12 * MB, 3 * MB, false, false, 90),
    app('com.android.systemui', 'رابط کاربری سیستم', 48 * MB, 6 * MB, true, false, 1200),
    app('com.miui.home', 'لانچر MIUI', 92 * MB, 14 * MB, true, false, 1200),
    app('com.android.settings', 'تنظیمات', 32 * MB, 4 * MB, true, false, 1200),
    app('com.google.android.gms', 'خدمات گوگل', 310 * MB, 96 * MB, true, false, 1200),
    app('com.google.android.gsf', 'چارچوب خدمات گوگل', 84 * MB, 12 * MB, true, false, 1200),
    app('com.miui.securitycenter', 'مرکز امنیت', 66 * MB, 18 * MB, true, false, 1200),
    app('com.android.phone', 'تلفن', 18 * MB, 2 * MB, true, false, 1200),
    app('com.android.incallui', 'نمایش تماس', 9 * MB, 1 * MB, true, false, 1200),
    app('com.miui.analytics', 'آنالیتیکس سیستم', 28 * MB, 9 * MB, true, false, 1200),
    app('com.xiaomi.finddevice', 'یافتن دستگاه', 34 * MB, 5 * MB, true, false, 1200)
  ];

  /* ---------- لیست Deblot (پکیج‌های شناخته‌شده اضافی) ---------- */
  var DEBLOAT = [
    { pkg: 'com.facebook.appmanager', label: 'Facebook App Manager', desc: 'دانلودکننده خودکار برنامه‌های فیس‌بوک در پس‌زمینه', risk: 'low', group: 'فیس‌بوک' },
    { pkg: 'com.facebook.services', label: 'Facebook Services', desc: 'سرویس‌های پس‌زمینه فیس‌بوک؛ بدون آن خود فیس‌بوک کار می‌کند', risk: 'low', group: 'فیس‌بوک' },
    { pkg: 'com.facebook.system', label: 'Facebook App Installer', desc: 'نصب خودکار فیس‌بوک؛ فقط حذف همین کافی است', risk: 'low', group: 'فیس‌بوک' },
    { pkg: 'com.miui.analytics', label: 'MIUI Analytics', desc: 'ارسال داده‌های آماری به سرورهای شیائومی', risk: 'low', group: 'شیائومی' },
    { pkg: 'com.miui.msa.global', label: 'MSA (تبلیغات)', desc: 'موتور تبلیغات MIUI؛ حذف آن تبلیغات را می‌کاهد', risk: 'mid', group: 'شیائومی' },
    { pkg: 'com.xiaomi.glgm', label: 'Games Service', desc: 'سرویس بازی‌های شیائومی در پس‌زمینه', risk: 'low', group: 'شیائومی' },
    { pkg: 'com.miui.cloudservice', label: 'MIUI Cloud', desc: 'سرویس ابری شیائومی؛ اگر استفاده نمی‌کنید غیرفعال کنید', risk: 'mid', group: 'شیائومی' },
    { pkg: 'com.samsung.android.aodservice', label: 'Always On Display', desc: 'نمایش دائمی ساعت؛ مصرف باتری دارد', risk: 'mid', group: 'سامسونگ' },
    { pkg: 'com.samsung.android.game.gamehome', label: 'Game Launcher', desc: 'لانچر بازی سامسونگ', risk: 'low', group: 'سامسونگ' },
    { pkg: 'com.microsoft.skydrive', label: 'OneDrive', desc: 'همگام‌سازی ابر مایکروسافت در پس‌زمینه', risk: 'low', group: 'مایکروسافت' },
    { pkg: 'com.microsoft.appmanager', label: 'Microsoft App Manager', desc: 'مدیر برنامه مایکروسافت؛ موردنیاز نیست', risk: 'low', group: 'مایکروسافت' },
    { pkg: 'com.google.android.apps.tachyon', label: 'Google Duo', desc: 'اپ تماس تصویری گوگل؛ اکثراً بلااستفاده', risk: 'low', group: 'گوگل' },
    { pkg: 'com.google.android.apps.wellbeing', label: 'Digital Wellbeing', desc: 'سلامت دیجیتال؛ اگر استفاده نمی‌کنید می‌توان غیرفعال کرد', risk: 'mid', group: 'گوگل' },
    { pkg: 'com.google.android.googlequicksearchbox', label: 'Google Search Widget', desc: 'ویجت و نوار جستجوی گوگل', risk: 'high', group: 'گوگل' },
    { pkg: 'com.duokan.phone.remotecontroller', label: 'کنترل از راه دور', desc: 'اپ ریموت Mi؛ اگر IR بلستر استفاده نمی‌کنید حذف شود', risk: 'low', group: 'شیائومی' },
    { pkg: 'com.miui.player', label: 'پخش‌کننده MIUI', desc: 'پخش‌کننده موسیقی پیش‌فرض', risk: 'mid', group: 'شیائومی' }
  ];

  /* ---------- داده اسکن پاکسازی ---------- */
  var junkItems = [
    { key: 'cache', path: 'کش برنامه‌ها (تلگرام)', sizeBytes: 210 * MB, groupKey: '' },
    { key: 'cache', path: 'کش برنامه‌ها (اینستاگرام)', sizeBytes: 340 * MB, groupKey: '' },
    { key: 'cache', path: 'کش برنامه‌ها (یوتیوب)', sizeBytes: 280 * MB, groupKey: '' },
    { key: 'cache', path: 'کش برنامه‌ها (کروم)', sizeBytes: 120 * MB, groupKey: '' },
    { key: 'apk', path: '/storage/emulated/0/Download/telegram_old_9.2.1.apk', sizeBytes: 62 * MB, groupKey: '' },
    { key: 'apk', path: '/storage/emulated/0/Download/snapp_v7.4.2.apk', sizeBytes: 88 * MB, groupKey: '' },
    { key: 'apk', path: '/storage/emulated/0/Download/AppBackup_2023.apk', sizeBytes: 41 * MB, groupKey: '' },
    { key: 'large', path: '/storage/emulated/0/Movies/VID_20241203_143022.mp4', sizeBytes: 880 * MB, groupKey: '' },
    { key: 'large', path: '/storage/emulated/0/DCIM/Camera/IMG_20250821_190455.mp4', sizeBytes: 410 * MB, groupKey: '' },
    { key: 'large', path: '/storage/emulated/0/Download/ubuntu-24.04-desktop-amd64.iso', sizeBytes: 5.2 * GB, groupKey: '' },
    { key: 'large', path: '/storage/emulated/0/Recordings/screen_2025-06-11-22-14-08.mp4', sizeBytes: 235 * MB, groupKey: '' },
    { key: 'dup', path: '/storage/emulated/0/DCIM/Camera/IMG_20250101_101010 (کپی).jpg', sizeBytes: 4.2 * MB, groupKey: 'گروه ۱' },
    { key: 'dup', path: '/storage/emulated/0/Pictures/Saved/IMG_20250101_101010.jpg', sizeBytes: 4.2 * MB, groupKey: 'گروه ۱' },
    { key: 'dup', path: '/storage/emulated/0/Download/document_scan.pdf', sizeBytes: 1.9 * MB, groupKey: 'گروه ۲' },
    { key: 'dup', path: '/storage/emulated/0/Documents/document_scan.pdf', sizeBytes: 1.9 * MB, groupKey: 'گروه ۲' },
    { key: 'empty', path: '/storage/emulated/0/Pictures/Edited_Old', sizeBytes: 0, groupKey: '' },
    { key: 'empty', path: '/storage/emulated/0/Download/New Folder (2)', sizeBytes: 0, groupKey: '' },
    { key: 'empty', path: '/storage/emulated/0/Music/Unsorted', sizeBytes: 0, groupKey: '' },
    { key: 'temp', path: '/storage/emulated/0/DCIM/.thumbnails/cache_0001.thumb', sizeBytes: 156 * MB, groupKey: '' },
    { key: 'temp', path: '/storage/emulated/0/DCIM/.thumbnails/cache_0002.thumb', sizeBytes: 132 * MB, groupKey: '' },
    { key: 'temp', path: '/storage/emulated/0/Android/obb/.tmp_bak', sizeBytes: 74 * MB, groupKey: '' },
    { key: 'temp', path: '/storage/emulated/0/Download/日志.log', sizeBytes: 18 * MB, groupKey: '' }
  ];

  /* ---------- گزارش فعالیت ---------- */
  var activityLog = [
    { time: Date.now() - 3600000, text: 'پاکسازی خودکار کش انجام شد — ۳۱۲ مگابایت آزاد شد', type: 'clean' },
    { time: Date.now() - 14400000, text: '۶ برنامه پس‌زمینه متوقف شد', type: 'boost' },
    { time: Date.now() - 86400000, text: 'فایل APK قدیمی یافت شد: snapp_v7.4.2.apk', type: 'scan' },
    { time: Date.now() - 172800000, text: 'حالت گیمینگ برای PUBG MOBILE فعال شد', type: 'game' }
  ];

  function phaseStream(tag, phases, totalMs, done) {
    var i = 0;
    function next() {
      if (i >= phases.length) { done(); return; }
      var p = phases[i];
      window.Native._emit('stream', {
        __tag: tag, phase: p.key, detail: p.detail,
        foundBytes: p.foundBytes || 0, pct: Math.round(((i + 1) / phases.length) * 100)
      });
      i++;
      window.setTimeout(next, totalMs / phases.length + Math.random() * 120);
    }
    next();
  }

  var CATEGORIES_META = [
    { key: 'cache', title: 'کش برنامه‌ها' },
    { key: 'apk', title: 'فایل‌های نصب (APK)' },
    { key: 'large', title: 'فایل‌های حجیم' },
    { key: 'dup', title: 'فایل‌های تکراری' },
    { key: 'empty', title: 'پوشه‌های خالی' },
    { key: 'temp', title: 'فایل‌های موقت' }
  ];

  function thermalStatus() {
    var t = 33 + Math.sin(Date.now() / 60000) * 4 + Math.random() * 1.5;
    var key = 'none', text = 'طبیعی';
    if (t > 47) { key = 'severe'; text = 'شدید'; }
    else if (t > 43) { key = 'moderate'; text = 'متوسط'; }
    else if (t > 39) { key = 'light'; text = 'ملایم'; }
    return { temp: Math.round(t * 10) / 10, key: key, text: text };
  }

  var ZONE_NAMES = ['cpu-0-0', 'gpu', 'battery', 'modem', 'ddr', 'isp'];

  function ramp(avail) {
    state.ramAvail = avail;
  }

  var MockAPI = {
    handle: function (method, args) {
      var self = this;
      return new Promise(function (resolve, reject) {
        try { resolve(self._h(method, args || {})); }
        catch (e) { reject(new Error(String(e && e.message || e))); }
      });
    },

    _h: function (m, a) {
      switch (m) {
        /* ---------- هسته ---------- */
        case 'ping':
          return { ok: true, name: 'ManjarOS', version: '1.0.0', mock: true };

        case 'getDeviceInfo':
          return {
            manufacturer: 'Xiaomi', brand: 'Xiaomi', model: '23078PND5G',
            device: 'marble', board: 'marble', hardware: 'qcom',
            soc: 'Dimensity 7200 Ultra', abi: 'arm64-v8a',
            androidVersion: '14', apiLevel: 34,
            securityPatch: '2025-11-05',
            kernel: '5.10.157-manjar-os-v1',
            buildTags: 'release-keys',
            fingerprint: 'Xiaomi/marble/marble:14/UP1A.231005.007',
            screen: { width: 1080, height: 2400, densityDpi: 446, refreshRate: state.refreshRate },
            gpu: { renderer: 'Mali-G610 MC4', vendor: 'ARM' },
            locale: 'fa-IR',
            uptimeMs: Date.now() - state.bootTime
          };

        case 'getMemory': {
          var jitter = (Math.random() - 0.5) * 300 * MB;
          var avail = Math.max(1.2 * GB, Math.min(state.ramTotal - 1.5 * GB, state.ramAvail + jitter));
          state.ramAvail = avail;
          var used = state.ramTotal - avail;
          return {
            totalBytes: state.ramTotal, availBytes: Math.round(avail),
            usedPct: Math.round((used / state.ramTotal) * 100),
            low: avail < 1.5 * GB,
            cachedBytes: Math.round(2.4 * GB + Math.random() * 800 * MB),
            swapTotalBytes: 6 * GB, swapFreeBytes: Math.round(4.8 * GB + Math.random() * 500 * MB)
          };
        }

        case 'getStorage': {
          var used = state.storageTotal - state.storageFree;
          return {
            internal: { totalBytes: state.storageTotal, freeBytes: Math.round(state.storageFree), usedPct: Math.round((used / state.storageTotal) * 100) },
            volumes: [
              { label: 'حافظه داخلی', totalBytes: state.storageTotal, freeBytes: Math.round(state.storageFree) },
              { label: 'کارت SD', totalBytes: 128 * GB, freeBytes: Math.round(96.5 * GB) }
            ]
          };
        }

        case 'getCpu': {
          var cores = [];
          var total = 6 + Math.random() * 26;
          for (var i = 0; i < 8; i++) cores.push(Math.max(2, Math.round(total * (0.5 + Math.random()))));
          var freqs = [];
          for (var j = 0; j < 8; j++) freqs.push(j < 4 ? rint(1400, 2000) : rint(2400, 2790));
          return {
            count: 8, totalPct: Math.round(total),
            cores: cores, freqsMhz: freqs,
            minMhz: 1400, maxMhz: 2790,
            governor: 'schedutil'
          };
        }

        case 'getBattery': {
          var lvl = 72;
          return {
            levelPct: lvl, charging: false, plugged: 'none',
            statusText: 'در حال تخلیه', healthText: 'سالم',
            tempC: thermalStatus().temp,
            voltageV: 4.32, currentMA: -412 + rint(-40, 40),
            chargeCounterMAh: 4300, cycleCount: 214,
            technology: 'Li-Poly'
          };
        }

        case 'getThermal': {
          var t = thermalStatus();
          var zones = ZONE_NAMES.map(function (n) {
            return { type: n, tempC: Math.round((t.temp + rint(-6, 9)) * 10) / 10 };
          });
          return { statusKey: t.key, statusText: t.text, batteryTempC: t.temp, zones: zones };
        }

        case 'getDisplayModes':
          return {
            currentRate: state.refreshRate,
            modes: [
              { id: 1, width: 1080, height: 2400, rate: 60, isDefault: false },
              { id: 2, width: 1080, height: 2400, rate: 90, isDefault: false },
              { id: 3, width: 1080, height: 2400, rate: 120, isDefault: true }
            ]
          };

        case 'setRefreshRate':
          state.refreshRate = a.rate;
          return { ok: true, rate: a.rate };

        case 'setAnimationScale':
          if (!shizukuOn && !rootOn) return { ok: false, via: 'none', message: 'برای تغییر انیمیشن‌ها به Shizuku یا روت نیاز است' };
          return { ok: true, scale: a.scale, via: shizukuOn ? 'shizuku' : 'root' };

        /* ---------- برنامه‌ها ---------- */
        case 'listApps': {
          var type = a.type || 'all';
          var search = (a.search || '').trim().toLowerCase();
          var list = APPS.filter(function (x) {
            if (type === 'user' && x.isSystem) return false;
            if (type === 'system' && !x.isSystem) return false;
            if (search && x.label.toLowerCase().indexOf(search) < 0 && x.pkg.toLowerCase().indexOf(search) < 0) return false;
            return true;
          });
          if (a.sort === 'size') list.sort(function (x, y) { return y.sizeBytes - x.sizeBytes; });
          else list.sort(function (x, y) { return x.label.localeCompare(y.label, 'fa'); });
          var offset = a.offset || 0, limit = a.limit || 24;
          return {
            total: list.length, offset: offset,
            hasMore: offset + limit < list.length,
            apps: list.slice(offset, offset + limit)
          };
        }

        case 'getAppUsage': {
          if (!perms.usageAccess) return { ok: false, message: 'دسترسی استفاده نشده است', needPermission: 'usageAccess' };
          var items = [];
          APPS.filter(function (x) { return !x.isSystem; }).slice(0, 14).forEach(function (x, idx) {
            var totalMs = rint(1, 26) * 3600000;
            items.push({
              pkg: x.pkg, label: x.label,
              totalMs: totalMs,
              lastUsedTime: Date.now() - (idx * 0.7 + 0.2) * 86400000 - rint(0, 36000000),
              avgPerDayMs: Math.round(totalMs / (a.days || 7))
            });
          });
          items.push({ pkg: 'com.microsoft.office.word', label: 'Word', totalMs: rint(2, 8) * 3600000, lastUsedTime: Date.now() - 96 * 86400000, avgPerDayMs: rint(300000, 900000) });
          items.push({ pkg: 'com.pushbullet.android', label: 'Pushbullet', totalMs: rint(1, 3) * 3600000, lastUsedTime: Date.now() - 148 * 86400000, avgPerDayMs: rint(120000, 400000) });
          return { days: a.days || 7, items: items };
        }

        case 'getRunningApps': {
          var imps = [[100, 'فعال'], [300, 'سرویس'], [400, 'پس‌زمینه (کش)']];
          var apps = APPS.filter(function (x) { return !x.isSystem; }).slice(0, rint(5, 8)).map(function (x, i) {
            var imp = imps[i === 0 ? 0 : rint(1, 2)];
            return { pkg: x.pkg, label: x.label, importance: imp[0], importanceText: imp[1] };
          });
          return { apps: apps };
        }

        case 'runApp': return { ok: true };
        case 'openAppInfo': return { ok: true };
        case 'uninstallApp': return { ok: true, via: (a.useShizuku && shizukuOn) ? 'shizuku' : 'system' };
        case 'forceStop':
          if (!shizukuOn && !rootOn) return { ok: false, via: 'none', message: 'توقف اجباری به Shizuku یا روت نیاز دارد' };
          return { ok: true, via: shizukuOn ? 'shizuku' : 'root' };
        case 'killBackground':
          return { killed: (a.pkgs || []).length, failed: 0 };
        case 'disableApp':
          if (!shizukuOn && !rootOn) return { ok: false, via: 'none', message: 'غیرفعال‌سازی به Shizuku یا روت نیاز دارد' };
          return { ok: true, via: shizukuOn ? 'shizuku' : 'root' };
        case 'enableApp':
          if (!shizukuOn && !rootOn) return { ok: false, via: 'none', message: 'فعال‌سازی مجدد به Shizuku یا روت نیاز دارد' };
          return { ok: true, via: shizukuOn ? 'shizuku' : 'root' };
        case 'debloatList': return { items: DEBLOAT };

        case 'performBoost': {
          var freed = Math.round((320 + Math.random() * 480) * MB);
          var killed = rint(4, 9);
          ramp(Math.min(state.ramTotal - 2 * GB, state.ramAvail + freed));
          activityLog.unshift({ time: Date.now(), text: 'بهینه‌سازی انجام شد — ' + Math.round(freed / MB) + ' مگابایت آزاد شد', type: 'boost' });
          return {
            ok: true,
            before: { availBytes: state.ramAvail - freed, usedPct: Math.round(((state.ramTotal - (state.ramAvail - freed)) / state.ramTotal) * 100) },
            after: { availBytes: state.ramAvail, usedPct: Math.round(((state.ramTotal - state.ramAvail) / state.ramTotal) * 100) },
            freedBytes: freed, killed: killed,
            notes: ['برنامه‌های کش‌شده پس‌زمینه متوقف شدند', 'حافظه رم بازسازی شد']
          };
        }

        case 'getGamingApps': {
          var games = APPS.filter(function (x) { return x.isGame; }).map(function (x) {
            return { pkg: x.pkg, label: x.label, iconDataUrl: null, playedMs: rint(4, 60) * 3600000 };
          });
          return { games: games };
        }

        case 'setGamingMode': {
          state.gamingOn = !!a.on;
          var applied = [], errors = [];
          var o = a.options || {};
          if (state.gamingOn) {
            applied.push('پروفایل بازی فعال شد');
            if (o.keepAwake) applied.push('روشن ماندن صفحه');
            if (o.killBg) { applied.push('متوقف‌سازی پس‌زمینه'); }
            if (o.dnd) {
              if (perms.dndAccess) applied.push('مزاحم نشو');
              else errors.push('دسترسی «مزاحم نشو» داده نشده است');
            }
            if (o.brightnessBoost) {
              if (perms.writeSettings) applied.push('افزایش روشنایی');
              else errors.push('دسترسی تغییر تنظیمات داده نشده است');
            }
          } else {
            applied.push('حالت بازی خاموش شد');
          }
          if (state.gamingOn) activityLog.unshift({ time: Date.now(), text: 'حالت گیمینگ فعال شد', type: 'game' });
          return { ok: true, active: state.gamingOn, applied: applied, errors: errors };
        }

        /* ---------- پاکسازی ---------- */
        case 'scanJunk': {
          var self2 = this;
          phaseStream('scanJunk', [
            { key: 'cache', detail: 'بررسی کش برنامه‌ها', foundBytes: 750 * MB },
            { key: 'apk', detail: 'جستجوی فایل‌های نصب قدیمی', foundBytes: 191 * MB },
            { key: 'large', detail: 'اسکن فایل‌های حجیم', foundBytes: 6.7 * GB },
            { key: 'dup', detail: 'شناسایی فایل‌های تکراری', foundBytes: 12.2 * MB },
            { key: 'empty', detail: 'بررسی پوشه‌های خالی', foundBytes: 0 },
            { key: 'temp', detail: 'فایل‌های موقت و لاگ', foundBytes: 380 * MB }
          ], 4200, function () {
            var total = junkItems.reduce(function (s, x) { return s + x.sizeBytes; }, 0);
            lsSet('mj_lastClean', String(Date.now()));
            self2._lastScanTotal = total;
            activityLog.unshift({ time: Date.now(), text: 'اسکن پاکسازی انجام شد — ' + Math.round(total / MB) + ' مگابایت یافت شد', type: 'scan' });
            window.Native._emit('stream', { __tag: 'scanJunk', phase: 'done', detail: '', foundBytes: total, pct: 100 });
          });
          /* نتیجه نهایی کمی بعد برمی‌گردد */
          var self3 = this;
          return new Promise(function (resolve) {
            window.setTimeout(function () {
              var cats = CATEGORIES_META.map(function (cm) {
                var items = junkItems.filter(function (x) { return x.key === cm.key; });
                return { key: cm.key, title: cm.title, items: items.slice(), totalBytes: items.reduce(function (s, x) { return s + x.sizeBytes; }, 0) };
              }).filter(function (c) { return c.items.length > 0; });
              resolve({
                ok: true,
                categories: cats,
                totalBytes: cats.reduce(function (s, c) { return s + c.totalBytes; }, 0)
              });
            }, 4600);
          });
        }

        case 'deletePaths': {
          var deleted = 0, freed = 0, failed = 0;
          (a.paths || []).forEach(function (p) {
            var idx = junkItems.findIndex(function (x) { return x.path === p; });
            if (idx >= 0) {
              freed += junkItems[idx].sizeBytes;
              junkItems.splice(idx, 1);
              deleted++;
            } else { deleted++; } /* فایل‌های واقعی هم ممکن است در لیست اسکن قبلی نباشند */
          });
          state.storageFree += freed;
          activityLog.unshift({ time: Date.now(), text: Math.round(freed / MB) + ' مگابایت پاکسازی شد', type: 'clean' });
          return { ok: true, deleted: deleted, failed: failed, freedBytes: freed };
        }

        case 'clearAppCache': {
          var scope = 'own';
          var freed;
          if (a.all && shizukuOn) {
            scope = 'all';
            freed = Math.round((600 + Math.random() * 500) * MB);
          } else {
            freed = Math.round((80 + Math.random() * 120) * MB);
          }
          activityLog.unshift({ time: Date.now(), text: 'پاکسازی کش — ' + Math.round(freed / MB) + ' مگابایت آزاد شد', type: 'clean' });
          return { ok: true, freedBytes: freed, scope: scope };
        }

        case 'setAutoClean':
          lsSet('mj_autoclean_on', a.enabled ? '1' : '0');
          lsSet('mj_autoclean_min', String(a.intervalMin || 15));
          return { ok: true, enabled: !!a.enabled, intervalMin: a.intervalMin || 15 };

        case 'getAutoClean':
          return {
            enabled: lsGet('mj_autoclean_on', '0') === '1',
            intervalMin: parseInt(lsGet('mj_autoclean_min', '15'), 10),
            lastRunTime: parseInt(lsGet('mj_lastClean', '0'), 10) || 0,
            lastFreedBytes: 312 * MB
          };

        /* ---------- شبکه ---------- */
        case 'pingTest': {
          var samples = [];
          for (var i2 = 0; i2 < 4; i2++) samples.push(rint(14, 46));
          var avg = Math.round(samples.reduce(function (s, x) { return s + x; }, 0) / samples.length);
          return { ok: true, host: a.host || '8.8.8.8', samples: samples, avgMs: avg, lossPct: 0 };
        }

        case 'dnsTest': {
          var servers = ['8.8.8.8', '1.1.1.1', '40.90.64.1', '178.22.122.100'];
          var results = servers.map(function (s) { return { server: s, ms: rint(8, 65) }; });
          results.sort(function (x, y) { return x.ms - y.ms; });
          return { ok: true, results: results, bestMs: results[0].ms };
        }

        case 'speedTest':
          return { ok: true, mbps: Math.round(12 + Math.random() * 26), ms: rint(3000, 9000) };

        case 'wifiInfo':
          return {
            ok: true, ssid: 'Home_WiFi', rssi: -52, bars: 4,
            linkSpeedMbps: 866, freqMHz: 5180, ip: '192.168.1.34', netType: 'Wi-Fi'
          };

        /* ---------- Shizuku / Root ---------- */
        case 'shizukuStatus':
          return { ok: true, installed: shizukuOn, running: shizukuOn, granted: shizukuOn, version: shizukuOn ? 13 : 0 };
        case 'shizukuRequest':
          shizukuOn = true; lsSet('mj_p_shizuku', '1');
          window.Native._emit('permResult', { kind: 'shizuku', granted: true });
          return { ok: true, granted: true };
        case 'shizukuExec':
          if (!shizukuOn) return { code: -1, stdout: '', stderr: 'Shizuku در دسترس نیست' };
          return { code: 0, stdout: 'دستور «' + (a.cmd || '') + '» با موفقیت اجرا شد', stderr: '' };
        case 'rootStatus': return { ok: true, rooted: rootOn };
        case 'rootExec':
          if (!rootOn) return { code: -1, stdout: '', stderr: 'دسترسی روت در دسترس نیست' };
          return { code: 0, stdout: 'اجرا شد', stderr: '' };

        /* ---------- دسترسی‌ها ---------- */
        case 'getPermissions': return { ok: true, permissions: Object.assign({}, perms) };
        case 'openPermission': {
          var kind = a.kind;
          /* در پیش‌نمایش بعد از کمی تأخیر دسترسی شبیه‌سازی می‌شود */
          if (kind === 'shizuku') {
            window.setTimeout(function () {
              shizukuOn = true; lsSet('mj_p_shizuku', '1');
              window.Native._emit('permResult', { kind: 'shizuku', granted: true });
            }, 900);
            return { ok: true, kind: kind };
          }
          window.setTimeout(function () {
            if (perms.hasOwnProperty(kind)) {
              perms[kind] = true;
              lsSet('mj_p_' + kind, '1');
              window.Native._emit('permResult', { kind: kind, granted: true });
            }
          }, 900);
          return { ok: true, kind: kind };
        }
        case 'requestRuntimePerm':
          window.setTimeout(function () {
            var kind = a.kind === 'storage' ? 'manageStorage' : (a.kind === 'notifications' ? 'notifications' : a.kind);
            if (perms.hasOwnProperty(kind)) {
              perms[kind] = true; lsSet('mj_p_' + kind, '1');
              window.Native._emit('permResult', { kind: kind, granted: true });
            }
          }, 700);
          return { ok: true, requested: true };

        /* ---------- اورلی FPS ---------- */
        case 'overlayStart':
          if (!perms.overlay) return { ok: false, message: 'دسترسی «نمایش روی برنامه‌های دیگر» داده نشده است', needPermission: 'overlay' };
          state.mockOverlayOn = true;
          return { ok: true, running: true };
        case 'overlayStop':
          state.mockOverlayOn = false;
          return { ok: true, running: false };
        case 'getOverlayState': return { ok: true, running: !!state.mockOverlayOn };

        /* ---------- متفرقه ---------- */
        case 'vibrate': return { ok: true };
        case 'toast': return { ok: true };
        case 'shareText': return { ok: true };
        case 'openUrl': return { ok: true };

        case 'getActivityLog':
          return { ok: true, items: activityLog.slice(0, 12) };

        default:
          throw new Error('متد ناشناخته در Mock: ' + m);
      }
    }
  };

  /* شمارنده FPS شبیه‌سازی‌شده */
  window.setInterval(function () {
    var fps = rint(58, 60);
    window.Native._emit('fps', { fps: fps, frameMs: Math.round((1000 / fps) * 10) / 10 });
  }, 1000);

  window.MockAPI = MockAPI;
})();
