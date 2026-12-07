/* ============================================================
 * ManjarOS — Native Bridge (قرارداد بین UI و هسته اندروید)
 * - داخل APK: از پل بومی Java استفاده می‌کند (addJavascriptInterface)
 * - خارج از APK (پیش‌نمایش دسکتاپ): به MockAPI وصل می‌شود
 * هیچ منطق UI اینجا نیست؛ فقط انتقال داده و مدیریت Promise/Event
 * ============================================================ */
(function () {
  'use strict';

  var seq = 0;
  var pending = Object.create(null);
  var listeners = Object.create(null);

  /* متدهایی که ممکن است طولانی شوند → تایم‌اوت بیشتر */
  var LONG_METHODS = {
    scanJunk: 240000,
    speedTest: 150000,
    getAppUsage: 60000,
    performBoost: 90000,
    listApps: 60000
  };
  var DEFAULT_TIMEOUT = 45000;

  function hasNative() {
    return typeof window.NativeBridge !== 'undefined' &&
      window.NativeBridge && typeof window.NativeBridge.call === 'function';
  }

  function finish(id, payload) {
    var p = pending[id];
    if (!p) return;
    clearTimeout(p.timer);
    delete pending[id];
    p.resolve(payload);
  }

  function fail(id, errMsg) {
    var p = pending[id];
    if (!p) return;
    clearTimeout(p.timer);
    delete pending[id];
    p.reject(new Error(String(errMsg)));
  }

  function call(method, args) {
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      var timeout = LONG_METHODS[method] || DEFAULT_TIMEOUT;
      pending[id] = { resolve: resolve, reject: reject, timer: null };
      pending[id].timer = setTimeout(function () { fail(id, 'timeout: ' + method); }, timeout);

      var argsJson = '';
      try { argsJson = JSON.stringify(args || {}); } catch (e) { argsJson = '{}'; }

      if (hasNative()) {
        try {
          window.NativeBridge.call(method, argsJson, String(id));
        } catch (err) {
          fail(id, String(err));
        }
      } else if (typeof window.MockAPI !== 'undefined') {
        window.setTimeout(function () {
          try {
            Promise.resolve(window.MockAPI.handle(method, args || {}))
              .then(function (res) { finish(id, res); },
                    function (err) { fail(id, String(err && err.message || err)); });
          } catch (err) { fail(id, String(err)); }
        }, 50 + Math.random() * 120);
      } else {
        fail(id, 'نه پل بومی موجود است و نه MockAPI');
      }
    });
  }

  function on(event, fn) {
    (listeners[event] = listeners[event] || []).push(fn);
    return function () { off(event, fn); };
  }

  function off(event, fn) {
    var arr = listeners[event];
    if (!arr) return;
    var i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }

  function emitEvent(event, data) {
    var arr = listeners[event] || [];
    arr.slice().forEach(function (fn) {
      try { fn(data); } catch (e) { /* خطای یک listener بقیه را نکشد */ }
    });
  }

  /* برای عملیات طولانی با گزارش پیشرفت:
   * Java رخداد "stream" با فیلد __tag = نام متد می‌فرستد */
  function stream(method, args, onProgress) {
    var stop = null;
    if (typeof onProgress === 'function') {
      stop = on('stream', function (ev) {
        if (ev && ev.__tag === method) onProgress(ev);
      });
    }
    return call(method, args).then(function (res) {
      if (stop) stop();
      return res;
    }, function (err) {
      if (stop) stop();
      throw err;
    });
  }

  window.Native = {
    call: call,
    stream: stream,
    on: on,
    off: off,
    isMock: function () { return !hasNative(); },

    /* ---------- نقاط ورود از سمت Java (داخلی) ---------- */
    _resolve: function (id, payload) {
      if (typeof payload === 'string') {
        try { payload = JSON.parse(payload); } catch (e) { payload = { raw: payload }; }
      }
      finish(id, payload);
    },
    _event: function (name, payload) {
      if (typeof payload === 'string') {
        try { payload = JSON.parse(payload); } catch (e) { payload = { raw: payload }; }
      }
      emitEvent(name, payload);
    },
    /* Mock هم از این استفاده می‌کند */
    _emit: emitEvent
  };
})();
