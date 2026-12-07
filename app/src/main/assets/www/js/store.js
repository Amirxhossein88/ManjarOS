/* ============================================================
 * ManjarOS — Store
 * احراز هویت محلی (بدون سرور) + تنظیمات برنامه
 * داده‌ها در localStorage خود WebView نگه‌داری می‌شود و واقعی است:
 * ثبت‌نام/ورود پس از بستن و بازکردن مجدد برنامه حفظ می‌شود.
 * ============================================================ */
(function () {
  'use strict';

  var LS = window.localStorage;

  function get(k, d) {
    try {
      var v = LS.getItem('mj_' + k);
      return v === null ? d : v;
    } catch (e) { return d; }
  }
  function set(k, v) {
    try { LS.setItem('mj_' + k, String(v)); } catch (e) {}
  }
  function getJSON(k, d) {
    try {
      var v = LS.getItem('mj_' + k);
      return v ? JSON.parse(v) : d;
    } catch (e) { return d; }
  }
  function setJSON(k, v) {
    try { LS.setItem('mj_' + k, JSON.stringify(v)); } catch (e) {}
  }

  /* هش رمز: crypto.subtle در WebView/file:// موجود است؛ در نبودش هش جایگزین */
  function hashText(text) {
    if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
      var data = new TextEncoder().encode('manjar$' + text);
      return window.crypto.subtle.digest('SHA-256', data).then(function (buf) {
        return bufToHex(buf);
      }).catch(function () {
        return Promise.resolve(fallbackHash(text));
      });
    }
    return Promise.resolve(fallbackHash(text));
  }
  function bufToHex(buf) {
    var arr = new Uint8Array(buf), out = '';
    for (var i = 0; i < arr.length; i++) out += ('0' + arr[i].toString(16)).slice(-2);
    return out;
  }
  function fallbackHash(text) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    var s = 'manjar$' + text;
    for (var i = 0; i < s.length; i++) {
      h1 = ((h1 ^ s.charCodeAt(i)) * 16777619) >>> 0;
      h2 = ((h2 + s.charCodeAt(i) * (i + 7)) * 2654435761) >>> 0;
    }
    return 'fb' + h1.toString(16) + h2.toString(16);
  }

  var Store = {
    /* ---------- تنظیمات عمومی ---------- */
    getPref: function (k, d) { return get(k, d); },
    setPref: function (k, v) { set(k, v); },
    getJSON: getJSON,
    setJSON: setJSON,

    /* ---------- احراز هویت ---------- */
    register: function (name, username, password) {
      var users = getJSON('users', []);
      username = String(username || '').trim().toLowerCase();
      if (!username) return Promise.reject(new Error('نام کاربری را وارد کنید'));
      if ((password || '').length < 4) return Promise.reject(new Error('رمز عبور باید حداقل ۴ کاراکتر باشد'));
      for (var i = 0; i < users.length; i++) {
        if (users[i].username === username) return Promise.reject(new Error('این نام کاربری قبلاً ثبت شده است'));
      }
      return hashText(password).then(function (h) {
        users.push({
          username: username,
          name: String(name || '').trim() || username,
          hash: h,
          createdAt: Date.now()
        });
        setJSON('users', users);
        return { ok: true, username: username };
      });
    },

    login: function (username, password) {
      var users = getJSON('users', []);
      username = String(username || '').trim().toLowerCase();
      var found = null;
      for (var i = 0; i < users.length; i++) {
        if (users[i].username === username) { found = users[i]; break; }
      }
      if (!found) return Promise.reject(new Error('کاربری با این نام یافت نشد'));
      return hashText(password).then(function (h) {
        if (h !== found.hash) return Promise.reject(new Error('رمز عبور اشتباه است'));
        return { ok: true, username: found.username, name: found.name };
      });
    },

    setSession: function (username, name, guest) {
      setJSON('session', { username: username || '', name: name || '', guest: !!guest, at: Date.now() });
    },
    session: function () { return getJSON('session', null); },
    logout: function () { try { LS.removeItem('mj_session'); } catch (e) {} },
    isGuest: function () {
      var s = Store.session();
      return !!(s && s.guest);
    },

    markOnboarded: function () { set('onboarded', '1'); },
    isOnboarded: function () { return get('onboarded', '0') === '1'; },

    /* ---------- گزارش فعالیت (واقعی: از اکشن‌های کاربر پر می‌شود) ---------- */
    pushActivity: function (text, type) {
      var items = getJSON('activity', []);
      items.unshift({ time: Date.now(), text: text, type: type || 'info' });
      if (items.length > 40) items.length = 40;
      setJSON('activity', items);
    },
    getActivity: function () { return getJSON('activity', []); }
  };

  window.Store = Store;
})();
