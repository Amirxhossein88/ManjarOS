/* ============================================================
 * ManjarOS — ui.js
 * اجزای مشترک رابط: Router، توست، شیت، مودال، اسکلت، رینگ،
 * نمودار، سوییچ، سگمنت، قالب‌بندی اعداد فارسی و...
 * هیچ منطق صفحه‌ای اینجا نیست (صفحه‌ها در pages.js)
 * ============================================================ */
(function () {
  'use strict';

  /* ============================================================
   * ۱) قالب‌بندی فارسی
   * ============================================================ */
  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

  function fa(v) {
    if (v === null || v === undefined) return '—';
    return String(v).replace(/[0-9]/g, function (d) { return FA_DIGITS[+d]; });
  }

  function round1(n) {
    var r = Math.round(n * 10) / 10;
    return (r % 1 === 0) ? String(Math.round(r)) : String(r).replace('.', '٫');
  }
  function round2(n) {
    var r = Math.round(n * 100) / 100;
    return (r % 1 === 0) ? String(Math.round(r)) : String(r).replace('.', '٫');
  }

  function bytesFmt(b) {
    if (b === null || b === undefined || isNaN(b)) return '—';
    b = Number(b);
    if (b < 0) b = 0;
    if (b < 1024) return fa(Math.round(b)) + ' بایت';
    if (b < 1048576) return fa(round1(b / 1024)) + ' کیلوبایت';
    if (b < 1073741824) return fa(round1(b / 1048576)) + ' مگابایت';
    return fa(round2(b / 1073741824)) + ' گیگابایت';
  }

  function durFmt(ms) {
    if (!ms || ms < 0) return '۰ دقیقه';
    var s = Math.floor(ms / 1000);
    if (s < 60) return fa(s) + ' ثانیه';
    var m = Math.floor(s / 60);
    if (m < 60) return fa(m) + ' دقیقه';
    var h = Math.floor(m / 60);
    if (h < 24) {
      var rm = m % 60;
      if (rm > 0) return fa(h) + ' ساعت و ' + fa(rm) + ' دقیقه';
      return fa(h) + ' ساعت';
    }
    return fa(Math.floor(h / 24)) + ' روز';
  }

  function timeFmt(ts) {
    if (!ts) return '—';
    var diff = Date.now() - Number(ts);
    if (diff < 0) diff = 0;
    if (diff < 45000) return 'همین حالا';
    if (diff < 3600000) return fa(Math.max(1, Math.floor(diff / 60000))) + ' دقیقه پیش';
    if (diff < 86400000) return fa(Math.floor(diff / 3600000)) + ' ساعت پیش';
    if (diff < 172800000) return 'دیروز';
    if (diff < 2592000000) return fa(Math.floor(diff / 86400000)) + ' روز پیش';
    if (diff < 5184000000) return fa(Math.floor(diff / 604800000)) + ' هفته پیش';
    return 'مدت‌ها پیش';
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function faSign(v, unit) {
    var n = Number(v);
    if (isNaN(n)) return '—';
    var s = n < 0 ? '−' + fa(Math.abs(n)) : fa(n);
    return unit ? s + ' ' + unit : s;
  }

  function freqFmt(mhz) {
    var n = Number(mhz);
    if (isNaN(n)) return '—';
    if (n >= 1000) return fa(round1(n / 1000)) + ' گیگاهرتز';
    return fa(Math.round(n)) + ' مگاهرتز';
  }

  /* ============================================================
   * ۲) آیکون‌های SVG سفارشی
   * ============================================================ */
  var ICONS = {
    home: '<path d="M4 11.4 12 4.6l8 6.8"/><path d="M6.2 10.4V19a1.2 1.2 0 0 0 1.2 1.2h9.2a1.2 1.2 0 0 0 1.2-1.2v-8.6"/><path d="M10 20.2v-4.6h4v4.6"/>',
    pulse: '<path d="M3 12.2h4.1l2.3-6 3.9 12 2.5-6H21"/>',
    grid: '<rect x="3.8" y="3.8" width="7" height="7" rx="2.2"/><rect x="13.2" y="3.8" width="7" height="7" rx="2.2"/><rect x="3.8" y="13.2" width="7" height="7" rx="2.2"/><rect x="13.2" y="13.2" width="7" height="7" rx="2.2"/>',
    broom: '<path d="M10 12.4 17.6 4.8a2.3 2.3 0 0 1 3.3 3.3l-7.5 7.5"/><path d="M9.3 15a3.2 3.2 0 0 0-3.2 3.2c0 1.5-1.1 2.3-2.4 2.5 1.2 1 2.7 1.6 4.3 1.6a4.2 4.2 0 0 0 4.2-4.2A3.2 3.2 0 0 0 9.3 15z"/>',
    dots: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    back: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
    fwd: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="6.3"/><path d="m15.8 15.8 4.4 4.4"/>',
    sort: '<path d="M8 5.5v13"/><path d="M5 15.5l3 3 3-3"/><path d="M16 18.5v-13"/><path d="M13 8.5l3-3 3 3"/>',
    trash: '<path d="M4.5 6.8h15"/><path d="M9.7 6.8V5.4c0-.8.6-1.4 1.4-1.4h1.8c.8 0 1.4.6 1.4 1.4v1.4"/><path d="m6.3 6.8.9 12.1c.1 1 .9 1.7 1.9 1.7h5.8c1 0 1.8-.7 1.9-1.7l.9-12.1"/><path d="M10 11v6M14 11v6"/>',
    play: '<path d="M8.5 5.8v12.4c0 .5.5.8.9.5l10-6.2a.6.6 0 0 0 0-1l-10-6.2a.6.6 0 0 0-.9.5z"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2.2"/>',
    info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11.2V16"/><path d="M12 8.1v.2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6"/>',
    shield: '<path d="M12 3.4 19 6.2v5.3c0 4.6-2.9 7.7-7 9.3-4.1-1.6-7-4.7-7-9.3V6.2z"/><path d="M9.2 12l2 2 3.6-3.8"/>',
    battery: '<rect x="3" y="8" width="14.5" height="8.5" rx="2.2"/><path d="M20.8 10.6v3.4"/><path d="M6 10.8h5.5"/>',
    cpu: '<rect x="6.4" y="6.4" width="11.2" height="11.2" rx="2.4"/><rect x="10.1" y="10.1" width="3.8" height="3.8" rx="1"/><path d="M9.5 3.4v3M14.5 3.4v3M9.5 17.6v3M14.5 17.6v3M3.4 9.5h3M3.4 14.5h3M17.6 9.5h3M17.6 14.5h3"/>',
    thermo: '<path d="M10.3 4.6a1.7 1.7 0 0 1 3.4 0v8.1a4 4 0 1 1-3.4 0z"/><circle cx="12" cy="16.4" r="1.7" fill="currentColor" stroke="none"/>',
    storage: '<rect x="3.4" y="4.4" width="17.2" height="6.4" rx="2"/><rect x="3.4" y="13.2" width="17.2" height="6.4" rx="2"/><path d="M6.8 7.6h.2M6.8 16.4h.2"/>',
    wifi: '<path d="M4 9.6c4.6-4 11.4-4 16 0"/><path d="M6.9 13c3-2.6 7.2-2.6 10.2 0"/><path d="M9.7 16.3c1.4-1.1 3.2-1.1 4.6 0"/><circle cx="12" cy="19.2" r="1.2" fill="currentColor" stroke="none"/>',
    game: '<path d="M7.8 7.2h8.4c3 0 5.2 2.4 5.3 5.5.1 3-1.7 5.6-3.8 5.6-1.4 0-2.2-.9-2.9-1.9l-.7-1h-4.2l-.7 1c-.7 1-1.5 1.9-2.9 1.9-2.1 0-3.9-2.6-3.8-5.6.1-3.1 2.3-5.5 5.3-5.5z"/><path d="M8.3 10.6v3.2M6.7 12.2h3.2"/><path d="M15.3 11.4h.2M17.4 13.5h.2"/>',
    moon: '<path d="M19.9 13.6A8 8 0 1 1 10.4 4a6.6 6.6 0 0 0 9.5 9.6z"/>',
    sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.4v2M12 18.6v2M3.4 12h2M18.6 12h2M5.9 5.9l1.4 1.4M16.7 16.7l1.4 1.4M18.1 5.9l-1.4 1.4M7.3 16.7l-1.4 1.4"/>',
    eye: '<path d="M2.8 12S6.3 6.6 12 6.6 21.2 12 21.2 12 17.7 17.4 12 17.4 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.5"/>',
    eyeOff: '<path d="M2.8 12S6.3 6.6 12 6.6c1.7 0 3.2.5 4.4 1.2M21.2 12S17.7 17.4 12 17.4c-1.7 0-3.2-.5-4.4-1.2"/><path d="M4 20 20 4"/>',
    zap: '<path d="M13.2 2.8 5.6 13.4h5.2L10.8 21.2 18.4 10.6h-5.2z"/>',
    gauge: '<path d="M4.4 14.8a7.8 7.8 0 1 1 15.2 0"/><path d="m12 14.8 3.6-4.4"/><path d="M4.4 18.6h15.2"/>',
    clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l2.9 1.9"/>',
    refresh: '<path d="M19.8 12a7.8 7.8 0 1 1-2.2-5.4"/><path d="M20 3.6V8h-4.4"/>',
    check: '<path d="m5.2 12.6 4.4 4.4 9.2-9.6"/>',
    copy: '<rect x="9" y="9" width="11.4" height="11.4" rx="2.4"/><path d="M5.4 15H5A1.6 1.6 0 0 1 3.4 13.4V5A1.6 1.6 0 0 1 5 3.4h8.4A1.6 1.6 0 0 1 15 5v.4"/>',
    logout: '<path d="M14.8 8.2V5.6c0-.9-.7-1.6-1.6-1.6H6.2c-.9 0-1.6.7-1.6 1.6v12.8c0 .9.7 1.6 1.6 1.6h7c.9 0 1.6-.7 1.6-1.6v-2.6"/><path d="M10.4 12h9.4M17 9.2 19.8 12 17 14.8"/>',
    user: '<circle cx="12" cy="8.4" r="3.6"/><path d="M4.8 19.8c1.3-3.3 4-5 7.2-5s5.9 1.7 7.2 5"/>',
    phone: '<rect x="7" y="3.2" width="10" height="17.6" rx="2.6"/><path d="M10.6 17.8h2.8"/>',
    bell: '<path d="M6.2 10.2a5.8 5.8 0 0 1 11.6 0c0 3.9 1.4 5.3 1.9 6H4.3c.5-.7 1.9-2.1 1.9-6z"/><path d="M10 19.4a2.1 2.1 0 0 0 4 0"/>',
    layers: '<path d="m12 3.6 8.6 4.3L12 12.2 3.4 7.9z"/><path d="M3.4 12.6 12 16.9l8.6-4.3"/><path d="M3.4 17 12 21.3 20.6 17"/>',
    flame: '<path d="M12.2 3.4c.9 3-3.7 4.6-3.7 9a5.5 5.5 0 0 0 11 0c0-2.6-1.2-4.2-2.4-5.4-.3 1.2-1 2-2.1 2.3.6-2.4-.4-4.6-2.8-5.9z"/>',
    terminal: '<rect x="3.2" y="4.4" width="17.6" height="15.2" rx="2.4"/><path d="m7 9.6 3 2.6-3 2.6"/><path d="M12.6 15.2h4.2"/>',
    link: '<path d="M13.6 5.6H19v5.4"/><path d="M19 5.6 11.4 13.2"/><path d="M9.2 6.4H6.6C5.7 6.4 5 7.1 5 8v10c0 .9.7 1.6 1.6 1.6h10c.9 0 1.6-.7 1.6-1.6v-2.6"/>',
    warn: '<path d="M12 3.9 21 19.3a1.1 1.1 0 0 1-1 1.7H4a1.1 1.1 0 0 1-1-1.7z"/><path d="M12 9.6v4.6"/><path d="M12 16.9v.2"/>',
    db: '<ellipse cx="12" cy="6" rx="7.6" ry="2.8"/><path d="M4.4 6v12c0 1.5 3.4 2.8 7.6 2.8s7.6-1.3 7.6-2.8V6"/><path d="M4.4 12c0 1.5 3.4 2.8 7.6 2.8s7.6-1.3 7.6-2.8"/>',
    sparkle: '<path d="M12 3.6 13.9 9l5.4 1.9-5.4 1.9L12 18.2l-1.9-5.4L4.7 10.9 10.1 9z"/><path d="m18.6 16.2.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    key: '<circle cx="8.4" cy="14.4" r="3.9"/><path d="m11.2 11.6 8.2-8.2"/><path d="m16.4 6.4 2.4 2.4M13.6 9.2l1.7 1.7"/>',
    box: '<path d="M12 3.4 20 7.6v8.8L12 20.6 4 16.4V7.6z"/><path d="M4 7.6 12 12l8-4.4M12 12v8.6"/>',
    ram: '<rect x="3.4" y="7" width="17.2" height="8" rx="2"/><path d="M6.5 15v2.4M10.2 15v2.4M13.8 15v2.4M17.5 15v2.4"/><path d="M7 10.5h2.5M11 10.5h2.5M15 10.5h2.5"/>',
    minus: '<path d="M6 12h12"/>'
  };

  function iconSvg(name, size, cls) {
    var p = ICONS[name] || ICONS.info;
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  function icon(name, size, cls) {
    var d = document.createElement('span');
    d.style.display = 'inline-flex';
    d.style.lineHeight = '0';
    d.innerHTML = iconSvg(name, size, cls);
    return d;
  }

  /* ============================================================
   * ۳) کمک‌های DOM
   * ============================================================ */
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined && html !== null) n.innerHTML = html;
    return n;
  }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function append(parent, list) {
    for (var i = 0; i < list.length; i++) if (list[i]) parent.appendChild(list[i]);
    return parent;
  }
  function reduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ============================================================
   * ۴) توست (صف)
   * ============================================================ */
  var toastHost = null;
  function toast(msg, type) {
    if (!toastHost) toastHost = qs('#toastHost') || document.body;
    while (toastHost.children.length >= 3) toastHost.removeChild(toastHost.firstChild);
    var t = el('div', 'toast ' + (type || 'info'));
    var icName = type === 'ok' ? 'check' : (type === 'danger' || type === 'warn') ? 'warn' : 'info';
    var ic = el('span', 't-ic'); ic.innerHTML = iconSvg(icName, 17);
    t.appendChild(ic);
    t.appendChild(el('span', '', esc(msg)));
    toastHost.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 280);
    }, 2700);
  }

  /* ============================================================
   * ۵) لایه اورلی (شیت / مودال) + مدیریت Back
   * ============================================================ */
  var overlayStack = [];
  var overlayHost = null;

  function registerOverlay(closeFn) { overlayStack.push(closeFn); }
  function unregisterOverlay(closeFn) {
    var i = overlayStack.indexOf(closeFn);
    if (i >= 0) overlayStack.splice(i, 1);
  }
  function closeOverlays() {
    var arr = overlayStack.slice();
    for (var i = 0; i < arr.length; i++) { try { arr[i](); } catch (e) {} }
    overlayStack.length = 0;
  }

  function sheet(opts) {
    opts = opts || {};
    if (!overlayHost) overlayHost = qs('#overlayHost') || document.body;
    var ovl = el('div', 'ovl');
    var sh = el('div', 'sheet');
    sh.appendChild(el('div', 'sheet-grip'));
    if (opts.title || opts.sub) {
      var h = el('div', 'sheet-h');
      if (opts.avatar) h.appendChild(opts.avatar);
      var m = el('div', 'grow');
      m.appendChild(el('div', 'card-title', esc(opts.title || '')));
      if (opts.sub) m.appendChild(el('div', 'card-sub ltr', esc(opts.sub)));
      h.appendChild(m);
      if (opts.headerExtra) h.appendChild(opts.headerExtra);
      sh.appendChild(h);
    }
    var body = el('div', 'sheet-b');
    if (opts.node) body.appendChild(opts.node);
    else if (opts.html) body.innerHTML = opts.html;
    sh.appendChild(body);
    ovl.appendChild(sh);
    overlayHost.appendChild(ovl);
    requestAnimationFrame(function () { ovl.classList.add('show'); });

    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      ovl.classList.remove('show');
      unregisterOverlay(close);
      setTimeout(function () { if (ovl.parentNode) ovl.parentNode.removeChild(ovl); }, 260);
      if (opts.onClose) { try { opts.onClose(); } catch (e) {} }
    }
    ovl.addEventListener('click', function (e) { if (e.target === ovl) close(); });
    registerOverlay(close);
    return close;
  }

  function confirmModal(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (!overlayHost) overlayHost = qs('#overlayHost') || document.body;
      var ovl = el('div', 'ovl center');
      var mc = el('div', 'modal-card');
      var mic = el('div', 'modal-ic' + (opts.danger ? ' danger' : ''));
      mic.innerHTML = iconSvg(opts.icon || (opts.danger ? 'warn' : 'info'), 22);
      mc.appendChild(mic);
      mc.appendChild(el('div', 'modal-title', esc(opts.title || 'تأیید')));
      if (opts.text) mc.appendChild(el('div', 'modal-text', esc(opts.text)));
      var acts = el('div', 'modal-actions');
      var no = el('button', 'btn btn-ghost', esc(opts.cancelText || 'انصراف'));
      var yes = el('button', 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary'), esc(opts.okText || 'تأیید'));
      no.type = 'button'; yes.type = 'button';
      acts.appendChild(no); acts.appendChild(yes);
      mc.appendChild(acts);
      ovl.appendChild(mc);
      overlayHost.appendChild(ovl);
      requestAnimationFrame(function () { ovl.classList.add('show'); });

      var done = false;
      function finish(v) {
        if (done) return;
        done = true;
        ovl.classList.remove('show');
        unregisterOverlay(close);
        setTimeout(function () { if (ovl.parentNode) ovl.parentNode.removeChild(ovl); }, 260);
        resolve(v);
      }
      function close() { finish(false); }
      yes.addEventListener('click', function () { haptic(12); finish(true); });
      no.addEventListener('click', function () { finish(false); });
      ovl.addEventListener('click', function (e) { if (e.target === ovl) finish(false); });
      registerOverlay(close);
    });
  }

  /* مودال نتیجه با شمارنده اعداد */
  function resultModal(opts) {
    opts = opts || {};
    if (!overlayHost) overlayHost = qs('#overlayHost') || document.body;
    var ovl = el('div', 'ovl center');
    var mc = el('div', 'modal-card');
    var mic = el('div', 'modal-ic ' + (opts.iconCls || 'ok'));
    mic.innerHTML = iconSvg(opts.icon || 'check', 22);
    mc.appendChild(mic);
    mc.appendChild(el('div', 'modal-title', esc(opts.title || 'انجام شد')));
    if (opts.sub) mc.appendChild(el('div', 'modal-text', esc(opts.sub)));
    (opts.rows || []).forEach(function (r) {
      var row = el('div', 'res-row');
      row.appendChild(el('span', 'res-lab', esc(r.label)));
      var valWrap = el('span', 'res-val');
      row.appendChild(valWrap);
      if (r.suffix) {
        var sp = el('span', 'res-sfx', ' ' + esc(r.suffix));
        valWrap.appendChild(sp);
        var num = document.createTextNode('');
        valWrap.insertBefore(num, sp);
        countUp(num, r.value, function (v) { return fa(v); }, 950);
      } else {
        countUp(valWrap, r.value, function (v) { return fa(v); }, 950);
      }
      mc.appendChild(row);
    });
    if (opts.note) mc.appendChild(el('div', 'res-note', esc(opts.note)));
    var acts = el('div', 'modal-actions');
    var ok = el('button', 'btn btn-primary btn-block', esc(opts.okText || 'متوجه شدم'));
    ok.type = 'button';
    acts.appendChild(ok);
    mc.appendChild(acts);
    ovl.appendChild(mc);
    overlayHost.appendChild(ovl);
    requestAnimationFrame(function () { ovl.classList.add('show'); });

    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      ovl.classList.remove('show');
      unregisterOverlay(close);
      setTimeout(function () { if (ovl.parentNode) ovl.parentNode.removeChild(ovl); }, 260);
      if (opts.onClose) { try { opts.onClose(); } catch (e) {} }
    }
    ok.addEventListener('click', function () { haptic(10); close(); });
    ovl.addEventListener('click', function (e) { if (e.target === ovl) close(); });
    registerOverlay(close);
    return close;
  }

  /* ============================================================
   * ۶) اسکلت / خالی / خطا / کارت دسترسی
   * ============================================================ */
  function skeleton(host, kind) {
    var box = el('div');
    var i, row;
    if (kind === 'cards') {
      var g = el('div', 'stats-grid');
      for (i = 0; i < 4; i++) {
        row = el('div', 'card');
        row.style.margin = '0';
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '11px';
        row.appendChild(el('div', 'sk sk-av'));
        var lines = el('div', 'sk-lines');
        lines.appendChild(el('div', 'sk sk-l1'));
        lines.appendChild(el('div', 'sk sk-l2'));
        row.appendChild(lines);
        g.appendChild(row);
      }
      box.appendChild(g);
      box.appendChild(el('div', 'sk sk-block'));
    } else {
      for (i = 0; i < 6; i++) {
        row = el('div', 'sk-row');
        row.appendChild(el('div', 'sk sk-av'));
        var lines2 = el('div', 'sk-lines');
        lines2.appendChild(el('div', 'sk sk-l1'));
        lines2.appendChild(el('div', 'sk sk-l2'));
        row.appendChild(lines2);
        box.appendChild(row);
      }
    }
    if (host) host.appendChild(box);
    return box;
  }

  function empty(host, iconName, title, desc) {
    var s = el('div', 'state');
    var ic = el('div', 'state-ic');
    ic.innerHTML = iconSvg(iconName || 'box', 24);
    s.appendChild(ic);
    s.appendChild(el('div', 'state-t', esc(title || 'چیزی پیدا نشد')));
    if (desc) s.appendChild(el('div', 'state-d', esc(desc)));
    if (host) host.appendChild(s);
    return s;
  }

  function error(host, desc, retry) {
    var s = el('div', 'state');
    var ic = el('div', 'state-ic');
    ic.innerHTML = iconSvg('warn', 24);
    s.appendChild(ic);
    s.appendChild(el('div', 'state-t', 'مشکلی پیش آمد'));
    s.appendChild(el('div', 'state-d', esc(desc || 'دریافت داده از هسته برنامه ناموفق بود.')));
    if (retry) {
      var b = el('button', 'btn btn-soft btn-sm mt8', iconSvg('refresh', 15) + '<span>تلاش مجدد</span>');
      b.type = 'button';
      b.addEventListener('click', function () { retry(); });
      s.appendChild(b);
    }
    if (host) host.appendChild(s);
    return s;
  }

  function permCard(opts) {
    opts = opts || {};
    var c = el('div', 'pcard' + (opts.granted ? ' ok' : ''));
    var ic = el('div', 'pcard-ic');
    ic.innerHTML = iconSvg(opts.icon || 'shield', 18);
    c.appendChild(ic);
    var main = el('div', 'pcard-main');
    main.appendChild(el('div', 'pcard-t', esc(opts.title || 'دسترسی لازم است')));
    if (opts.desc) main.appendChild(el('div', 'pcard-d', esc(opts.desc)));
    c.appendChild(main);
    if (opts.granted) {
      c.appendChild(el('span', 'chip ok', iconSvg('check', 13) + '<span>فعال</span>'));
    } else if (opts.onOpen) {
      var b = el('button', 'btn btn-soft btn-xs', '<span>' + esc(opts.openLabel || 'اعطای دسترسی') + '</span>');
      b.type = 'button';
      b.addEventListener('click', function () { haptic(8); opts.onOpen(); });
      c.appendChild(b);
    }
    return c;
  }

  /* ============================================================
   * ۷) رینگ SVG / نوار / نمودار / شمارنده
   * ============================================================ */
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function ring(opts) {
    opts = opts || {};
    var size = opts.size || 64, stroke = opts.stroke || 6;
    var color = opts.color || '#FF6A2B', track = opts.track || 'rgba(255,255,255,.08)';
    var pct = clamp(opts.pct || 0, 0, 100);
    var r = (size - stroke) / 2, C = 2 * Math.PI * r;
    var wrap = el('div', 'ring-wrap');
    wrap.style.width = size + 'px';
    wrap.style.height = size + 'px';
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    function mk(cls, col) {
      var c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('cx', size / 2); c.setAttribute('cy', size / 2); c.setAttribute('r', r);
      c.setAttribute('fill', 'none'); c.setAttribute('stroke', col);
      c.setAttribute('stroke-width', stroke);
      if (cls) c.setAttribute('class', cls);
      return c;
    }
    var t = mk('rt', track);
    var p = mk('rc', color);
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-dasharray', C);
    p.setAttribute('stroke-dashoffset', C * (1 - pct / 100));
    svg.appendChild(t); svg.appendChild(p);
    wrap.appendChild(svg);
    if (opts.center) {
      var c2 = el('div', 'ring-center');
      if (typeof opts.center === 'string') c2.innerHTML = opts.center;
      else c2.appendChild(opts.center);
      wrap.appendChild(c2);
    }
    return {
      el: wrap,
      set: function (v) { p.setAttribute('stroke-dashoffset', C * (1 - clamp(v, 0, 100) / 100)); },
      setColor: function (cl) { p.setAttribute('stroke', cl); }
    };
  }

  function bar(opts) {
    opts = opts || {};
    var b = el('div', 'bar' + (opts.thin ? ' thin' : ''));
    var f = el('div', 'bar-fill');
    if (opts.color) f.style.background = opts.color;
    b.appendChild(f);
    return {
      el: b,
      set: function (v) { f.style.width = clamp(v, 0, 100) + '%'; },
      setColor: function (c) { f.style.background = c; }
    };
  }

  function hex2rgba(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* نمودار خطی canvas — سازگار با devicePixelRatio */
  function chart(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var max = opts.max || 100;
    var color = opts.color || '#FF6A2B';
    var data = [];
    var MAXPTS = 60;

    function draw() {
      var w = canvas.clientWidth || 300, h = canvas.clientHeight || 110;
      var W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W) canvas.width = W;
      if (canvas.height !== H) canvas.height = H;
      ctx.clearRect(0, 0, W, H);
      /* خطوط شبکه */
      ctx.strokeStyle = 'rgba(255,255,255,.055)';
      ctx.lineWidth = 1;
      for (var g = 1; g <= 3; g++) {
        var gy = Math.round(H * g / 4) + .5;
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      }
      if (data.length < 2) {
        ctx.fillStyle = 'rgba(255,255,255,.18)';
        ctx.font = Math.round(11 * dpr) + 'px Vazirmatn, Tahoma';
        ctx.textAlign = 'center';
        ctx.fillText('در حال جمع‌آوری داده…', W / 2, H / 2 + 4 * dpr);
        return;
      }
      var n = data.length;
      var step = W / (MAXPTS - 1);
      var x0 = W - (n - 1) * step;
      function px(i) { return x0 + i * step; }
      function py(v) { return H - 4 * dpr - (clamp(v, 0, max) / max) * (H - 10 * dpr); }
      /* پرکردن زیر خط */
      var grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, hex2rgba(color, .22));
      grad.addColorStop(1, hex2rgba(color, 0));
      ctx.beginPath();
      ctx.moveTo(px(0), py(data[0]));
      for (var i = 1; i < n; i++) ctx.lineTo(px(i), py(data[i]));
      ctx.lineTo(px(n - 1), H); ctx.lineTo(px(0), H); ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      /* خط اصلی */
      ctx.beginPath();
      ctx.moveTo(px(0), py(data[0]));
      for (var j = 1; j < n; j++) ctx.lineTo(px(j), py(data[j]));
      ctx.strokeStyle = color;
      ctx.lineWidth = 2 * dpr;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      /* نقطه آخر */
      ctx.beginPath();
      ctx.arc(px(n - 1), py(data[n - 1]), 3 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    return {
      push: function (v) {
        data.push(v);
        while (data.length > MAXPTS) data.shift();
        draw();
      },
      setData: function (arr) { data = (arr || []).slice(-MAXPTS); draw(); },
      draw: draw,
      clear: function () { data = []; draw(); }
    };
  }

  function countUp(node, to, fmt, dur) {
    if (!node) return;
    fmt = fmt || fa;
    dur = dur === undefined ? 900 : dur;
    var target = Number(to) || 0;
    if (reduced() || dur <= 0) { node.textContent = fmt(target); return; }
    var t0 = null;
    function step(ts) {
      if (!t0) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      node.textContent = fmt(Math.round(target * e));
      if (k < 1) requestAnimationFrame(step);
      else node.textContent = fmt(target);
    }
    requestAnimationFrame(step);
  }

  /* ============================================================
   * ۸) کنترل‌ها: سوییچ / سگمنت / چک‌باکس / چیپ / آواتار
   * ============================================================ */
  function switchCtl(opts) {
    opts = opts || {};
    var root = el('span', 'sw' + (opts.checked ? ' on' : ''));
    root.setAttribute('role', 'switch');
    root.appendChild(el('span', 'sw-track'));
    root.appendChild(el('span', 'sw-knob'));
    root.addEventListener('click', function (e) {
      e.preventDefault();
      if (root.classList.contains('disabled')) return;
      /* در حالت managed، مسئولیت تغییر وضعیت با شنونده بیرونی است
       * تا خواندن isOn() پیش از فراخوانی، مقدار را وارونه نکند */
      if (opts.managed) {
        if (opts.onChange) opts.onChange(root.classList.contains('on'));
        return;
      }
      var v = !root.classList.contains('on');
      if (opts.onChange) opts.onChange(v, function (nv) { set(nv); });
      else set(v);
    });
    function set(v) { root.classList.toggle('on', !!v); }
    return {
      el: root,
      set: set,
      disable: function (d) { root.classList.toggle('disabled', !!d); },
      isOn: function () { return root.classList.contains('on'); }
    };
  }

  function segmented(opts) {
    opts = opts || {};
    var wrap = el('div', 'seg');
    var btns = [];
    (opts.options || []).forEach(function (op) {
      var b = el('button', 'seg-btn' + (op.value === opts.value ? ' active' : ''), esc(op.label));
      b.type = 'button';
      b.addEventListener('click', function () {
        set(op.value);
        if (opts.onChange) opts.onChange(op.value);
      });
      wrap.appendChild(b);
      btns.push({ v: op.value, b: b });
    });
    function set(v) {
      btns.forEach(function (x) { x.b.classList.toggle('active', x.v === v); });
    }
    return { el: wrap, set: set };
  }

  function checkbox(checked, onChange) {
    var b = el('button', 'cbx' + (checked ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('role', 'checkbox');
    b.innerHTML = iconSvg('check', 13);
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var v = !b.classList.contains('on');
      b.classList.toggle('on', v);
      if (onChange) onChange(v);
    });
    return {
      el: b,
      set: function (v) { b.classList.toggle('on', !!v); },
      isOn: function () { return b.classList.contains('on'); }
    };
  }

  function chip(text, cls, iconName) {
    var c = el('span', 'chip ' + (cls || ''));
    if (iconName) c.innerHTML = iconSvg(iconName, 13);
    c.appendChild(document.createTextNode(' ' + text));
    return c;
  }

  function avatar(label, cls) {
    var a = el('div', 'avatar ' + (cls || ''));
    a.textContent = String(label || '؟').trim().charAt(0) || '؟';
    return a;
  }
  function avClass(pkg) {
    var h = 0, s = String(pkg || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return 'av-' + (h % 6);
  }

  function haptic(ms) {
    try { Native.call('vibrate', { ms: ms || 10 }).catch(function () {}); } catch (e) {}
  }

  /* فراخوانی امن پل: خطا → توست فارسی + null */
  function call(method, args, opts) {
    opts = opts || {};
    var p;
    try {
      p = Native.call(method, args || {});
    } catch (e) {
      p = Promise.reject(e);
    }
    return p.then(function (res) {
      if (res && res.ok === false && !opts.quiet && res.message) {
        toast(String(res.message), 'warn');
      }
      return res;
    }).catch(function (err) {
      if (!opts.quiet) toast('عملیات ناموفق بود: ' + (err && err.message ? err.message : 'خطای نامشخص'), 'danger');
      return null;
    });
  }

  /* ============================================================
   * ۹) FPS شناور
   * ============================================================ */
  var fpsState = { got: false, fps: 0, fms: 0 };
  var fpsSubs = [];
  var overlayOn = false;
  var overlayPending = false;

  function setFps(fps, fms) {
    fpsState = { got: true, fps: fps, fms: fms || (1000 / Math.max(1, fps)) };
    if (els.fpsVal) els.fpsVal.textContent = fa(Math.round(fps));
    if (els.fpsDot) {
      var cls = fps >= 55 ? 'ok' : fps >= 40 ? 'warn' : 'bad';
      els.fpsDot.className = 'fps-dot ' + cls;
    }
    for (var i = 0; i < fpsSubs.length; i++) {
      try { fpsSubs[i](fpsState); } catch (e) {}
    }
  }

  function fpsBind(cb) {
    fpsSubs.push(cb);
    if (fpsState.got) { try { cb(fpsState); } catch (e) {} }
    return function () {
      var i = fpsSubs.indexOf(cb);
      if (i >= 0) fpsSubs.splice(i, 1);
    };
  }

  function toggleFPSOverlay(enable) {
    if (enable === undefined) enable = !overlayOn;
    if (enable) {
      return call('overlayStart', {}, { quiet: true }).then(function (res) {
        if (res && res.ok) { overlayOn = true; toast('شمارنده FPS فعال شد', 'ok'); haptic(10); return true; }
        if (res && res.needPermission === 'overlay') {
          overlayPending = true;
          toast('برای نمایش شمارنده، دسترسی «نمایش روی برنامه‌های دیگر» لازم است', 'warn');
          call('openPermission', { kind: 'overlay' });
          return false;
        }
        toast((res && res.message) || 'اجرای شمارنده ممکن نشد', 'warn');
        return false;
      });
    }
    overlayPending = false;
    return call('overlayStop', {}, { quiet: true }).then(function () {
      overlayOn = false;
      toast('شمارنده FPS خاموش شد', 'info');
      return true;
    });
  }

  /* همگام‌سازی وضعیت شمارنده با سرویس واقعی (بعد از بازگشایی برنامه) */
  function syncOverlayState() {
    return call('getOverlayState', {}, { quiet: true }).then(function (res) {
      if (res && res.ok) overlayOn = !!res.running;
      return overlayOn;
    }).catch(function () { return overlayOn; });
  }

  /* ============================================================
   * ۱۰) Router
   * ============================================================ */
  var pages = {};
  var current = null;
  var curScope = null;
  var timers = [];
  var subs = [];
  var permCbs = [];
  var permState = {};
  var els = {};

  function registerPage(name, def) {
    def.name = name;
    pages[name] = def;
  }

  function clearPageResources() {
    for (var i = 0; i < timers.length; i++) {
      clearInterval(timers[i]);
      clearTimeout(timers[i]);
    }
    timers.length = 0;
    for (var j = 0; j < subs.length; j++) {
      try { subs[j](); } catch (e) {}
    }
    subs.length = 0;
  }

  function go(name, params, opts) {
    opts = opts || {};
    var def = pages[name];
    if (!def) { toast('صفحه یافت نشد', 'danger'); return; }
    if (current && current.name === name && !opts.force) return;

    if (curScope) curScope.alive = false;
    curScope = null;
    clearPageResources();
    closeOverlays();

    var cur = current;
    var fsHost = els.fsHost, pageHost = els.pageHost;
    var isFs = !!def.full;

    if (isFs) {
      fsHost.hidden = false;
      els.shell.hidden = true;
    } else {
      fsHost.hidden = true;
      els.shell.hidden = false;
    }

    /* حذف نرم صفحه قبلی */
    if (cur && cur.el && cur.el.parentNode) {
      var old = cur.el;
      if (reduced()) {
        old.parentNode.removeChild(old);
      } else {
        old.classList.add('page-leave');
        setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 220);
      }
    }

    /* پیکربندی header / nav / chip */
    if (!isFs) {
      setHeader(def.title || '', !!def.parent);
      setNav(def.nav || null);
      els.fpsChip.hidden = false;
    } else {
      els.fpsChip.hidden = true;
    }

    var host = isFs ? fsHost : pageHost;
    var pageEl = el('div', 'page');
    host.appendChild(pageEl);

    current = { name: name, params: params || {}, def: def, el: pageEl };

    curScope = { alive: true };

    try {
      def.render(pageEl, params || {});
    } catch (e) {
      clear(pageEl);
      error(pageEl, 'خطا در نمایش این صفحه: ' + (e && e.message ? e.message : ''), function () {
        go(name, params, { force: true });
      });
    }

    if (!reduced()) {
      pageEl.classList.add('page-pre');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { pageEl.classList.remove('page-pre'); });
      });
    }

    if (isFs) fsHost.scrollTop = 0;
    else window.scrollTo(0, 0);

    if (!isFs) requestAnimationFrame(function () { requestAnimationFrame(positionPill); });
  }

  function setHeader(title, showBack) {
    if (els.hdTitle) els.hdTitle.textContent = title;
    if (els.hdBack) els.hdBack.hidden = !showBack;
  }

  function setNav(name) {
    var items = els.navItems || [];
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('active', items[i]._nav === name);
    }
    positionPill();
  }

  function positionPill() {
    var pill = els.navPill;
    if (!pill || els.shell.hidden) return;
    var act = null;
    var items = els.navItems || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].classList.contains('active')) { act = items[i]; break; }
    }
    if (!act) { pill.style.opacity = '0'; return; }
    pill.style.opacity = '1';
    pill.style.left = (act.offsetLeft + 5) + 'px';
    pill.style.width = (act.offsetWidth - 10) + 'px';
  }

  function handleBack() {
    if (overlayStack.length) {
      var top = overlayStack[overlayStack.length - 1];
      try { top(); } catch (e) {}
      return true;
    }
    var cur = current;
    if (!cur) return false;
    if (cur.name === 'onboarding') return true;
    if (cur.def && cur.def.parent) {
      go(cur.def.parent);
      return true;
    }
    return false;
  }

  /* ============================================================
   * ۱۱) راه‌اندازی پوسته
   * ============================================================ */
  var NAV_ITEMS = [
    ['home', 'home', 'خانه'],
    ['monitor', 'pulse', 'نظارت'],
    ['apps', 'grid', 'برنامه‌ها'],
    ['clean', 'broom', 'پاکسازی'],
    ['more', 'dots', 'بیشتر']
  ];

  function init() {
    els.fsHost = qs('#fsHost');
    els.shell = qs('#shell');
    els.pageHost = qs('#pageHost');
    els.hdBack = qs('#hdBack');
    els.hdTitle = qs('#hdTitle');
    els.fpsChip = qs('#fpsChip');
    els.fpsVal = qs('#fpsVal');
    els.fpsDot = qs('#fpsDot');
    els.mockBadge = qs('#mockBadge');
    els.bottomNav = qs('#bottomNav');
    els.navPill = qs('#navPill');
    overlayHost = qs('#overlayHost');
    toastHost = qs('#toastHost');

    /* آیکون دکمه بازگشت */
    els.hdBack.innerHTML = iconSvg('back', 19);
    els.hdBack.addEventListener('click', function () {
      var cur = current;
      if (cur && cur.def && cur.def.parent) go(cur.def.parent);
    });

    /* ساخت آیتم‌های ناوبری */
    els.navItems = [];
    NAV_ITEMS.forEach(function (it) {
      var b = el('button', 'nav-item');
      b.type = 'button';
      b._nav = it[0];
      b.appendChild(el('span', 'nav-ic', iconSvg(it[1], 21)));
      b.appendChild(el('span', 'nav-lab', it[2]));
      b.addEventListener('click', function () {
        haptic(8);
        go(it[0]);
      });
      els.bottomNav.appendChild(b);
      els.navItems.push(b);
    });

    /* نشان حالت پیش‌نمایش */
    var isMock = false;
    try { isMock = !!Native.isMock(); } catch (e) {}
    if (els.mockBadge) els.mockBadge.hidden = !isMock;

    /* تغییر اندازه → جابجایی pill */
    var rzT = null;
    window.addEventListener('resize', function () {
      clearTimeout(rzT);
      rzT = setTimeout(positionPill, 120);
    });
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () { positionPill(); }).catch(function () {});
    }
  }

  /* API عمومی */
  window.UI = {
    /* قالب‌بندی */
    fa: fa,
    bytesFmt: bytesFmt,
    durFmt: durFmt,
    timeFmt: timeFmt,
    freqFmt: freqFmt,
    faSign: faSign,
    esc: esc,
    clamp: clamp,

    /* DOM */
    el: el,
    qs: qs,
    clear: clear,
    append: append,
    icon: icon,
    iconSvg: iconSvg,
    reduced: reduced,

    /* اعلان‌ها */
    toast: toast,

    /* اورلی‌ها */
    sheet: sheet,
    confirm: confirmModal,
    resultModal: resultModal,
    closeOverlays: closeOverlays,

    /* حالت‌ها */
    skeleton: skeleton,
    empty: empty,
    error: error,
    permCard: permCard,

    /* اجزا */
    ring: ring,
    bar: bar,
    chart: chart,
    countUp: countUp,
    switchCtl: switchCtl,
    segmented: segmented,
    checkbox: checkbox,
    chip: chip,
    avatar: avatar,
    avClass: avClass,
    haptic: haptic,

    /* پل امن */
    call: call,

    /* ثبت پاکسازی صفحه‌جاری (در ناوبری بعدی پاک می‌شود) */
    addCleanup: function (fn) { if (typeof fn === 'function') subs.push(fn); },

    /* FPS شناور */
    setFps: setFps,
    fpsBind: fpsBind,
    fpsState: fpsState,
    toggleFPSOverlay: toggleFPSOverlay,
    syncOverlayState: syncOverlayState,
    get overlayOn() { return overlayOn; },

    /* دسترسی‌ها */
    permState: permState,
    onPerm: function (cb) { permCbs.push(cb); return function () { var i = permCbs.indexOf(cb); if (i >= 0) permCbs.splice(i, 1); }; },
    _notifyPerm: function (ev) {
      for (var i = 0; i < permCbs.length; i++) {
        try { permCbs[i](ev); } catch (e) {}
      }
    },

    /* Router */
    registerPage: registerPage,
    navigate: go,
    go: go,
    get current() { return current; },
    scope: function () {
      if (!curScope) curScope = { alive: true };
      return curScope;
    },
    every: function (fn, ms) {
      var id = setInterval(fn, ms);
      timers.push(id);
      return id;
    },
    later: function (fn, ms) {
      var id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    },
    listen: function (ev, cb) {
      var un = Native.on(ev, cb);
      subs.push(un);
      return un;
    },

    /* Back اندروید */
    handleBack: handleBack,

    /* شروع */
    init: init
  };
})();
