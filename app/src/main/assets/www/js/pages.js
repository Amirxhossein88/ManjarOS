/* ============================================================
 * ManjarOS — pages.js
 * تعریف همه صفحه‌ها؛ هر صفحه: render(host, params)
 * منابع زمان‌دار با UI.every / UI.later / UI.listen ساخته می‌شوند
 * تا هنگام خروج از صفحه خودکار پاک شوند.
 * ============================================================ */
(function () {
  'use strict';

  var P = {};

  /* ============================================================
   * ابزارهای مشترک صفحه‌ها
   * ============================================================ */
  var COLORS = {
    accent: '#FF6A2B',
    ok: '#3ADFA0',
    warn: '#FFB020',
    danger: '#FF5252',
    info: '#4DA3FF',
    violet: '#9B7BFF'
  };

  function sec(text) {
    return UI.el('div', 'sec', UI.esc(text));
  }

  function cardHeader(iconName, title, sub, iconCls) {
    var h = UI.el('div', 'card-h');
    h.appendChild(UI.el('div', 'card-ic ' + (iconCls || ''), UI.iconSvg(iconName, 19)));
    var m = UI.el('div', 'grow');
    m.appendChild(UI.el('div', 'card-title', UI.esc(title)));
    if (sub) m.appendChild(UI.el('div', 'card-sub', UI.esc(sub)));
    h.appendChild(m);
    return h;
  }

  function kvRow(label, valueHtml, isFa) {
    var r = UI.el('div', 'kv');
    r.appendChild(UI.el('span', 'kv-k', UI.esc(label)));
    var v = UI.el('span', 'kv-v' + (isFa ? ' fa' : ''));
    v.innerHTML = valueHtml;
    r.appendChild(v);
    return r;
  }

  function tempColor(key) {
    return { none: COLORS.ok, light: COLORS.warn, moderate: COLORS.warn, severe: COLORS.danger, critical: COLORS.danger }[key] || COLORS.ok;
  }

  /* واحد نمایش حجم — تا هیچ‌وقت «۰ مگابایت» ساختگی نمایش داده نشود */
  function bytesUnit(b) {
    b = Number(b) || 0;
    if (b >= 1048576) return { v: Math.round(b / 1048576), u: 'مگابایت' };
    if (b >= 1024) return { v: Math.round(b / 1024), u: 'کیلوبایت' };
    return { v: Math.round(b), u: 'بایت' };
  }

  function thermalTips(key) {
    switch (key) {
      case 'none': return ['وضعیت حرارتی گوشی عالی است.', 'برای حفظ همین وضعیت، شارژ هم‌زمان با اجرای بازی سنگین را محدود کنید.'];
      case 'light': return ['گوشی کمی گرم شده است؛ اجرای هم‌زمان چند برنامه سنگین را کم کنید.', 'روشنایی صفحه را یک پله کاهش دهید.'];
      case 'moderate': return ['از شارژ کردن هم‌زمان با استفاده سنگین خودداری کنید.', 'برنامه‌های پس‌زمینه را ببندید تا دما پایین بیاید.', 'اگر قاب ضخیم دارید، موقتاً بردارید.'];
      default: return ['استفاده سنگین را متوقف کنید و به گوشی استراحت بدهید.', 'دستگاه را از نور مستقیم آفتاب و سطوح گرم دور نگه دارید.', 'تا خنک شدن کامل، از بازی و دوربین استفاده نکنید.'];
    }
  }

  function zoneName(z) {
    var t = String(z || '').toLowerCase();
    if (t.indexOf('cpu') >= 0) return 'پردازنده';
    if (t.indexOf('gpu') >= 0) return 'گرافیک';
    if (t.indexOf('bat') >= 0) return 'باتری';
    if (t.indexOf('modem') >= 0) return 'مودم';
    if (t.indexOf('ddr') >= 0 || t.indexOf('mem') >= 0) return 'حافظه رم';
    if (t.indexOf('isp') >= 0) return 'پردازش تصویر';
    if (t.indexOf('lcd') >= 0 || t.indexOf('disp') >= 0) return 'نمایشگر';
    return z;
  }

  function renderTips(host, key) {
    UI.clear(host);
    var tips = thermalTips(key);
    for (var i = 0; i < tips.length; i++) {
      var r = UI.el('div', 'tip-row');
      r.innerHTML = UI.iconSvg('sparkle', 15);
      r.appendChild(document.createTextNode(tips[i]));
      host.appendChild(r);
    }
  }

  function renderZones(host, zones) {
    UI.clear(host);
    (zones || []).slice(0, 8).forEach(function (z) {
      var c = z.tempC > 44 ? 'danger' : z.tempC > 40 ? 'warn' : 'ok';
      host.appendChild(UI.chip(zoneName(z.type) + ': ' + UI.fa(Math.round(z.tempC)) + '°', c));
    });
  }

  /* فیلد فرم با پیام خطا */
  function field(opts) {
    var wrap = UI.el('div', 'field');
    wrap.appendChild(UI.el('label', 'field-label', UI.esc(opts.label)));
    var iw = UI.el('div', 'input-wrap');
    var input = document.createElement('input');
    input.className = 'input';
    input.type = opts.type || 'text';
    input.placeholder = opts.placeholder || '';
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('spellcheck', 'false');
    iw.appendChild(input);
    if (opts.eye) {
      var eye = UI.el('button', 'eye');
      eye.type = 'button';
      eye.innerHTML = UI.iconSvg('eyeOff', 19);
      eye.addEventListener('click', function () {
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        eye.innerHTML = UI.iconSvg(show ? 'eye' : 'eyeOff', 19);
      });
      iw.appendChild(eye);
    }
    var err = UI.el('div', 'field-err');
    wrap.appendChild(iw);
    wrap.appendChild(err);
    input.addEventListener('input', function () { wrap.classList.remove('err'); });
    return {
      el: wrap, input: input,
      setErr: function (m) { err.textContent = m; wrap.classList.add('err'); }
    };
  }

  function pwScore(p) {
    var s = 0;
    if (p.length >= 4) s++;
    if (p.length >= 8) s++;
    if (p.length >= 8 && /[0-9]/.test(p) && /[a-zA-Z\u0600-\u06FF]/.test(p)) s++;
    if (p.length >= 12 && /[^a-zA-Z0-9\u0600-\u06FF]/.test(p)) s++;
    return s;
  }

  /* ============================================================
   * SPLASH
   * ============================================================ */
  P.splash = {
    title: '', full: true,
    render: function (host) {
      var sc = UI.scope();
      var box = UI.el('div', 'splash');
      box.innerHTML =
        '<img class="splash-logo" src="img/logo.png" alt="ManjarOS"/>' +
        '<div class="splash-name">ManjarOS</div>' +
        '<div class="splash-tag">بهینه‌ساز واقعی گوشی شما</div>' +
        '<div class="splash-bar"><i></i></div>';
      host.appendChild(box);
      UI.later(function () {
        if (!sc.alive) return;
        if (typeof UI.authGate === 'function') UI.authGate();
      }, 1200);
    }
  };

  /* ============================================================
   * ورود
   * ============================================================ */
  P.login = {
    title: 'ورود', full: true,
    render: function (host) {
      var sc = UI.scope();
      var box = UI.el('div', 'auth');
      box.innerHTML =
        '<img class="auth-logo" src="img/logo.png" alt="ManjarOS"/>' +
        '<div class="auth-title">به ManjarOS خوش آمدید</div>' +
        '<div class="auth-desc">نظارت زنده، پاکسازی هوشمند و کنترل کامل منابع گوشی — همه در یک برنامه</div>';

      var card = UI.el('div', 'auth-card');
      var fUser = field({ label: 'نام کاربری', placeholder: 'مثلاً amir' });
      var fPass = field({ label: 'رمز عبور', type: 'password', eye: true, placeholder: '••••••••' });
      var btn = UI.el('button', 'btn btn-primary btn-block', '<span>ورود</span>');
      btn.type = 'button';
      card.appendChild(fUser.el);
      card.appendChild(fPass.el);
      card.appendChild(btn);

      var foot = UI.el('div', 'auth-foot');
      foot.appendChild(document.createTextNode('حساب ندارید؟ '));
      var reg = UI.el('button', 'link-accent', 'ثبت‌نام');
      reg.type = 'button';
      foot.appendChild(reg);

      var guest = UI.el('button', 'btn btn-ghost btn-block mt12', '<span>ورود به‌عنوان مهمان</span>');
      guest.type = 'button';

      box.appendChild(card);
      box.appendChild(foot);
      box.appendChild(guest);
      host.appendChild(box);

      function busy(b) {
        btn.disabled = b;
        btn.innerHTML = b ? '<span class="mini-spin"></span><span>در حال ورود…</span>' : '<span>ورود</span>';
        guest.disabled = b; reg.disabled = b;
      }

      function doLogin() {
        var u = fUser.input.value.trim();
        var p = fPass.input.value;
        var ok = true;
        if (!u) { fUser.setErr('نام کاربری را وارد کنید'); ok = false; }
        else if (u.length < 3) { fUser.setErr('نام کاربری باید حداقل ۳ نویسه باشد'); ok = false; }
        if (!p) { fPass.setErr('رمز عبور را وارد کنید'); ok = false; }
        else if (p.length < 4) { fPass.setErr('رمز عبور باید حداقل ۴ نویسه باشد'); ok = false; }
        if (!ok) return;
        busy(true);
        Store.login(u, p).then(function (res) {
          if (!sc.alive) return;
          Store.setSession(res.username, res.name, false);
          UI.haptic(14);
          UI.authGate();
        }).catch(function (err) {
          if (!sc.alive) return;
          busy(false);
          fPass.setErr(err && err.message ? err.message : 'ورود ناموفق بود');
        });
      }

      btn.addEventListener('click', doLogin);
      fPass.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
      reg.addEventListener('click', function () { UI.navigate('register'); });
      guest.addEventListener('click', function () {
        Store.setSession('', 'مهمان', true);
        UI.toast('به‌عنوان مهمان وارد شدید', 'info');
        UI.haptic(10);
        UI.authGate();
      });
    }
  };

  /* ============================================================
   * ثبت‌نام
   * ============================================================ */
  P.register = {
    title: 'ثبت‌نام', full: true,
    render: function (host) {
      var sc = UI.scope();
      var box = UI.el('div', 'auth');
      box.innerHTML =
        '<img class="auth-logo" src="img/logo.png" alt="ManjarOS"/>' +
        '<div class="auth-title">ساخت حساب جدید</div>' +
        '<div class="auth-desc">اطلاعات فقط روی همین دستگاه ذخیره می‌شود و هیچ‌جا ارسال نمی‌شود</div>';

      var card = UI.el('div', 'auth-card');
      var fName = field({ label: 'نام نمایشی', placeholder: 'مثلاً امیرحسین' });
      var fUser = field({ label: 'نام کاربری', placeholder: 'با حروف لاتین، مثلاً amir' });
      var fPass = field({ label: 'رمز عبور', type: 'password', eye: true, placeholder: 'حداقل ۴ نویسه' });
      var fPass2 = field({ label: 'تکرار رمز عبور', type: 'password', eye: true, placeholder: 'دوباره وارد کنید' });

      var meterWrap = UI.el('div');
      meterWrap.style.display = 'none';
      meterWrap.appendChild(UI.el('div', 'pw-meter', '<i></i>'));
      meterWrap.appendChild(UI.el('div', 'pw-lab', 'قدرت رمز: —'));
      var meterBar = meterWrap.querySelector('.pw-meter i');
      var meterLab = meterWrap.querySelector('.pw-lab');
      fPass.el.appendChild(meterWrap);

      var btn = UI.el('button', 'btn btn-primary btn-block mt8', '<span>ساخت حساب</span>');
      btn.type = 'button';
      card.appendChild(fName.el);
      card.appendChild(fUser.el);
      card.appendChild(fPass.el);
      card.appendChild(fPass2.el);
      card.appendChild(btn);

      var foot = UI.el('div', 'auth-foot');
      foot.appendChild(document.createTextNode('حساب دارید؟ '));
      var back = UI.el('button', 'link-accent', 'ورود');
      back.type = 'button';
      foot.appendChild(back);

      box.appendChild(card);
      box.appendChild(foot);
      host.appendChild(box);

      var PW_META = [
        { t: 'خیلی ضعیف', c: COLORS.danger },
        { t: 'ضعیف', c: COLORS.danger },
        { t: 'متوسط', c: COLORS.warn },
        { t: 'خوب', c: COLORS.info },
        { t: 'قوی', c: COLORS.ok }
      ];

      fPass.input.addEventListener('input', function () {
        var v = fPass.input.value;
        if (!v) { meterWrap.style.display = 'none'; return; }
        meterWrap.style.display = 'block';
        var s = pwScore(v);
        meterBar.style.width = (Math.max(8, s * 25)) + '%';
        meterBar.style.background = PW_META[s].c;
        meterLab.textContent = 'قدرت رمز: ' + PW_META[s].t;
        meterLab.style.color = PW_META[s].c;
      });

      function doRegister() {
        var n = fName.input.value.trim();
        var u = fUser.input.value.trim();
        var p = fPass.input.value;
        var p2 = fPass2.input.value;
        var ok = true;
        if (!n) { fName.setErr('نام نمایشی را وارد کنید'); ok = false; }
        if (!u) { fUser.setErr('نام کاربری را وارد کنید'); ok = false; }
        else if (!/^[a-zA-Z0-9._-]{3,24}$/.test(u)) { fUser.setErr('فقط حروف لاتین، عدد و نقطه/خط تیره؛ حداقل ۳ نویسه'); ok = false; }
        if (!p) { fPass.setErr('رمز عبور را وارد کنید'); ok = false; }
        else if (p.length < 4) { fPass.setErr('رمز عبور باید حداقل ۴ نویسه باشد'); ok = false; }
        if (p2 !== p) { fPass2.setErr('تکرار رمز با رمز عبور یکسان نیست'); ok = false; }
        if (!ok) return;
        btn.disabled = true;
        btn.innerHTML = '<span class="mini-spin"></span><span>در حال ساخت…</span>';
        Store.register(n, u, p).then(function () {
          if (!sc.alive) return;
          return Store.login(u, p).then(function (res) {
            if (!sc.alive) return;
            Store.setSession(res.username, res.name, false);
            UI.toast('حساب شما ساخته شد؛ خوش آمدید!', 'ok');
            UI.haptic(16);
            UI.authGate();
          });
        }).catch(function (err) {
          if (!sc.alive) return;
          btn.disabled = false;
          btn.innerHTML = '<span>ساخت حساب</span>';
          var m = err && err.message ? err.message : 'ثبت‌نام ناموفق بود';
          if (m.indexOf('نام کاربری') >= 0) fUser.setErr(m);
          else fPass.setErr(m);
        });
      }

      btn.addEventListener('click', doRegister);
      fPass2.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') doRegister(); });
      back.addEventListener('click', function () { UI.navigate('login'); });
    }
  };

  /* ============================================================
   * Onboarding
   * ============================================================ */
  function onbArt1() {
    return '<svg viewBox="0 0 220 170" fill="none">' +
      '<defs><linearGradient id="mg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFB13D"/><stop offset=".5" stop-color="#FF6A2B"/><stop offset="1" stop-color="#FF3D3D"/></linearGradient></defs>' +
      '<rect x="72" y="10" width="76" height="150" rx="18" fill="rgba(255,106,43,.07)" stroke="url(#mg1)" stroke-width="2"/>' +
      '<rect x="84" y="28" width="52" height="40" rx="10" fill="rgba(255,106,43,.1)" stroke="rgba(255,106,43,.4)"/>' +
      '<polyline points="88,52 96,52 101,38 108,58 113,46 118,52 132,52" stroke="url(#mg1)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="84" y="76" width="52" height="10" rx="5" fill="rgba(77,163,255,.18)"/>' +
      '<rect x="84" y="76" width="34" height="10" rx="5" fill="#4DA3FF" opacity=".75"/>' +
      '<rect x="84" y="92" width="52" height="10" rx="5" fill="rgba(58,223,160,.16)"/>' +
      '<rect x="84" y="92" width="44" height="10" rx="5" fill="#3ADFA0" opacity=".7"/>' +
      '<rect x="84" y="108" width="52" height="10" rx="5" fill="rgba(155,123,255,.16)"/>' +
      '<rect x="84" y="108" width="26" height="10" rx="5" fill="#9B7BFF" opacity=".7"/>' +
      '<circle cx="110" cy="141" r="9" stroke="url(#mg1)" stroke-width="2"/>' +
      '<circle cx="34" cy="40" r="3.5" fill="#FFB13D" opacity=".85"/>' +
      '<circle cx="186" cy="60" r="4.5" fill="#FF3D3D" opacity=".7"/>' +
      '<circle cx="30" cy="112" r="2.5" fill="#4DA3FF" opacity=".8"/>' +
      '<path d="M158 26c6 4 9 10 9 17" stroke="#FF6A2B" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>' +
      '</svg>';
  }
  function onbArt2() {
    return '<svg viewBox="0 0 220 170" fill="none">' +
      '<defs><linearGradient id="mg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFB13D"/><stop offset=".5" stop-color="#FF6A2B"/><stop offset="1" stop-color="#FF3D3D"/></linearGradient></defs>' +
      '<rect x="36" y="52" width="58" height="72" rx="12" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.18)" stroke-width="1.6" transform="rotate(-8 36 52)"/>' +
      '<path d="M48 72h30M46 86h30M44 100h26" stroke="rgba(255,255,255,.25)" stroke-width="2" stroke-linecap="round" transform="rotate(-8 36 52)"/>' +
      '<rect x="128" y="42" width="56" height="70" rx="12" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.18)" stroke-width="1.6" transform="rotate(7 128 42)"/>' +
      '<path d="M140 62h30M142 76h28M144 90h22" stroke="rgba(255,255,255,.25)" stroke-width="2" stroke-linecap="round" transform="rotate(7 128 42)"/>' +
      '<path d="M96 96l34-52" stroke="url(#mg2)" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M92 92c-14 4-28 20-30 42 22 6 42 2 54-12 8-9 6-22-4-28l-8-5c-4-2-9-1-12 3z" fill="url(#mg2)" opacity=".92"/>' +
      '<path d="M60 30l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#FFB13D"/>' +
      '<path d="M170 118l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5z" fill="#FF6A2B"/>' +
      '<circle cx="186" cy="36" r="3" fill="#FF3D3D" opacity=".7"/>' +
      '</svg>';
  }
  function onbArt3() {
    return '<svg viewBox="0 0 220 170" fill="none">' +
      '<defs><linearGradient id="mg3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFB13D"/><stop offset=".5" stop-color="#FF6A2B"/><stop offset="1" stop-color="#FF3D3D"/></linearGradient></defs>' +
      '<path d="M74 52h72c20 0 34 16 35 37 .8 21-11 38-26 38-9 0-14-6-19-13l-4-6H88l-4 6c-5 7-10 13-19 13-15 0-26.8-17-26-38 .9-21 15-37 35-37z" stroke="url(#mg3)" stroke-width="2.4" fill="rgba(255,106,43,.06)"/>' +
      '<path d="M78 78v22M67 89h22" stroke="#FF6A2B" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="140" cy="80" r="3.4" fill="#FFB13D"/><circle cx="152" cy="94" r="3.4" fill="#FF3D3D"/>' +
      '<path d="M14 62h34M6 82h30M14 102h26" stroke="rgba(255,255,255,.22)" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M156 26l-9 16h11l-7 14" stroke="#FFB13D" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="196" cy="52" r="4" fill="#9B7BFF" opacity=".8"/>' +
      '<circle cx="40" cy="140" r="3" fill="#3ADFA0" opacity=".8"/>' +
      '</svg>';
  }

  P.onboarding = {
    title: '', full: true,
    render: function (host) {
      var sc = UI.scope();
      var slides = [
        { art: onbArt1(), t: 'مانیتورینگ زنده', d: 'پردازنده، رم، نرخ فریم و دمای گوشی را لحظه‌به‌لحظه ببینید و قبل از آنکه گوشی کند شود، خبردار شوید.' },
        { art: onbArt2(), t: 'پاکسازی هوشمند', d: 'کش‌ها، فایل‌های اضافی و برنامه‌های بلااستفاده را با یک اسکن عمیق پیدا کنید و با اطمینان و تأیید خودتان پاک کنید.' },
        { art: onbArt3(), t: 'حالت گیمینگ', d: 'با یک لمس حداکثر توان را برای بازی آزاد کنید؛ پس‌زمینه خاموش، اعلان‌ها بی‌صدا و صفحه همیشه روشن.' }
      ];
      var box = UI.el('div', 'onb');
      var top = UI.el('div', 'onb-top');
      var skip = UI.el('button', 'btn btn-ghost btn-xs', '<span>رد کردن</span>');
      skip.type = 'button';
      top.appendChild(skip);
      box.appendChild(top);

      var art = UI.el('div', 'onb-art');
      box.appendChild(art);

      var dots = UI.el('div', 'onb-dots');
      var dotEls = [];
      slides.forEach(function () {
        var d = UI.el('span', 'onb-dot');
        dots.appendChild(d);
        dotEls.push(d);
      });
      box.appendChild(dots);

      var next = UI.el('button', 'btn btn-primary btn-block', '<span>بعدی</span>');
      next.type = 'button';
      box.appendChild(next);
      host.appendChild(box);

      var idx = 0;
      function show(i) {
        idx = i;
        UI.clear(art);
        var s = slides[i];
        var sl = UI.el('div', 'onb-slide');
        sl.innerHTML = s.art;
        sl.appendChild(UI.el('div', 'onb-t', UI.esc(s.t)));
        sl.appendChild(UI.el('div', 'onb-d', UI.esc(s.d)));
        art.appendChild(sl);
        dotEls.forEach(function (d, j) { d.classList.toggle('on', j === i); });
        next.innerHTML = i < slides.length - 1 ? '<span>بعدی</span>' : '<span>شروع کنیم</span>';
      }
      show(0);

      function finish() {
        if (!sc.alive) return;
        Store.markOnboarded();
        UI.haptic(16);
        UI.navigate('home');
      }
      next.addEventListener('click', function () {
        if (idx < slides.length - 1) show(idx + 1);
        else finish();
      });
      skip.addEventListener('click', finish);
    }
  };

  /* ============================================================
   * خانه
   * ============================================================ */
  P.home = {
    title: 'خانه', nav: 'home',
    render: function (host) {
      var sc = UI.scope();
      var s = Store.session();
      var name = (s && s.name) ? s.name : 'کاربر';

      var greet = UI.el('div', 'greet');
      greet.innerHTML = '<div class="greet-hi">سلام، <span class="grad-text">' + UI.esc(name) + '</span></div>' +
        '<div class="greet-sub">در حال بررسی وضعیت گوشی…</div>';
      host.appendChild(greet);
      var subtitle = greet.querySelector('.greet-sub');

      /* --- کارت‌های آمار --- */
      var grid = UI.el('div', 'stats-grid');
      function statCard(iconName, label, ringColor) {
        var r = UI.ring({ size: 52, stroke: 5, color: ringColor, center: UI.iconSvg(iconName, 16) });
        var c = UI.el('div', 'stat');
        c.appendChild(r.el);
        var info = UI.el('div', 'stat-info');
        info.appendChild(UI.el('div', 'stat-name', UI.esc(label)));
        var val = UI.el('div', 'stat-val', '—');
        var sub = UI.el('div', 'stat-sub', '');
        info.appendChild(val);
        info.appendChild(sub);
        c.appendChild(info);
        grid.appendChild(c);
        return { ring: r, val: val, sub: sub };
      }
      var stRam = statCard('ram', 'حافظه رم', COLORS.accent);
      var stDisk = statCard('storage', 'حافظه داخلی', COLORS.info);
      var stBat = statCard('battery', 'باتری', COLORS.ok);
      var stTemp = statCard('flame', 'دما', COLORS.warn);
      host.appendChild(grid);

      /* --- بهینه‌سازی هوشمند --- */
      var boostCard = UI.el('div', 'card boost-wrap');
      var circle = UI.el('button', 'btn-circle');
      circle.type = 'button';
      function circleIdle() {
        circle.classList.remove('busy');
        circle.disabled = false;
        circle.innerHTML = UI.iconSvg('zap', 30) + '<span style="font-size:10.5px;font-weight:700;margin-top:3px">بهینه‌سازی</span>';
      }
      circleIdle();
      boostCard.appendChild(circle);
      boostCard.appendChild(UI.el('div', 'boost-lab', 'بهینه‌سازی هوشمند'));
      var boostSub = UI.el('div', 'boost-sub', 'آزادسازی حافظه رم و افزایش سرعت');
      boostCard.appendChild(boostSub);
      host.appendChild(boostCard);

      var boosting = false;
      var coolUntil = 0;

      function runBoost() {
        if (boosting) return;
        if (Date.now() < coolUntil) { UI.toast('برای تکرار بهینه‌سازی چند لحظه صبر کنید', 'info'); return; }
        boosting = true;
        circle.classList.add('busy');
        circle.disabled = true;
        circle.innerHTML = '<div class="boost-spin"></div>';
        boostSub.textContent = 'در حال بهینه‌سازی…';
        UI.haptic(14);

        /* اورلی مراحل */
        var STEPS = ['بررسی حافظه', 'متوقف‌سازی پس‌زمینه', 'بازسازی رم', 'تکمیل'];
        var ovl = UI.el('div', 'boost-ovl');
        var bc = UI.el('div', 'boost-card');
        bc.appendChild(UI.el('div', 'boost-lab', 'در حال بهینه‌سازی گوشی'));
        var stepsEl = UI.el('div', 'boost-steps');
        var stepEls = [];
        STEPS.forEach(function (t) {
          var r = UI.el('div', 'bstep');
          var d = UI.el('span', 'b-dot');
          r.appendChild(d);
          r.appendChild(UI.el('span', '', UI.esc(t)));
          stepsEl.appendChild(r);
          stepEls.push({ row: r, dot: d });
        });
        bc.appendChild(stepsEl);
        ovl.appendChild(bc);
        document.body.appendChild(ovl);
        requestAnimationFrame(function () { ovl.classList.add('show'); });

        function setStep(i, st) {
          var it = stepEls[i];
          it.row.classList.remove('doing', 'done');
          if (st) it.row.classList.add(st);
          it.dot.innerHTML = st === 'done' ? UI.iconSvg('check', 12) : (st === 'doing' ? '<i></i>' : '');
        }
        var si = 0;
        var stepTimer = setInterval(function () {
          if (si >= STEPS.length) { clearInterval(stepTimer); return; }
          if (si > 0) setStep(si - 1, 'done');
          setStep(si, 'doing');
          si++;
        }, 720);

        var callP = UI.call('performBoost', {}, { quiet: true });
        var stepsDone = new Promise(function (res) {
          var t = setInterval(function () {
            if (si >= STEPS.length) { clearInterval(t); res(); }
          }, 120);
        });

        Promise.all([callP, stepsDone]).then(function (arr) {
          clearInterval(stepTimer);
          for (var i = 0; i < STEPS.length; i++) setStep(i, 'done');
          setTimeout(function () {
            ovl.classList.remove('show');
            setTimeout(function () { if (ovl.parentNode) ovl.parentNode.removeChild(ovl); }, 260);
          }, 260);
          boosting = false;
          circleIdle();
          boostSub.textContent = 'آزادسازی حافظه رم و افزایش سرعت';
          if (!sc.alive) return;

          var res = arr[0];
          coolUntil = Date.now() + 8000;
          if (!res || res.ok === false) {
            UI.toast((res && res.message) || 'بهینه‌سازی ناموفق بود', 'danger');
            return;
          }
          var freedU = bytesUnit(res.freedBytes || 0);
          Store.pushActivity('بهینه‌سازی انجام شد — ' + UI.bytesFmt(res.freedBytes || 0) + ' آزاد شد', 'boost');
          var subTxt = '';
          if (res.before && res.after) {
            subTxt = 'مصرف رم: ' + UI.fa(res.before.usedPct) + '٪ به ' + UI.fa(res.after.usedPct) + '٪ رسید';
          }
          UI.resultModal({
            title: 'بهینه‌سازی کامل شد',
            sub: subTxt || 'عملیات با موفقیت انجام شد',
            icon: 'zap',
            rows: [
              { label: 'حافظه آزادشده', value: freedU.v, suffix: freedU.u },
              { label: 'برنامه متوقف‌شده', value: res.killed || 0, suffix: 'برنامه' }
            ],
            note: 'این مقادیر مستقیماً از سیستم‌عامل خوانده شده است؛ بخشی از حافظه آزادشده ممکن است به‌مرور دوباره مصرف شود.'
          });
          refresh();
        });
      }
      circle.addEventListener('click', runBoost);

      /* --- دسترسی‌های سریع --- */
      host.appendChild(sec('دسترسی سریع'));
      var qa = UI.el('div', 'qa-row');
      [
        { ic: 'game', cls: '', lab: 'حالت گیمینگ', page: 'gaming' },
        { ic: 'broom', cls: 'ok', lab: 'اسکن پاکسازی', page: 'clean' },
        { ic: 'gauge', cls: 'info', lab: 'شمارنده FPS', act: 'fps' },
        { ic: 'wifi', cls: 'info', lab: 'تست شبکه', page: 'monitor' },
        { ic: 'phone', cls: 'violet', lab: 'اطلاعات گوشی', page: 'deviceinfo' }
      ].forEach(function (it) {
        var q = UI.el('button', 'qa');
        q.type = 'button';
        q.appendChild(UI.el('span', 'qa-ic ' + it.cls, UI.iconSvg(it.ic, 20)));
        q.appendChild(UI.el('span', 'qa-lab', UI.esc(it.lab)));
        q.addEventListener('click', function () {
          UI.haptic(8);
          if (it.page) UI.navigate(it.page);
          else if (it.act === 'fps') UI.toggleFPSOverlay();
        });
        qa.appendChild(q);
      });
      host.appendChild(qa);

      /* --- وضعیت حرارتی --- */
      host.appendChild(sec('وضعیت گوشی'));
      var thCard = UI.el('div', 'card');
      var thHead = cardHeader('flame', 'وضعیت حرارتی', 'بر اساس سنسورهای حرارتی سیستم');
      var thChip = UI.chip('—', 'warn');
      thHead.appendChild(thChip);
      thCard.appendChild(thHead);
      var thBody = UI.el('div');
      thCard.appendChild(thBody);
      var thZones = UI.el('div', 'zone-wrap');
      thCard.appendChild(thZones);
      var thTips = UI.el('div', 'mt8');
      thCard.appendChild(thTips);
      host.appendChild(thCard);

      /* --- گزارش فعالیت --- */
      var actCard = UI.el('div', 'card');
      actCard.appendChild(cardHeader('clock', 'گزارش فعالیت', 'اقدامات اخیر شما در ManjarOS'));
      var actList = UI.el('div');
      actCard.appendChild(actList);
      host.appendChild(actCard);

      var ACT_META = {
        clean: { i: 'broom', c: 'ok' },
        boost: { i: 'zap', c: 'grad' },
        scan: { i: 'search', c: 'info' },
        game: { i: 'game', c: 'violet' }
      };
      function renderActivity() {
        UI.clear(actList);
        var items = Store.getActivity().slice(0, 6);
        if (!items.length) {
          UI.empty(actList, 'clock', 'هنوز فعالیتی ثبت نشده', 'با بهینه‌سازی و پاکسازی، گزارش اقدامات اینجا نمایش داده می‌شود.');
          return;
        }
        items.forEach(function (a) {
          var meta = ACT_META[a.type] || { i: 'info', c: '' };
          var r = UI.el('div', 'act-row');
          r.appendChild(UI.el('span', 'act-ic ' + meta.c, UI.iconSvg(meta.i, 15)));
          r.appendChild(UI.el('span', 'act-text', UI.esc(a.text)));
          r.appendChild(UI.el('span', 'act-time', UI.esc(UI.timeFmt(a.time))));
          actList.appendChild(r);
        });
      }
      renderActivity();

      /* --- بارگذاری و تازه‌سازی وضعیت --- */
      function applyMemory(m) {
        if (!m) return;
        stRam.ring.set(m.usedPct);
        stRam.val.textContent = UI.fa(m.usedPct) + '٪';
        stRam.sub.textContent = UI.bytesFmt(m.availBytes) + ' آزاد';
        stRam.ring.setColor(m.usedPct >= 90 ? COLORS.danger : m.usedPct >= 75 ? COLORS.warn : COLORS.accent);
      }
      function applyStorage(st) {
        if (!st || !st.internal) return;
        stDisk.ring.set(st.internal.usedPct);
        stDisk.val.textContent = UI.fa(st.internal.usedPct) + '٪';
        stDisk.sub.textContent = UI.bytesFmt(st.internal.freeBytes) + ' آزاد';
        stDisk.ring.setColor(st.internal.usedPct >= 90 ? COLORS.danger : COLORS.info);
      }
      function applyBattery(b) {
        if (!b) return;
        stBat.ring.set(b.levelPct);
        stBat.val.textContent = UI.fa(b.levelPct) + '٪';
        stBat.sub.textContent = b.charging ? 'در حال شارژ' : (b.statusText || 'در حال تخلیه');
        stBat.ring.setColor(b.levelPct >= 50 ? COLORS.ok : b.levelPct >= 25 ? COLORS.warn : COLORS.danger);
      }
      function applyThermal(t) {
        if (!t) return;
        var col = tempColor(t.statusKey);
        stTemp.ring.set(t.statusKey === 'none' ? 100 : (t.statusKey === 'light' ? 62 : 30));
        stTemp.ring.setColor(col);
        stTemp.val.textContent = UI.fa(Math.round(t.batteryTempC)) + '°';
        stTemp.sub.textContent = t.statusText || 'طبیعی';
        thChip.textContent = ' ' + (t.statusText || 'طبیعی');
        thChip.className = 'chip ' + (t.statusKey === 'none' ? 'ok' : t.statusKey === 'light' || t.statusKey === 'moderate' ? 'warn' : 'danger');
        renderZones(thZones, t.zones);
        renderTips(thTips, t.statusKey);
      }

      function refresh() {
        Promise.all([
          UI.call('getMemory', {}, { quiet: true }),
          UI.call('getStorage', {}, { quiet: true }),
          UI.call('getBattery', {}, { quiet: true }),
          UI.call('getThermal', {}, { quiet: true })
        ]).then(function (r) {
          if (!sc.alive) return;
          if (!r[0] || !r[2] || !r[3]) {
            subtitle.textContent = 'برای نمایش وضعیت، اتصال به هسته برنامه برقرار نشد';
            return;
          }
          applyMemory(r[0]);
          applyStorage(r[1]);
          applyBattery(r[2]);
          applyThermal(r[3]);
          var m = r[0], t = r[3];
          if (t.statusKey === 'severe' || t.statusKey === 'critical') subtitle.textContent = 'دمای گوشی بالاست؛ کمی به آن استراحت بدهید';
          else if (t.statusKey === 'moderate') subtitle.textContent = 'گوشی در حال گرم‌شدن است؛ مراقب استفاده سنگین باشید';
          else if (m.usedPct >= 88) subtitle.textContent = 'حافظه رم شلوغ است؛ بهینه‌سازی پیشنهاد می‌شود';
          else subtitle.textContent = 'گوشی شما روان و سرحال است';
          renderActivity();
        });
      }
      refresh();
      UI.every(refresh, 6000);
      UI.listen('battery', function (ev) { if (ev && sc.alive) applyBattery(ev); });
    }
  };

  /* ============================================================
   * نظارت
   * ============================================================ */
  P.monitor = {
    title: 'نظارت', nav: 'monitor',
    render: function (host) {
      var sc = UI.scope();

      /* ---------- پردازنده ---------- */
      var cpuCard = UI.el('div', 'card');
      var ch = cardHeader('cpu', 'پردازنده', 'تاریخچه ۶۰ ثانیه اخیر');
      ch._i = 0;
      cpuCard.appendChild(ch);
      var cpuTop = UI.el('div', 'cpu-top');
      var cpuBig = UI.el('span', 'big-num', '۰');
      cpuTop.appendChild(cpuBig);
      cpuTop.appendChild(UI.el('span', 'big-unit', '٪ مصرف کل'));
      cpuCard.appendChild(cpuTop);
      var coresWrap = UI.el('div', 'cores');
      var coreEls = [];
      for (var ci = 0; ci < 8; ci++) {
        var core = UI.el('div', 'core');
        var track = UI.el('div', 'core-track');
        var fill = UI.el('div', 'core-fill');
        track.appendChild(fill);
        core.appendChild(track);
        core.appendChild(UI.el('div', 'core-n', UI.fa(ci + 1)));
        coresWrap.appendChild(core);
        coreEls.push(fill);
      }
      cpuCard.appendChild(coresWrap);
      var govLine = UI.el('div', 'small muted mt8', '—');
      cpuCard.appendChild(govLine);
      var cpuCanvas = document.createElement('canvas');
      cpuCanvas.className = 'chart mt12';
      cpuCard.appendChild(cpuCanvas);
      host.appendChild(cpuCard);
      var cpuChart = UI.chart(cpuCanvas, { max: 100, color: COLORS.accent });

      /* ---------- حافظه رم ---------- */
      var ramCard = UI.el('div', 'card');
      ramCard.appendChild(cardHeader('ram', 'حافظه رم', 'مصرف لحظه‌ای و تاریخچه'));
      var ramBar = UI.bar({ color: COLORS.info });
      ramCard.appendChild(ramBar.el);
      var ramText = UI.el('div', 'small muted mt8', '—');
      ramCard.appendChild(ramText);
      var ramCanvas = document.createElement('canvas');
      ramCanvas.className = 'chart mt12';
      ramCard.appendChild(ramCanvas);
      host.appendChild(ramCard);
      var ramChart = UI.chart(ramCanvas, { max: 100, color: COLORS.info });

      /* ---------- FPS ---------- */
      var fpsCard = UI.el('div', 'card');
      fpsCard.appendChild(cardHeader('gauge', 'نرخ فریم', 'شمارنده زنده نمایشگر'));
      var fpsBody = UI.el('div', 'btn-row');
      fpsBody.style.gap = '18px';
      var fpsColor = function (f) { return f >= 55 ? COLORS.ok : f >= 40 ? COLORS.warn : COLORS.danger; };
      var fpsRing = UI.ring({
        size: 104, stroke: 8, color: COLORS.ok,
        center: '<div class="ring-big">—</div><div class="ring-cap">FPS</div>'
      });
      fpsBody.appendChild(fpsRing.el);
      var fpsSide = UI.el('div', 'grow');
      var fpsVal = fpsRing.el.querySelector('.ring-big');
      var fmsLine = UI.el('div', 'small muted', '—');
      fpsSide.appendChild(fmsLine);
      var swRow = UI.el('div', 'mt12 btn-row');
      swRow.style.justifyContent = 'space-between';
      var swLab = UI.el('div', '');
      swLab.appendChild(UI.el('div', 'opt-t', 'شمارنده شناور'));
      swLab.appendChild(UI.el('div', 'opt-d', 'نمایش FPS روی همه برنامه‌ها'));
      swRow.appendChild(swLab);
      var fpsSw = UI.switchCtl({ checked: UI.overlayOn, managed: true });
      swRow.appendChild(fpsSw.el);
      fpsSide.appendChild(swRow);
      fpsBody.appendChild(fpsSide);
      fpsCard.appendChild(fpsBody);
      var fpsPermSlot = UI.el('div');
      fpsCard.appendChild(fpsPermSlot);
      var rateWrap = UI.el('div');
      fpsCard.appendChild(rateWrap);
      host.appendChild(fpsCard);

      fpsSw.el.addEventListener('click', function () {
        var v = !fpsSw.isOn();
        UI.toggleFPSOverlay(v).then(function (ok) {
          fpsSw.set(ok ? v : !v);
          if (v && !ok) {
            UI.clear(fpsPermSlot);
            fpsPermSlot.appendChild(UI.permCard({
              icon: 'layers',
              title: 'دسترسی «نمایش روی برنامه‌های دیگر»',
              desc: 'برای نمایش شمارنده شناور روی صفحه لازم است.',
              granted: false,
              onOpen: function () { UI.call('openPermission', { kind: 'overlay' }); }
            }));
          } else {
            UI.clear(fpsPermSlot);
          }
        });
      });

      UI.listen('permResult', function (ev) {
        if (!sc.alive) return;
        if (ev && ev.kind === 'overlay' && ev.granted && UI.overlayPending) {
          UI.overlayPending = false;
          UI.clear(fpsPermSlot);
          UI.toggleFPSOverlay(true).then(function (ok) { fpsSw.set(!!ok); });
        }
      });

      /* نرخ نوسازی */
      var rateState = { cur: 0, modes: [] };
      function renderRates() {
        UI.clear(rateWrap);
        if (!rateState.modes.length) return;
        var lab = UI.el('div', 'small muted mt12', 'نرخ نوسازی نمایشگر');
        rateWrap.appendChild(lab);
        var row = UI.el('div', 'rate-row');
        rateState.modes.forEach(function (m) {
          var b = UI.el('button', 'rate-btn' + (m.rate === rateState.cur ? ' active' : ''), UI.fa(m.rate) + ' هرتز');
          b.type = 'button';
          b.addEventListener('click', function () {
            UI.call('setRefreshRate', { rate: m.rate }, { quiet: true }).then(function (res) {
              if (res && res.ok) {
                rateState.cur = m.rate;
                renderRates();
                UI.toast('نرخ نوسازی روی ' + UI.fa(m.rate) + ' هرتز تنظیم شد', 'ok');
              } else {
                UI.toast('تغییر نرخ نوسازی ممکن نشد', 'warn');
              }
            });
          });
          row.appendChild(b);
        });
        rateWrap.appendChild(row);
      }
      UI.call('getDisplayModes', {}, { quiet: true }).then(function (res) {
        if (!res || !sc.alive) return;
        rateState.cur = res.currentRate;
        rateState.modes = (res.modes || []).slice().sort(function (a, b) { return a.rate - b.rate; });
        renderRates();
      });

      var unbindFps = UI.fpsBind(function (st) {
        if (!sc.alive) return;
        fpsVal.textContent = UI.fa(Math.round(st.fps));
        fpsRing.setColor(fpsColor(st.fps));
        fmsLine.textContent = 'زمان هر فریم: ' + UI.fa(Math.round(st.fms * 10) / 10) + ' میلی‌ثانیه';
      });
      UI.addCleanup(unbindFps);

      /* ---------- حرارت ---------- */
      var thCard = UI.el('div', 'card');
      var thHead = cardHeader('flame', 'حرارت', 'سنسورهای حرارتی و توصیه‌ها');
      var thChip = UI.chip('—', 'warn');
      thHead.appendChild(thChip);
      thCard.appendChild(thHead);
      var thKv = UI.el('div');
      thCard.appendChild(thKv);
      var thZones = UI.el('div', 'zone-wrap');
      thCard.appendChild(thZones);
      var thTips = UI.el('div', 'mt8');
      thCard.appendChild(thTips);
      host.appendChild(thCard);

      /* ---------- باتری زنده ---------- */
      var batCard = UI.el('div', 'card');
      batCard.appendChild(cardHeader('battery', 'باتری', 'اطلاعات زنده'));
      var batBar = UI.bar({ color: COLORS.ok });
      batCard.appendChild(batBar.el);
      var batKv = UI.el('div', 'mt12');
      batCard.appendChild(batKv);
      host.appendChild(batCard);
      function applyBattery(b) {
        if (!b || !sc.alive) return;
        batBar.set(b.levelPct);
        batBar.setColor(b.levelPct >= 50 ? COLORS.ok : b.levelPct >= 25 ? COLORS.warn : COLORS.danger);
        UI.clear(batKv);
        batKv.appendChild(kvRow('سطح شارژ', UI.fa(b.levelPct) + '٪', true));
        batKv.appendChild(kvRow('وضعیت', UI.esc((b.statusText || '—') + (b.charging ? ' (متصل)' : '')), true));
        batKv.appendChild(kvRow('دما', UI.fa(Math.round(b.tempC * 10) / 10) + '° سانتی‌گراد', true));
        batKv.appendChild(kvRow('ولتاژ', UI.fa(Math.round(b.voltageV * 100) / 100) + ' ولت', true));
        batKv.appendChild(kvRow('جریان', UI.faSign(b.currentMA, 'میلی‌آمپر'), true));
        batKv.appendChild(kvRow('ظرفیت', UI.fa(b.chargeCounterMAh || 0) + ' میلی‌آمپرساعت', true));
        batKv.appendChild(kvRow('دوره شارژ', UI.fa(b.cycleCount || 0) + ' بار', true));
        batKv.appendChild(kvRow('سلامت', UI.esc(b.healthText || '—'), true));
        batKv.appendChild(kvRow('فناوری', UI.esc(b.technology || '—'), true));
      }

      /* ---------- شبکه ---------- */
      var netCard = UI.el('div', 'card');
      netCard.appendChild(cardHeader('wifi', 'شبکه', 'وضعیت اتصال و تست‌ها'));
      var netBody = UI.el('div');
      netCard.appendChild(netBody);
      host.appendChild(netCard);

      function renderWifi(w) {
        if (!sc.alive) return;
        UI.clear(netBody);
        if (!w || w.ok === false) {
          UI.empty(netBody, 'wifi', 'اطلاعات شبکه در دسترس نیست', 'گوشی به شبکه‌ای متصل نیست یا دسترسی لازم داده نشده است.');
          return;
        }
        var sig = UI.el('span', 'sig');
        for (var i = 1; i <= 4; i++) {
          var b = UI.el('i');
          b.style.height = (4 + i * 3.4) + 'px';
          if (i <= (w.bars || 0)) b.classList.add('on');
          sig.appendChild(b);
        }
        UI.clear;
        var rows = UI.el('div');
        rows.appendChild(kvRow('نام شبکه', UI.esc(w.ssid || '—'), true));
        var sigRow = kvRow('قدرت سیگنال', UI.fa(w.rssi || 0) + ' dBm');
        var sigVal = sigRow.querySelector('.kv-v');
        sigVal.insertBefore(sig, sigVal.firstChild);
        rows.appendChild(sigRow);
        rows.appendChild(kvRow('سرعت لینک', UI.fa(w.linkSpeedMbps || 0) + ' مگابیت', true));
        rows.appendChild(kvRow('فرکانس', UI.fa(w.freqMHz || 0) + ' مگاهرتز', true));
        rows.appendChild(kvRow('آدرس IP', UI.esc(w.ip || '—')));
        rows.appendChild(kvRow('نوع اتصال', UI.esc(w.netType || '—'), true));
        netBody.appendChild(rows);

        /* تست‌ها */
        function testBlock(iconName, title, runFn) {
          var wrap = UI.el('div');
          var row = UI.el('div', 'test-row');
          row.appendChild(UI.el('span', 'act-ic info', UI.iconSvg(iconName, 15)));
          var t = UI.el('div', 'grow');
          t.appendChild(UI.el('div', 'opt-t', UI.esc(title)));
          row.appendChild(t);
          var btn = UI.el('button', 'btn btn-soft btn-xs', '<span>اجرای تست</span>');
          btn.type = 'button';
          row.appendChild(btn);
          var res = UI.el('div', 'test-res');
          res.style.display = 'none';
          wrap.appendChild(row);
          wrap.appendChild(res);
          netBody.appendChild(wrap);
          btn.addEventListener('click', function () {
            btn.disabled = true;
            btn.innerHTML = '<span class="mini-spin"></span><span>در حال تست…</span>';
            res.style.display = 'none';
            runFn(function (fill) {
              btn.disabled = false;
              btn.innerHTML = '<span>اجرای مجدد</span>';
              if (!sc.alive) return;
              UI.clear(res);
              fill(res);
              res.style.display = 'block';
            });
          });
        }

        testBlock('pulse', 'تست پینگ (8.8.8.8)', function (done) {
          UI.call('pingTest', { host: '8.8.8.8' }, { quiet: true }).then(function (r) {
            done(function (box) {
              if (!r) { box.textContent = 'تست پینگ ناموفق بود'; return; }
              box.appendChild(document.createTextNode('میانگین: ' + UI.fa(r.avgMs) + ' میلی‌ثانیه — اتلاف بسته: ' + UI.fa(r.lossPct || 0) + '٪'));
              var sp = UI.el('div', 'zone-wrap');
              (r.samples || []).forEach(function (s) { sp.appendChild(UI.chip(UI.fa(s) + ' ms', 'info')); });
              box.appendChild(sp);
            });
          });
        });
        testBlock('storage', 'تست DNS', function (done) {
          UI.call('dnsTest', {}, { quiet: true }).then(function (r) {
            done(function (box) {
              if (!r) { box.textContent = 'تست DNS ناموفق بود'; return; }
              box.appendChild(document.createTextNode('سریع‌ترین سرور: ' + UI.fa(r.bestMs) + ' میلی‌ثانیه'));
              (r.results || []).forEach(function (x, i) {
                var line = UI.el('div', 'btn-row');
                line.style.justifyContent = 'space-between';
                line.style.marginTop = '6px';
                line.appendChild(UI.el('span', 'ltr small muted', UI.esc(x.server)));
                line.appendChild(UI.chip(UI.fa(x.ms) + ' ms', i === 0 ? 'ok' : ''));
                box.appendChild(line);
              });
            });
          });
        });
        testBlock('zap', 'تست سرعت (۵ مگابایت)', function (done) {
          UI.call('speedTest', { megaBytes: 5 }, { quiet: true }).then(function (r) {
            done(function (box) {
              if (!r) { box.textContent = 'تست سرعت ناموفق بود'; return; }
              box.textContent = 'سرعت دانلود: ' + UI.fa(r.mbps) + ' مگابیت بر ثانیه — مدت: ' + UI.durFmt(r.ms || 0);
            });
          });
        });
      }
      UI.call('wifiInfo', {}, { quiet: true }).then(renderWifi);

      /* ---------- نظرسنجی‌ها ---------- */
      UI.every(function () {
        UI.call('getCpu', {}, { quiet: true }).then(function (c) {
          if (!c || !sc.alive) return;
          cpuBig.textContent = UI.fa(c.totalPct);
          var cores = c.cores || [];
          for (var i = 0; i < coreEls.length; i++) {
            coreEls[i].style.height = UI.clamp(cores[i] || 0, 0, 100) + '%';
          }
          govLine.textContent = 'فرمانده: ' + (c.governor || '—') + ' — از ' + UI.freqFmt(c.minMhz) + ' تا ' + UI.freqFmt(c.maxMhz);
          cpuChart.push(c.totalPct);
        });
        UI.call('getMemory', {}, { quiet: true }).then(function (m) {
          if (!m || !sc.alive) return;
          ramBar.set(m.usedPct);
          ramBar.setColor(m.usedPct >= 90 ? COLORS.danger : m.usedPct >= 75 ? COLORS.warn : COLORS.info);
          ramText.textContent = 'مصرف: ' + UI.fa(m.usedPct) + '٪ — آزاد: ' + UI.bytesFmt(m.availBytes) + ' از ' + UI.bytesFmt(m.totalBytes);
          ramChart.push(m.usedPct);
        });
      }, 1000);

      function pollSlow() {
        UI.call('getThermal', {}, { quiet: true }).then(function (t) {
          if (!t || !sc.alive) return;
          thChip.textContent = ' ' + (t.statusText || 'طبیعی');
          thChip.className = 'chip ' + (t.statusKey === 'none' ? 'ok' : (t.statusKey === 'light' || t.statusKey === 'moderate') ? 'warn' : 'danger');
          UI.clear(thKv);
          thKv.appendChild(kvRow('دمای باتری', UI.fa(Math.round(t.batteryTempC * 10) / 10) + '°', true));
          renderZones(thZones, t.zones);
          renderTips(thTips, t.statusKey);
        });
        UI.call('getBattery', {}, { quiet: true }).then(applyBattery);
      }
      pollSlow();
      UI.every(pollSlow, 3000);
      UI.listen('battery', function (ev) { if (ev) applyBattery(ev); });

      /* برای پاک‌سازی شنونده fpsBind هنگام خروج */
      UI.addCleanup(unbindFps);
      UI.listen('fps', function () { /* برای جلوگیری از شنونده تکراری؛ منطق در fpsBind است */ });
    }
  };

  /* ============================================================
   * برنامه‌ها
   * ============================================================ */
  var shizukuCache = null;
  function ensureShizuku(force) {
    if (shizukuCache !== null && !force) return Promise.resolve(shizukuCache);
    return UI.call('shizukuStatus', {}, { quiet: true }).then(function (r) {
      shizukuCache = !!(r && r.granted);
      return shizukuCache;
    });
  }

  P.apps = {
    title: 'برنامه‌ها', nav: 'apps',
    render: function (host) {
      var sc = UI.scope();
      var st = { tab: 'user', search: '', sort: 'name', offset: 0, hasMore: false, apps: [], loading: false };

      var tabs = UI.el('div', 'tabs');
      var TABS = [
        ['user', 'کاربر'], ['system', 'سیستم'], ['bg', 'پس‌زمینه'], ['unused', 'استفاده‌نشده'], ['debloat', 'حذف اضافیات']
      ];
      var tabBtns = [];
      TABS.forEach(function (t) {
        var b = UI.el('button', 'tab' + (t[0] === st.tab ? ' active' : ''), UI.esc(t[1]));
        b.type = 'button';
        b._k = t[0];
        b.addEventListener('click', function () {
          if (st.tab === t[0]) return;
          st.tab = t[0];
          tabBtns.forEach(function (x) { x.classList.toggle('active', x._k === t[0]); });
          renderTab();
        });
        tabs.appendChild(b);
        tabBtns.push(b);
      });
      host.appendChild(tabs);

      /* جستجو + مرتب‌سازی (فقط برای دو تب اول) */
      var searchRow = UI.el('div', 'search-row');
      var sBox = UI.el('div', 'search-box');
      sBox.innerHTML = UI.iconSvg('search', 17);
      var sInput = document.createElement('input');
      sInput.className = 'input';
      sInput.placeholder = 'جستجوی نام یا پکیج…';
      sBox.appendChild(sInput);
      searchRow.appendChild(sBox);
      var sortSeg = UI.segmented({
        options: [{ value: 'name', label: 'نام' }, { value: 'size', label: 'حجم' }],
        value: 'name',
        onChange: function (v) { st.sort = v; if (st.tab === 'user' || st.tab === 'system') loadList(true); }
      });
      sortSeg.el.style.flex = 'none';
      searchRow.appendChild(sortSeg.el);
      host.appendChild(searchRow);

      var listBox = UI.el('div');
      host.appendChild(listBox);

      var searchT = null;
      sInput.addEventListener('input', function () {
        clearTimeout(searchT);
        searchT = setTimeout(function () {
          st.search = sInput.value.trim();
          if (st.tab === 'user' || st.tab === 'system') loadList(true);
        }, 380);
      });

      function appRow(app) {
        var r = UI.el('div', 'row-item press');
        var av = UI.avatar(app.label, UI.avClass(app.pkg));
        r.appendChild(av);
        var main = UI.el('div', 'ri-main');
        main.appendChild(UI.el('div', 'ri-title', UI.esc(app.label)));
        main.appendChild(UI.el('div', 'ri-sub', 'نسخه ' + UI.fa(String(app.versionName || '')).replace(/[a-zA-Z]/g, function (x) { return x; }) + ' — ' + UI.bytesFmt(app.sizeBytes)));
        r.appendChild(main);
        var side = UI.el('div', 'ri-side');
        side.appendChild(UI.chip(UI.bytesFmt(app.sizeBytes), app.sizeBytes > 500 * 1048576 ? 'danger' : ''));
        r.appendChild(side);
        r.addEventListener('click', function () { openAppSheet(app); });
        return r;
      }

      function loadList(reset) {
        if (st.loading) return;
        st.loading = true;
        if (reset) {
          st.offset = 0;
          UI.clear(listBox);
          UI.skeleton(listBox, 'rows');
        }
        UI.call('listApps', {
          type: st.tab, search: st.search, sort: st.sort,
          offset: st.offset, limit: 24
        }, { quiet: true }).then(function (res) {
          st.loading = false;
          if (!sc.alive) return;
          if (!res) {
            UI.clear(listBox);
            UI.error(listBox, 'خواندن فهرست برنامه‌ها از هسته ناموفق بود.', function () { loadList(true); });
            return;
          }
          UI.clear(listBox);
          var apps = res.apps || [];
          st.apps = reset ? apps : st.apps.concat(apps);
          st.hasMore = !!res.hasMore;
          st.offset = reset ? apps.length : st.offset + apps.length;
          if (!st.apps.length) {
            UI.empty(listBox, 'search', 'برنامه‌ای پیدا نشد', st.search ? 'نتیجه‌ای برای «' + st.search + '» وجود ندارد.' : 'هیچ برنامه‌ای در این دسته نیست.');
            return;
          }
          st.apps.forEach(function (a) { listBox.appendChild(appRow(a)); });
          if (st.hasMore) {
            var more = UI.el('button', 'btn btn-ghost btn-block mt12', '<span>نمایش بیشتر</span>');
            more.type = 'button';
            more.addEventListener('click', function () { loadList(false); });
            listBox.appendChild(more);
          }
        });
      }

      /* ---------- تب پس‌زمینه ---------- */
      function loadBg() {
        UI.clear(listBox);
        UI.skeleton(listBox, 'rows');
        UI.call('getRunningApps', {}, { quiet: true }).then(function (res) {
          if (!sc.alive) return;
          UI.clear(listBox);
          if (!res) {
            UI.error(listBox, 'خواندن برنامه‌های در حال اجرا ناموفق بود.', loadBg);
            return;
          }
          var apps = res.apps || [];
          var head = UI.el('div', 'btn-row');
          head.style.justifyContent = 'space-between';
          head.style.marginBottom = '8px';
          head.appendChild(UI.chip(UI.fa(apps.length) + ' برنامه در پس‌زمینه', apps.length > 6 ? 'warn' : 'info'));
          var killAll = UI.el('button', 'btn btn-danger btn-xs', UI.iconSvg('stop', 14) + '<span>بستن همه</span>');
          killAll.type = 'button';
          head.appendChild(killAll);
          listBox.appendChild(head);
          if (!apps.length) {
            UI.empty(listBox, 'zap', 'پس‌زمینه تمیز است', 'هیچ برنامه‌ای در پس‌زمینه اجرا نمی‌شود.');
            return;
          }
          var card = UI.el('div', 'card tight');
          apps.forEach(function (a) {
            var r = UI.el('div', 'row-item');
            r.appendChild(UI.avatar(a.label, UI.avClass(a.pkg)));
            var main = UI.el('div', 'ri-main');
            main.appendChild(UI.el('div', 'ri-title', UI.esc(a.label)));
            main.appendChild(UI.el('div', 'ri-sub', UI.esc(a.importanceText || '')));
            r.appendChild(main);
            var stop = UI.el('button', 'btn btn-ghost btn-xs', UI.iconSvg('stop', 14) + '<span>توقف</span>');
            stop.type = 'button';
            stop.addEventListener('click', function (e) {
              e.stopPropagation();
              stop.disabled = true;
              UI.call('killBackground', { pkgs: [a.pkg] }, { quiet: true }).then(function (res2) {
                if (res2 && res2.killed > 0) {
                  UI.toast('«' + a.label + '» متوقف شد', 'ok');
                  if (r.parentNode) r.parentNode.removeChild(r);
                } else {
                  stop.disabled = false;
                  UI.toast('توقف برنامه ناموفق بود', 'warn');
                }
              });
            });
            r.appendChild(stop);
            card.appendChild(r);
          });
          listBox.appendChild(card);
          killAll.addEventListener('click', function () {
            UI.confirm({
              title: 'بستن همه پس‌زمینه؟',
              text: UI.fa(apps.length) + ' برنامه پس‌زمینه متوقف می‌شوند؛ ذخیره‌نشده‌های داخل برنامه‌ها ممکن است از دست برود.',
              okText: 'بستن همه', danger: true, icon: 'stop'
            }).then(function (ok) {
              if (!ok) return;
              UI.call('killBackground', { pkgs: apps.map(function (a) { return a.pkg; }) }, { quiet: true }).then(function (res2) {
                if (res2) {
                  UI.toast(UI.fa(res2.killed || 0) + ' برنامه بسته شد', 'ok');
                  Store.pushActivity('بستن پس‌زمینه — ' + UI.fa(res2.killed || 0) + ' برنامه متوقف شد', 'boost');
                }
                loadBg();
              });
            });
          });
        });
      }

      /* ---------- تب استفاده‌نشده ---------- */
      function loadUnused() {
        UI.clear(listBox);
        UI.skeleton(listBox, 'rows');
        UI.call('getAppUsage', { days: 7 }, { quiet: true }).then(function (res) {
          if (!sc.alive) return;
          UI.clear(listBox);
          if (!res) {
            UI.error(listBox, 'خواندن آمار مصرف ناموفق بود.', loadUnused);
            return;
          }
          if (res.ok === false) {
            var slot = UI.el('div');
            slot.appendChild(UI.permCard({
              icon: 'clock',
              title: 'دسترسی «استفاده برنامه‌ها»',
              desc: 'برای نمایش مدت استفاده و آخرین استفاده هر برنامه لازم است.',
              granted: false,
              onOpen: function () { UI.call('openPermission', { kind: 'usageAccess' }); }
            }));
            listBox.appendChild(slot);
            return;
          }
          var items = (res.items || []).slice().sort(function (a, b) { return (b.totalMs || 0) - (a.totalMs || 0); });
          if (!items.length) {
            UI.empty(listBox, 'clock', 'داده مصرفی موجود نیست', 'هنوز آمار استفاده‌ای ثبت نشده است.');
            return;
          }
          var maxMs = items[0].totalMs || 1;
          var card = UI.el('div', 'card tight');
          items.forEach(function (u) {
            var r = UI.el('div', 'row-item');
            r.appendChild(UI.avatar(u.label, UI.avClass(u.pkg)));
            var main = UI.el('div', 'ri-main');
            main.appendChild(UI.el('div', 'ri-title', UI.esc(u.label)));
            var d = Math.floor((Date.now() - (u.lastUsedTime || 0)) / 86400000);
            var lastTxt = d <= 0 ? 'آخرین استفاده: امروز' : 'آخرین استفاده: ' + UI.fa(d) + ' روز پیش';
            main.appendChild(UI.el('div', 'ri-sub', 'مصرف در ۷ روز: ' + UI.durFmt(u.totalMs) + ' — ' + lastTxt));
            var barEl = UI.bar({ thin: true, color: COLORS.violet });
            barEl.set(UI.clamp((u.totalMs / maxMs) * 100, 2, 100));
            main.appendChild(barEl.el);
            r.appendChild(main);
            card.appendChild(r);
          });
          listBox.appendChild(card);
        });
      }

      /* ---------- تب حذف اضافیات ---------- */
      function loadDebloat() {
        UI.clear(listBox);
        var note = UI.el('div', 'card tight');
        note.style.borderColor = 'rgba(255,176,32,.3)';
        var nh = UI.el('div', 'btn-row');
        nh.style.alignItems = 'flex-start';
        nh.appendChild(UI.el('span', 'act-ic warn', UI.iconSvg('warn', 15)));
        nh.appendChild(UI.el('div', 'act-text', 'غیرفعال‌سازی برنامه‌های سیستمی می‌تواند رفتار گوشی را تغییر دهد. فقط مواردی را غیرفعال کنید که می‌شناسید؛ همه موارد از همین‌جا قابل فعال‌سازی مجدد هستند.'));
        note.appendChild(nh);
        listBox.appendChild(note);

        var shSlot = UI.el('div');
        listBox.appendChild(shSlot);
        var listCard = UI.el('div', 'card tight');
        var skel = UI.skeleton(listCard, 'rows');
        listBox.appendChild(listCard);

        var shGen = 0;
        function renderShizuku() {
          var my = ++shGen;
          UI.clear(shSlot);
          ensureShizuku(true).then(function (gr) {
            if (!sc.alive || my !== shGen) return;
            shSlot.appendChild(UI.permCard({
              icon: 'terminal',
              title: 'دسترسی Shizuku',
              desc: 'برای غیرفعال/فعال‌سازی برنامه‌های سیستمی لازم است.',
              granted: gr,
              onOpen: function () {
                UI.call('shizukuRequest', {}, { quiet: true }).then(function (r) {
                  if (r && r.granted) { shizukuCache = true; renderShizuku(); UI.toast('Shizuku فعال شد', 'ok'); }
                });
              }
            }));
          });
        }
        renderShizuku();

        UI.listen('permResult', function (ev) {
          if (ev && ev.kind === 'shizuku') {
            shizukuCache = !!ev.granted;
            renderShizuku();
          }
        });

        Promise.all([
          UI.call('debloatList', {}, { quiet: true }),
          UI.call('listApps', { type: 'all', offset: 0, limit: 200 }, { quiet: true })
        ]).then(function (arr) {
          if (!sc.alive) return;
          UI.clear(listCard);
          var items = (arr[0] && arr[0].items) || [];
          var appList = (arr[1] && arr[1].apps) || [];
          var map = {};
          appList.forEach(function (a) { map[a.pkg] = a; });
          if (!items.length) {
            UI.empty(listCard, 'box', 'فهرست خالی است', 'داده‌ای از هسته دریافت نشد.');
            return;
          }
          items.forEach(function (d) {
            var inst = map[d.pkg];
            var r = UI.el('div', 'row-item');
            r.appendChild(UI.avatar(d.label, UI.avClass(d.pkg)));
            var main = UI.el('div', 'ri-main');
            main.appendChild(UI.el('div', 'ri-title', UI.esc(d.label)));
            var pkgLine = UI.el('div', 'ri-sub ltr', UI.esc(d.pkg));
            main.appendChild(pkgLine);
            main.appendChild(UI.el('div', 'ri-sub', UI.esc(d.desc || '')));
            r.appendChild(main);
            var side = UI.el('div', 'ri-side');
            var riskCls = d.risk === 'high' ? 'danger' : d.risk === 'mid' ? 'warn' : 'ok';
            var riskTxt = d.risk === 'high' ? 'بالا' : d.risk === 'mid' ? 'متوسط' : 'کم';
            side.appendChild(UI.chip('ریسک ' + riskTxt, riskCls));
            if (!inst) {
              side.appendChild(UI.chip('نصب نیست', ''));
            } else if (inst.enabled) {
              var dis = UI.el('button', 'btn btn-soft btn-xs', '<span>غیرفعال‌سازی</span>');
              dis.type = 'button';
              dis.addEventListener('click', function () {
                UI.confirm({
                  title: 'غیرفعال‌سازی «' + d.label + '»؟',
                  text: d.desc || '', okText: 'غیرفعال کن', danger: true, icon: 'x'
                }).then(function (ok) {
                  if (!ok) return;
                  UI.call('disableApp', { pkg: d.pkg }, { quiet: true }).then(function (res2) {
                    if (res2 && res2.ok) { UI.toast('غیرفعال شد', 'ok'); loadDebloat(); }
                    else UI.toast((res2 && res2.message) || 'غیرفعال‌سازی به Shizuku نیاز دارد', 'warn');
                  });
                });
              });
              side.appendChild(dis);
            } else {
              side.appendChild(UI.chip('غیرفعال', 'warn'));
              var en = UI.el('button', 'btn btn-ok btn-xs', '<span>فعال‌سازی</span>');
              en.type = 'button';
              en.addEventListener('click', function () {
                UI.call('enableApp', { pkg: d.pkg }, { quiet: true }).then(function (res2) {
                  if (res2 && res2.ok) { UI.toast('فعال شد', 'ok'); loadDebloat(); }
                  else UI.toast((res2 && res2.message) || 'فعال‌سازی به Shizuku نیاز دارد', 'warn');
                });
              });
              side.appendChild(en);
            }
            r.appendChild(side);
            listCard.appendChild(r);
          });
        });
      }

      /* ---------- شیت اکشن برنامه ---------- */
      function openAppSheet(app) {
        UI.haptic(8);
        var body = UI.el('div');
        var info = UI.el('div', 'mt8 mb0');
        info.appendChild(kvRow('حجم', UI.bytesFmt(app.sizeBytes), true));
        info.appendChild(kvRow('کش', UI.bytesFmt(app.cacheBytes || 0), true));
        info.appendChild(kvRow('آخرین به‌روزرسانی', UI.esc(UI.timeFmt(app.updateTime)), true));
        info.appendChild(kvRow('نوع', app.isSystem ? 'سیستمی' : 'کاربری', true));
        body.appendChild(info);

        ensureShizuku().then(function (gr) {
          if (!sc.alive) return;
          if (!gr) {
            body.appendChild(UI.permCard({
              icon: 'terminal',
              title: 'دسترسی Shizuku',
              desc: 'توقف اجباری و غیرفعال‌سازی به Shizuku یا روت نیاز دارد.',
              granted: false,
              onOpen: function () {
                UI.call('shizukuRequest', {}, { quiet: true }).then(function (r) {
                  if (r && r.granted) { shizukuCache = true; UI.toast('Shizuku فعال شد', 'ok'); }
                });
              }
            }));
          }
          function action(iconName, label, cls, fn) {
            var b = UI.el('button', 'menu-item');
            b.type = 'button';
            b.appendChild(UI.el('span', 'menu-ic ' + (cls || ''), UI.iconSvg(iconName, 18)));
            b.appendChild(UI.el('span', 'grow', '<span style="font-size:13.5px;font-weight:600">' + UI.esc(label) + '</span>'));
            b.appendChild(UI.el('span', 'muted', UI.iconSvg('fwd', 16)));
            b.addEventListener('click', fn);
            return b;
          }

          body.appendChild(action('play', 'اجرای برنامه', '', function () {
            UI.call('runApp', { pkg: app.pkg }).then(function (res) {
              if (res && res.ok !== false) UI.toast('«' + app.label + '» اجرا شد', 'ok');
            });
          }));
          body.appendChild(action('info', 'اطلاعات و تنظیمات برنامه', 'info', function () {
            UI.call('openAppInfo', { pkg: app.pkg }).then(function (res) {
              if (res && res.ok !== false) UI.toast('تنظیمات سیستم برنامه باز شد', 'info');
            });
          }));
          body.appendChild(action('trash', 'حذف نصب', 'danger', function () {
            UI.confirm({
              title: 'حذف نصب «' + app.label + '»؟',
              text: 'برنامه و همه داده‌های آن از دستگاه حذف می‌شود؛ این عملیات قابل بازگشت نیست.',
              okText: 'حذف نصب', danger: true, icon: 'trash'
            }).then(function (ok) {
              if (!ok) return;
              UI.call('uninstallApp', { pkg: app.pkg, useShizuku: gr }, { quiet: true }).then(function (res) {
                if (res && res.ok) {
                  UI.toast('درخواست حذف ارسال شد', 'ok');
                  Store.pushActivity('حذف نصب برنامه: ' + app.label, 'info');
                  loadList(true);
                } else UI.toast('حذف نصب انجام نشد', 'warn');
              });
            });
          }));
          body.appendChild(action('stop', 'توقف اجباری', '', function () {
            UI.call('forceStop', { pkg: app.pkg }, { quiet: true }).then(function (res) {
              if (res && res.ok) UI.toast('برنامه متوقف شد', 'ok');
              else UI.toast((res && res.message) || 'توقف اجباری به Shizuku یا روت نیاز دارد', 'warn');
            });
          }));
          body.appendChild(action('layers', 'محدودسازی پس‌زمینه', '', function () {
            UI.call('openAppInfo', { pkg: app.pkg }).then(function (res) {
              if (res && res.ok !== false) UI.toast('از تنظیمات سیستم، گزینه «محدودسازی باتری» را انتخاب کنید', 'info');
            });
          }));
          body.appendChild(action(app.enabled ? 'x' : 'check', app.enabled ? 'غیرفعال‌سازی' : 'فعال‌سازی', app.enabled ? 'danger' : 'ok', function () {
            var m = app.enabled ? 'disableApp' : 'enableApp';
            UI.call(m, { pkg: app.pkg }, { quiet: true }).then(function (res) {
              if (res && res.ok) {
                app.enabled = !app.enabled;
                UI.toast(app.enabled ? 'برنامه فعال شد' : 'برنامه غیرفعال شد', 'ok');
                loadList(true);
              } else UI.toast((res && res.message) || 'این عملیات به Shizuku یا روت نیاز دارد', 'warn');
            });
          }));
        });

        UI.sheet({
          title: app.label,
          sub: app.pkg,
          avatar: UI.avatar(app.label, UI.avClass(app.pkg)),
          node: body
        });
      }

      function renderTab() {
        var t = st.tab;
        searchRow.hidden = !(t === 'user' || t === 'system');
        if (t === 'user' || t === 'system') loadList(true);
        else if (t === 'bg') loadBg();
        else if (t === 'unused') loadUnused();
        else loadDebloat();
      }
      renderTab();

      /* اعطای زنده دسترسی‌ها → بازخوانی تب مربوطه */
      UI.listen('permResult', function (ev) {
        if (!sc.alive || !ev || !ev.granted) return;
        if (ev.kind === 'usageAccess' && st.tab === 'unused') loadUnused();
      });
    }
  };

  /* ============================================================
   * پاکسازی
   * ============================================================ */
  P.clean = {
    title: 'پاکسازی', nav: 'clean',
    render: function (host) {
      var sc = UI.scope();
      var mode = 'idle';
      var scanState = null;

      var wrap = UI.el('div');
      host.appendChild(wrap);

      function lastCleanText(ac) {
        if (!ac || !ac.lastRunTime) return 'هنوز پاکسازی‌ای انجام نشده است';
        return 'آخرین پاکسازی: ' + UI.timeFmt(ac.lastRunTime) + (ac.lastFreedBytes ? ' — ' + UI.bytesFmt(ac.lastFreedBytes) + ' آزاد شد' : '');
      }

      /* ---------- حالت idle ---------- */
      function renderIdle() {
        UI.clear(wrap);
        var hero = UI.el('div', 'card boost-wrap accent-b');
        var heroIc = UI.el('div', 'card-ic', UI.iconSvg('broom', 22));
        heroIc.style.width = '54px';
        heroIc.style.height = '54px';
        heroIc.style.borderRadius = '18px';
        hero.appendChild(heroIc);
        hero.appendChild(UI.el('div', 'boost-lab', 'پاکسازی هوشمند'));
        var lastLine = UI.el('div', 'boost-sub', 'در حال خواندن آخرین وضعیت…');
        hero.appendChild(lastLine);
        var scanBtn = UI.el('button', 'btn btn-primary', UI.iconSvg('search', 18) + '<span>اسکن عمیق</span>');
        scanBtn.type = 'button';
        scanBtn.style.marginTop = '14px';
        scanBtn.addEventListener('click', startScan);
        hero.appendChild(scanBtn);
        wrap.appendChild(hero);

        UI.call('getAutoClean', {}, { quiet: true }).then(function (ac) {
          if (!sc.alive || mode !== 'idle') return;
          lastLine.textContent = lastCleanText(ac);
          lastAutoClean = ac;
        });

        /* کش همه برنامه‌ها */
        var cacheCard = UI.el('div', 'card');
        cacheCard.appendChild(cardHeader('db', 'پاکسازی کش برنامه‌ها', 'حذف فایل‌های موقت کش'));
        var cacheDesc = UI.el('div', 'act-text', 'در حال بررسی دسترسی…');
        cacheCard.appendChild(cacheDesc);
        var cacheBtn = UI.el('button', 'btn btn-soft btn-sm mt8', '<span>پاکسازی کش</span>');
        cacheBtn.type = 'button';
        cacheBtn.disabled = true;
        cacheCard.appendChild(cacheBtn);
        var cachePermSlot = UI.el('div');
        cacheCard.appendChild(cachePermSlot);
        wrap.appendChild(cacheCard);

        ensureShizuku().then(function (gr) {
          if (!sc.alive) return;
          if (gr) {
            cacheDesc.textContent = 'با دسترسی Shizuku، کش همه برنامه‌ها پاک می‌شود.';
            cacheBtn.disabled = false;
          } else {
            cacheDesc.textContent = 'بدون دسترسی Shizuku فقط کش همین برنامه پاک می‌شود؛ برای پاکسازی کامل، دسترسی Shizuku را فعال کنید.';
            cacheBtn.disabled = false;
            cachePermSlot.appendChild(UI.permCard({
              icon: 'terminal',
              title: 'دسترسی Shizuku',
              desc: 'برای پاکسازی کش همه برنامه‌ها لازم است.',
              granted: false,
              onOpen: function () {
                UI.call('shizukuRequest', {}, { quiet: true }).then(function (r) {
                  if (r && r.granted) { shizukuCache = true; renderIdle(); }
                });
              }
            }));
          }
        });

        cacheBtn.addEventListener('click', function () {
          cacheBtn.disabled = true;
          ensureShizuku(true).then(function (gr) {
            UI.call('clearAppCache', { all: gr }, { quiet: true }).then(function (res) {
              cacheBtn.disabled = false;
              if (!sc.alive) return;
              if (!res || res.ok === false) {
                UI.toast((res && res.message) || 'پاکسازی کش ناموفق بود', 'warn');
                return;
              }
              var freedU = bytesUnit(res.freedBytes || 0);
              Store.pushActivity('پاکسازی کش — ' + UI.bytesFmt(res.freedBytes || 0) + ' آزاد شد', 'clean');
              UI.resultModal({
                title: 'کش پاکسازی شد',
                icon: 'db',
                rows: [{ label: 'حجم آزادشده', value: freedU.v, suffix: freedU.u }],
                note: res.scope === 'all' ? 'کش همه برنامه‌ها پاک شد.' : 'فقط کش همین برنامه پاک شد (بدون دسترسی Shizuku).'
              });
            });
          });
        });

        /* پاکسازی خودکار */
        var ac = lastAutoClean;
        var acCard = UI.el('div', 'card');
        acCard.appendChild(cardHeader('bell', 'پاکسازی خودکار', 'در بازه‌های ۱۵ دقیقه‌ای، خودکار پاک می‌کند'));
        var acRow = UI.el('div', 'btn-row');
        acRow.style.justifyContent = 'space-between';
        var acMain = UI.el('div', 'grow');
        acMain.appendChild(UI.el('div', 'opt-t', 'فعال‌سازی پاکسازی خودکار'));
        var acLast = UI.el('div', 'opt-d', ac ? lastCleanText(ac) : '—');
        acMain.appendChild(acLast);
        acRow.appendChild(acMain);
        var acSw = UI.switchCtl({ checked: !!(ac && ac.enabled), managed: true });
        acRow.appendChild(acSw.el);
        acCard.appendChild(acRow);
        var acPermSlot = UI.el('div');
        acCard.appendChild(acPermSlot);
        wrap.appendChild(acCard);

        function checkAcPerm(enabled) {
          UI.clear(acPermSlot);
          if (!enabled) return;
          UI.call('getPermissions', {}, { quiet: true }).then(function (pr) {
            if (!sc.alive) return;
            var granted = !!(pr && pr.permissions && pr.permissions.notifications);
            if (!granted) {
              acPermSlot.appendChild(UI.permCard({
                icon: 'bell',
                title: 'دسترسی اعلان‌ها',
                desc: 'برای اطلاع‌رسانی نتیجه پاکسازی خودکار لازم است؛ بدون آن پاکسازی بی‌صدا انجام می‌شود.',
                granted: false,
                onOpen: function () { UI.call('openPermission', { kind: 'notifications' }); }
              }));
            }
          });
        }
        checkAcPerm(!!(ac && ac.enabled));

        acSw.el.addEventListener('click', function () {
          var v = !acSw.isOn();
          UI.call('setAutoClean', { enabled: v, intervalMin: 15 }, { quiet: true }).then(function (res) {
            acSw.set(!!(res && res.enabled));
            if (res && res.enabled) {
              UI.toast('پاکسازی خودکار فعال شد (هر ۱۵ دقیقه)', 'ok');
              checkAcPerm(true);
              Store.pushActivity('پاکسازی خودکار فعال شد', 'clean');
            } else if (res) {
              UI.toast('پاکسازی خودکار خاموش شد', 'info');
              checkAcPerm(false);
            }
          });
        });
      }

      var lastAutoClean = null;
      UI.call('getAutoClean', {}, { quiet: true }).then(function (ac) { lastAutoClean = ac; });

      /* اگر اسکن به دلیل نبود دسترسی «همه فایل‌ها» متوقف شد، بعد از اعطای
       * دسترسی و بازگشت به برنامه، اسکن به‌صورت خودکار ادامه پیدا می‌کند */
      var pendingRescan = false;
      UI.listen('permResult', function (ev) {
        if (!sc.alive) return;
        if (ev && ev.kind === 'manageStorage' && ev.granted && pendingRescan) {
          pendingRescan = false;
          startScan();
        }
      });

      /* حالت نیاز به دسترسی */
      function renderStoragePerm() {
        UI.clear(wrap);
        var card = UI.el('div', 'card');
        card.appendChild(cardHeader('storage', 'دسترسی «همه فایل‌ها» لازم است', 'بدون این دسترسی، اسکن عمیق امکان‌پذیر نیست'));
        card.appendChild(UI.permCard({
          icon: 'storage',
          title: 'دسترسی همه فایل‌ها',
          desc: 'اسکن عمیق و پاکسازی فایل‌های زائد به این دسترسی نیاز دارد. در صفحه باز شده، اجازه «همه فایل‌ها» را برای ManjarOS فعال کنید؛ بعد از بازگشت، اسکن خودکار شروع می‌شود.',
          granted: false,
          onOpen: function () { UI.call('openPermission', { kind: 'manageStorage' }); }
        }));
        wrap.appendChild(card);
      }

      /* ---------- حین اسکن ---------- */
      function renderScanning() {
        UI.clear(wrap);
        var card = UI.el('div', 'card boost-wrap accent-b');
        var ringEl = UI.ring({ size: 120, stroke: 9, color: COLORS.accent, center: '<div class="ring-big">۰٪</div>' });
        card.appendChild(ringEl.el);
        var pctEl = ringEl.el.querySelector('.ring-big');
        var phaseEl = UI.el('div', 'boost-lab mt12', 'آماده‌سازی اسکن…');
        card.appendChild(phaseEl);
        var foundEl = UI.el('div', 'boost-sub', '۰ بایت یافت شد');
        card.appendChild(foundEl);
        wrap.appendChild(card);
        return { ring: ringEl, pct: pctEl, phase: phaseEl, found: foundEl };
      }

      /* ---------- اسکن ---------- */
      function startScan() {
        if (mode === 'scan') return;
        mode = 'scan';
        UI.haptic(12);
        var view = renderScanning();
        var found = 0;
        UI.toast('اسکن عمیق شروع شد', 'info');
        try {
          Native.stream('scanJunk', { minLargeBytes: 50 * 1048576 }, function (ev) {
            if (!sc.alive) return;
            if (typeof ev.foundBytes === 'number') found = ev.foundBytes;
            view.ring.set(ev.pct || 0);
            view.pct.textContent = UI.fa(ev.pct || 0) + '٪';
            view.phase.textContent = ev.detail || 'در حال بررسی…';
            view.found.textContent = UI.bytesFmt(found) + ' یافت شد';
          }).then(function (res) {
            if (!sc.alive) return;
            if (!res) {
              mode = 'idle';
              renderIdle();
              UI.toast('اسکن ناموفق بود', 'danger');
              return;
            }
            if (res.ok === false) {
              /* پاسخ واقعی هسته: دسترسی لازم است — نه صفحه خالی «۰ از ۰» */
              if (res.needPermission === 'manageStorage') {
                mode = 'perm';
                pendingRescan = true;
                renderStoragePerm();
                UI.toast(res.message || 'برای اسکن، دسترسی «همه فایل‌ها» لازم است', 'warn');
              } else {
                mode = 'idle';
                renderIdle();
                UI.toast(res.message || 'اسکن ناموفق بود', 'danger');
              }
              return;
            }
            mode = 'results';
            renderResults(res.categories || []);
          }).catch(function (err) {
            if (!sc.alive) return;
            mode = 'idle';
            renderIdle();
            UI.toast('اسکن ناموفق بود: ' + (err && err.message ? err.message : ''), 'danger');
          });
        } catch (e) {
          mode = 'idle';
          renderIdle();
          UI.toast('اسکن ناموفق بود', 'danger');
        }
      }

      /* ---------- نتایج ---------- */
      function renderResults(cats) {
        UI.clear(wrap);
        scanState = { cats: cats, sel: {} };
        /* پیش‌فرض: همه انتخاب، به‌جز فایل‌های حجیم */
        cats.forEach(function (c) {
          (c.items || []).forEach(function (it) {
            scanState.sel[it.path] = c.key !== 'large';
          });
        });

        var totalBytes = 0, totalItems = 0;
        cats.forEach(function (c) {
          (c.items || []).forEach(function (it) { totalBytes += it.sizeBytes || 0; totalItems++; });
        });

        var sum = UI.el('div', 'card accent-b');
        var sh = UI.el('div', 'btn-row');
        sh.style.justifyContent = 'space-between';
        var sm = UI.el('div', '');
        sm.appendChild(UI.el('div', 'card-title', UI.bytesFmt(totalBytes) + ' زائد پیدا شد'));
        sm.appendChild(UI.el('div', 'card-sub', UI.fa(totalItems) + ' مورد در ' + UI.fa(cats.length) + ' دسته'));
        sh.appendChild(sm);
        var rescan = UI.el('button', 'btn btn-ghost btn-xs', UI.iconSvg('refresh', 14) + '<span>اسکن مجدد</span>');
        rescan.type = 'button';
        rescan.addEventListener('click', startScan);
        sh.appendChild(rescan);
        sum.appendChild(sh);
        wrap.appendChild(sum);

        var catBox = UI.el('div');
        wrap.appendChild(catBox);
        var catEls = [];

        function buildCats() {
          UI.clear(catBox);
          catEls = [];
          cats.forEach(function (c) {
            if (!c.items || !c.items.length) return;
            var card = UI.el('div', 'card tight');
            var head = UI.el('div', 'row-item press');
            head.style.padding = '4px 0';
            var catTotal = 0;
            c.items.forEach(function (it) { catTotal += it.sizeBytes || 0; });
            var hm = UI.el('div', 'ri-main');
            hm.appendChild(UI.el('div', 'ri-title', UI.esc(c.title)));
            hm.appendChild(UI.el('div', 'ri-sub', UI.fa(c.items.length) + ' مورد — ' + UI.bytesFmt(catTotal)));
            head.appendChild(hm);
            var chev = UI.el('span', 'muted', UI.iconSvg('fwd', 17));
            head.appendChild(chev);
            card.appendChild(head);
            var body = UI.el('div');
            body.style.display = 'none';
            c.items.forEach(function (it) {
              var row = UI.el('div', 'row-item');
              row.style.cursor = 'pointer';
              var cb = UI.checkbox(!!scanState.sel[it.path], function (v) {
                scanState.sel[it.path] = v;
                updateAction();
              });
              row.appendChild(cb.el);
              var pm = UI.el('div', 'ri-main');
              pm.appendChild(UI.el('div', 'ri-sub ltr', UI.esc(it.path)));
              if (it.groupKey) pm.appendChild(UI.el('div', 'ri-sub', 'گروه تکراری: ' + UI.esc(it.groupKey)));
              row.appendChild(pm);
              row.appendChild(UI.el('span', 'ri-sub', UI.bytesFmt(it.sizeBytes)));
              row.addEventListener('click', function () {
                cb.el.click();
              });
              body.appendChild(row);
            });
            head.addEventListener('click', function () {
              var open = body.style.display === 'none';
              body.style.display = open ? 'block' : 'none';
              chev.style.transform = open ? 'rotate(90deg)' : '';
              chev.style.transition = 'transform .2s';
            });
            card.appendChild(body);
            catBox.appendChild(card);
            catEls.push(card);
          });
        }
        buildCats();

        var actionCard = UI.el('div', 'card');
        var actBtn = UI.el('button', 'btn btn-primary btn-block', '<span>پاکسازی انتخاب‌شده‌ها</span>');
        actBtn.type = 'button';
        var actSub = UI.el('div', 'boost-sub', '—');
        actSub.style.marginTop = '9px';
        actionCard.appendChild(actBtn);
        actionCard.appendChild(actSub);
        wrap.appendChild(actionCard);

        function selectedPaths() {
          var out = [];
          cats.forEach(function (c) {
            (c.items || []).forEach(function (it) {
              if (scanState.sel[it.path]) out.push(it.path);
            });
          });
          return out;
        }
        function selectedBytes() {
          var s = 0;
          cats.forEach(function (c) {
            (c.items || []).forEach(function (it) {
              if (scanState.sel[it.path]) s += it.sizeBytes || 0;
            });
          });
          return s;
        }
        function updateAction() {
          var n = selectedPaths().length;
          if (!n) {
            actBtn.disabled = true;
            actSub.textContent = 'موردی انتخاب نشده است';
          } else {
            actBtn.disabled = false;
            actSub.textContent = UI.fa(n) + ' مورد — ' + UI.bytesFmt(selectedBytes()) + ' آزاد می‌شود';
          }
        }
        updateAction();

        actBtn.addEventListener('click', function () {
          var paths = selectedPaths();
          if (!paths.length) return;
          UI.confirm({
            title: 'حذف موارد انتخاب‌شده؟',
            text: UI.fa(paths.length) + ' مورد به‌صورت کامل از حافظه دستگاه حذف می‌شود؛ این عملیات قابل بازگشت نیست.',
            okText: 'حذف کن', danger: true, icon: 'trash'
          }).then(function (ok) {
            if (!ok) return;
            actBtn.disabled = true;
            actBtn.innerHTML = '<span class="mini-spin"></span><span>در حال پاکسازی…</span>';
            UI.call('deletePaths', { paths: paths }, { quiet: true }).then(function (res) {
              if (!sc.alive) return;
              actBtn.innerHTML = '<span>پاکسازی انتخاب‌شده‌ها</span>';
              if (!res || res.ok === false) {
                updateAction();
                UI.toast((res && res.message) || 'پاکسازی ناموفق بود', 'danger');
                return;
              }
              var freedU = bytesUnit(res.freedBytes || 0);
              Store.pushActivity('پاکسازی انجام شد — ' + UI.bytesFmt(res.freedBytes || 0) + ' آزاد شد', 'clean');
              UI.resultModal({
                title: 'پاکسازی کامل شد',
                icon: 'broom',
                rows: [
                  { label: 'حجم آزادشده', value: freedU.v, suffix: freedU.u },
                  { label: 'موارد حذف‌شده', value: res.deleted || 0, suffix: 'مورد' }
                ],
                note: (res.failed ? UI.fa(res.failed) + ' مورد حذف نشد. ' : '') + 'فایل‌های حذف‌شده به سطل بازیافت نمی‌روند.'
              });
              /* حذف آیتم‌های پاک‌شده از وضعیت */
              cats.forEach(function (c) {
                c.items = (c.items || []).filter(function (it) { return paths.indexOf(it.path) < 0; });
              });
              var remain = cats.filter(function (c) { return c.items && c.items.length; });
              if (!remain.length) {
                renderEmptyClean();
              } else {
                renderResults(remain);
              }
            });
          });
        });
      }

      function renderEmptyClean() {
        UI.clear(wrap);
        var c = UI.el('div', 'card boost-wrap');
        c.appendChild(UI.el('div', 'card-ic ok', UI.iconSvg('check', 22)));
        c.appendChild(UI.el('div', 'boost-lab', 'فایل زائدی باقی نمانده'));
        c.appendChild(UI.el('div', 'boost-sub', 'برای بررسی جدید، دوباره اسکن بگیرید'));
        var b = UI.el('button', 'btn btn-primary', UI.iconSvg('search', 18) + '<span>اسکن مجدد</span>');
        b.type = 'button';
        b.style.marginTop = '14px';
        b.addEventListener('click', startScan);
        c.appendChild(b);
        wrap.appendChild(c);
      }

      scanBtnStart = function () { startScan(); };
      renderIdle();
    }
  };
  var scanBtnStart = null;

  /* ============================================================
   * بیشتر
   * ============================================================ */
  P.more = {
    title: 'بیشتر', nav: 'more',
    render: function (host) {
      var sc = UI.scope();
      var s = Store.session();
      var name = (s && s.name) ? s.name : 'کاربر';

      var prof = UI.el('div', 'card profile-card');
      prof.appendChild(UI.avatar(name, UI.avClass(name)));
      var pm = UI.el('div', 'grow');
      pm.appendChild(UI.el('div', 'prof-name', UI.esc(name)));
      var psub = UI.el('div', 'prof-sub');
      if (s && s.guest) {
        psub.appendChild(UI.chip('حساب مهمان', 'warn'));
        psub.appendChild(document.createTextNode('برای تجربه کامل، حساب بسازید'));
      } else {
        psub.appendChild(UI.chip('حساب فعال', 'ok'));
        psub.appendChild(document.createTextNode(s && s.username ? '@' + s.username : ''));
      }
      pm.appendChild(psub);
      prof.appendChild(pm);
      host.appendChild(prof);

      host.appendChild(sec('امکانات'));
      var menuCard = UI.el('div', 'card tight');
      function menuItem(iconName, iconCls, title, sub, page) {
        var b = UI.el('button', 'menu-item');
        b.type = 'button';
        b.appendChild(UI.el('span', 'menu-ic ' + (iconCls || ''), UI.iconSvg(iconName, 18)));
        var m = UI.el('div', 'grow');
        m.appendChild(UI.el('div', 'ri-title', UI.esc(title)));
        m.appendChild(UI.el('div', 'ri-sub', UI.esc(sub)));
        b.appendChild(m);
        b.appendChild(UI.el('span', 'muted', UI.iconSvg('fwd', 16)));
        b.addEventListener('click', function () {
          UI.haptic(8);
          UI.navigate(page);
        });
        return b;
      }
      menuCard.appendChild(menuItem('game', 'grad', 'حالت گیمینگ', 'پروفایل حداکثر توان برای بازی', 'gaming'));
      menuCard.appendChild(menuItem('battery', '', 'باتری', 'وضعیت شارژ و پروفایل‌های مصرف', 'battery'));
      menuCard.appendChild(menuItem('phone', '', 'اطلاعات کامل گوشی', 'مشخصات سخت‌افزار و نرم‌افزار', 'deviceinfo'));
      menuCard.appendChild(menuItem('gear', '', 'تنظیمات', 'دسترسی‌ها و رفتار برنامه', 'settings'));
      menuCard.appendChild(menuItem('info', '', 'درباره ManjarOS', 'نسخه، سازنده و مخزن پروژه', 'about'));
      host.appendChild(menuCard);

      /* خروج */
      var outBtn = UI.el('button', 'btn btn-danger btn-block mt12', UI.iconSvg('logout', 18) + '<span>خروج از حساب</span>');
      outBtn.type = 'button';
      outBtn.addEventListener('click', function () {
        UI.confirm({
          title: 'خروج از حساب؟',
          text: 'داده‌های حساب روی همین دستگاه می‌مانند و با ورود مجدد در دسترس هستند.',
          okText: 'خروج', danger: true, icon: 'logout'
        }).then(function (ok) {
          if (!ok) return;
          Store.logout();
          UI.toast('از حساب خارج شدید', 'info');
          UI.navigate('login');
        });
      });
      host.appendChild(outBtn);

      var foot = UI.el('div', 'version-foot', 'ManjarOS — نسخه ۱٫۱٫۰');
      host.appendChild(foot);
    }
  };

  /* ============================================================
   * حالت گیمینگ
   * ============================================================ */
  P.gaming = {
    title: 'حالت گیمینگ', nav: 'more', parent: 'more',
    render: function (host) {
      var sc = UI.scope();
      var opts = Store.getJSON('game_opts', null) || { killBg: true, dnd: true, brightnessBoost: false, keepAwake: true };
      var isOn = Store.getPref('gamingOn', '0') === '1';

      var banner = UI.el('div', 'banner-live');
      banner.hidden = !isOn;
      var bm = UI.el('div', 'grow');
      bm.appendChild(UI.el('div', 'ri-title', 'حالت گیمینگ فعال است'));
      var appliedLine = UI.el('div', 'ri-sub', '—');
      bm.appendChild(appliedLine);
      host.appendChild(banner);

      var mainCard = UI.el('div', 'card');
      var mh = UI.el('div', 'card-h');
      mh.appendChild(UI.el('div', 'card-ic grad', UI.iconSvg('game', 19)));
      var mm = UI.el('div', 'grow');
      mm.appendChild(UI.el('div', 'card-title', 'حالت گیمینگ'));
      mm.appendChild(UI.el('div', 'card-sub', 'پروفایل عملکرد حداکثری'));
      mh.appendChild(mm);
      var mainSw = UI.switchCtl({ checked: isOn, managed: true });
      mh.appendChild(mainSw.el);
      mainCard.appendChild(mh);
      host.appendChild(mainCard);

      host.appendChild(sec('گزینه‌های پروفایل'));
      var optsCard = UI.el('div', 'card tight');
      host.appendChild(optsCard);

      var OPT_DEFS = [
        { k: 'killBg', i: 'stop', t: 'توقف پس‌زمینه', d: 'برنامه‌های پس‌زمینه هنگام شروع بازی متوقف می‌شوند' },
        { k: 'dnd', i: 'moon', t: 'مزاحم نشو', d: 'اعلان‌ها و تماس‌ها بی‌صدا می‌شوند — نیاز به دسترسی «مزاحم نشو»', perm: 'dndAccess' },
        { k: 'brightnessBoost', i: 'sun', t: 'افزایش روشنایی', d: 'روشنایی صفحه در حین بازی به حداکثر می‌رسد — نیاز به دسترسی «تغییر تنظیمات سیستم»', perm: 'writeSettings' },
        { k: 'keepAwake', i: 'eye', t: 'روشن ماندن صفحه', d: 'صفحه هنگام بازی خاموش نمی‌شود' }
      ];
      var permMap = {};
      UI.call('getPermissions', {}, { quiet: true }).then(function (pr) {
        if (pr && pr.permissions) permMap = pr.permissions;
        renderOpts();
      });

      function applyMode(on, silent) {
        mainSw.disable(true);
        UI.call('setGamingMode', { on: on, options: opts }, { quiet: true }).then(function (res) {
          mainSw.disable(false);
          if (!sc.alive) return;
          if (!res) { mainSw.set(!on); return; }
          isOn = !!res.active;
          mainSw.set(isOn);
          Store.setPref('gamingOn', isOn ? '1' : '0');
          banner.hidden = !isOn;
          if (isOn) {
            banner.querySelector('.pulse-dot');
            appliedLine.textContent = (res.applied || []).join('، ') || 'پروفایل فعال شد';
            if (!silent) Store.pushActivity('حالت گیمینگ فعال شد', 'game');
          }
          if (res.errors && res.errors.length && !silent) {
            UI.toast(res.errors.join('، '), 'warn');
          } else if (!silent && isOn) {
            UI.toast('حالت گیمینگ فعال شد', 'ok');
            UI.haptic(16);
          } else if (!silent && !isOn) {
            UI.toast('حالت گیمینگ خاموش شد', 'info');
          }
        });
      }

      function renderOpts() {
        UI.clear(optsCard);
        OPT_DEFS.forEach(function (d) {
          var needPerm = d.perm && permMap[d.perm] === false;
          var row = UI.el('div', 'opt-row');
          row.appendChild(UI.el('span', 'opt-ic', UI.iconSvg(d.i, 17)));
          var m = UI.el('div', 'opt-main');
          m.appendChild(UI.el('div', 'opt-t', UI.esc(d.t)));
          m.appendChild(UI.el('div', 'opt-d', UI.esc(d.d) + (needPerm ? ' — در حال حاضر دسترسی ندارد' : '')));
          row.appendChild(m);
          var sw = UI.switchCtl({ checked: !!opts[d.k], managed: true });
          sw.el.addEventListener('click', function () {
            var v = !sw.isOn();
            if (v && needPerm) {
              UI.toast('برای این گزینه، ابتدا دسترسی لازم را از تنظیمات بدهید', 'warn');
              UI.call('openPermission', { kind: d.perm });
              sw.set(false);
              return;
            }
            opts[d.k] = v;
            Store.setJSON('game_opts', opts);
            sw.set(v);
            if (isOn) applyMode(true, true);
          });
          row.appendChild(sw.el);
          optsCard.appendChild(row);
        });
      }
      renderOpts();

      mainSw.el.addEventListener('click', function () {
        applyMode(!mainSw.isOn(), false);
      });

      /* بازی‌ها */
      host.appendChild(sec('بازی‌های نصب‌شده'));
      var gamesCard = UI.el('div');
      UI.skeleton(gamesCard, 'rows');
      host.appendChild(gamesCard);
      UI.call('getGamingApps', {}, { quiet: true }).then(function (res) {
        if (!sc.alive) return;
        UI.clear(gamesCard);
        var games = (res && res.games) || [];
        if (!games.length) {
          UI.empty(gamesCard, 'game', 'بازی‌ای پیدا نشد', 'بازی‌های نصب‌شده به‌صورت خودکار اینجا نمایش داده می‌شوند.');
          return;
        }
        var grid = UI.el('div', 'games-grid');
        games.forEach(function (g) {
          var c = UI.el('div', 'game-card');
          c.appendChild(UI.avatar(g.label, UI.avClass(g.pkg)));
          c.appendChild(UI.el('div', 'game-name', UI.esc(g.label)));
          c.appendChild(UI.el('div', 'game-hrs', g.playedKnown ? ('مجموع بازی ۳۰ روز اخیر: ' + UI.durFmt(g.playedMs || 0)) : 'برای آمار بازی، دسترسی «استفاده برنامه‌ها» را فعال کنید'));
          var btns = UI.el('div', 'game-btns');
          var run = UI.el('button', 'btn btn-ghost', '<span>اجرا</span>');
          run.type = 'button';
          run.addEventListener('click', function () {
            UI.call('runApp', { pkg: g.pkg }).then(function (r) {
              if (r && r.ok !== false) UI.toast('«' + g.label + '» اجرا شد', 'ok');
            });
          });
          var gbtn = UI.el('button', 'btn btn-primary', '<span>شروع حالت بازی</span>');
          gbtn.type = 'button';
          gbtn.addEventListener('click', function () {
            UI.call('setGamingMode', { on: true, options: opts }, { quiet: true }).then(function (r) {
              if (!r) return;
              isOn = !!r.active;
              mainSw.set(isOn);
              Store.setPref('gamingOn', isOn ? '1' : '0');
              banner.hidden = !isOn;
              appliedLine.textContent = (r.applied || []).join('، ');
              if (r.errors && r.errors.length) UI.toast(r.errors.join('، '), 'warn');
              UI.call('runApp', { pkg: g.pkg }).then(function (r2) {
                if (r2 && r2.ok !== false) UI.toast('«' + g.label + '» در حالت گیمینگ اجرا شد', 'ok');
              });
            });
          });
          btns.appendChild(run);
          btns.appendChild(gbtn);
          c.appendChild(btns);
          grid.appendChild(c);
        });
        gamesCard.appendChild(grid);
      });
    }
  };

  /* ============================================================
   * باتری
   * ============================================================ */
  P.battery = {
    title: 'باتری', nav: 'more', parent: 'more',
    render: function (host) {
      var sc = UI.scope();
      var hero = UI.el('div', 'card boost-wrap accent-b');
      var lvlColor = function (b) {
        if (!b) return COLORS.ok;
        if (b.charging) return COLORS.ok;
        return b.levelPct >= 50 ? COLORS.ok : b.levelPct >= 25 ? COLORS.warn : COLORS.danger;
      };
      var bigRing = UI.ring({
        size: 150, stroke: 12, color: COLORS.ok,
        center: '<div class="ring-big" style="font-size:30px">—</div><div class="ring-cap">سطح شارژ</div>'
      });
      hero.appendChild(bigRing.el);
      var heroVal = bigRing.el.querySelector('.ring-big');
      var chips = UI.el('div', 'zone-wrap');
      chips.style.justifyContent = 'center';
      hero.appendChild(chips);
      host.appendChild(hero);

      var statsCard = UI.el('div', 'card');
      statsCard.appendChild(cardHeader('battery', 'مشخصات زنده', 'از سنسور و درایور باتری'));
      var statsBox = UI.el('div');
      statsCard.appendChild(statsBox);
      host.appendChild(statsCard);

      host.appendChild(sec('پروفایل مصرف'));
      var profCard = UI.el('div', 'card');
      profCard.appendChild(cardHeader('gear', 'پروفایل‌ها', 'تنظیمات باتری سیستم باز می‌شود؛ انتخاب نهایی با شماست'));
      var profRow = UI.el('div', 'btn-row');
      var bal = UI.el('button', 'btn btn-ghost', '<span>متعادل</span>');
      bal.type = 'button';
      var sav = UI.el('button', 'btn btn-soft', '<span>حداکثر صرفه‌جویی</span>');
      sav.type = 'button';
      profRow.appendChild(bal);
      profRow.appendChild(sav);
      profCard.appendChild(profRow);
      host.appendChild(profCard);

      bal.addEventListener('click', function () {
        UI.call('openPermission', { kind: 'batteryOpt' }, { quiet: true }).then(function (r) {
          if (r && r.ok !== false) UI.toast('تنظیمات بهینه‌سازی باتری باز شد', 'info');
        });
      });
      sav.addEventListener('click', function () {
        UI.call('openPermission', { kind: 'batterySaver' }, { quiet: true }).then(function (r) {
          if (r && r.ok !== false) UI.toast('تنظیمات صرفه‌جویی باتری باز شد', 'info');
          else UI.call('openPermission', { kind: 'batteryOpt' });
        });
      });

      host.appendChild(sec('نکات کاهش مصرف'));
      var tipsCard = UI.el('div', 'card tight');
      [
        'روشنایی صفحه را روی حالت خودکار و حد متعارف نگه دارید.',
        'برنامه‌های پر مصرف پس‌زمینه را از تب «پس‌زمینه» متوقف کنید.',
        'موقعیت‌یاب و بلوتوث را هنگام عدم استفاده خاموش کنید.',
        'به‌روزرسانی و دانلود برنامه‌ها را به وای‌فای و زمان شارژ موکول کنید.',
        'اگر باتری ضعیف شده است، شمارش دوره‌های شارژ را در این صفحه بررسی کنید.'
      ].forEach(function (t) {
        var r = UI.el('div', 'tip-row');
        r.innerHTML = UI.iconSvg('check', 15);
        r.style.color = '';
        r.appendChild(document.createTextNode(t));
        tipsCard.appendChild(r);
      });
      host.appendChild(tipsCard);

      function apply(b) {
        if (!b || !sc.alive) return;
        heroVal.textContent = UI.fa(b.levelPct) + '٪';
        bigRing.set(b.levelPct);
        bigRing.setColor(lvlColor(b));
        UI.clear(chips);
        chips.appendChild(UI.chip(b.charging ? 'در حال شارژ' : (b.statusText || 'در حال تخلیه'), b.charging ? 'ok' : ''));
        chips.appendChild(UI.chip('سلامت: ' + (b.healthText || '—'), 'info'));
        UI.clear(statsBox);
        statsBox.appendChild(kvRow('دما', UI.fa(Math.round(b.tempC * 10) / 10) + '° سانتی‌گراد', true));
        statsBox.appendChild(kvRow('ولتاژ', UI.fa(Math.round(b.voltageV * 100) / 100) + ' ولت', true));
        statsBox.appendChild(kvRow('جریان', UI.faSign(b.currentMA, 'میلی‌آمپر'), true));
        statsBox.appendChild(kvRow('ظرفیت فعلی', UI.fa(b.chargeCounterMAh || 0) + ' میلی‌آمپرساعت', true));
        statsBox.appendChild(kvRow('دوره‌های شارژ', UI.fa(b.cycleCount || 0) + ' بار', true));
        statsBox.appendChild(kvRow('فناوری', UI.esc(b.technology || '—'), true));
      }
      UI.call('getBattery', {}, { quiet: true }).then(apply);
      UI.every(function () {
        UI.call('getBattery', {}, { quiet: true }).then(apply);
      }, 3000);
      UI.listen('battery', function (ev) { if (ev) apply(ev); });
    }
  };

  /* ============================================================
   * اطلاعات کامل گوشی
   * ============================================================ */
  P.deviceinfo = {
    title: 'اطلاعات گوشی', nav: 'more', parent: 'more',
    render: function (host) {
      var sc = UI.scope();
      var holder = UI.el('div');
      var sk = UI.skeleton(holder, 'cards');
      host.appendChild(holder);

      Promise.all([
        UI.call('getDeviceInfo', {}, { quiet: true }),
        UI.call('getCpu', {}, { quiet: true }),
        UI.call('getMemory', {}, { quiet: true }),
        UI.call('getStorage', {}, { quiet: true }),
        UI.call('getBattery', {}, { quiet: true })
      ]).then(function (r) {
        if (!sc.alive) return;
        UI.clear(holder);
        if (!r[0]) {
          UI.error(holder, 'خواندن مشخصات دستگاه ناموفق بود.', function () { UI.navigate('deviceinfo', null, { force: true }); });
          return;
        }
        var D = r[0], C = r[1], M = r[2], S = r[3], B = r[4];
        var all = [];

        function infoCard(iconName, title, rows) {
          var c = UI.el('div', 'card');
          c.appendChild(cardHeader(iconName, title, ''));
          rows.forEach(function (row) {
            if (!row) return;
            c.appendChild(kvRow(row[0], row[1], row[2] !== false));
            all.push(row[0] + ': ' + String(row[3] !== undefined ? row[3] : '').replace(/<[^>]*>/g, ''));
          });
          holder.appendChild(c);
        }

        infoCard('phone', 'دستگاه', [
          ['سازنده', UI.esc(D.manufacturer || '—'), false, D.manufacturer],
          ['برند / مدل', UI.esc((D.brand || '—') + ' ' + (D.model || '')), false, D.brand + ' ' + D.model],
          ['کد دستگاه', UI.esc(D.device || '—'), false, D.device],
          ['برد / سخت‌افزار', UI.esc((D.board || '—') + ' / ' + (D.hardware || '—')), false, D.board + ' / ' + D.hardware],
          ['تراشه', UI.esc(D.soc || '—'), false, D.soc],
          ['معماری', UI.esc(D.abi || '—'), false, D.abi]
        ]);
        infoCard('gear', 'سیستم‌عامل', [
          ['اندروید', UI.esc(D.androidVersion || '—') + ' (API ' + UI.fa(D.apiLevel || 0) + ')', true, 'Android ' + D.androidVersion],
          ['پچ امنیتی', UI.esc(D.securityPatch || '—'), false, D.securityPatch],
          ['هسته', UI.esc(D.kernel || '—'), false, D.kernel],
          ['نوع بیلد', UI.esc(D.buildTags || '—'), false, D.buildTags],
          ['زمان روشن بودن', UI.esc(UI.durFmt(D.uptimeMs || 0)), true, UI.durFmt(D.uptimeMs)]
        ]);
        if (D.screen) {
          infoCard('phone', 'نمایشگر', [
            ['ابعاد', UI.fa(D.screen.width) + ' × ' + UI.fa(D.screen.height) + ' پیکسل', true, D.screen.width + 'x' + D.screen.height],
            ['تراکم', UI.fa(D.screen.densityDpi) + ' dpi', true, D.screen.densityDpi + ' dpi'],
            ['نرخ نوسازی', UI.fa(Math.round(D.screen.refreshRate || 0)) + ' هرتز', true, Math.round(D.screen.refreshRate) + ' Hz']
          ]);
        }
        if (C) {
          var cpuRows = [
            ['تعداد هسته', UI.fa(C.count) + ' هسته', true, C.count + ' cores'],
            ['مصرف فعلی', UI.fa(C.totalPct) + '٪', true, C.totalPct + '%'],
            ['فرکانس', UI.freqFmt(C.minMhz) + ' تا ' + UI.freqFmt(C.maxMhz), true, C.minMhz + '-' + C.maxMhz + ' MHz'],
            ['فرمانده', UI.esc(C.governor || '—'), false, C.governor]
          ];
          infoCard('cpu', 'پردازنده', cpuRows);
        }
        if (M) {
          infoCard('ram', 'حافظه', [
            ['کل رم', UI.bytesFmt(M.totalBytes), true, M.totalBytes],
            ['آزاد', UI.bytesFmt(M.availBytes), true, M.availBytes],
            ['مصرف', UI.fa(M.usedPct) + '٪', true, M.usedPct + '%'],
            ['کش', UI.bytesFmt(M.cachedBytes), true, M.cachedBytes],
            ['Swap', UI.bytesFmt(M.swapFreeBytes) + ' از ' + UI.bytesFmt(M.swapTotalBytes), true, M.swapFreeBytes + '/' + M.swapTotalBytes]
          ]);
        }
        if (S && S.internal) {
          var stRows = [
            ['حافظه داخلی', UI.bytesFmt(S.internal.totalBytes), true, S.internal.totalBytes],
            ['آزاد', UI.bytesFmt(S.internal.freeBytes), true, S.internal.freeBytes]
          ];
          (S.volumes || []).forEach(function (v) {
            stRows.push([UI.esc(v.label || 'درایو'), UI.bytesFmt(v.freeBytes) + ' آزاد از ' + UI.bytesFmt(v.totalBytes), true, v.label]);
          });
          infoCard('storage', 'ذخیره‌سازی', stRows);
        }
        if (D.gpu) {
          infoCard('box', 'گرافیک', [
            ['رندرکننده', UI.esc(D.gpu.renderer || '—'), false, D.gpu.renderer],
            ['سازنده', UI.esc(D.gpu.vendor || '—'), false, D.gpu.vendor]
          ]);
        }
        if (B) {
          infoCard('battery', 'باتری', [
            ['سطح', UI.fa(B.levelPct) + '٪', true, B.levelPct + '%'],
            ['دما', UI.fa(Math.round(B.tempC * 10) / 10) + '°', true, B.tempC],
            ['ولتاژ', UI.fa(B.voltageV) + ' ولت', true, B.voltageV],
            ['ظرفیت', UI.fa(B.chargeCounterMAh || 0) + ' میلی‌آمپرساعت', true, B.chargeCounterMAh],
            ['دوره‌های شارژ', UI.fa(B.cycleCount || 0), true, B.cycleCount],
            ['فناوری', UI.esc(B.technology || '—'), false, B.technology]
          ]);
        }

        var copyBtn = UI.el('button', 'btn btn-primary btn-block', UI.iconSvg('copy', 18) + '<span>کپی مشخصات</span>');
        copyBtn.type = 'button';
        copyBtn.addEventListener('click', function () {
          var txt = 'ManjarOS — مشخصات گوشی\n' + all.join('\n');
          UI.call('shareText', { text: txt }).then(function (res) {
            if (res && res.ok !== false) UI.toast('مشخصات برای اشتراک‌گذاری آماده شد', 'ok');
          });
        });
        holder.appendChild(copyBtn);
      });
    }
  };

  /* ============================================================
   * تنظیمات
   * ============================================================ */
  var PERM_DEFS = [
    { kind: 'manageStorage', icon: 'storage', title: 'دسترسی همه فایل‌ها', desc: 'برای اسکن عمیق و پاکسازی فایل‌ها' },
    { kind: 'usageAccess', icon: 'clock', title: 'دسترسی استفاده', desc: 'برای نمایش آمار مصرف برنامه‌ها' },
    { kind: 'notifications', icon: 'bell', title: 'اعلان‌ها', desc: 'برای یادآور و نتیجه پاکسازی خودکار' },
    { kind: 'overlay', icon: 'layers', title: 'نمایش روی برنامه‌های دیگر', desc: 'برای شمارنده شناور FPS' },
    { kind: 'writeSettings', icon: 'gear', title: 'تغییر تنظیمات سیستم', desc: 'برای افزایش روشنایی در حالت بازی' },
    { kind: 'dndAccess', icon: 'moon', title: 'مزاحم نشو', desc: 'برای سکوت اعلان‌ها هنگام بازی' }
  ];

  P.settings = {
    title: 'تنظیمات', nav: 'more', parent: 'more',
    render: function (host) {
      var sc = UI.scope();

      host.appendChild(sec('دسترسی‌ها'));
      var permCardBox = UI.el('div', 'card tight');
      host.appendChild(permCardBox);

      function permRowEl(def, granted, onOpen, neutral) {
        var row = UI.el('div', 'row-item');
        row.appendChild(UI.el('span', 'menu-ic', UI.iconSvg(def.icon, 18)));
        var m = UI.el('div', 'ri-main');
        m.appendChild(UI.el('div', 'ri-title', UI.esc(def.title)));
        m.appendChild(UI.el('div', 'ri-sub', UI.esc(def.desc)));
        row.appendChild(m);
        var side = UI.el('div', 'ri-side');
        var st = UI.chip(neutral ? 'نامشخص' : (granted ? 'فعال' : 'غیرفعال'), neutral ? '' : (granted ? 'ok' : 'danger'));
        side.appendChild(st);
        var ob = UI.el('button', 'btn btn-ghost btn-xs', '<span>باز کردن</span>');
        ob.type = 'button';
        ob.addEventListener('click', function () {
          UI.call('openPermission', { kind: def.kind }, { quiet: true }).then(function (r) {
            if (r && r.ok !== false) UI.toast('تنظیمات مربوطه باز شد', 'info');
          });
        });
        side.appendChild(ob);
        row.appendChild(side);
        return {
          el: row,
          set: function (g) {
            st.textContent = ' ' + (g ? 'فعال' : 'غیرفعال');
            st.className = 'chip ' + (g ? 'ok' : 'danger');
          }
        };
      }

      var permRows = {};
      function buildPermRows(perms, shizukuGranted) {
        UI.clear(permCardBox);
        PERM_DEFS.forEach(function (def) {
          var g = !!(perms && perms[def.kind]);
          var r = permRowEl(def, g, null, false);
          permRows[def.kind] = r;
          permCardBox.appendChild(r.el);
        });
        /* Shizuku */
        var shRow = permRowEl({ kind: 'shizuku', icon: 'terminal', title: 'Shizuku', desc: 'برای عملیات پیشرفته: توقف اجباری، غیرفعال‌سازی برنامه‌های سیستمی' }, shizukuGranted, null, false);
        permRows.shizuku = shRow;
        permCardBox.appendChild(shRow.el);
        /* باتری — وضعیت فقط از رخداد permResult */
        var batRow = permRowEl({ kind: 'batteryOpt', icon: 'battery', title: 'بهینه‌سازی باتری', desc: 'برای پروفایل‌های مصرف؛ وضعیت پس از باز کردن تنظیمات به‌روز می‌شود' }, UI.permState.batteryOpt === true, null, UI.permState.batteryOpt === undefined);
        permRows.batteryOpt = batRow;
        permCardBox.appendChild(batRow.el);
      }

      function refreshPerms() {
        Promise.all([
          UI.call('getPermissions', {}, { quiet: true }),
          UI.call('shizukuStatus', {}, { quiet: true })
        ]).then(function (arr) {
          if (!sc.alive) return;
          var perms = (arr[0] && arr[0].permissions) || {};
          var shiz = !!(arr[1] && arr[1].granted);
          buildPermRows(perms, shiz);
        });
      }
      refreshPerms();

      UI.listen('permResult', function (ev) {
        if (!ev || !sc.alive) return;
        UI.permState[ev.kind] = !!ev.granted;
        if (ev.kind === 'shizuku') shizukuCache = !!ev.granted;
        refreshPerms();
      });

      /* پاکسازی خودکار */
      host.appendChild(sec('رفتار برنامه'));
      var acCard = UI.el('div', 'card');
      acCard.appendChild(cardHeader('bell', 'پاکسازی خودکار', 'اجرای خودکار پاکسازی کش هر ۱۵ دقیقه'));
      var acRow = UI.el('div', 'btn-row');
      acRow.style.justifyContent = 'space-between';
      acRow.appendChild(UI.el('div', 'ri-title', 'فعال‌سازی پاکسازی خودکار'));
      var acSw = UI.switchCtl({ checked: false, managed: true });
      acRow.appendChild(acSw.el);
      acCard.appendChild(acRow);
      var acNote = UI.el('div', 'opt-d', '—');
      acCard.appendChild(acNote);
      var acPermSlot = UI.el('div');
      acCard.appendChild(acPermSlot);
      host.appendChild(acCard);

      UI.call('getAutoClean', {}, { quiet: true }).then(function (ac) {
        if (!sc.alive || !ac) return;
        acSw.set(!!ac.enabled);
        acNote.textContent = ac.enabled ? 'فعال — آخرین اجرا: ' + UI.timeFmt(ac.lastRunTime) : 'غیرفعال';
        if (ac.enabled) {
          UI.call('getPermissions', {}, { quiet: true }).then(function (pr) {
            if (!sc.alive) return;
            if (!(pr && pr.permissions && pr.permissions.notifications)) {
              acPermSlot.appendChild(UI.permCard({
                icon: 'bell', title: 'دسترسی اعلان‌ها',
                desc: 'برای اطلاع‌رسانی پاکسازی خودکار لازم است.',
                granted: false,
                onOpen: function () { UI.call('openPermission', { kind: 'notifications' }); }
              }));
            }
          });
        }
      });
      acSw.el.addEventListener('click', function () {
        var v = !acSw.isOn();
        UI.call('setAutoClean', { enabled: v, intervalMin: 15 }, { quiet: true }).then(function (res) {
          acSw.set(!!(res && res.enabled));
          if (res && res.enabled) {
            acNote.textContent = 'فعال — هر ۱۵ دقیقه';
            UI.toast('پاکسازی خودکار فعال شد', 'ok');
          } else if (res) {
            acNote.textContent = 'غیرفعال';
            UI.toast('پاکسازی خودکار خاموش شد', 'info');
            UI.clear(acPermSlot);
          }
        });
      });

      /* سرعت انیمیشن سیستم */
      var animCard = UI.el('div', 'card');
      animCard.appendChild(cardHeader('zap', 'سرعت انیمیشن سیستم', 'سرعت انیمیشن‌های اندروید — نیاز به Shizuku'));
      var animSeg = UI.segmented({
        options: [
          { value: 0, label: 'خاموش' }, { value: 0.5, label: '۰٫۵×' },
          { value: 0.75, label: '۰٫۷۵×' }, { value: 1, label: '۱×' }
        ],
        value: parseFloat(Store.getPref('animScale', '1')) || 1,
        onChange: function (v) {
          UI.call('setAnimationScale', { scale: v }, { quiet: true }).then(function (res) {
            if (res && res.ok) {
              Store.setPref('animScale', String(v));
              UI.toast('سرعت انیمیشن اعمال شد', 'ok');
            } else {
              UI.toast((res && res.message) || 'تغییر انیمیشن به Shizuku یا روت نیاز دارد', 'warn');
              UI.clear(animPermSlot);
              animPermSlot.appendChild(UI.permCard({
                icon: 'terminal', title: 'دسترسی Shizuku',
                desc: 'برای تغییر سرعت انیمیشن‌های سیستم لازم است.',
                granted: false,
                onOpen: function () {
                  UI.call('shizukuRequest', {}, { quiet: true }).then(function (r) {
                    if (r && r.granted) { shizukuCache = true; UI.toast('Shizuku فعال شد؛ دوباره تلاش کنید', 'ok'); }
                  });
                }
              }));
            }
          });
        }
      });
      animCard.appendChild(animSeg.el);
      var animPermSlot = UI.el('div');
      animCard.appendChild(animPermSlot);
      host.appendChild(animCard);

      /* حساب */
      host.appendChild(sec('حساب'));
      var accCard = UI.el('div', 'card tight');
      var outBtn = UI.el('button', 'btn btn-danger btn-block', UI.iconSvg('logout', 18) + '<span>خروج از حساب</span>');
      outBtn.type = 'button';
      outBtn.addEventListener('click', function () {
        UI.confirm({
          title: 'خروج از حساب؟', text: 'داده‌های حساب روی دستگاه می‌مانند.',
          okText: 'خروج', danger: true, icon: 'logout'
        }).then(function (ok) {
          if (!ok) return;
          Store.logout();
          UI.toast('از حساب خارج شدید', 'info');
          UI.navigate('login');
        });
      });
      accCard.appendChild(outBtn);
      host.appendChild(accCard);

      /* درباره */
      host.appendChild(sec('درباره'));
      var abCard = UI.el('div', 'card');
      var verRow = UI.el('div', 'kv');
      verRow.appendChild(UI.el('span', 'kv-k', 'نسخه برنامه'));
      var verVal = UI.el('span', 'kv-v fa', '۱٫۱٫۰');
      verRow.appendChild(verVal);
      abCard.appendChild(verRow);
      abCard.appendChild(kvRow('سازنده', 'Amirxhossein88'));
      var repoBtn = UI.el('button', 'btn btn-ghost btn-block mt8', UI.iconSvg('link', 18) + '<span>مخزن پروژه در گیت‌هاب</span>');
      repoBtn.type = 'button';
      repoBtn.addEventListener('click', function () {
        UI.call('openUrl', { url: 'https://github.com/Amirxhossein88/ManjarOS' });
      });
      abCard.appendChild(repoBtn);
      host.appendChild(abCard);
    }
  };

  /* ============================================================
   * درباره
   * ============================================================ */
  P.about = {
    title: 'درباره', nav: 'more', parent: 'more',
    render: function (host) {
      var sc = UI.scope();
      var box = UI.el('div', 'card boost-wrap');
      var logo = document.createElement('img');
      logo.src = 'img/logo.png';
      logo.alt = 'ManjarOS';
      logo.style.width = '72px';
      logo.style.height = '72px';
      logo.style.objectFit = 'contain';
      logo.style.filter = 'drop-shadow(0 8px 30px rgba(255,106,43,.4))';
      box.appendChild(logo);
      box.appendChild(UI.el('div', 'splash-name', 'ManjarOS'));
      box.appendChild(UI.el('div', 'boost-sub', 'بهینه‌ساز واقعی گوشی — نظارت، پاکسازی و کنترل کامل منابع'));
      var verLine = UI.el('div', 'mt8');
      verLine.appendChild(UI.chip('نسخه ۱٫۱٫۰', 'grad'));
      box.appendChild(verLine);
      host.appendChild(box);

      var info = UI.el('div', 'card');
      info.appendChild(kvRow('سازنده و نگهدارنده', 'Amirxhossein88'));
      info.appendChild(kvRow('مخزن پروژه', 'github.com/Amirxhossein88/ManjarOS'));
      host.appendChild(info);

      var note = UI.el('div', 'card tight');
      note.appendChild(UI.el('div', 'act-text', 'همه اعداد نمایش‌داده‌شده در ManjarOS مستقیماً از سیستم‌عامل خوانده می‌شوند؛ هیچ عددی ساختگی یا تخمینی نمایش داده نمی‌شود. برای عملیات پیشرفته (توقف اجباری و حذف برنامه‌های سیستمی) به Shizuku یا روت نیاز است.'));
      host.appendChild(note);

      var repo = UI.el('button', 'btn btn-soft btn-block', UI.iconSvg('link', 18) + '<span>مشاهده مخزن در گیت‌هاب</span>');
      repo.type = 'button';
      repo.addEventListener('click', function () {
        UI.call('openUrl', { url: 'https://github.com/Amirxhossein88/ManjarOS' });
      });
      host.appendChild(repo);
    }
  };

  window.Pages = P;
})();
