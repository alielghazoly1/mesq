/* wda-upload.js — حالة الرفع المشتركة جوه الدعوات (طلب المالك 2026-11-30).
 * أي صورة أو تهنئة صوتية الضيف بيبعتها من الدعوة (Lily Garden، Sage Garden، Velvet Voice،
 * وإضافات الضيوف guest-extras.js) بتبان بنفس الكارت: صورة مصغّرة (أو مايك) بحلقة تقدّم، الحالة
 * بالكلام، النسبة الحقيقية، شريط بلمعة، الحجم والوقت الفاضل، وعلامة صح لما تخلص.
 * الألوان والخط من الدعوة نفسها (accent / ink / soft / track) فبيبان جزء من التصميم.
 *
 * نفس شكل الكارت اللي في الموقع (client/src/components/upload/UploadProgress.jsx).
 * لو الملف ده ماتحمّلش لأي سبب، كل دعوة بترجع لطريقتها القديمة (window.WDAUpload مش موجود).
 *
 *   WDAUpload.send(url, formData, { headers, onProgress(frac, loaded, total), onSent() })
 *        → Promise<{ ok, status, body, net, timeout }>
 *   var p = WDAUpload.panel({ mount, lang, kind: 'photo'|'voice', compact, overlay, accent, ... })
 *   p.file(i, n, file) · p.progress(frac, loaded, total) · p.processing() · p.done(text) · p.fail(text) · p.destroy()
 */
(function () {
  'use strict';
  if (window.WDAUpload) return;

  var CSS = ''
    + '.wdau{--a:#b08d57;--a2:#e6c684;--ink:#2b2a22;--soft:rgba(43,42,34,.62);--trk:rgba(43,42,34,.1);--card:rgba(255,255,255,.62);'
    + 'display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;padding:10px 12px;border-radius:20px;'
    + 'background:var(--card);border:1px solid rgba(255,255,255,.7);box-shadow:0 14px 34px -22px rgba(0,0,0,.45);'
    + '-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:var(--ink);font:inherit;text-align:start;'
    + 'animation:wdau-in .38s cubic-bezier(.2,.9,.3,1.2) both;letter-spacing:0}'
    + '.wdau *{box-sizing:border-box}'
    + '.wdau-th{position:relative;flex:0 0 auto;width:50px;height:50px}'
    + '.wdau-th .ph{position:absolute;inset:4px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;'
    + 'background:linear-gradient(135deg,var(--a2),var(--a));color:#fff}'
    + '.wdau-th .ph img{width:100%;height:100%;object-fit:cover;filter:brightness(.78);transform:scale(1.06);transition:filter .4s,transform .4s}'
    + '.wdau-th .ph svg{width:20px;height:20px}'
    + '.wdau-th .ph:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.4) 50%,transparent 70%);'
    + 'background-size:250% 100%;animation:wdau-sh 1.8s ease-in-out infinite}'
    + '.wdau-th .rg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}'
    + '.wdau-th .rg circle{fill:none;stroke-width:3}'
    + '.wdau-th .rg .b{stroke:var(--trk)}'
    + '.wdau-th .rg .f{stroke:var(--a);stroke-linecap:round;transition:stroke-dashoffset .3s ease-out}'
    + '.wdau.proc .wdau-th .rg .f{stroke-dasharray:28 200!important;animation:wdau-spin 1s linear infinite;transform-origin:50% 50%}'
    + '.wdau-th .ok{position:absolute;inset:4px;border-radius:50%;display:none;align-items:center;justify-content:center;color:#fff;'
    + 'background:#2f9c80;box-shadow:0 6px 16px -6px rgba(47,156,128,.9)}'
    + '.wdau-th .ok svg{width:22px;height:22px}'
    + '.wdau.done .wdau-th .ok{display:flex;animation:wdau-pop .4s cubic-bezier(.3,1.6,.5,1) both}'
    + '.wdau.err .wdau-th .ok{display:flex;background:#c8553f;box-shadow:none;animation:wdau-pop .3s ease both}'
    + '.wdau.done .wdau-th .ph:after,.wdau.err .wdau-th .ph:after{display:none}'
    + '.wdau-b{flex:1 1 auto;min-width:0}'
    + '.wdau-r{display:flex;align-items:baseline;justify-content:space-between;gap:8px}'
    + '.wdau-t{font-weight:700;font-size:14px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.wdau-pc{flex:0 0 auto;font-weight:700;font-size:15px;color:var(--a);direction:ltr;font-variant-numeric:tabular-nums}'
    + '.wdau-bar{position:relative;height:6px;margin-top:7px;border-radius:99px;background:var(--trk);overflow:hidden}'
    + '.wdau-bar i{position:absolute;top:0;bottom:0;inset-inline-start:0;width:0;border-radius:inherit;'
    + 'background:linear-gradient(90deg,var(--a),var(--a2));transition:width .3s ease-out}'
    + '[dir="rtl"] .wdau-bar i{background:linear-gradient(270deg,var(--a),var(--a2))}'
    + '.wdau-bar i:after{content:"";position:absolute;inset:0;border-radius:inherit;'
    + 'background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.75) 50%,transparent 70%);background-size:220% 100%;animation:wdau-sh 1.4s linear infinite}'
    + '.wdau.prep .wdau-bar i{width:34%!important;animation:wdau-ind 1.15s cubic-bezier(.45,0,.25,1) infinite}'
    + '.wdau.done .wdau-bar i{background:#2f9c80}'
    + '.wdau.done .wdau-bar i:after,.wdau.err .wdau-bar i:after{display:none}'
    + '.wdau.err .wdau-bar{display:none}'
    + '.wdau-s{margin-top:5px;font-size:12px;line-height:1.4;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.wdau.err .wdau-t{color:#b3412d}'
    + '.wdau.err .wdau-s{white-space:normal}'
    /* مدمج (التهنئة الصوتية جوه شريط التسجيل) */
    + '.wdau.c{padding:6px 10px;gap:9px;border-radius:999px;box-shadow:none;border-color:transparent}'
    + '.wdau.c .wdau-th{width:34px;height:34px}'
    + '.wdau.c .wdau-th .ph{inset:3px}'
    + '.wdau.c .wdau-th .ph svg{width:14px;height:14px}'
    + '.wdau.c .wdau-th .ok svg{width:16px;height:16px}'
    + '.wdau.c .wdau-t{font-size:13px}'
    + '.wdau.c .wdau-pc{font-size:13px}'
    + '.wdau.c .wdau-bar{height:4px;margin-top:5px}'
    + '.wdau.c .wdau-s{display:none}'
    /* فوق عنصر تاني بالظبط (Velvet Voice) */
    + '.wdau.ov{position:absolute;inset:0;z-index:5;width:auto;height:auto;margin:0}'
    + '@keyframes wdau-in{0%{opacity:0;transform:translateY(6px) scale(.98)}100%{opacity:1;transform:none}}'
    + '@keyframes wdau-sh{from{background-position:120% 0}to{background-position:-120% 0}}'
    + '@keyframes wdau-spin{to{transform:rotate(360deg)}}'
    + '@keyframes wdau-pop{0%{transform:scale(.3);opacity:0}100%{transform:scale(1);opacity:1}}'
    + '@keyframes wdau-ind{0%{inset-inline-start:-35%}100%{inset-inline-start:100%}}'
    + '@media (prefers-reduced-motion:reduce){.wdau,.wdau *{animation-duration:.01ms!important;animation-iteration-count:1!important}}';

  function css() {
    if (document.getElementById('wdau-css')) return;
    var st = document.createElement('style');
    st.id = 'wdau-css';
    st.textContent = CSS;
    // آخر الصفحة عن قصد: بعد ستايل الدعوة، عشان أي reset عام زي ".gx *{padding:0}" مايبوّظش الكارت
    (document.body || document.head || document.documentElement).appendChild(st);
  }

  var TX = {
    ar: {
      prep: 'بنجهّز الصورة…',
      photo: function (i, n) { return n > 1 ? 'بنرفع صورة ' + i + ' من ' + n : 'بنرفع صورتك'; },
      voice: 'بنبعت تهنئتك',
      proc: function (kind) { return kind === 'voice' ? 'وصلت — بنحفظها…' : 'وصلت — بنحفظها…'; },
      done: function (kind) { return kind === 'voice' ? 'تهنئتك وصلت' : 'صورك وصلت'; },
      fail: 'الرفع ماكملش', mb: 'ميجا', kb: 'كيلو', of: 'من',
      eta: function (s) { return s < 1.5 ? 'خلاص قرّبت' : s < 60 ? 'فاضل حوالي ' + Math.ceil(s) + ' ثانية' : 'فاضل حوالي ' + Math.ceil(s / 60) + ' دقيقة'; },
    },
    en: {
      prep: 'Preparing photo…',
      photo: function (i, n) { return n > 1 ? 'Uploading photo ' + i + ' of ' + n : 'Uploading your photo'; },
      voice: 'Sending your greeting',
      proc: function () { return 'Received — saving…'; },
      done: function (kind) { return kind === 'voice' ? 'Greeting sent' : 'Photos sent'; },
      fail: 'Upload didn’t finish', mb: 'MB', kb: 'KB', of: 'of',
      eta: function (s) { return s < 1.5 ? 'Almost there' : s < 60 ? 'About ' + Math.ceil(s) + 's left' : 'About ' + Math.ceil(s / 60) + ' min left'; },
    },
    fr: {
      prep: 'Préparation de la photo…',
      photo: function (i, n) { return n > 1 ? 'Envoi de la photo ' + i + ' sur ' + n : 'Envoi de votre photo'; },
      voice: 'Envoi de votre message',
      proc: function () { return 'Reçu — enregistrement…'; },
      done: function (kind) { return kind === 'voice' ? 'Message envoyé' : 'Photos envoyées'; },
      fail: 'L’envoi n’a pas abouti', mb: 'Mo', kb: 'Ko', of: 'sur',
      eta: function (s) { return s < 1.5 ? 'Presque fini' : s < 60 ? 'Environ ' + Math.ceil(s) + ' s' : 'Environ ' + Math.ceil(s / 60) + ' min'; },
    },
  };

  var ICON_PHOTO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="12" cy="12.5" r="3.4"/></svg>';
  var ICON_MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11.5" rx="3" fill="currentColor" stroke="none"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
  var ICON_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var ICON_ERR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg>';
  var RING_C = 2 * Math.PI * 21;

  function size(b, L) {
    var mb = (+b || 0) / 1048576;
    return mb >= 1 ? mb.toFixed(1).replace(/\.0$/, '') + ' ' + L.mb : Math.max(1, Math.round((+b || 0) / 1024)) + ' ' + L.kb;
  }

  /** رفع بـ XMLHttpRequest عشان النسبة الحقيقية */
  function send(url, form, o) {
    o = o || {};
    return new Promise(function (resolve) {
      var xhr = new XMLHttpRequest();
      var sent = false;
      function markSent() { if (!sent) { sent = true; if (o.onSent) { try { o.onSent(); } catch (e) { /* */ } } } }
      xhr.open('POST', url);
      xhr.withCredentials = true;
      xhr.timeout = o.timeout || 180000;
      var h = o.headers || {};
      Object.keys(h).forEach(function (k) { xhr.setRequestHeader(k, h[k]); });
      if (xhr.upload) {
        xhr.upload.onprogress = function (e) {
          if (e.lengthComputable && o.onProgress) { try { o.onProgress(e.loaded / e.total, e.loaded, e.total); } catch (err) { /* */ } }
        };
        xhr.upload.onload = markSent;
      }
      xhr.onload = function () {
        markSent();
        var body = {};
        try { body = JSON.parse(xhr.responseText) || {}; } catch (e) { body = {}; }
        resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, body: body });
      };
      xhr.onerror = function () { resolve({ ok: false, status: 0, body: {}, net: true }); };
      xhr.ontimeout = function () { resolve({ ok: false, status: 0, body: {}, net: true, timeout: true }); };
      xhr.onabort = function () { resolve({ ok: false, status: 0, body: {}, net: true }); };
      xhr.send(form);
    });
  }

  function panel(o) {
    o = o || {};
    css();
    var lang = o.lang === 'ar' ? 'ar' : o.lang === 'fr' ? 'fr' : 'en';
    var L = TX[lang];
    var kind = o.kind === 'voice' ? 'voice' : 'photo';
    var el = document.createElement('div');
    el.className = 'wdau' + (o.compact ? ' c' : '') + (o.overlay ? ' ov' : '');
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    el.setAttribute('data-wdau', kind);
    var vars = { a: o.accent, a2: o.accent2, ink: o.ink, soft: o.soft, trk: o.track, card: o.card };
    Object.keys(vars).forEach(function (k) { if (vars[k]) el.style.setProperty('--' + k, vars[k]); });
    if (o.font) el.style.fontFamily = o.font;
    el.innerHTML = ''
      + '<div class="wdau-th"><span class="ph">' + (kind === 'voice' ? ICON_MIC : ICON_PHOTO) + '</span>'
      + '<svg class="rg" viewBox="0 0 48 48"><circle class="b" cx="24" cy="24" r="21"/>'
      + '<circle class="f" cx="24" cy="24" r="21" stroke-dasharray="' + RING_C.toFixed(2) + '" stroke-dashoffset="' + RING_C.toFixed(2) + '"/></svg>'
      + '<span class="ok"></span></div>'
      + '<div class="wdau-b"><div class="wdau-r"><span class="wdau-t"></span><span class="wdau-pc"></span></div>'
      + '<div class="wdau-bar"><i></i></div><div class="wdau-s"></div></div>';
    var ph = el.querySelector('.ph'), ring = el.querySelector('.rg .f'), ok = el.querySelector('.ok');
    var tEl = el.querySelector('.wdau-t'), pc = el.querySelector('.wdau-pc'), fill = el.querySelector('.wdau-bar i'), sEl = el.querySelector('.wdau-s');

    // مكانه: جوه mount (والعناصر القديمة اللي جواه بتستخبى لحد ما يخلص) أو فوقه بالظبط (overlay)
    var mount = o.mount;
    var hidden = [];
    if (mount) {
      if (o.overlay) {
        if (getComputedStyle(mount).position === 'static') { mount.setAttribute('data-wdau-pos', '1'); mount.style.position = 'relative'; }
      } else if (o.replace !== false) {
        Array.prototype.forEach.call(mount.children, function (c) {
          if (c.style.display !== 'none') { hidden.push([c, c.style.display]); c.style.display = 'none'; }
        });
      }
      mount.appendChild(el);
    }

    var i = 1, n = 1, url = '', t0 = 0, curFrac = 0, gone = false;
    function setRing(f) { ring.setAttribute('stroke-dashoffset', String(RING_C * (1 - Math.max(0.02, Math.min(1, f))))); }
    function state(s) {
      el.classList.toggle('prep', s === 'prep');
      el.classList.toggle('proc', s === 'proc');
      el.classList.toggle('done', s === 'done');
      el.classList.toggle('err', s === 'err');
    }
    function dropUrl() { if (url) { try { URL.revokeObjectURL(url); } catch (e) { /* */ } url = ''; } }
    function overall(f) { return n > 1 ? (i - 1 + f) / n : f; }

    var api = {
      el: el,
      /** الملف رقم i من n — بيحط صورته المصغّرة */
      file: function (idx, total, file) {
        i = idx || 1; n = total || 1; t0 = Date.now(); curFrac = 0;
        if (kind === 'photo' && file && /^image\/(jpeg|png|webp|gif)/i.test(file.type || '')) {
          dropUrl();
          try {
            url = URL.createObjectURL(file);
            ph.innerHTML = '<img alt="" draggable="false">';
            ph.firstChild.src = url;
          } catch (e) { ph.innerHTML = ICON_PHOTO; }
        }
        state('prep');
        tEl.textContent = kind === 'voice' ? L.voice : L.prep;
        pc.textContent = '';
        sEl.textContent = n > 1 ? L.photo(i, n) : '';
        setRing(overall(0));
        return api;
      },
      progress: function (f, loaded, total) {
        curFrac = Math.max(curFrac, Math.min(1, +f || 0));
        state('up');
        var all = overall(curFrac);
        tEl.textContent = kind === 'voice' ? L.voice : L.photo(i, n);
        pc.textContent = Math.min(99, Math.round(all * 100)) + '%';
        fill.style.width = Math.max(2, all * 100) + '%';
        setRing(kind === 'voice' || n === 1 ? curFrac : all);
        var sub = '';
        if (total) {
          sub = size(loaded, L) + ' ' + L.of + ' ' + size(total, L);
          var secs = (Date.now() - t0) / 1000;
          if (secs > 0.5 && loaded > 0) sub += ' · ' + L.eta((total - loaded) / (loaded / secs));
        }
        sEl.textContent = sub;
        return api;
      },
      processing: function () {
        state('proc');
        var all = overall(1);
        tEl.textContent = L.proc(kind);
        // ملف واحد: الكلام كفاية ("وصلت — بنحفظها") — أكتر من ملف: النسبة الكلية لسه مفيدة
        pc.textContent = n > 1 ? Math.min(99, Math.round(all * 100)) + '%' : '';
        fill.style.width = (all * 100) + '%';
        sEl.textContent = n > 1 ? L.photo(i, n) : '';
        return api;
      },
      done: function (text) {
        state('done');
        ok.innerHTML = ICON_OK;
        tEl.textContent = text || L.done(kind);
        pc.textContent = '100%';
        fill.style.width = '100%';
        setRing(1);
        sEl.textContent = '';
        return api;
      },
      fail: function (text) {
        state('err');
        ok.innerHTML = ICON_ERR;
        tEl.textContent = L.fail;
        pc.textContent = '';
        sEl.textContent = text || '';
        return api;
      },
      /** يشيل الكارت ويرجّع اللي كان مكانه */
      destroy: function (delay) {
        if (gone) return;
        var go = function () {
          if (gone) return;
          gone = true;
          dropUrl();
          if (el.parentNode) el.parentNode.removeChild(el);
          hidden.forEach(function (h) { h[0].style.display = h[1]; });
          if (mount && mount.getAttribute('data-wdau-pos')) { mount.style.position = ''; mount.removeAttribute('data-wdau-pos'); }
        };
        if (delay) setTimeout(go, delay); else go();
      },
    };
    return api;
  }

  window.WDAUpload = { send: send, panel: panel, version: 1 };
})();
