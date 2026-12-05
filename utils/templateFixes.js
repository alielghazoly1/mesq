// utils/templateFixes.js
// إصلاحات عرض بتتحقن فوق تصاميم Tilda من غير ما نلمس ملفات views/*.html
// (الملفات دي مصدّرة من Tilda، وأي تعديل مباشر فيها بيضيع لو اتصدّرت تاني).
//
// المشكلة اللي بتتصلح هنا:
// خانة الوقت في "برنامج حفل الزفاف" عرضها ثابت 75px وخطها 30px، والوقت
// بالعربي ("5:00 مساءً") أعرض من كده — فكان بينزل سطرين ويطبع فوق اسم
// الفقرة اللي تحته (أو فوق الوقت اللي بعده). ظاهرة في التلات تصاميم.
// الحل: نمنع الالتفاف، فالوقت يفضل سطر واحد ويتمدد على الجانبين (النص
// متوسّط أصلًا) بدل ما ينزل لتحت ويتداخل.

const TEMPLATE_FIX_SCRIPT = `
<style>
  /* شكل نظيف زي الموبايل الحقيقي — بنخفي شريط التمرير (الصفحة بتفضل بتتمرّر
     عادي باللمس أو العجلة، بس من غير الشريط اللي كان بيبان على الجنب وشكله وحش،
     خصوصًا جوه فريم المعاينة في المحرر). */
  html { scrollbar-width: none; -ms-overflow-style: none; }
  html::-webkit-scrollbar, body::-webkit-scrollbar { width: 0; height: 0; display: none; }
</style>
<script>
(function () {
  // أي عنصر نصه بيبدأ بوقت (5:00 ...) هو خانة وقت في جدول البرنامج
  var TIME_RE = /^\\s*\\d{1,2}:\\d{2}\\b/;

  function fixTimes() {
    var atoms = document.querySelectorAll('.tn-atom');
    for (var i = 0; i < atoms.length; i++) {
      var el = atoms[i];
      if (el.getAttribute('data-wda-time-fixed')) continue;
      var text = (el.textContent || '').trim();
      if (!TIME_RE.test(text)) continue;
      el.setAttribute('data-wda-time-fixed', '1');
      el.style.whiteSpace = 'nowrap';
      el.style.overflow = 'visible';
    }
  }

  // ===== الخريطة اللي بتتدفن تحت الرسمة =====
  // في قسم المكان، كل عناصر Tilda متظبط ليها z-index رقم (3 مثلاً) ما
  // عدا العنصر اللي بنحقن فيه الخريطة — طالع من التصدير بـ z-index:auto.
  // وكلهم position:absolute فوق بعض، فأي عنصر برقم بيتغطّى فوق الخريطة:
  // في قالب Viktor & Paula رسمة المبنى كانت مغطّية الخريطة بالكامل ومش
  // باين منها غير ركن صغير.
  // الحل: نرفع عنصر الخريطة فوق أعلى أخ ليه في نفس القسم.
  function fixMapLayer() {
    var maps = document.querySelectorAll('iframe[src*="google.com/maps"], iframe[src*="maps.google"]');
    for (var i = 0; i < maps.length; i++) {
      var host = maps[i].closest('[data-elem-id]');
      if (!host || host.getAttribute('data-wda-map-fixed')) continue;
      // الخريطة اللي اتنقلت تحت الصورة خلاص (Viktor & Paula) مبقاش لها
      // دعوة برفع الـ z-index — هي في مسارها الطبيعي مش فوق حاجة
      if (host.getAttribute('data-wda-map-relocated')) continue;
      var rec = host.closest('.t-rec');
      if (!rec) continue;

      var top = 0;
      var siblings = rec.querySelectorAll('[data-elem-id]');
      for (var j = 0; j < siblings.length; j++) {
        var z = parseInt(getComputedStyle(siblings[j]).zIndex, 10);
        if (!isNaN(z) && z > top) top = z;
      }

      host.setAttribute('data-wda-map-fixed', '1');
      host.style.setProperty('z-index', String(top + 1), 'important');
      // ولو موقعه static لأي سبب، الـ z-index مش هيشتغل أصلاً
      if (getComputedStyle(host).position === 'static') {
        host.style.setProperty('position', 'relative', 'important');
      }
    }
  }

  // ===== خريطة Viktor & Paula كانت طايحة فوق صورة اللوكشن =====
  // في قسم "Location" التصميم حاطط الخريطة (iframe) والصورة فوق بعض في
  // نفس المكان بالظبط داخل لوحة Tilda المطلقة (t396)، فالخريطة كانت
  // مدفونة تحت الصورة ومش باينة. رفع الـ z-index بيخليها فوق الصورة —
  // بس ساعتها بتغطّيها. اللي العميل عايزه: الخريطة **تحت** الصورة في
  // مساحة مرتّبة لوحدها.
  //
  // الحل: بنطلّع عنصر الخريطة برّه اللوحة المطلقة ونحطه في شريط عادي
  // (flow) وسط الصفحة تحت اللوحة مباشرة، ونكبّر الـ iframe شوية. كده
  // الصورة بتبان كاملة والخريطة تحتها منسّقة. بيتنادى في المحرر والدعوة
  // المنشورة الاتنين، فالشكل واحد.
  function fixViktorMap() {
    var host = document.querySelector('[data-elem-id="1772899000001"]');
    if (!host || host.getAttribute('data-wda-map-relocated')) return;
    var t396 = host.closest('.t396');
    if (!t396 || !t396.parentNode) return;

    host.setAttribute('data-wda-map-relocated', '1');

    // بنشيل التموضع المطلق بتاع Tilda عن عنصر الخريطة عشان يمشي عادي
    host.style.setProperty('position', 'static', 'important');
    host.style.setProperty('top', 'auto', 'important');
    host.style.setProperty('left', 'auto', 'important');
    host.style.setProperty('right', 'auto', 'important');
    host.style.setProperty('bottom', 'auto', 'important');
    host.style.setProperty('width', '100%', 'important');
    host.style.setProperty('max-width', '480px', 'important');
    host.style.setProperty('height', 'auto', 'important');
    host.style.setProperty('margin', '0', 'important');
    host.style.setProperty('transform', 'none', 'important');

    // شريط عادي وسط الصفحة تحت لوحة القسم مباشرة
    var strip = document.createElement('div');
    strip.className = 'wda-map-strip';
    strip.style.cssText = 'width:100%; box-sizing:border-box; display:flex;'
      + ' justify-content:center; padding:10px 16px 40px;';
    strip.appendChild(host);
    t396.parentNode.insertBefore(strip, t396.nextSibling);

    // نكبّر الـ iframe شوية ونظبّط شكله
    var frame = host.querySelector('iframe');
    if (frame) {
      frame.setAttribute('width', '100%');
      frame.setAttribute('height', '320');
      frame.style.width = '100%';
      frame.style.maxWidth = '480px';
      frame.style.height = '320px';
      frame.style.border = '0';
      frame.style.borderRadius = '14px';
      frame.style.boxShadow = '0 10px 30px -12px rgba(0,0,0,.35)';
    }
    // العمود اللي جوّه (الخريطة + رابط "Open in Google Maps") يتمدد
    // على عرض الشريط عشان يفضل متوسّط
    var col = host.querySelector('.tn-atom__html > div, .tn-atom > div');
    if (col) { col.style.width = '100%'; col.style.maxWidth = '480px'; }
  }

  // ===== قالب فيه زرار موسيقى شكلي من غير صوت =====
  // Royal Maroon اتعمل بزرار موسيقى "ديكوري" — مفيش عنصر <audio> ولا
  // تشغيل فعلي، فالأغنية اللي العميل بيختارها عمرها ما بتشتغل. بنحقن
  // عنصر صوت بمعرّف invitation-audio (اللي طبقة التخصيص بتحط فيه رابط
  // الأغنية) ونوصّل الزرار بيه — من غير ما نلمس ملف التصميم.
  function fixMissingAudio() {
    var btn = document.getElementById('musicBtn');
    if (!btn || btn.getAttribute('data-wda-audio-wired')) return;
    if (document.getElementById('invitation-audio')) return;   // فيه صوت خلاص
    btn.setAttribute('data-wda-audio-wired', '1');

    // للضيوف utils/assetOptimize.js بيقلب السطر 'auto' ده لـ 'none' (الأغنية تتحمّل مع ضغطة الفتح بس) —
    // لو غيّرت شكل السطور الأربعة دي، غيّر ROYAL_SONG_RE هناك كمان
    var audio = document.createElement('audio');
    audio.id = 'invitation-audio';
    audio.loop = true;
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    audio.style.display = 'none';
    audio.appendChild(document.createElement('source'));
    document.body.appendChild(audio);

    function hasSrc() {
      return audio.currentSrc || audio.src
        || (audio.querySelector('source') && audio.querySelector('source').src);
    }
    function markBtn(on) {
      btn.classList.toggle('playing', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    function startMusic() {
      if (!hasSrc() || !audio.paused) return;
      var p = audio.play();
      if (p && p.catch) p.catch(function () { /* المتصفح رفض التشغيل */ });
      markBtn(true);
    }

    // بنمسك ضغطة الزرار في مرحلة الالتقاط ونوقف انتشارها عشان زرار
    // التصميم الشكلي (اللي بيقلب كلاس بس) ما يتعارضش مع التشغيل الفعلي.
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (!hasSrc()) return;   // العميل لسه ماختارش أغنية
      if (audio.paused) {
        startMusic();
      } else {
        audio.pause();
        markBtn(false);
      }
    }, true);

    // ===== الموسيقى تشتغل أول ما الضيف يفتح الدعوة =====
    // قوالب Tilda بتربط الأغنية بزرار الفتح (.popup-enter) فبتشتغل مع
    // الفتح على طول. Royal Maroon زرار فتحه منفصل (#openBtn) وكان مربوط
    // بزرار الموسيقى لوحده بس — فالضيف كان لازم يدوس زرار تاني عشان
    // يسمع، والعميل عايزها تشتغل أول ما يفتح زي باقي القوالب. ضغطة الفتح
    // نفسها تفاعُل مستخدم، فالمتصفح بيسمح بالتشغيل جواها. لو الضيف قفل
    // الموسيقى بعد كده بزرار الموسيقى، اختياره بيفضل (مش بنعيد تشغيلها).
    var openBtn = document.getElementById('openBtn');
    if (openBtn && !openBtn.getAttribute('data-wda-audio-open')) {
      openBtn.setAttribute('data-wda-audio-open', '1');
      openBtn.addEventListener('click', function () {
        // شوية تأخير عشان نضمن إن طبقة التخصيص خلّصت تحطّ رابط الأغنية
        setTimeout(startMusic, 0);
      });
    }
  }

  // ===== حركة الظهور اللي كانت واقفة في نصها =====
  // محرك الحركة بتاع Tilda بيشتغل على خطوتين: أول ما الصفحة تحمّل بيحط
  // كل عنصر في "حالة البداية" (النص نازل 30 بكسل تحت مكانه، والزخارف
  // بحجم 30% من حجمها)، وبعدين بيستنى حدث تمرير (scroll) عشان يكشف
  // اللي ظاهر في الشاشة ويشغّل حركته.
  //
  // المشكلة: الدعوة بتفتح على شاشة "اضغط للفتح"، والشاشة الأولى ورا
  // الغلاف — يعني محدش بيعمل scroll عليها أبدًا. فالمحرك بيفضل مستني
  // حدث عمره ما هييجي، وأول شاشة في الدعوة بتفضل متجمّدة في حالة
  // البداية: الكلام واقف 30 بكسل تحت مكانه الصح ومش بيتحرك، والورود
  // والزخارف بتبان صغيرة (30%) من غير ما تكبر.
  //
  // ده اللي كان العميل شايفه ومستغرب ليه الكلام "مش بيتحرك" في الوش.
  // الحل: نبعت للمحرك حدث التمرير اللي مستنيه بنفسنا. حدث تمرير مالوش
  // أي أثر جانبي على الصفحة: هي مش بتتحرك من مكانها، إحنا بس بنصحّي
  // المحرك.
  //
  // بس بشرطين مهمين:
  //
  // (١) مانبعتش الحدث إلا لما يكون فيه فعلاً عنصر متجمّد وظاهر. حالة
  //     البداية ليها شكل معروف: translate3d(0px, Npx, 0px) للنصوص،
  //     و scale(0.N) للزخارف. لو مفيش ولا عنصر كده، يبقى المحرك خلّص
  //     شغله ومفيش داعي نبعتله حاجة تاني.
  //
  // (٢) مانبعتوش أبدًا والعميل ماسك عنصر بيسحبه. مكتبة السحب بتسمع
  //     لأحداث التمرير، وأي حدث في نص السحبة بيلغيها — فالعميل يمسك
  //     الكلام ويسحبه وميحصلش حاجة. ده كان هيحوّل مشكلة لمشكلة تانية.
  var START_TRANSFORM = /translate3d\(0px,\s*[1-9][0-9]*(\.[0-9]+)?px,\s*0px\)|scale\(0?\.[0-9]+\)/;

  /**
   * فيه عنصر لسه واقف في حالة بداية الحركة؟
   *
   * ملحوظة مهمة: مبنسألش "وظاهر في الشاشة" بالقصد. وإحنا على شاشة
   * "اضغط للفتح"، الشاشة الأولى بتكون تحت الغلاف — يعني تحت حدود
   * الشاشة فنيًا. فلو اشترطنا إنها تكون ظاهرة، مكناش هننبّه المحرك
   * أبدًا في الوقت اللي هو محتاج التنبيه فيه بالظبط.
   */
  function hasFrozenElement() {
    var nodes = document.querySelectorAll('[data-elem-id]');
    for (var i = 0; i < nodes.length; i++) {
      if (START_TRANSFORM.test(nodes[i].style.transform || '')) return true;
    }
    return false;
  }

  function nudgeAnimations() {
    // العميل ماسك عنصر بيحرّكه — أي حدث تمرير دلوقتي هيلغي السحبة
    if (document.querySelector('.wda-dragging')) return;
    if (!hasFrozenElement()) return;
    // الاتنين مع بعض بالقصد: محرك Tilda بيراجع اللي ظاهر في الشاشة على
    // resize، والتمرير لوحده مش كفاية يصحّيه.
    try {
      window.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('resize'));
    } catch (e) {
      // متصفحات قديمة مش بتعرف constructor بتاع Event
      ['scroll', 'resize'].forEach(function (name) {
        var ev = document.createEvent('Event');
        ev.initEvent(name, true, true);
        window.dispatchEvent(ev);
      });
    }
  }

  // بنصحّي المحرك على مراحل: الحركة بتتسجّل بعد ما سكريبتات Tilda
  // تحمّل من الشبكة، فنبضة واحدة بدري ممكن تيجي قبلها.
  function nudgeSoon() {
    nudgeAnimations();
    setTimeout(nudgeAnimations, 120);
    setTimeout(nudgeAnimations, 600);
    setTimeout(nudgeAnimations, 1500);
  }

  // ضغطة فتح الغلاف بالتحديد — الشاشة اللي ورا الغلاف هي بالظبط اللي
  // كانت متجمّدة. بنسمع للضغطة على زرار الفتح نفسه، مش على أي ضغطة في
  // الصفحة، عشان مانتدخلش في تعامل العميل مع الدعوة بعد كده.
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('.popup-enter, #openBtn, #coverScreen, #coverCard')) nudgeSoon();
  }, true);

  // ===== Royal Maroon: مسافة بين الكروت الماروني المتلاصقة =====
  // كروت Royal (.dark-card) بتركب فوق بعض من غير فاصل رأسي؛ ولما العميل
  // يخفي قسم الألبوم اللي بين كارت الأسماء/التاريخ (#weddingInfoCard)
  // وكارت العدّ التنازلي (#receptionCard) الكارتين بيلزقوا في بعض. بنحط
  // مسافة فوق كارت الاستقبال. #receptionCard موجود في Royal Maroon بس،
  // فالقاعدة آمنة ومخصوصة له من غير ما نلمس ملف التصميم.
  function fixRoyalCardGap() {
    if (document.getElementById('wda-royal-gap')) return;
    if (!document.getElementById('receptionCard')) return;
    var st = document.createElement('style');
    st.id = 'wda-royal-gap';
    st.textContent = '#receptionCard{margin-top:28px;}';
    (document.head || document.documentElement).appendChild(st);
  }

  // ===== غلاف المظروف بالفيديو (Royal Maroon — الدعوات الجديدة بس) =====
  // الضيف بيشوف صورة مظروف مقفول، يدوس عليها فالفيديو يفتح المظروف،
  // وأول ما يخلص الدعوة تفتح عادي. كله بالحقن من غير لمس ملف التصميم.
  //
  // متحكم فيه بعلمين عشان **ما نعككش** الدعوات القديمة:
  //   (١) coverStyle === 'envelope' — بيتحط للدعوات الجديدة من Royal بس؛
  //       الدعوات القديمة المشاركة مالهاش القيمة دي فبتفضل بغلافها الأصلي.
  //   (٢) مش autoOpen — يعني بنتخطاه في المحرر (صاحب الدعوة بيعدّل المحتوى)؛
  //       بيبان في المعاينة/عند الضيف بس.
  function initEnvelopeCover() {
    var cfg = window.__INVITATION_CONFIG__ || {};
    if (cfg.coverStyle !== 'envelope') return;
    if (cfg.autoOpen) return;
    if (document.getElementById('wda-envelope')) return;
    var coverScreen = document.getElementById('coverScreen');
    var openBtn = document.getElementById('openBtn');
    if (!coverScreen || !openBtn) return;   // Royal Maroon بس

    var st = document.createElement('style');
    st.textContent =
      '#wda-envelope{position:fixed;inset:0;z-index:2000000;background:#3a0011;overflow:hidden;cursor:pointer;}'
      + '#wda-envelope .wda-env-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;}'
      + '#wda-envelope .wda-env-video{display:none;background:#3a0011;}'
      + '#wda-envelope .wda-env-hint{position:absolute;left:0;right:0;bottom:40px;text-align:center;'
      + 'color:rgba(255,238,222,.92);font-size:14px;letter-spacing:.5px;z-index:2;pointer-events:none;'
      + 'text-shadow:0 1px 8px rgba(0,0,0,.5);animation:wda-env-pulse 1.9s ease-in-out infinite;}'
      + '@keyframes wda-env-pulse{0%,100%{opacity:.5;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}'
      + '#wda-envelope.wda-env-fade{opacity:0;transition:opacity .6s ease;}';
    (document.head || document.documentElement).appendChild(st);

    var ov = document.createElement('div');
    ov.id = 'wda-envelope';

    var img = document.createElement('img');
    img.className = 'wda-env-media wda-env-img';
    img.alt = '';
    // WebP أخف بـ 60% من الـ JPG (144KB بدل 358KB) — وده أول حاجة الضيف
    // بيشوفها. المتصفحات القديمة جدًا اللي مبتعرفش WebP بترجع للـ JPG.
    img.onerror = function () { img.onerror = null; img.src = '/royal/envelope-cover.jpg'; };
    img.src = '/royal/envelope-cover.webp';
    img.setAttribute('fetchpriority', 'high');

    var video = document.createElement('video');
    video.className = 'wda-env-media wda-env-video';
    video.src = '/royal/envelope-open.mp4';
    video.preload = 'auto';
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    // صوت الفيديو مكتوم — الصوت بييجي من ملف الموسيقى تحت بدله
    video.muted = true;
    video.setAttribute('muted', '');

    // صوت الغلاف الافتراضي — بيشتغل بس لو العميل ماختارش أغنية خاصة لدعوته.
    // لو اختار أغنية، بنشغّل **أغنيته هو** (عشان تغيير الأغنية يشتغل فعلًا،
    // مش صوت ثابت بيتجاهل اختياره).
    var DEFAULT_ENV_SOUND = 'https://res.cloudinary.com/dxtkmyscw/video/upload/v1789700090/mithaq/library/music/asescpbq35fmshnm2exj.mp3';

    var hint = document.createElement('div');
    hint.className = 'wda-env-hint';
    hint.textContent = (cfg.language === 'en') ? 'Tap to open the invitation' : 'اضغط لفتح الدعوة';

    ov.appendChild(img);
    ov.appendChild(video);
    ov.appendChild(hint);
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';

    var started = false, finished = false;

    function finish() {
      if (finished) return;
      finished = true;
      // نشيل خلفية المظروف اللي في الـ <head> (body::before) عشان محتوى
      // الدعوة يبان بعد الفتح
      document.body.classList.add('wda-env-open');
      ov.classList.add('wda-env-fade');
      setTimeout(function () {
        try { video.pause(); } catch (e) { /* لا شيء */ }
        if (ov.parentNode) ov.parentNode.removeChild(ov);
        // بنشغّل الفتح الأصلي (بيكشف محتوى الدعوة + بيشغّل الموسيقى عبر
        // ربط زرار الفتح في fixMissingAudio)
        openBtn.click();
      }, 600);
    }

    function start() {
      if (started) return;
      started = true;
      hint.style.display = 'none';
      video.style.display = 'block';
      // بنشغّل موسيقى الدعوة مع فتح المظروف (أول ضغطة = تفاعل مستخدم فالمتصفح
      // بيسمح بالتشغيل): أغنية العميل لو اختارها، وإلا الصوت الافتراضي. بنستخدم
      // نفس عنصر #invitation-audio بتاع الدعوة — فأغنية العميل الجديدة بتشتغل
      // ومفيش صوتين، وبتفضل شغّالة جوه الدعوة بعد الفتح.
      try {
        var invAudio = document.getElementById('invitation-audio');
        if (invAudio) {
          var hasSong = invAudio.currentSrc || invAudio.getAttribute('src')
            || (invAudio.querySelector('source') && invAudio.querySelector('source').getAttribute('src'));
          if (!hasSong) { invAudio.src = DEFAULT_ENV_SOUND; invAudio.loop = true; }
          var ap = invAudio.play();
          if (ap && ap.catch) ap.catch(function () { /* المتصفح رفض التشغيل */ });
        }
      } catch (e) { /* لا شيء */ }
      // أمان: لو الفيديو ما رضيش يشتغل أو مفيش مدة، نفتح الدعوة على طول
      var fb = setTimeout(function () { if (!finished && video.paused) finish(); }, 1400);
      video.addEventListener('playing', function () { clearTimeout(fb); }, { once: true });
      // (فحص السرعة 2026-11-26) نت بيقطع: الفيديو واقف — وقته مابيتحركش ~2.5 ثانية — بنفتح الدعوة على طول
      // (قبل كده المظروف كان بيفضل لحد 'ended': 13-16 ثانية على نت بطيء). والفتحة كلها 10 ثواني بالكتير
      // بعد الضغطة. الفيديو 4.5 ثانية، فعلى نت كويس ولا واحد فيهم بيشتغل.
      var lastT = -1, still = 0;
      var watch = setInterval(function () {
        if (finished) { clearInterval(watch); return; }
        if (video.ended) return;
        if (video.currentTime !== lastT) { lastT = video.currentTime; still = 0; return; }
        if ((still += 250) >= 2500) { clearInterval(watch); finish(); }
      }, 250);
      setTimeout(function () { if (!finished) finish(); }, 10000);
      var p = video.play();
      if (p && p.catch) p.catch(function () { clearTimeout(fb); finish(); });
    }

    ov.addEventListener('click', function () { if (!started) start(); });
    video.addEventListener('ended', finish);
    // دوسة على الفيديو وهو شغال = تخطي للدعوة على طول
    video.addEventListener('click', function (e) { e.stopPropagation(); if (started) finish(); });
  }

  // ===== قفل التعديل النصي على عناصر ديكورية في Royal Maroon =====
  // نقاط ألوان "قواعد اللباس" وزرار صندوق الهدية مالهمش نص يتكتب. بنعلّم
  // عليهم بـ data-wda-no-text، وسكريبت المحرر بيمنع فتح الكتابة على أي
  // عنصر عليه العلامة دي (في startWriting وفي شريط الأدوات). العلامة
  // بتتحط على العناصر دي بس، فمفيش أي تأثير على باقي القوالب أو العناصر.
  function lockDecorText() {
    var sel = '.dress-dot, .gift-box-btn';
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].setAttribute('data-wda-no-text', '1');
    }
  }

  // ===== تأجيل تحميل خريطة جوجل لحد ما الضيف يقرب منها =====
  // إطار الخريطة (iframe) بيجرّ مكتبة جافاسكريبت تقيلة من جوجل (~250KB+)
  // بمجرد ما ياخد src — حتى وهو تحت في الصفحة والضيف لسه بعيد عنه.
  // بنشيل الـ src ونحفظه، ونرجّعه بس لما القسم يقرب من الشاشة
  // (IntersectionObserver مع هامش 500px عشان يبدأ التحميل قبل ما يبان).
  // متصفح قديم من غير IntersectionObserver → بنسيب الخريطة زي ما هي بالظبط
  // (بتحمّل عادي)، فمفيش أي دعوة بتفضل من غير خريطة.
  //
  // (فحص السرعة 2026-12-05) التأجيل كان بيفلت في Viktor & Paula و Lily Garden و Sage Garden: الخريطة
  // كانت بتتحمّل كاملة (~1.5 ميجا جافاسكريبت من جوجل) والضيف لسه على الغلاف، لسببين:
  //  1) سكريبت القالب بيحط لينك المكان قبل ما ده يشتغل بلحظات، فالتحميل بيكون بدأ — وشيل الـ src
  //     مابيوقّفش تحميل بدأ (على الآيفون) ولا صفحة جوجل اللي اتفتحت. الحل: نوقّف الإطار نفسه (stopMapFrame).
  //  2) Viktor & Paula بيحط اللينك تاني بعد التأجيل (DOMContentLoaded) — كان بيتحمّل على طول لأن الإطار
  //     متعلّم إنه اتأجّل. دلوقتي أي لينك جديد قبل ما الضيف يقرب = بيتحفظ هو (الأحدث) ويتأجّل برضه.
  // الإطارات اللي عليها data-wda-map-deferred من الأول (قوالب ودعوات بتحمّل خريطتها بطريقتها) مابنلمسهاش،
  // وبعد ما الضيف يقرب والخريطة تتحمّل (data-wda-map-released) مابنرجعلهاش تاني.
  //
  // إيقاف الإطار: لو لسه على صفحته الفاضية الأولى (من نفس الموقع، والتحميل لسه شغال) → stop() بتلغي التحميل
  // من غير ما تفتح صفحة جديدة جوه الإطار؛ ده مهم: لو الإطار فتح صفحة (حتى فاضية)، الخريطة لما تتحمّل بعدين
  // بتزوّد خطوة في زرار "رجوع" (الضيف يدوس رجوع → الخريطة تختفي بدل ما يخرج من الدعوة). على كروم ده كان
  // بيحصل أصلًا قبل كده في 5 قوالب (شيل الـ src لوحده بيفتح صفحة فاضية) — دلوقتي مابيحصلش.
  // لو صفحة جوجل اتفتحت خلاص (origin تاني) → نفتح صفحة فاضية بدلها عشان الخريطة ماتكملش تحميل.
  function stopMapFrame(f) {
    var w = f.contentWindow;
    if (!w) return;
    var blank = false;
    try { blank = !!w.location.href; } catch (e) { /* صفحة جوجل اتفتحت خلاص */ }
    try { if (blank) w.stop(); else w.location.replace('about:blank'); } catch (e) { /* متصفح مانع: الـ src اتشال على الأقل */ }
  }
  // الخريطة بتتحمّل مرة واحدة، وإمتى؟
  //  - قبل أول لمسة/ضغطة/تمريرة من الضيف: بس لو هي ظاهرة في الشاشة فعلًا (مفيش مربع فاضي قدامه).
  //    الفتح نفسه (الغلاف والصور الأولى) بياخد النت كله.
  //  - بعد أول لمسة: لما الضيف يقرّب منها بـ 900px (زي lace/finca/rosewater/golden-calla)، فبتبقى جاهزة لما يوصل.
  // كان فيه كمان "بعد أول لمسة بـ 4 ثواني حتى لو بعيدة" — اتشال (اختبار 2026-12-05): على الآيفون تحميل الخريطة
  // وهي بعيدة تحت من مؤقّت كان بيزوّد خطوة في زرار "رجوع" في Royal Maroon (الضيف يدوس رجوع والدعوة تفضل).
  // التحميل وهو بيقرّب منها مابيزوّدش حاجة (نفس اللي كان شغال قبل كده بهامش 500px).
  function watchMap(f, margin) {
    var io = new IntersectionObserver(function (entries) {
      for (var j = 0; j < entries.length; j++) if (entries[j].isIntersecting) releaseMap(entries[j].target);
    }, { rootMargin: margin });
    io.observe(f);
    (f.__wdaMapIos || (f.__wdaMapIos = [])).push(io);
  }
  function releaseMap(fr) {
    if (fr.getAttribute('data-wda-map-released')) return;
    fr.setAttribute('data-wda-map-released', '1');
    var ios = fr.__wdaMapIos || [];
    for (var k = 0; k < ios.length; k++) { try { ios[k].disconnect(); } catch (e) { /* */ } }
    fr.__wdaMapIos = null;
    var s = fr.getAttribute('data-wda-map-src');
    if (!s || fr.getAttribute('src')) return;
    // الإطار بيتشال من مكانه لحظة، ياخد لينكه، ويرجع في نفس المكان بالظبط (نفس العنصر — أي كود ماسكه
    // لسه شغال). ليه مش setAttribute('src') وخلاص؟ (اختبار 2026-12-05 على محرك الآيفون)
    //  - الإطار ده كان اتفتح قبل كده (فاضي واتوقف)، فلينك جديد عليه سفاري بيحسبه خطوة في زرار "رجوع"
    //    (Royal Maroon: الضيف يدوس رجوع والدعوة تفضل)، و loading="lazy" بتاع القالب كان بيداري ده لحد ما…
    //  - …سفاري ساعات بينسى التحميل المؤجّل خالص: الإطار يفضل فاضي والضيف واقف قدامه (Viktor اللي
    //    القالب بينقلها من مكانها دايمًا، و Ivory Swans مرة من تلاتة).
    // إطار بيدخل الصفحة ومعاه لينكه = أول تحميل ليه: مفيش خطوة "رجوع" (سفاري وكروم)، وبيتحمّل على طول
    // (كودنا هو اللي بيحدد إمتى — الضيف قرّب منها أو هي قدامه).
    var par = fr.parentNode, next = fr.nextSibling;
    if (par) par.removeChild(fr);
    fr.removeAttribute('loading');
    fr.setAttribute('src', s);
    if (par) par.insertBefore(fr, next);
  }
  var mapTouched = false;
  function onFirstMapTouch() {
    if (mapTouched) return;
    mapTouched = true;
    var fs = document.querySelectorAll('iframe[data-wda-map-own]');
    for (var k = 0; k < fs.length; k++) if (!fs[k].getAttribute('data-wda-map-released')) watchMap(fs[k], '900px');
  }
  var mapTouchWatch = false;
  function watchFirstMapTouch() {
    if (mapTouchWatch) return;
    mapTouchWatch = true;
    // wheel = ماوس/تاتش باد على الكمبيوتر (التمرير على الموبايل بيبدأ بـ touchstart أصلًا)
    var evs = ['pointerdown', 'touchstart', 'keydown', 'wheel'];
    for (var e = 0; e < evs.length; e++) document.addEventListener(evs[e], onFirstMapTouch, { capture: true, passive: true });
  }
  function deferMaps() {
    if (!('IntersectionObserver' in window)) return;
    var frames = document.querySelectorAll(
      'iframe[src*="google.com/maps"], iframe[src*="maps.google"], iframe[src*="output=embed"]'
    );
    for (var i = 0; i < frames.length; i++) {
      var f = frames[i];
      var own = f.getAttribute('data-wda-map-own');
      if (f.getAttribute('data-wda-map-deferred') && !own) continue;
      if (f.getAttribute('data-wda-map-released')) continue;
      var src = f.getAttribute('src');
      if (!src) continue;
      f.setAttribute('data-wda-map-deferred', '1');
      f.setAttribute('data-wda-map-own', '1');
      f.setAttribute('data-wda-map-src', src);
      f.removeAttribute('src');
      stopMapFrame(f);
      if (own) continue; // متراقب من المرة الأولى
      watchMap(f, '0px');
      if (mapTouched) watchMap(f, '900px');
      watchFirstMapTouch();
    }
  }

  fixTimes();
  fixViktorMap(); fixMissingAudio();
  fixMapLayer(); deferMaps(); fixRoyalCardGap(); initEnvelopeCover(); lockDecorText();
  document.addEventListener('DOMContentLoaded', function () { fixTimes(); fixViktorMap(); fixMissingAudio(); fixMapLayer(); deferMaps(); fixRoyalCardGap(); initEnvelopeCover(); lockDecorText(); nudgeSoon(); });
  window.addEventListener('load', function () { fixTimes(); fixViktorMap(); fixMissingAudio(); fixMapLayer(); deferMaps(); fixRoyalCardGap(); initEnvelopeCover(); lockDecorText(); nudgeSoon(); });

  // الأوقات بتتحقن من سكريبت التصميم نفسه بعد التحميل، فبنعيد المحاولة
  // شوية ثواني بدل ما نفترض إنها موجودة من أول لحظة.
  var tries = 0;
  var timer = setInterval(function () {
    fixTimes();
    fixViktorMap(); fixMissingAudio();
    fixMapLayer(); deferMaps();
    if (++tries > 20) clearInterval(timer);
  }, 250);

  // عدّاد مستقل لتنبيه محرك الحركة. مستقل عن اللي فوق لأن توقيته مختلف:
  // محرك Tilda بيحمّل من شبكة برّه وبيحط حالة البداية بعد ثانية ونص
  // تقريبًا على نت كويس — وأكتر بكتير على نت بطيء. فبنفضل نحاول لعشر
  // ثواني، وبنقف أول ما مايبقاش فيه عنصر متجمّد (أو نخلص الوقت).
  var animTries = 0;
  var animTimer = setInterval(function () {
    nudgeAnimations();
    // خلصت الحركة؟ مفيش داعي نفضل شغالين
    if (animTries > 6 && !hasFrozenElement()) clearInterval(animTimer);
    if (++animTries > 40) clearInterval(animTimer);
  }, 250);
})();
</script>
`;

/**
 * بتحقن أي HTML إضافي قبل قفل الـ body.
 * @param {string} html
 * @param {string} extra
 * @returns {string}
 */
function injectBeforeBodyEnd(html, extra) {
  if (!extra) return html;
  const closingBody = html.lastIndexOf('</body>');
  if (closingBody === -1) return html + extra;
  return html.slice(0, closingBody) + extra + html.slice(closingBody);
}

/**
 * بتحقن إصلاحات العرض قبل قفل الـ body.
 * @param {string} html
 * @returns {string}
 */
function injectTemplateFixes(html) {
  return injectBeforeBodyEnd(html, TEMPLATE_FIX_SCRIPT);
}

module.exports = { injectTemplateFixes, injectBeforeBodyEnd };
