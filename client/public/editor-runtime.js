/* editor-runtime.js
 * بيشتغل جوه صفحة الدعوة نفسها (جوه الـ iframe) وقت التحرير بس.
 * السيرفر بيحقنه لصاحب الدعوة لوحده (utils/renderInvitation.js) — الضيف
 * عمره ما يحمّله.
 *
 * مسؤولياته:
 *   - يخلي النصوص قابلة للسحب (interact.js)
 *   - يخلي الصور قابلة للضغط عشان تتغير
 *   - يبلّغ الصفحة الأم (React) بأي تغيير عن طريق postMessage
 *   - يطبّق التغييرات فورًا قبل ما تتحفظ (معاينة لحظية)
 */
(function () {
  'use strict';

  var state = {
    offsets: {}, selected: null,
    // العنصر اللي بيتسحب دلوقتي. مش دايمًا هو اللي المتصفح سلّمه
    // لـ interact — بيتحدد من نقطة السحب بنفس منطق اختيار الضغطة،
    // عشان العنصر اللي تحت عنصر تاني يقدر يتحرك.
    dragEl: null,
    // { elemId: degrees } — زاوية ميل كل عنصر. في خاصية rotate
    // المستقلة مش جوه transform، عشان الميل والسحب يعيشوا مع بعض.
    rotations: {},
    // { elemId: factor } — معامل تكبير/تصغير كل عنصر (الصور بالذات).
    // في خاصية scale المستقلة، عشان تتعايش مع السحب والميل.
    scales: {},
    // { elemId: 'left'|'center'|'right' } — محاذاة النص جوه العنصر
    aligns: {},
    // لغة نتيجة الشهر: '' = زي القالب، أو 'ar' / 'en'
    calLang: '',
    // التحرير (اختيار وكتابة) منفصل عن السحب: الباقة الأساسية عندها
    // التحرير من غير السحب
    editingOn: false, dragEnabled: false, imagesEnabled: false, colorsEnabled: false,
    // السحب اتسجّل في interact ولا لسه (مرة واحدة بس طول الجلسة)
    dragSetup: false,
    // { host, target, before } وقت ما العميل بيكتب جوه عنصر
    writing: null,
    // وقت آخر سحبة — عشان الضغطة اللي بعدها ماتفتحش الكتابة
    lastDragEnd: 0,
    // { elemId: { text, size } } زي ما التصميم طالع بالظبط — أساس
    // "رجوع للخلف": لما نلغي تعديل نص أو مقاس، بنرجّع من هنا
    originals: {},
    // شاشة الغلاف ظاهرة في وضع التحرير ولا مخفية
    coverVisible: false,
  };

  // ===== التواصل مع الصفحة الأم =====
  function send(type, payload) {
    parent.postMessage({ source: 'mithaq-editor', type: type, payload: payload || {} }, window.location.origin);
  }

  // ===== ستايل أدوات التحرير (بيتشال عند الحفظ النهائي) =====
  var style = document.createElement('style');
  style.textContent = [
    // الحدود بتبان عند المرور بالماوس بس. لو سيبناها ظاهرة على كل عنصر
    // طول الوقت، الدعوة بتبقى مليانة خطوط متقطعة والعميل مبيشوفش تصميمه.
    '.wda-editable{ outline:2px dashed transparent; outline-offset:3px; cursor:grab; transition:outline-color .12s, background .12s; }',
    // الهوفر للماوس بس: على اللمس كان بيفضل "لازق" على آخر حاجة اتلمست
    '@media (hover:hover){ .wda-editable:hover{ outline-color:rgba(201,162,74,.9) !important; background:rgba(201,162,74,.07); } }',
    // ===== اللمس (موبايل/تابلت) =====
    // السكرول بالصباع لازم يشتغل من أي حتة في الدعوة. ولمسة طويلة على كلام أو
    // صورة ماتفتحش قايمة النسخ/الحفظ بتاعة الموبايل. الضغطتين على الصورة
    // ماتعملش زووم (manipulation) — بنستخدمهم إحنا لاختيارها.
    '@media (pointer:coarse){',
    '  html{ touch-action:manipulation; }',
    '  .wda-editable:not(.wda-writing), .wda-img-editable{ -webkit-user-select:none; user-select:none; -webkit-touch-callout:none; -webkit-tap-highlight-color:transparent; }',
    '}',
    // وضع التحريك: الجزء ده بس بيمسك الصباع ويتحرك (والباقي بيفضل سكرول عادي)
    '.wda-moving{ touch-action:none !important; outline:2.5px dashed #c9a24a !important; outline-offset:4px; background:rgba(201,162,74,.10) !important; animation:wda-pulse 1.4s ease-in-out infinite; }',
    '@keyframes wda-pulse{ 0%,100%{ outline-color:#c9a24a; } 50%{ outline-color:rgba(201,162,74,.35); } }',
    // وضع التحريك: باقي الأجزاء بتسيب اللمس يعدّي — عشان لو الجزء اللي بيتحرك
    // (صورة خلفية مثلًا) فوقه كلام، الصباع يمسكه هو بدل ما يسكرول من فوق الكلام
    '.wda-move-mode .wda-editable:not(.wda-moving){ pointer-events:none !important; }',
    '.wda-tools button.go{ background:#c9a24a; color:#08130f; }',
    '.wda-selected{ outline:2.5px solid #c9a24a !important; outline-offset:3px; background:rgba(201,162,74,.05); }',
    '.wda-dragging{ cursor:grabbing !important; opacity:.85; }',
    '.wda-img-editable{ outline:2px dashed transparent; outline-offset:3px; cursor:pointer; transition:outline-color .12s; }',
    '@media (hover:hover){ .wda-img-editable:hover{ outline-color:rgba(201,120,138,.9) !important; } }',
    '.wda-badge{',
    '  position:fixed; inset-inline-start:50%; transform:translateX(-50%); top:12px; z-index:2147483646;',
    '  background:#08130f; color:#e6c684; font-family:system-ui,sans-serif; font-size:12.5px;',
    '  padding:8px 18px; border-radius:999px; border:1px solid rgba(230,198,132,.4);',
    '  pointer-events:none; white-space:nowrap;',
    '}',
    // ===== شريط الأيقونات اللي بيطلع فوق أي جزء يتضغط عليه =====
    '.wda-tools{',
    '  position:absolute; z-index:2147483647; display:flex; gap:4px; padding:4px;',
    '  background:#08130f; border:1px solid rgba(230,198,132,.45); border-radius:999px;',
    '  box-shadow:0 8px 24px -8px rgba(0,0,0,.6); transform:translate(-50%,-100%);',
    '  opacity:0; pointer-events:none; transition:opacity .12s ease;',
    '}',
    '.wda-tools.on{ opacity:1; pointer-events:auto; }',
    '.wda-tools button{',
    '  width:30px; height:30px; display:flex; align-items:center; justify-content:center;',
    '  border:0; border-radius:50%; background:transparent; color:#e6c684; cursor:pointer; padding:0;',
    '}',
    '.wda-tools button:hover{ background:rgba(230,198,132,.18); }',
    '.wda-tools button.danger{ color:#e88b7a; }',
    '.wda-tools button.danger:hover{ background:rgba(232,139,122,.18); }',
    '.wda-tools svg{ width:15px; height:15px; }',
    // العنصر وهو بيتكتب فيه
    '.wda-writing{',
    '  outline:2.5px solid #e6c684 !important; outline-offset:3px;',
    '  background:rgba(230,198,132,.10); cursor:text !important;',
    '  min-width:24px; white-space:pre-wrap;',
    '}',
    '.wda-hidden-el{ display:none !important; }',
    // شاشة الغلاف: عناصرها بتفضل مركونة فوق الدعوة (top:0, z-index:990)
    // حتى وهي مقفولة، فأي ضغطة في أول الصفحة كانت بتروحلها هي مش للكلام
    // اللي تحتها. بنشيلها خالص في وضع التحرير، ولها زرار مستقل تفتحه بيه
    // لما تحب تعدّل عليها هي نفسها.
    '.wda-cover-off{ display:none !important; }',
    // الخريطة المدمجة iframe جوه صفحة تانية — بتبلع أي ضغطة قبل ما
    // توصل للمحرر، فكان مستحيل تختارها. في وضع التحرير بنقفل التفاعل
    // معاها (مش محتاجه وإنت بتعدّل أصلاً) فالضغطة توصل لنا.
    '.wda-editable iframe, .wda-editable video{ pointer-events:none !important; }',
    // ===== مقابض تكبير/تصغير الصورة =====
    // أربع مربّعات في أركان الصورة المختارة. العميل بيسحب أي ركن
    // عشان يكبّر أو يصغّر الصورة براحته.
    '.wda-handle{',
    '  position:absolute; z-index:2147483646; width:18px; height:18px;',
    '  margin:-9px 0 0 -9px; border-radius:50%;',
    '  background:#08130f; border:2px solid #e6c684;',
    '  box-shadow:0 2px 8px -1px rgba(0,0,0,.5); opacity:0; pointer-events:none;',
    '  transition:opacity .12s ease; touch-action:none;',
    '}',
    '.wda-handle.on{ opacity:1; pointer-events:auto; }',
    // ===== الموبايل =====
    // الشارة كانت قاعدة فوق الكلام في أول الدعوة. على الشاشة الضيقة بتبقى
    // أصغر وبتختفي لوحدها بعد شوية (وبترجع مع أي تلميح)
    '@media (max-width:519px){',
    '  .wda-badge{ top:6px; font-size:11px; padding:5px 12px; transition:opacity .45s ease; }',
    '  .wda-badge.wda-idle{ opacity:0; }',
    '  .wda-tools button{ width:36px; height:36px; }',
    '  .wda-tools svg{ width:17px; height:17px; }',
    '}',
    '.wda-handle.nw{ cursor:nwse-resize; }',
    '.wda-handle.ne{ cursor:nesw-resize; }',
    '.wda-handle.sw{ cursor:nesw-resize; }',
    '.wda-handle.se{ cursor:nwse-resize; }',
    // ===== علامة × لحذف جزء كامل (فقرة في البرنامج، فندق، سؤال، زرار…) =====
    // بتبان جنب كل جزء القالب معلّمه بـ data-wda-row — نفس شكل شريط الأدوات
    '.wda-rowx-layer{ position:absolute; left:0; top:0; width:0; height:0; z-index:2147483640; }',
    '.wda-rowx{ position:absolute; width:26px; height:26px; margin:0; padding:0; border-radius:50%;',
    '  border:1px solid rgba(230,198,132,.55); background:#08130f; color:#e88b7a; cursor:pointer;',
    '  display:flex; align-items:center; justify-content:center; box-shadow:0 6px 16px -6px rgba(0,0,0,.55);',
    '  transition:background .12s ease, color .12s ease, transform .12s ease; -webkit-tap-highlight-color:transparent; }',
    '.wda-rowx:hover, .wda-rowx:focus-visible{ background:#c0392b; color:#fff; transform:scale(1.1); outline:none; }',
    '.wda-rowx svg{ width:13px; height:13px; pointer-events:none; }',
    '@media (pointer:coarse){ .wda-rowx{ width:30px; height:30px; } .wda-rowx svg{ width:15px; height:15px; } }',
    // الجزء اللي هيتشال لو ضغطت (وإنت واقف على العلامة)
    '.wda-row-hot{ outline:2.5px dashed #c0392b !important; outline-offset:5px; background:rgba(192,57,43,.05) !important; }',
    // ===== لوحة الأيقونات الجاهزة =====
    '.wda-icon-pick{ position:absolute; z-index:2147483647; width:300px; max-width:calc(100vw - 16px); box-sizing:border-box;',
    '  background:#08130f; border:1px solid rgba(230,198,132,.45); border-radius:16px; padding:10px 10px 8px;',
    '  box-shadow:0 18px 40px -12px rgba(0,0,0,.6); font-family:system-ui,sans-serif; direction:rtl; text-align:right; }',
    '.wda-icon-pick .wda-ip-head{ color:#e6c684; font-size:12.5px; font-weight:700; margin:2px 4px 8px; }',
    '.wda-icon-pick .wda-ip-grid{ display:grid; grid-template-columns:repeat(6,1fr); gap:6px; }',
    '.wda-icon-pick .wda-ip-grid button{ aspect-ratio:1/1; border:1px solid rgba(230,198,132,.22); border-radius:10px; background:#fbf8f1;',
    '  cursor:pointer; padding:7px; margin:0; display:flex; align-items:center; justify-content:center; }',
    '.wda-icon-pick .wda-ip-grid button:hover, .wda-icon-pick .wda-ip-grid button.on{ border-color:#e6c684; box-shadow:0 0 0 2px rgba(230,198,132,.55); }',
    '.wda-icon-pick .wda-ip-grid img{ width:100%; height:100%; object-fit:contain; pointer-events:none; }',
    '.wda-icon-pick .wda-ip-up{ margin-top:8px; width:100%; border:1px dashed rgba(230,198,132,.5); background:transparent; color:#e6c684;',
    '  border-radius:10px; padding:8px; font-size:12px; cursor:pointer; font-family:inherit; }',
    '.wda-link-pick .wda-lp-in{ display:block; width:100%; box-sizing:border-box; height:42px; border-radius:10px; border:1px solid rgba(230,198,132,.4);',
    '  background:#fbf8f1; color:#2b2117; padding:0 12px; font:500 14px/1.2 system-ui,-apple-system,sans-serif; direction:ltr; text-align:left; outline:none; }',
    '.wda-link-pick .wda-lp-in:focus{ border-color:#e6c684; box-shadow:0 0 0 2px rgba(230,198,132,.45); }',
    '.wda-link-pick .wda-lp-note{ color:rgba(255,255,255,.72); font-size:11.5px; line-height:1.6; margin:8px 4px 10px; }',
    '.wda-link-pick .wda-lp-err{ color:#ffb4a8; font-size:12px; margin:6px 4px 0; min-height:0; }',
    '.wda-link-pick .wda-lp-save{ width:100%; height:40px; border:0; border-radius:10px; background:#e6c684; color:#2b2117; font:700 14px/1 inherit; cursor:pointer; }',
  ].join('\n');
  document.head.appendChild(style);

  // أيقونات Lucide (نفس مكتبة أيقونات الموقع) — محطوطة كـ SVG جوّه
  // الملف لأن الصفحة دي تصميم Tilda عادي، مفيش React جواها تستورد منها،
  // و الـ CSP بتاعنا مبيسمحش بتحميل سكريبت من أي CDN.
  var ICON_PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>';
  var ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>';
  var ICON_TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>';
  var ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  var ICON_IMAGE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';
  var ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>';
  var ICON_PALETTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>';
  var ICON_RESIZE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/></svg>';
  var ICON_MOVE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="m15 19-3 3-3-3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/><path d="m5 9-3 3 3 3"/><path d="m9 5 3-3 3 3"/></svg>';
  var ICON_LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  var ICON_SHAPES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z"/><rect x="3" y="14" width="7" height="7" rx="1"/><circle cx="17.5" cy="17.5" r="3.5"/></svg>';
  var ICON_FORM ='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></svg>';
  // أيقونات المحاذاة — بتتغيّر حسب المحاذاة الحالية
  var ICON_ALIGN = {
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="15" x2="3" y1="6" y2="6"/><line x1="17" x2="3" y1="12" y2="12"/><line x1="13" x2="3" y1="18" y2="18"/></svg>',
    center: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" x2="6" y1="6" y2="6"/><line x1="21" x2="3" y1="12" y2="12"/><line x1="17" x2="7" y1="18" y2="18"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="9" y1="6" y2="6"/><line x1="21" x2="7" y1="12" y2="12"/><line x1="21" x2="11" y1="18" y2="18"/></svg>',
  };

  var badge = document.createElement('div');
  badge.className = 'wda-badge';
  badge.textContent = 'وضع التحرير';
  document.body.appendChild(badge);

  // على الموبايل الشارة بتختفي بعد ما تقول اللي عندها (كلاس wda-idle مالوش
  // تأثير غير على الشاشات الضيقة — راجع الـ CSS فوق)
  var badgeTimer = null;
  function idleBadgeSoon(ms) {
    clearTimeout(badgeTimer);
    badge.classList.remove('wda-idle');
    badgeTimer = setTimeout(function () { badge.classList.add('wda-idle'); }, ms);
  }
  idleBadgeSoon(2500);

  function setBadge(text) {
    idleBadgeSoon(text === 'وضع التحرير' ? 1800 : 4500);
    badge.textContent = text;
  }

  // ===== تصنيف العناصر =====
  /**
   * عنصر "حي" = التصميم بيعيد كتابة نصه لوحده (العداد التنازلي).
   * الكتابة جواه مستحيلة عمليًا: السكريبت بيمسح اللي تكتبه كل ثانية.
   * فبنسمح بتحريكه وتكبيره، بس مش بالكتابة فيه.
   */
  function isLiveElement(el) {
    if (['days', 'hours', 'minutes', 'seconds', 'countdown'].indexOf(el.id) !== -1) return true;
    // القالب نفسه بيعلّم عناصر التاريخ/الوقت اللي بيكتبها من بيانات الدعوة
    // (Champagne Lace) — الضغط عليها يفتح تاريخ وساعة الفرح بدل الكتابة،
    // فالتغيير يتطبّق في كل أماكن التاريخ مرة واحدة
    if (el.hasAttribute && el.hasAttribute('data-wda-live')) return true;
    // القالب الملكي بيعرض العد التنازلي في عنصر واحد اسمه countdown،
    // مش أربع خانات زي قوالب Tilda — من غير السطر ده كان بيتعامل معاه
    // كنص عادي، والعميل يكتب فيه والسكريبت يمسح كلامه بعد ثانية.
    if (el.classList && el.classList.contains('countdown')) return true;
    return !!el.querySelector('#days, #hours, #minutes, #seconds, #countdown');
  }

  // ===== العدّ التنازلي: الضغط عليه بيفتح "غيّر التاريخ" في نص الشاشة (طلب المالك 2026-12-04) =====
  // كل قالب بيرسم العدّاد بطريقته (Tilda، #cdD، #days، .countdown، عنصر واحد…)، فبنتعرّف عليه بطريقتين:
  //  1) علامات معروفة في القوالب (ids/classes بتاعة الخانات أو الحاوية) + [data-wda-countdown] لأي قالب جديد.
  //  2) أي حاجة رقمها بيتغيّر لوحده كل ثانية = عدّاد (بيمسك أي قالب، حتى اللي لسه ماتعملش).
  // الحاوية بتتعلّم data-wda-countdown، والضغط جواها بيبعت countdown-click للمحرر (React) اللي بيفتح الرسالة.
  // الحاوية = خانات الأرقام بس (مش السيكشن كله): العنوان اللي فوق العدّاد ("Counting down…") بيفضل كلام بيتكتب فيه
  var CD_HOSTS = '[data-wda-countdown], [role="timer"], #cd, #countdownContainer, #wg-countdown, .cd-units, .cd-grid, #vv-countdown .cd, .countdown, .t-timer, .tn-atom__timer';
  // حاويات أكيدة (بتتعلّم حتى لو أرقامها لسه فاضية — زي Velvet Voice اللي صفحاتها بتترسم لما توصلها)
  var CD_SURE = '[data-wda-countdown], [role="timer"], #cd, #countdownContainer, #wg-countdown, .cd-units, .cd-grid, #vv-countdown .cd';
  var CD_CELLS = '#days, #hours, #minutes, #seconds, #cdD, #cdH, #cdM, #cdS, .wg-cd-num, .t-timer__item-number';
  // أرقام إنجليزي أو عربي (٠١٢…) أو فارسي
  var CD_NUM = /^\s*[0-9٠-٩۰-۹]{1,4}\s*$/;
  var CD_DIGIT = /[0-9٠-٩۰-۹]/;

  function numericLeaves(root) {
    var n = 0;
    var all = root.getElementsByTagName('*');
    for (var i = 0; i < all.length && n < 4; i++) {
      var c = all[i];
      if (c.children.length === 0 && CD_NUM.test(c.textContent || '')) n++;
    }
    return n;
  }
  // من خانة رقم → أصغر حاوية فيها 3 أرقام على الأقل (يوم/ساعة/دقيقة) — من غير ما نوصل للسيكشن كله
  function hostFromCell(cell) {
    var known = cell.closest && cell.closest(CD_HOSTS);
    if (known && known !== document.body) return known;
    var el = cell;
    for (var i = 0; i < 6 && el && el.parentElement && el.parentElement !== document.body; i++) {
      el = el.parentElement;
      if (/^(SECTION|BODY|MAIN|HTML)$/.test(el.tagName)) break;
      if (numericLeaves(el) >= 3) return el;
    }
    return null;
  }
  function markCountdown(host) {
    if (!host || host === document.body || host.hasAttribute('data-wda-countdown-on')) return;
    // حاوية جوه حاوية متعلّمة؟ الكبيرة تكفي
    if (host.parentElement && host.parentElement.closest('[data-wda-countdown-on]')) return;
    host.setAttribute('data-wda-countdown-on', '1');
  }
  function scanCountdowns() {
    try {
      var hosts = document.querySelectorAll(CD_HOSTS);
      for (var i = 0; i < hosts.length; i++) {
        // .countdown عام شوية — لازم فيه رقم فعلًا
        if (hosts[i].matches(CD_SURE) || CD_DIGIT.test(hosts[i].textContent || '') || hosts[i].querySelector('canvas')) markCountdown(hosts[i]);
      }
      var cells = document.querySelectorAll(CD_CELLS);
      for (var j = 0; j < cells.length; j++) markCountdown(hostFromCell(cells[j]));
    } catch (e) { /* القالب غريب — الضغط بيشتغل عادي */ }
  }
  // (2) أرقام بتتغيّر لوحدها: نراقب الصفحة 4 ثواني بس (مش طول الجلسة)
  function watchTicking() {
    if (!window.MutationObserver) return;
    var changed = new Map();
    var mo = new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var t = list[i].target;
        var el = t.nodeType === 3 ? t.parentElement : t;
        if (!el || !el.closest || el.closest('.wda-tools, [data-wda-ui], #wda-badge')) continue;
        if (el.children.length === 0 && CD_NUM.test(el.textContent || '')) changed.set(el, (changed.get(el) || 0) + 1);
        // عدّاد عنصر واحد ("23 : 17 : 29 : 47")
        else if (el.children.length === 0 && /[0-9٠-٩]+[^0-9٠-٩]{1,6}[0-9٠-٩]+[^0-9٠-٩]{1,6}[0-9٠-٩]+/.test(el.textContent || '') && (el.textContent || '').length < 80) changed.set(el, (changed.get(el) || 0) + 1);
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true });
    setTimeout(function () {
      mo.disconnect();
      changed.forEach(function (count, el) {
        if (count < 2 || !el.isConnected) return;
        if (el.closest('[data-wda-countdown-on]')) return;
        markCountdown(CD_NUM.test(el.textContent || '') ? hostFromCell(el) : (el.closest(CD_HOSTS) || el));
      });
    }, 4000);
  }
  function countdownHost(el) {
    return (el && el.closest && el.closest('[data-wda-countdown-on]')) || null;
  }
  scanCountdowns();
  setTimeout(scanCountdowns, 1500);
  watchTicking();

  /** عنصر الخريطة — ليه تحكّم خاص (لينك مكان) مش كتابة */
  function isMapElement(el) {
    if (el.querySelector('iframe[src*="google.com/maps"], iframe[src*="maps.google"]')) return true;
    // الخريطة اللي لسه مظهرتش في الشاشة: deferMaps (utils/templateFixes.js)
    // بيشيل الـ src لحد ما توصل للشاشة ويحطه في data-wda-map-src. من غير
    // السطر ده، الخريطة اللي تحت في الصفحة كانت مبتتعرفش كـ"خريطة" وقت
    // تشغيل المحرر (بتتعامل كعنصر عادي) لحد ما العميل ينزل لها.
    if (el.querySelector('iframe[data-wda-map-src*="google.com/maps"], iframe[data-wda-map-src*="maps.google"]')) return true;
    if (el.querySelector('a[href*="google.com/maps"], a[href*="maps.app.goo.gl"]')) return true;
    // العنصر نفسه رابط خرائط (زي "افتح في خرائط جوجل" في dolce-vita)
    if (el.tagName === 'A') {
      var h = el.getAttribute('href') || '';
      return /google\.com\/maps|maps\.google|maps\.app\.goo\.gl/.test(h);
    }
    return false;
  }

  /** النص ده جوه رابط خرايط جوجل؟ (الكلام بيتعدّل عادي، وكمان ليه زرار تغيير المكان) */
  function inMapLink(el) {
    var a = el.closest && el.closest('a[href]');
    if (!a) return false;
    return /google\.com\/maps|maps\.google|maps\.app\.goo\.gl|goo\.gl\/maps/.test(a.getAttribute('href') || '');
  }

  /** زرار تأكيد الحضور — بيفتح نموذج (بوب-أب). ليه أيقونة تعديل الفورم */
  /**
   * العنصر اللي "وريني" بتوديه له (لوحة المساعدة في المحرر).
   * بيدوّر في الدعوة كلها بترتيبها، ويتجاهل الغلاف والحاجات المخفية.
   *   date  → التاريخ (عداد/سطر فيه سنة)
   *   map   → الخريطة
   *   image → أول صورة حقيقية (مش زخرفة صغيرة)
   *   rsvp  → زرار تأكيد الحضور
   *   text  → أكبر جملة في أول الدعوة (غالبًا الأسامي)
   */
  function helpTarget(kind) {
    var all = document.querySelectorAll('.wda-editable[data-wda-kind]');
    var list = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.classList.contains('wda-hidden-el') || el.closest('.wda-hidden-el')) continue;
      if (el.closest('#coverScreen') || (el.closest('.t-rec') && el.closest('.t-rec').querySelector('.popup-enter'))) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      var cs = getComputedStyle(el);
      // القوالب اللي صفحاتها بتتقلب (Velvet Voice): العنصر اللي في صفحة تانية
      // مخفي لحد ما نقلب له — بيتحسب عادي، وبنقلب للصفحة قبل ما نختاره
      var paged = !!(window.__wdaPages && el.closest('[data-wda-page]'));
      if ((cs.visibility === 'hidden' && !paged) || cs.display === 'none') continue;
      list.push({ el: el, k: el.getAttribute('data-wda-kind'), top: r.top + window.scrollY, r: r });
    }
    var txt = function (x) { return (x.el.innerText || '').trim(); };
    var pick = null;
    if (kind === 'date') {
      var year = /\b20\d{2}\b|[٢][٠][٠-٩]{2}/;
      pick = list.filter(function (x) { return x.k === 'live' && year.test(txt(x)); })[0]
        || list.filter(function (x) { return x.k === 'text' && year.test(txt(x)) && txt(x).length < 60; })[0]
        // التاريخ جوه تركيب جاهز (كارت الخدش في Dolce Vita مثلًا)
        || list.filter(function (x) { return x.k === 'rich' && year.test(txt(x)) && txt(x).length < 160; })[0]
        || list.filter(function (x) { return x.k === 'live'; })[0]
        || list.filter(function (x) { return x.k === 'text' && isDateish(x.el); })[0];
    } else if (kind === 'map') {
      pick = list.filter(function (x) { return x.k === 'map'; })[0];
    } else if (kind === 'image') {
      pick = list.filter(function (x) { return x.k === 'image' && x.r.width >= 90 && x.r.height >= 90; })[0];
    } else if (kind === 'rsvp') {
      pick = list.filter(function (x) { return isRsvpEl(x.el); })[0]
        // قالب بصفحات (Velvet Voice): الفورم صفحة لوحده — أول كلمة فيه
        || (window.__wdaPages ? list.filter(function (x) { return !!x.el.closest('#mithaq-rsvp'); })[0] : null);
    } else {
      // أكبر خط في أول شاشتين من الدعوة — الأسامي عادةً
      var firstTop = list.length ? list[0].top : 0;
      var cands = list.filter(function (x) {
        var t = txt(x);
        return x.k === 'text' && t.length >= 2 && t.length <= 60 && x.top < firstTop + window.innerHeight * 2;
      });
      cands.sort(function (a, b) {
        return (parseFloat(getComputedStyle(b.el).fontSize) || 0) - (parseFloat(getComputedStyle(a.el).fontSize) || 0)
          || a.top - b.top;
      });
      pick = cands[0] || list.filter(function (x) { return x.k === 'text'; })[0];
    }
    return pick ? pick.el : null;
  }

  /**
   * الجزء ده حتة من التاريخ؟ (عشان الشريط الجانبي يفتح النتيجة والساعة)
   * في قوالب كتير التاريخ متقسّم: "يناير" لوحده، "9" لوحده، "2027" لوحده.
   * قبل كده النتيجة كانت بتفتح بس لو العميل داس على السنة — فلو داس على
   * الشهر أو اليوم كان يغيّرهم بالكتابة والعداد التنازلي يفضل على القديم.
   */
  var MONTHS_RE = new RegExp('(^|[\\s،,.-])(' + [
    'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
    'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
    'janvier', 'février', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'aout', 'septembre', 'octobre', 'novembre', 'décembre',
    'يناير', 'فبراير', 'مارس', 'أبريل', 'ابريل', 'إبريل', 'مايو', 'يونيو', 'يونيه', 'يوليو', 'يوليه', 'أغسطس', 'اغسطس', 'سبتمبر', 'أكتوبر', 'اكتوبر', 'نوفمبر', 'ديسمبر',
    'كانون', 'شباط', 'آذار', 'اذار', 'نيسان', 'أيار', 'ايار', 'حزيران', 'تموز', 'آب', 'أيلول', 'ايلول', 'تشرين',
  ].join('|') + ')($|[\\s،,.-])', 'i');
  var YEAR_RE = /\b20\d{2}\b|[٢][٠][٠-٩]{2}/;
  function isDateish(el) {
    var t = (el.innerText || '').trim();
    if (!t || t.length > 60) return false;
    if (YEAR_RE.test(t)) return true;
    if (t.length <= 14 && MONTHS_RE.test(t)) return true;
    // رقم يوم لوحده (1-31) جنب سنة في نفس الحتة من الدعوة
    var dig = t.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
    if (/^\d{1,2}$/.test(dig) && +dig >= 1 && +dig <= 31) {
      var up = el.parentElement;
      for (var i = 0; i < 4 && up; i++, up = up.parentElement) {
        var ut = (up.innerText || '');
        if (ut.length > 260) break;
        if (YEAR_RE.test(ut) || MONTHS_RE.test(ut)) return true;
      }
    }
    return false;
  }

  function isRsvpEl(el) {
    if (!el) return false;
    if (el.querySelector && el.querySelector('a[href^="#popup"], a[href^="#form"]')) return true;
    var href = el.tagName === 'A' ? (el.getAttribute('href') || '') : '';
    return /^#(popup|form)/.test(href);
  }

  /**
   * عنصر "مركّب" = جوّه تركيب HTML مش نص عادي (canvas، أقسام، روابط…).
   *
   * ليه ده مهم جدًا: الكتابة عندنا بتحط textContent، وده بيمسح كل
   * العناصر اللي جوه. حتة "اخدش لتظهر التاريخ" مثلاً عنصر واحد جواه
   * <style> و<div> و<canvas> — أول ما تكتب فيه، الخدش بيختفي خالص
   * والكلام بيرجع لخط النظام الوحش. ونفس الحكاية مع قسم RSVP والخريطة.
   *
   * القاعدة: <br> بس مسموح (سطور في فقرة عادية)، أي عنصر تاني معناه
   * إن ده تركيب — بيتحرك ويتكبّر، بس مبيتكتبش فيه.
   */
  function isRichElement(el) {
    var target = textTarget(el);
    var kids = target.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].tagName !== 'BR') return true;
    }
    return false;
  }

  /**
   * عنصر لون خالص: مربّع/دايرة ملوّنة من غير نص ولا صورة — زي مربعات
   * الزي المقترح (Dress Code).
   *
   * ليه محتاج حالة خاصة: كل باقي الكود بيدوّر على نص أو صورة، والعناصر
   * دي مالهاش لا ده ولا ده — فكانت بتتستبعد خالص والعميل مش قادر
   * يضغط عليها ولا يغيّر لونها، مع إنها أكتر حاجة بيحب يظبطها على
   * ألوان فرحه.
   */
  function isColorSwatch(el) {
    // العنصر نفسه صورة/رسمة/فيديو/فريم؟ مش مربع لون أبدًا. مهم جدًا لما
    // الـ data-elem-id بيتحط على <img> مباشرة (زي قالب Ivory Swans) —
    // من غير السطر ده الصورة كانت بتتحسب "مربع لون" فيطلع منتقي لون بدل
    // زرار تغيير الصورة، والعميل مش قادر يبدّل الصورة.
    if (/^(IMG|SVG|VIDEO|IFRAME|PICTURE|CANVAS)$/.test(el.tagName)) return false;
    // فيه كلام؟ يبقى نص مش مربع لون
    if ((el.textContent || '').trim()) return false;
    // فيه صورة أو رسمة أو فيديو أو خريطة؟ مش مربع لون
    if (el.querySelector('img, svg, video, iframe')) return false;
    if (el.querySelector('[data-elem-id]')) return false;

    var w = el.offsetWidth;
    var h = el.offsetHeight;
    if (w < 8 || h < 8) return false;
    // الحد الأعلى بيمنع إن الخلفيات الكبيرة والأغطية الملوّنة تتحسب
    // مربعات ألوان
    if (w > 260 || h > 260) return false;

    // ===== اللون على العنصر الجوّاني مش على الأب =====
    // ده كان بيخلي مربعات "Color palette" في تصاميم Tilda مش قابلة
    // للضغط خالص: المربع عندهم عنصر أب جوّاه .tn-atom، واللون متحط
    // على الجوّاني. الدالة دي كانت بتشوف الأب بس — ولقت خلفيته شفافة
    // فقالت "مش مربع لون"، وكمان كانت بترفض أي عنصر ليه ابن أصلاً.
    // فالعميل يضغط على اللون ومفيش أي رد فعل.
    var atom = el.querySelector('.tn-atom') || el;
    var cs = getComputedStyle(atom);
    // خلفية صورة = صورة تتبدّل، مش لون يتغيّر
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return false;
    var bg = cs.backgroundColor;
    // خلفية شفافة = مش مربع لون
    return !!bg && bg !== 'transparent' && !/rgba\(0,\s*0,\s*0,\s*0\)/.test(bg);
  }

  /**
   * فيه رسمة (svg) بمقاس محترم جواه؟
   * الرسمات مش عناصر HTML عادية فمالهاش offsetHeight — بنقيسها
   * بالمستطيل بتاعها. ده اللي بيخلي زرار زي صندوق الهدية (رسمة جوه
   * زرار، من غير نص ولا صورة) عنصر يتحدد ويتحرك ويتشال.
   */
  function hasIcon(el) {
    var svg = el.tagName === 'svg' ? el : el.querySelector('svg');
    if (!svg) return false;
    var r = svg.getBoundingClientRect();
    return r.height > 12 && r.width > 12;
  }

  /**
   * الصورة اللي جوه العنصر — سواء كانت وسم <img> أو خلفية CSS.
   *
   * ليه الجزء التاني ده مهم: نص صور بعض التصاميم مش وسوم <img> أصلاً،
   * دي خلفيات CSS (background-image). في قالب Dolce Vita لوحده فيه ٦
   * صور كده — منهم صورة كبيرة بارتفاع ٥١٧ بكسل وصور "قواعد اللباس".
   * المحرر كان بيدوّر على <img> وبس، فالصور دي مكانش ينفع تتغيّر
   * خالص والعميل بيضغط عليها ومفيش أي رد فعل.
   *
   * طبقة التطبيق (utils/customizations.js) كانت أصلاً بتعرف تحط صورة
   * في خلفية CSS — الناقص كان إن المحرر ياخد باله إنها موجودة.
   *
   * @returns {{el: Element, height: number}|null}
   */
  function imageInside(el) {
    var img = el.tagName === 'IMG' ? el : el.querySelector('img');
    if (img) return { el: img, height: img.offsetHeight };

    // خلفية CSS: بنقيس العنصر نفسه لأن الخلفية مالهاش مقاس خاص بيها
    var host = el.querySelector('.tn-atom') || el;
    var bg = '';
    try { bg = getComputedStyle(host).backgroundImage || ''; } catch (e) { return null; }
    // بنقبل الصور بس — التدرّجات اللونية (gradient) مش صور تتبدّل
    if (bg.indexOf('url(') !== 0) return null;
    return { el: host, height: host.offsetHeight };
  }

  /** رابط الصورة — من وسم <img> أو من خلفية CSS */
  function imageSrcOf(node) {
    if (!node) return '';
    if (node.tagName === 'IMG') {
      // data-original الأول: Tilda بتحمّل صورها كسول، فبتحط في src
      // صورة **فاضية** فعلاً (رابط فيه /-/empty/) لحد ما الصورة الحقيقية
      // تيجي، وبتسيب الرابط الحقيقي في data-original. لو قرينا src
      // هنطلع للعميل مصغّرات بيضا فاضية في شبكة الصور — وده اللي كان
      // بيحصل. وبعد ما العميل يغيّر صورة، بنكتب الاتنين بنفس الرابط،
      // فالترتيب ده بيفضل صح.
      return node.getAttribute('data-original') || node.currentSrc || node.src || '';
    }
    var bg = '';
    try { bg = getComputedStyle(node).backgroundImage || ''; } catch (e) { return ''; }
    var m = bg.match(/url\(["']?(.*?)["']?\)/);
    return m ? m[1] : '';
  }

  function elementKind(el) {
    if (isMapElement(el)) return 'map';
    if (isLiveElement(el)) return 'live';
    // الفيديو (خلفية أول سيكشن) — ينفع يتبدّل بصورة
    if (el.querySelector('video')) return 'video';
    // مربع اللون الأول: عنصر ملوّن من غير صورة ولا نص (مربعات الزي
    // المقترح). لازم يتفحص قبل الصورة عشان مايتلغبطش مع خلفية CSS.
    if (isColorSwatch(el)) return 'color';
    var pic = imageInside(el);
    // الحد 12 مش 40: الزخارف الصغيرة (16px) كانت مستبعدة خالص
    if (pic && pic.height > 12) return 'image';
    if (isRichElement(el)) return 'rich';
    return 'text';
  }

  /** rgb(...) → #rrggbb — منتقي اللون في المتصفح بيقبل hex بس */
  function rgbToHex(value) {
    var m = String(value || '').match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return '';
    return '#' + [m[1], m[2], m[3]].map(function (n) {
      return ('0' + parseInt(n, 10).toString(16)).slice(-2);
    }).join('');
  }

  /** مساحة العنصر — بنستخدمها نختار الأصغر (الأكثر تحديدًا) عند الضغط */
  function areaOf(el) {
    var r = el.getBoundingClientRect();
    return r.width * r.height;
  }

  /**
   * كل العناصر اللي ينفع تتحرك وتتكبّر: نصوص وصور وخرايط وعدادات.
   * قبل كده كانت النصوص بس، فنص عناصر التصميم (الصور خصوصًا) مكانتش
   * بتتحرك من مكانها خالص.
   */
  function movableElements() {
    var out = [];
    var nodes = document.querySelectorAll('[data-elem-id]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.closest('.wda-badge') || el.closest('.wda-tools')) continue;
      if (el.classList.contains('wda-hidden-el')) continue;
      if (!el.offsetHeight) continue;
      // بناخد أصغر عنصر عشان مانسحبش أقسام كاملة بالغلط
      if (el.querySelector('[data-elem-id]')) continue;
      var text = (el.innerText || '').trim();
      var pic = imageInside(el);
      var video = el.querySelector('video');
      // لازم يكون فيه نص أو صورة أو فيديو أو رسمة — العناصر الفاضية
      // مالهاش لازمة. الفيديو كان مستبعد خالص قبل كده (مالوش نص ولا
      // img)، عشان كده خلفية أول سيكشن مكانش ينفع يتعمل فيها أي حاجة.
      // والرسمات (svg) كانت مستبعدة كمان — وعشان كده زرار صندوق
      // الهدية مكانش بيتحدد بالمرة، هو رسمة جوه زرار من غير ولا كلمة.
      // الخريطة كمان: جواها iframe بس — مفيش نص ولا صورة ولا رسمة،
      // فكانت بتتستبعد والعميل مش قادر يضغط عليها يغيّر المكان
      if (!text && !video && !(pic && pic.height > 12)
        && !isColorSwatch(el) && !hasIcon(el) && !isMapElement(el)) continue;
      if (text.length > 600) continue;
      out.push(el);
    }
    return out;
  }

  /** اللي ينفع تكتب فيه بس — من غير العدادات والخرايط والصور */
  function editableTextElements() {
    return movableElements().filter(function (el) {
      return elementKind(el) === 'text';
    });
  }

  function editableImages() {
    var out = [];
    var nodes = document.querySelectorAll('[data-elem-id]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (isColorSwatch(el)) continue;   // مربع لون مش صورة
      // جزء كامل بعلامة × (data-wda-row — قسم، كارت، خانة) مش صورة حتى لو جواه صورة: الصورة نفسها ليها عنصرها
      if (el.hasAttribute('data-wda-row')) continue;
      var pic = imageInside(el);
      // الحد نزل من 40 لـ 24: صور زي شعار "Group_23" (90×32) كانت
      // بتتستبعد بسبب الرقم ده وبس، والعميل مش قادر يغيّرها
      if (pic && pic.height > 24) out.push(el);
    }
    return out;
  }

  // هوية العنصر للتخصيص: data-wda-uid لو موجود (للعناصر اللي معرّفها
  // كان متكرر واتميّز)، وإلا data-elem-id. **مهم**: مبنعيدش تسمية
  // data-elem-id نفسه أبدًا، لأن Tilda بتحدّد مكان العناصر بـ CSS
  // (‎[data-elem-id="X"]) — تغييره كان بيخلي العنصر يفقد مكانه ويروح
  // على الشمال.
  function elemId(el) {
    return el.getAttribute('data-wda-uid') || el.getAttribute('data-elem-id');
  }

  // بندوّر بالهوية دي: الأول بـ data-wda-uid، وإلا data-elem-id بشرط
  // إنه **مش** متميّز (عشان المعرّف المتكرر ما يرجعش يطابق أول نسخة).
  function byUid(id) {
    if (id == null || id === '') return null;
    return document.querySelector('[data-wda-uid="' + id + '"]')
      || document.querySelector('[data-elem-id="' + id + '"]:not([data-wda-uid])');
  }

  function currentOffset(el) {
    var id = elemId(el);
    return state.offsets[id] || { dx: 0, dy: 0 };
  }

  // الإزاحة بتتطبّق بنفس دالة الدعوة المنشورة بالظبط.
  // ملحوظة: قفل الـ transition بقى وقت السحب بس (dragStart/dragEnd)، مش
  // دايمًا. قبل كده كان بيفضل مقفول، فالعنصر اللي اتسحب كان بيفقد حركة
  // ظهوره في المحرر بس وبيرجّعها في الدعوة المنشورة — فرق تاني بين
  // اللي العميل بيشوفه واللي بينشره.
  function applyOffset(el, dx, dy) {
    var s = shared();
    if (s) { s.setOffset(el, dx, dy); return; }
    // خاصية translate المستقلة مش transform — عشان متتخانقش مع حركة
    // ظهور Tilda (اللي بتستخدم transform) فالمكان يثبت بعد المعاينة
    el.style.translate = dx + 'px ' + dy + 'px';
  }

  function clearOffset(el) {
    var s = shared();
    if (s) { s.clearOffset(el); return; }
    el.style.removeProperty('translate');
  }

  /** زاوية الميل الحالية بالدرجات — من التخصيص أو من التصميم نفسه */
  function currentRotation(el) {
    var id = elemId(el);
    if (id && typeof state.rotations[id] === 'number') return state.rotations[id];
    var css = getComputedStyle(el).rotate;   // "none" أو "12deg"
    var m = String(css || '').match(/(-?[\d.]+)deg/);
    return m ? Math.round(parseFloat(m[1]) * 10) / 10 : 0;
  }

  function applyRotation(el, deg) {
    var s = shared();
    if (s) { s.setRotation(el, deg); return; }
    el.style.setProperty('rotate', deg + 'deg', 'important');
  }

  function clearRotation(el) {
    var s = shared();
    if (s) { s.clearRotation(el); return; }
    el.style.removeProperty('rotate');
  }

  /** معامل التكبير الحالي — من التخصيص أو من التصميم نفسه (الافتراضي 1) */
  function currentScale(el) {
    var id = elemId(el);
    if (id && typeof state.scales[id] === 'number') return state.scales[id];
    var css = getComputedStyle(el).scale;   // "none" أو "1.4" أو "1.4 1.4"
    var m = String(css || '').match(/-?[\d.]+/);
    return m ? Math.round(parseFloat(m[0]) * 1000) / 1000 : 1;
  }

  function applyScale(el, factor) {
    var s = shared();
    if (s && s.setScale) { s.setScale(el, factor); return; }
    el.style.setProperty('scale', String(factor), 'important');
  }

  function clearScale(el) {
    var s = shared();
    if (s && s.clearScale) { s.clearScale(el); return; }
    el.style.removeProperty('scale');
  }

  /** المحاذاة الحالية للنص — من التخصيص أو من التصميم */
  function currentAlign(el) {
    var id = elemId(el);
    if (id && state.aligns[id]) return state.aligns[id];
    var ta = '';
    try { ta = getComputedStyle(textTarget(el)).textAlign || ''; } catch (e) { ta = ''; }
    if (ta === 'start') return 'right';   // RTL الافتراضي
    if (ta === 'end') return 'left';
    return (ta === 'left' || ta === 'right' || ta === 'center') ? ta : 'center';
  }

  function applyAlign(el, align) {
    var s = shared();
    if (s && s.setAlign) { s.setAlign(el, align); return; }
    textTarget(el).style.setProperty('text-align', align, 'important');
    el.style.setProperty('text-align', align, 'important');
  }

  // ===== السحب =====
  /**
   * بيعلّم النصوص الظاهرة دلوقتي. بينادى أكتر من مرة عن قصد: الدعوة بتفتح
   * على شاشة "اضغط للفتح" وكل المحتوى تحتها مخفي (ارتفاعه صفر)، فأول مسح
   * بيلاقي صفر عناصر. بنعيد المسح لما المستخدم يفتح الدعوة أو التصميم
   * يحقن عناصر جديدة.
   */
  function markText() {
    // ملحوظة مهمة: التعليم ده مربوط بـ editingOn مش بالسحب.
    // قبل كده كان مربوط بميزة "drag"، يعني عميل الباقة الأساسية (اللي
    // مافيهاش سحب) مكانش يقدر يعدّل ولا كلمة واحدة — التحرير كله كان
    // مقفول عليه بالغلط.
    if (!state.editingOn) return;
    // عنصر بقى مخفي (الغلاف اتقفل مثلًا) لازم يخرج من دايرة التحرير،
    // غير كده يفضل قابل للسحب وهو مش ظاهر أصلًا
    document.querySelectorAll('.wda-editable').forEach(function (el) {
      if (!el.offsetHeight) el.classList.remove('wda-editable');
    });
    // كل حاجة بتتحرك — مش النصوص بس. الصور كانت مستثناة خالص قبل كده،
    // وهي نص عناصر التصميم تقريبًا.
    movableElements().forEach(function (el) {
      el.setAttribute('data-wda-kind', elementKind(el));
      // بنحفظ النص والمقاس الأصليين أول مرة نشوف العنصر فيها — من
      // غيرهم "رجوع للخلف" مش هيعرف يرجّع العنصر لأصله لما نلغي تعديل.
      var oid = elemId(el);
      if (oid && !(oid in state.originals)) {
        var tg = textTarget(el);
        state.originals[oid] = {
          text: (tg.innerText || '').trim(),
          size: designPx(el, parseFloat(getComputedStyle(tg).fontSize) || 0),
        };
      }
      if (el.classList.contains('wda-editable')) return;
      el.classList.add('wda-editable');
      // (الكلاس بيتشال ويترجع مع وضع المعاينة، فبنعلّم بسمة مستقلة عشان
      // مانركبش أكتر من مستمع على نفس العنصر)
    });
  }

  // ===== توجيه الضغطة =====
  // مستمع واحد على الصفحة كلها بدل مستمع على كل عنصر. السبب: في
  // التصاميم فيه صور خلفية كبيرة قاعدة فوق النصوص، فالضغطة كانت بتروح
  // للخلفية والنص اللي تحتها ميتحددش أبدًا (ده كان بيحصل في قسم الحدث
  // في قالب Viktor & Paula).
  // elementsFromPoint بترجّع كل العناصر تحت المؤشر مش الأعلى بس، فبنختار
  // منهم الأصغر مساحةً — وده دايمًا الأكثر تحديدًا (النص مش الخلفية).
  /**
   * العنصر اللي المستخدم قاصده فعلاً عند نقطة معيّنة.
   *
   * elementsFromPoint بترجّع كل العناصر تحت المؤشر مش الأعلى بس، فبنختار
   * منهم الأصغر مساحةً — وده دايمًا الأكثر تحديدًا (النص مش الخلفية).
   *
   * الترتيب: الصور آخر حاجة، وبعدين الأصغر مساحةً.
   *   - "الصور آخر حاجة" عشان النص اللي تحت صورة خلفية يتحدد هو مش
   *     الخلفية (قسم الحدث في Viktor & Paula).
   *   - "الأصغر" عشان لو اتنين نص فوق بعض، الأكثر تحديدًا يكسب.
   * من غير الشرط الأول، الرسمة اللي جنب الخريطة كانت بتكسبها لأنها
   * أصغر منها بشوية.
   */
  var alphaCanvas = null;
  /**
   * الضغطة وقعت على بكسل شفاف تمامًا في <img>؟ بتتحقق بس لو الصورة على
   * نفس النطاق أو بتسمح بـ CORS (وإلا الـcanvas بيرفض القراءة) ولو
   * شكل العرض بيطابق شكل الصورة — غير كده نعتبرها مصمتة ونسيب الاختيار
   * زي ما كان.
   */
  function isTransparentAt(el, x, y) {
    var img = el.tagName === 'IMG' ? el : null;
    if (!img || !img.complete || !img.naturalWidth) return false;
    try {
      var r = img.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      var ratioBox = r.width / r.height;
      var ratioImg = img.naturalWidth / img.naturalHeight;
      if (Math.abs(ratioBox - ratioImg) / ratioImg > 0.04) return false;
      if (!alphaCanvas) { alphaCanvas = document.createElement('canvas'); alphaCanvas.width = 1; alphaCanvas.height = 1; }
      var cx = alphaCanvas.getContext('2d', { willReadFrequently: true });
      cx.clearRect(0, 0, 1, 1);
      var px = Math.min(img.naturalWidth - 1, Math.max(0, Math.floor((x - r.left) / r.width * img.naturalWidth)));
      var py = Math.min(img.naturalHeight - 1, Math.max(0, Math.floor((y - r.top) / r.height * img.naturalHeight)));
      cx.drawImage(img, px, py, 1, 1, 0, 0, 1, 1);
      return cx.getImageData(0, 0, 1, 1).data[3] < 12;
    } catch (e) { return false; }
  }

  function rankOf(el) {
    var k = el.getAttribute('data-wda-kind');
    return k === 'video' ? 2 : k === 'image' ? 1 : 0;
  }

  function editableAtPoint(x, y) {
    var stack = document.elementsFromPoint(x, y) || [];
    var found = [];
    for (var i = 0; i < stack.length; i++) {
      var cand = stack[i].closest ? stack[i].closest('.wda-editable') : null;
      if (cand && found.indexOf(cand) === -1) found.push(cand);
    }
    if (!found.length) return null;
    // صور PNG فيها أجزاء شفافة (زهور، زخارف) صندوقها بيغطي صور تانية: لو
    // الضغطة وقعت على الجزء الشفاف من صورة، العميل قاصد اللي تحتها مش هي
    var solid = found.filter(function (el) { return !isTransparentAt(el, x, y); });
    if (solid.length) found = solid;
    // الكلام اللي العميل ضافه بنفسه قاعد فوق التصميم كله (z-index 60): لو
    // الضغطة جت عليه هو أول حاجة، هو المقصود. قبل كده قاعدة "الأصغر يكسب"
    // كانت بتختار جملة من التصميم تحته — فالعميل يسحب كلامه الجديد واللي
    // يتحرك (ويتحفظ مكانه) جملة تانية خالص، أو يمسحه فيتمسح غيره.
    if (found[0].getAttribute('data-wda-added')) return found[0];
    found.sort(function (a, b) {
      // الفيديو آخر الكل: في Blossom Oud فيه فيديو بيغطي الشاشة كلها فوق
      // الصور، فكانت أي صورة العميل يضغط عليها بيتحدد الفيديو بدالها
      // و"تغيير الصورة" بيروح للعنصر الغلط (والصورة اللي ضغط عليها ماتتغيّرش)
      var ai = rankOf(a);
      var bi = rankOf(b);
      if (ai !== bi) return ai - bi;
      return areaOf(a) - areaOf(b);
    });
    return found[0];
  }

  // ===== اللمس (موبايل/تابلت): نموذج تعامل منفصل عن الماوس =====
  // المشكلة اللي كانت: كل جملة وصورة كانت قابلة للسحب بالصباع، والدعوة كلها
  // جمل وصور — فأي سحبة سكرول بتبدأ فوق حاجة كانت بتحرّكها من مكانها بدل ما
  // الصفحة تنزل، ولمسة على أي كلمة كانت بتفتح الكتابة على طول.
  //
  // النموذج الجديد (زي برامج التصميم على الموبايل):
  //   • السحب بالصباع = سكرول دايمًا
  //   • لمسة على كلام = اختيار بس + شريط أدوات (قلم / تحريك / ...)
  //   • القلم (أو لمسة تانية على نفس الكلام) = كتابة
  //   • أيقونة التحريك = الجزء ده بس بيتحرك بالصباع لحد ✓
  //   • الصورة: لمسة واحدة مابتختارهاش — لمستين ورا بعض بس
  // بيتحدد بنوع اللمسة نفسها (صباع ولا ماوس) مش بمقاس الشاشة، فاللابتوب
  // بالماوس بيفضل زي ما هو بالظبط، وتابلت بالصباع بياخد نموذج اللمس.
  var touchUI = {
    lastType: 'mouse',   // نوع آخر لمسة (touch / pen / mouse)
    moveEl: null,        // الجزء اللي في وضع التحريك
    lastImgTap: null,    // { el, t } — لكشف الضغطتين على الصورة
    imgHints: 0,         // عدد مرات تلميح "دوس مرتين" (مايزنّش)
  };
  document.addEventListener('pointerdown', function (e) {
    touchUI.lastType = e.pointerType || 'mouse';
  }, true);
  function isTouchInput() { return touchUI.lastType === 'touch' || touchUI.lastType === 'pen'; }
  function canMove(el) { return !!el && (state.dragEnabled || !!el.getAttribute('data-wda-added')); }

  function startMove(el) {
    if (!el || !canMove(el)) return;
    if (state.writing) stopWriting(true);
    endMove();
    touchUI.moveEl = el;
    el.classList.add('wda-moving');
    document.documentElement.classList.add('wda-move-mode');
    hideHandles();
    showTools(el, 'moving');
    setBadge('حرّك الجزء بصباعك — ودوس ✓ لما تخلص');
    send('move-mode', { on: true, id: elemId(el) });
  }
  function endMove() {
    var el = touchUI.moveEl;
    if (!el) return;
    touchUI.moveEl = null;
    el.classList.remove('wda-moving');
    document.documentElement.classList.remove('wda-move-mode');
    setBadge('وضع التحرير');
    if (state.selected === el) {
      showTools(el, 'idle');
      if (isResizable(el)) showHandles(el);
    }
    send('move-mode', { on: false, id: elemId(el) });
  }

  /** لمسة (مش سكرول) على الدعوة باللمس */
  function onTouchTap(best, e) {
    if (touchUI.moveEl && best !== touchUI.moveEl) endMove();
    if (!best) { if (!state.writing) select(null); return; }
    if (state.writing && state.writing.host === best) return;
    e.preventDefault();
    e.stopPropagation();
    var kind = elementKind(best);
    if ((kind === 'image' || kind === 'video') && !(best.closest && best.closest('[data-wda-icons]'))) {
      // الصورة بتتختار بلمستين ورا بعض بس — لمسة واحدة كانت بتختار صور
      // الخلفية والورد في كل حتة والعميل بيلمسها بالغلط
      var now = Date.now();
      var last = touchUI.lastImgTap;
      touchUI.lastImgTap = { el: best, t: now };
      if (last && last.el === best && now - last.t < 450) {
        touchUI.lastImgTap = null;
        select(best);
        return;
      }
      if (state.selected === best) return;
      if (state.writing) stopWriting(true);
      if (state.selected) select(null);
      if (touchUI.imgHints < 3) { touchUI.imgHints++; setBadge('دوس مرتين على الصورة عشان تختارها'); }
      return;
    }
    // لمسة تانية على نفس الكلام المختار = اكتب فيه (زي القلم بالظبط)
    if (best === state.selected && kind === 'text' && !isRsvpEl(best)) {
      startWriting(best, e.clientX, e.clientY);
      return;
    }
    select(best);
  }

  // الضغط على العدّ التنازلي (أي حتة فيه) → المحرر بيفتح "غيّر التاريخ" في نص الشاشة.
  // capture: قبل مستمع الاختيار (الاختيار بيكمّل عادي — عشان التحريك والتكبير يفضلوا شغالين).
  document.addEventListener('click', function (e) {
    if (!state.editingOn || !e.isTrusted || state.writing) return;
    if (e.target.closest && e.target.closest('.wda-tools, .wda-cal-picker, [data-wda-ui]')) return;
    if (Date.now() - state.lastDragEnd < 250 || Date.now() - toolTouchAt < 700) return;
    var host = countdownHost(e.target);
    if (host) send('countdown-click', {});
  }, true);

  // في وضع التحرير مفيش رابط في الدعوة بيفتح حاجة (جوجل ماب، صفحات تانية…)
  // — العميل بيضغط عشان يختار أو يكتب، مش عشان يروح. قبل كده الضغط جوه كلام
  // زرار رابط وهو بيكتب (عشان يحرّك المؤشر) كان بيفتح اللينك في تاب جديد،
  // لأن المستمع اللي تحت بيسيب الضغطة تعدّي وقت الكتابة.
  document.addEventListener('click', function (e) {
    if (!state.editingOn) return;
    var link = e.target && e.target.closest && e.target.closest('a[href]');
    if (link) e.preventDefault();
  }, true);

  // مستمع واحد على الصفحة كلها بدل مستمع على كل عنصر. السبب: في
  // التصاميم فيه صور خلفية كبيرة قاعدة فوق النصوص، فالضغطة كانت بتروح
  // للخلفية والنص اللي تحتها ميتحددش أبدًا.
  document.addEventListener('click', function (e) {
    if (!state.editingOn || !e.isTrusted) return;
    // [data-wda-ui] = أداة القالب نفسه في وضع التحرير (لوحة ألوان الزي في
    // Sage Garden) — الضغط عليها مايختارش الكلام اللي تحتها
    if (e.target.closest && e.target.closest('.wda-tools, .wda-cal-picker, [data-wda-ui]')) return;
    // الضغطة اللي الموبايل بيبعتها بعد لمسة على زرار في الشريط: الزرار ممكن
    // يكون اتشال من الصفحة (الشريط اتغيّر لـ ✓)، فمش هنلاقيه جوه الشريط —
    // من غيرها كانت بتتفهم لمسة على فاضي وتقفل وضع التحريك على طول
    if (Date.now() - toolTouchAt < 700 || (e.target && e.target.isConnected === false)) return;
    if (Date.now() - state.lastDragEnd < 250) return;

    // الضغط على أي جزء من فورم تأكيد الحضور (أو زرار RSVP في Royal) بيفتح
    // بانل تعديل الفورم على اليمين على طول — العميل عايز يعدّل كلام كل مدخل
    // ويشيل مدخلات من هناك، مش يكتب جوه الفورم مباشرة (ده بيكسر تركيبه).
    var rsvpHost = e.target.closest && e.target.closest('#wdaRsvpForm, #rsvpBtn, #mithaq-rsvp');
    // استثناء: فورم #mithaq-rsvp اللي كلامه عناصر قابلة للتعديل (Lily Garden —
    // كل كلمة فيه عليها data-elem-id). الضغط على الكلام نفسه بيكتب فيه زي أي
    // نص، والضغط على باقي الفورم (الخانات/الكارت) بيفتح بانل الفورم زي ما كان.
    // Ivory Swans كلام فورمها من غير data-elem-id، فمبيتأثرش.
    if (rsvpHost && rsvpHost.id === 'mithaq-rsvp') {
      var innerText = editableAtPoint(e.clientX, e.clientY);
      if (innerText && rsvpHost.contains(innerText)) rsvpHost = null;
    }
    if (rsvpHost) {
      e.preventDefault();
      e.stopPropagation();
      // الجزء اللي كان مختار قبل كده (وشريطه) ميفضلش فوق الفورم
      if (!state.writing) select(null);
      send('pick-rsvp', {});
      return;
    }

    // في وضع التحرير: أي رابط بيفتح نموذج/بوب-أب (زرار RSVP مثلاً هو
    // <a href="#popup:...">) متمنعش الضغطة إنها تفتح النموذج — عشان
    // العميل يقدر يختار الزرار ويعدّل كلامه بدل ما النموذج يفتح فوقه.
    var popupLink = e.target.closest && e.target.closest('a[href^="#popup"], a[href^="#form"]');
    if (popupLink) { e.preventDefault(); }

    var best = editableAtPoint(e.clientX, e.clientY);
    // اللمس ليه نموذجه (اختيار بس، والكتابة/التحريك من الأيقونات)
    if (isTouchInput()) { onTouchTap(best, e); return; }
    if (!best) { if (!state.writing) select(null); return; }

    if (state.writing && state.writing.host === best) return;
    e.preventDefault();
    e.stopPropagation();
    select(best);
    // الكتابة للنصوص العادية بس. العداد التصميم بيعيد كتابته كل ثانية،
    // والعناصر المركّبة (الخدش/RSVP/الخريطة) الكتابة بتدهس تركيبها،
    // والصور مالهاش نص — دول بيتحركوا ويتكبّروا من الشريط الجانبي.
    // زرار RSVP كمان: مبنفتحش كتابة عليه على طول عشان أيقونة تعديل
    // الفورم تبان في الشريط العائم بدل ما ندخل كتابة لحظيًا ونخبّيها.
    if (elementKind(best) === 'text' && !isRsvpEl(best)) startWriting(best, e.clientX, e.clientY);
  }, true);

  /** بيفتح التحرير (تعليم العناصر + الضغط عليها) — من غير سحب */
  function enableEditing() {
    if (state.editingOn) return;
    state.editingOn = true;
    markText();
    // النصوص اللي العميل ضافها بنفسه بتتحرّك في **أي** باقة — حتى
    // اللي مفيهاش ميزة السحب. السبب إن دول مش جزء من التصميم أصلاً
    // عشان نقول إن مكانهم "مظبوط"؛ العميل هو اللي عملهم، ومن غير ما
    // يقدر يحطهم في المكان اللي عايزه مالهمش أي لازمة — بيفضلوا
    // مكوّمين في نص الشاشة فوق بعض. السحب لعناصر التصميم نفسها هو
    // اللي فاضل ميزة باقة.
    setupDragging();
  }

  /** السحب لعناصر التصميم — ميزة باقة لوحدها، بتتفتح فوق التحرير */
  function enableDragging() {
    if (state.dragEnabled) return;
    enableEditing();
    state.dragEnabled = true;
    setupDragging();
  }

  /**
   * بيسجّل السحب مرة واحدة بس. الصلاحية بتتفحص وقت بداية كل سحبة
   * (جوه start) مش وقت التسجيل — عشان النص المضاف يتحرك دايمًا
   * وعناصر التصميم تتحرك حسب الباقة، من غير ما نسجّل مرتين على نفس
   * العنصر (وده كان هيخلي العنصر يتحرك ضعف المسافة).
   */
  function setupDragging() {
    if (state.dragSetup || typeof window.interact !== 'function') return;
    state.dragSetup = true;

    // ===== مهم جدًا: الإيد لازم تتحرك مسافة واضحة قبل ما السحب يبدأ =====
    // الافتراضي في interact بيبدأ السحب من أول 1 بكسل حركة. يعني أي ضغطة
    // عادية (خصوصًا باللمس على الموبايل، فيها اهتزاز طبيعي) كانت بتتسجّل
    // كسحبة صغيرة: العنصر بيتزحلق مكان تاني + الضغطة اللي المفروض تفتح
    // الكتابة بتتلغي (منع الكتابة بعد السحب)، فالعميل بيحس إن "الكلام بيطير
    // والصور بتتنقل ولازم أضغط أكتر من مرة عشان أكتب". برفع العتبة لـ 8
    // بكسل، أي ضغطة صغيرة تفضل ضغطة (تفتح الكتابة على طول)، والسحب
    // مايبدأش غير لما العميل يقصد يحرّك فعلاً.
    if (typeof interact.pointerMoveTolerance === 'function') interact.pointerMoveTolerance(8);

    // interact بيشتغل بمُحدِّد CSS، فأي عنصر ياخد الكلاس بعدين بيبقى
    // قابل للسحب تلقائيًا من غير تسجيل جديد.
    //
    // ===== مهم: العنصر اللي بيتسحب مش دايمًا اللي المتصفح بيسلّمه =====
    // في تصاميم Tilda العناصر مركونة فوق بعض. مثلاً في Viktor & Paula
    // عنصر أسماء العروسين عرضه 560 بكسل، وعنصر "&" قاعد في نص المساحة
    // دي بالظبط. فلما العميل بيمسك الأسماء من نصها — وده المكان
    // الطبيعي اللي أي حد هيمسك منه — الضغطة بتروح لـ"&" والأسماء
    // مبتتحركش. من برّه الشكل إن "الكلام مش بيتحرك".
    //
    // اختيار الضغطة كان محلول عنده الموضوع ده (elementsFromPoint +
    // الأصغر مساحةً يكسب)، فالعميل كان يقدر يضغط ويكتب في الأسماء عادي
    // لكن مايقدرش يحرّكها. دلوقتي السحب بيستخدم نفس الاختيار بالظبط.
    window.interact('.wda-editable').draggable({
      inertia: false,
      autoScroll: true,
      listeners: {
        start: function (event) {
          // نقطة بداية السحبة هي اللي بتحدد العنصر المقصود
          var p = event.interaction && event.interaction.pointerCoords
            ? event.interaction.pointerCoords
            : null;
          var x = event.clientX0;
          var y = event.clientY0;
          if (!isFinite(x) || !isFinite(y)) {
            x = p ? p.client.x : event.clientX;
            y = p ? p.client.y : event.clientY;
          }
          var intended = (isFinite(x) && isFinite(y)) ? editableAtPoint(x, y) : null;
          var el = intended || event.target;
          // باللمس: اللي بيتحرك هو الجزء اللي في وضع التحريك بس (actionChecker
          // تحت بيمنع أي سحبة تانية من الأساس)
          if (touchUI.moveEl && isTouchPointerEvent(event)) el = touchUI.moveEl;

          // الصلاحية بتتفحص هنا: النص اللي العميل ضافه بنفسه بيتحرك
          // في أي باقة، وعناصر التصميم لازم يكون عنده ميزة السحب.
          if (!state.dragEnabled && !el.getAttribute('data-wda-added')) {
            if (event.interaction && event.interaction.stop) event.interaction.stop();
            return;
          }
          state.dragEl = el;

          state.dragEl.classList.add('wda-dragging');
          // قفل الحركة وقت السحب بس — عشان العنصر يمشي مع الإيد بالظبط
          state.dragEl.style.transition = 'none';
          // بنصوّر الأماكن قبل السحبة عشان "رجوع للخلف" يرجّع مكان
          // العنصر قبل ما تمسكه، مش بعد أول تحريكة
          state.offsetsBeforeDrag = JSON.parse(JSON.stringify(state.offsets));
          select(state.dragEl);
        },
        move: function (event) {
          // السحبة اتلغت في start (مفيش صلاحية) — مفيش حاجة تتحرك
          if (!state.dragEl) return;
          var el = state.dragEl;
          var o = currentOffset(el);
          // قوالب مرسومة على لوحة متصغّرة على الشاشة (Velvet Voice): الإزاحة
          // بوحدات اللوحة، فبنقسم حركة الماوس على تصغيرها — غير كده العنصر
          // كان بيتحرك نص مسافة الإيد. القوالب التانية مالهاش الدالة دي (1).
          var ls = localScale(el);
          var dx = o.dx + event.dx / ls;
          var dy = o.dy + event.dy / ls;
          state.offsets[elemId(el)] = { dx: dx, dy: dy };
          applyOffset(el, dx, dy);
          setBadge('تحريك: ' + Math.round(dx) + ' × ' + Math.round(dy));
        },
        end: function (event) {
          if (!state.dragEl) return;
          var el = state.dragEl;
          el.classList.remove('wda-dragging');
          // بنرجّع حركة التصميم زي ما هي — عشان العنصر في المحرر يفضل
          // مطابق لشكله في الدعوة المنشورة بعد ما السحبة تخلص
          el.style.removeProperty('transition');
          state.dragEl = null;
          // الضغطة اللي بتيجي بعد السحب على طول مالهاش لازمة — من غير
          // العلم ده كل سحبة كانت هتفتح الكتابة في آخرها
          state.lastDragEnd = Date.now();
          setBadge('وضع التحرير');
          send('offsets', { offsets: state.offsets, before: state.offsetsBeforeDrag });
          state.offsetsBeforeDrag = null;
          // باللمس: الجزء بيفضل في وضع التحريك لحد ✓ (يقدر يظبطه على كذا سحبة)
          if (touchUI.moveEl === el) showTools(el, 'moving');
        },
      },
    }).actionChecker(function (pointer, event, action, interactable, element) {
      // ===== أهم سطر للموبايل =====
      // سحبة الصباع على أي جزء مش في وضع التحريك = سكرول. لازم نرفضها هنا
      // (قبل ما السحب يتجهّز أصلًا) — لو اترفضت بعد ما بدأت، المكتبة كانت
      // بتكون منعت حركة الصفحة خلاص في السحبة دي
      if (isTouchPointerEvent(event)) {
        var m = touchUI.moveEl;
        if (!m || !(m === element || m.contains(element) || element.contains(m))) return null;
      }
      return action;
    });
  }

  /** تصغير اللوحة اللي العنصر مرسوم عليها (القالب بيعرّفه) — 1 في باقي القوالب.
   *  قوالب "وحدات التصميم" (__wdaUnitScale — Lily Garden): نفس المعامل، فالسحب بيمشي مع الإيد بالظبط */
  function localScale(el) {
    var f = 1;
    try {
      if (typeof window.__wdaLocalScale === 'function') f = Number(window.__wdaLocalScale(el)) || 1;
      else if (typeof window.__wdaUnitScale === 'function') f = Number(window.__wdaUnitScale(el)) || 1;
    } catch (e) { f = 1; }
    return f > 0.05 && f < 20 ? f : 1;
  }
  /** مقاس الخط المرسوم بوحدات التصميم (اللي بيتحفظ) — نفس الرقم في باقي القوالب */
  function designPx(el, px) {
    var k = 1;
    try { if (typeof window.__wdaUnitScale === 'function') k = Number(window.__wdaUnitScale(el)) || 1; } catch (e) { k = 1; }
    return k > 0.05 && k < 20 ? Math.round(px / k) : Math.round(px);
  }

  /** الحدث جاي من صباع/قلم (مش ماوس)؟ */
  function isTouchPointerEvent(ev) {
    if (!ev) return false;
    var t = ev.pointerType;
    if (t) return t === 'touch' || t === 'pen';
    if (ev.type && ev.type.indexOf('touch') === 0) return true;
    return isTouchInput();
  }

  function disableDragging() {
    if (!state.dragEnabled) return;
    // بنقفل صلاحية سحب عناصر التصميم بس — التسجيل نفسه بيفضل شغّال
    // عشان النص اللي العميل ضافه يفضل يتحرك في أي باقة
    state.dragEnabled = false;
  }

  // ===== شريط الأيقونات =====
  var tools = document.createElement('div');
  tools.className = 'wda-tools';
  tools.innerHTML =
    '<button type="button" data-act="edit" title="عدّل النص">' + ICON_PENCIL + '</button>' +
    '<button type="button" data-act="delete" class="danger" title="احذف">' + ICON_TRASH + '</button>';
  document.body.appendChild(tools);

  // mousedown مش click: الضغط على الزرار وهو النص متفتوح للكتابة كان
  // بيشيل التركيز من العنصر الأول فيتقفل قبل ما الضغطة تتسجّل.
  //
  // باللمس بنشتغل على رفعة الصباع (pointerup) نفسها: ضغطة الماوس "المقلّدة"
  // اللي الموبايل بيبعتها بعد اللمسة مش مضمونة — بتتلغي لو الصفحة لسه
  // بتتزحلق من سكرول قبلها، أو لو سكربت في التصميم منعها، فالعميل كان يدوس ✓
  // ومايحصلش حاجة. رفعة الصباع بتوصل دايمًا، وبتعدّ ضغطة مستخدم حقيقية
  // (لازم عشان اختيار الصورة يفتح ملفات الموبايل).
  var toolTouchAt = 0;
  tools.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    if (e.target.closest('button')) e.stopPropagation();
  });
  tools.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'mouse') return;
    var btn = e.target.closest('button');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    toolTouchAt = Date.now();
    runToolAct(btn.getAttribute('data-act'));
  });
  // الماوس المقلّد اللي الموبايل بيبعته بعد لمسة على زرار: الزرار ساعات بيكون
  // اتغيّر (الشريط بقى ✓) فالضغطة المقلّدة بتقع على اللي تحته (صورة) وتشيل
  // التركيز من الكلام اللي لسه بدأنا نكتب فيه. بنبلعها على مستوى الصفحة كلها
  ['mousedown', 'mouseup', 'click'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      // isTrusted بس: الضغطة البرمجية على خانة اختيار الصورة (input.click)
      // لازم تعدّي، غير كده ملفات الموبايل مكانتش بتفتح
      if (!e.isTrusted) return;
      if (Date.now() - toolTouchAt < 700) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  });
  tools.addEventListener('mousedown', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    // الماوس المقلّد بعد لمسة اتنفّذت خلاص من pointerup
    if (Date.now() - toolTouchAt < 800) return;
    runToolAct(btn.getAttribute('data-act'));
  });

  function runToolAct(act) {
    if (act === 'edit') startWriting(state.selected);
    else if (act === 'done') stopWriting(true);
    else if (act === 'delete') removeElement(state.selected);
    else if (act === 'image') pickImageFile(elemId(state.selected));
    else if (act === 'icons') openIconPicker(state.selected);
    else if (act === 'download') downloadSelectedImage(state.selected);
    else if (act === 'map') {
      // من جوه الكتابة (كلام زرار الخريطة): نحفظ الكلام الأول وبعدين نفتح خانة المكان
      var mapEl = state.selected;
      if (state.writing) stopWriting(true);
      send('pick-map', { id: elemId(mapEl || state.selected) });
    }
    else if (act === 'color') openColorPicker(state.selected);
    else if (act === 'link') {
      // من جوه الكتابة (كلام الزرار): نحفظ الكلام الأول وبعدين نفتح خانة اللينك
      var linkEl = state.selected;
      if (state.writing) stopWriting(true);
      openLinkPanel(linkEl || state.selected);
    }
    else if (act === 'resize') send('pick-scale', { id: elemId(state.selected) });
    else if (act === 'rsvp') send('pick-rsvp', {});
    else if (act === 'align') cycleAlign(state.selected);
    else if (act === 'move') startMove(state.selected);
    else if (act === 'done-move') endMove();
  }

  /**
   * زرار الصورة بيفتح اختيار الملف على طول — خطوة واحدة بدل ما العميل يضغط
   * الزرار وبعدين يدوّر على "اختار صورة" في الشريط (وكتير كانوا بيقفوا
   * هنا ويفتكروا إن الصورة مابتتغيّرش). الملف بيتفتح من جوه الدعوة
   * عشان الضغطة تفضل ضغطة مستخدم حقيقية حتى على الموبايل، وبعدها
   * الملف بيتبعت للمحرر يرفعه ويطبّقه.
   */
  function pickImageFile(id) {
    if (!id) return;
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;';
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (file) send('image-file', { id: id, file: file });
      setTimeout(function () { if (input.parentNode) input.parentNode.removeChild(input); }, 0);
    });
    document.body.appendChild(input);
    input.click();
  }

  /** تنزيل الصورة المحددة على طول — بجودتها الأصلية (المحرر هو اللي بينزّلها) */
  function downloadSelectedImage(el) {
    if (!el) return;
    var pic = imageInside(el);
    var src = pic ? imageSrcOf(pic.el) : '';
    if (!src) return;
    send('download-image', { id: elemId(el), src: src });
  }

  // بيدوّر محاذاة النص: يمين ← توسيط ← شمال ← يمين ...
  function cycleAlign(el) {
    if (!el) return;
    var order = ['right', 'center', 'left'];
    var cur = currentAlign(el);
    var next = order[(order.indexOf(cur) + 1) % order.length];
    state.aligns[elemId(el)] = next;
    applyAlign(el, next);
    showTools(el, state.writing ? 'writing' : 'idle');   // الأيقونة تتحدّث
    send('align-change', { id: elemId(el), align: next });
  }

  // ===== منتقي لون الخط (من زرار اللون على الشريط العائم) =====
  // منتقي المتصفح لازم يكون عنصر <input type="color"> حقيقي عشان يفتح
  // بضغطة المستخدم. بنخبّيه ونفتحه برمجيًا من زرار الشريط. اللون بيتطبّق
  // لحظيًا جوه الدعوة (نفس دالة الدعوة المنشورة) وبيتبعت للأم عشان يتحفظ.
  var colorInput = document.createElement('input');
  colorInput.type = 'color';
  colorInput.setAttribute('aria-hidden', 'true');
  colorInput.style.cssText = 'position:absolute; z-index:2147483646; width:1px; height:1px; '
    + 'opacity:0; border:0; padding:0; margin:0; pointer-events:none;';
  document.body.appendChild(colorInput);

  function openColorPicker(el) {
    if (!el) return;
    // بنركن المنتقي عند العنصر عشان نافذة المتصفح تفتح جنبه
    var r = el.getBoundingClientRect();
    colorInput.style.left = (r.left + window.scrollX + r.width / 2) + 'px';
    colorInput.style.top = (r.top + window.scrollY + r.height) + 'px';
    colorInput.value = currentColorOf(el) || '#333333';
    // showPicker أنضف (بيفتح النافذة جنب الحقل)، وبنرجع لـ click لو
    // المتصفح مش داعمه أو رفض الاستدعاء
    try {
      if (colorInput.showPicker) colorInput.showPicker();
      else colorInput.click();
    } catch (err) {
      colorInput.click();
    }
  }

  colorInput.addEventListener('input', function () {
    var el = state.selected;
    if (!el) return;
    var color = colorInput.value;
    setColorOn(el, color);               // معاينة لحظية بنفس دالة النشر
    // النص المضاف: نزامن لونه جوّه الـ item فورًا عشان إعادة البناء
    // ماترجّعوش للون القديم
    if (el.getAttribute('data-wda-added') && window.__wdaSetAdded) {
      window.__wdaSetAdded(elemId(el), { color: color });
    }
    send('color-change', {
      id: elemId(el), color: color, added: !!el.getAttribute('data-wda-added'),
    });
  });

  /** بيحط الشريط فوق العنصر ويبدّل أيقوناته حسب نوعه */
  // ===== الموبايل: الجزء الظاهر من الدعوة =====
  // على الموبايل درج الأدوات بيعدّي فوق الدعوة من تحت. الصفحة الأم بتبلّغنا
  // بقد إيه متغطّي (set-inset) عشان نعرف الجزء اللي العميل شايفه فعلًا.
  var insetBottom = 0;
  function isNarrow() { return window.innerWidth < 520; }
  function visibleBottom() { return window.innerHeight - insetBottom; }

  /**
   * لو الجزء المختار مستخبي (تحت الدرج أو برّه الشاشة) بنحركه للجزء الظاهر.
   * على الموبايل بس — على اللابتوب العميل ضغط عليه وهو قدامه أصلًا، وتحريك
   * الصفحة تحت إيده كان هيلخبطه. والعناصر الطويلة جدًا (خلفية كاملة)
   * مبنحركهاش: مستحيل تبان كلها، والتحريك بيبعد العميل عن مكانه.
   */
  function revealInView(el) {
    if (!el || !isNarrow()) return;
    var r = el.getBoundingClientRect();
    // من غير درج مفتوح فوق الدعوة: العميل ضغط على الجزء وهو قدامه، فمبنحركش
    // الصفحة تحت إيده (التحريك وقت ما بيضغط على حاجة تانية كان بيخلي ضغطته
    // تقع على السطر اللي فوقها) — إلا لو الجزء فعلًا برّه الشاشة
    if (!insetBottom) return;
    var top = 58;                        // مكان شريط الأدوات فوق العنصر
    var bottom = visibleBottom() - 10;
    var avail = bottom - top;
    if (avail < 60) return;
    if (r.height > avail * 0.9) {
      // عنصر أطول من الجزء الظاهر (خريطة، صورة ألبوم): لو اللي باين منه
      // حتة صغيرة (الدرج غطّاه)، بنطلّع أوله فوق عشان العميل يشوف هو اختار إيه
      var shown = Math.min(r.bottom, bottom) - Math.max(r.top, top);
      if (shown >= Math.min(140, avail * 0.6) || r.height > window.innerHeight * 3) return;
      window.scrollBy({ top: r.top - top, behavior: 'smooth' });
      return;
    }
    if (r.top >= top && r.bottom <= bottom) return;
    var targetTop = top + (avail - r.height) * 0.35;
    window.scrollBy({ top: r.top - targetTop, behavior: 'smooth' });
  }

  function showTools(el, mode, fromScroll) {
    if (!el) { tools.classList.remove('on'); return; }
    // وضع التحريك ليه شريطه (✓ بس) — أي تحديث للشريط (سكرول، مقاس) يحافظ عليه
    if (touchUI.moveEl === el && mode !== 'writing') mode = 'moving';
    var kind = el.getAttribute('data-wda-kind') || 'text';

    var first;
    if (mode === 'writing') {
      first = '<button type="button" data-act="done" title="خلصت">' + ICON_CHECK + '</button>';
    } else if (kind === 'image' || kind === 'video') {
      first = '<button type="button" data-act="image" title="'
        + (kind === 'video' ? 'حط صورة مكان الفيديو' : 'غيّر الصورة') + '">' + ICON_IMAGE + '</button>';
    } else if (kind === 'map') {
      first = '<button type="button" data-act="map" title="غيّر المكان">' + ICON_PIN + '</button>';
    } else if (kind === 'live' || kind === 'rich') {
      // العداد والعناصر المركّبة (الخدش، RSVP) بيتحركوا ويتكبّروا بس —
      // الكتابة جواهم بتدهس تركيبهم
      first = '';
    } else {
      first = '<button type="button" data-act="edit" title="عدّل النص">' + ICON_PENCIL + '</button>';
    }

    // عنصر ديكوري متعلّم عليه بقفل نصي (data-wda-no-text) — نشيل زرار
    // "عدّل النص" عشان محدش يقدر يكتب فيه بالغلط. محكوم بالسمة اللي
    // بتتحط على عناصر معيّنة بس (نقاط ألوان الزي، صندوق الهدية في Royal)،
    // فصفر تأثير على باقي القوالب.
    if (first.indexOf('data-act="edit"') !== -1
      && el.closest && el.closest('[data-wda-no-text]')) {
      first = '';
    }

    // زرار لون الخط: بيبان على النصوص (بما فيها النص اللي العميل ضافه).
    // النص المضاف بتاع العميل بيقدر يلوّنه دايمًا — هو كتبه بنفسه؛
    // ونصوص التصميم بتتلوّن لو باقته فيها ميزة الألوان. مش بيبان وإنت
    // بتكتب (mode=writing) ولا على الصور/الخرايط/العدادات.
    var isAdded = !!el.getAttribute('data-wda-added');
    // رسمة خطوط بتتلوّن (data-wda-tint — العرسان الماشيين في Lace): نفس زرار اللون، على الرسمة كلها
    var isTint = kind === 'image' && el.hasAttribute && el.hasAttribute('data-wda-tint');
    var canColor = (kind === 'text' || isTint) && mode !== 'writing' && (isAdded || state.colorsEnabled);
    var colorBtn = canColor
      ? '<button type="button" data-act="color" title="' + (isTint ? 'غيّر لون الرسمة' : 'غيّر لون الخط') + '">' + ICON_PALETTE + '</button>'
      : '';

    // زرار عليه لينك بيحطه صاحب الدعوة (زي زرار الهدية بـ InstaPay في Lace — [data-wda-link])
    var linkBtn = (mode !== 'moving' && linkHostOf(el))
      ? '<button type="button" data-act="link" title="حط اللينك">' + ICON_LINK + '</button>'
      : '';

    // زرار محاذاة النص (شمال/توسيط/يمين) — بيبان على أي نص، متاح لكل
    // الباقات. بيدوّر بين التلات محاذاة، والأيقونة بتوري المحاذاة الحالية.
    var alignBtn = (kind === 'text' && mode !== 'writing')
      ? '<button type="button" data-act="align" title="محاذاة النص">'
        + (ICON_ALIGN[currentAlign(el)] || ICON_ALIGN.center) + '</button>'
      : '';

    // زرار تغيير حجم الصورة — بيبان على الصور والفيديو، متاح في أي باقة.
    // بيفتح تحكّم الحجم في الشريط الجانبي (وعلى الصورة نفسها مقابض الأركان).
    var downloadBtn = (kind === 'image' && mode !== 'writing')
      ? '<button type="button" data-act="download" title="نزّل الصورة">' + ICON_DOWNLOAD + '</button>'
      : '';
    var resizeBtn = (kind === 'image' || kind === 'video')
      ? '<button type="button" data-act="resize" title="غيّر حجم الصورة">' + ICON_RESIZE + '</button>'
      : '';

    // زرار تعديل فورم تأكيد الحضور — بيبان على زرار RSVP (اللي بيفتح النموذج)
    var rsvpBtn = (mode !== 'writing' && isRsvpEl(el))
      ? '<button type="button" data-act="rsvp" title="عدّل فورم تأكيد الحضور">' + ICON_FORM + '</button>'
      : '';

    // كلام جوه زرار خرايط جوجل (زي "View on map" في Pearl Peony — مفيش خريطة
    // في الصفحة، الزرار بس): جنب القلم أيقونة الدبوس عشان العميل يحط لينك
    // جوجل ماب بتاعه، والزرار بعد النشر بيفتح المكان ده
    var mapLinkBtn = (kind === 'text' && mode !== 'moving' && inMapLink(el))
      ? '<button type="button" data-act="map" title="غيّر المكان (لينك جوجل ماب)">' + ICON_PIN + '</button>'
      : '';

    // أيقونة جاهزة (فقرات برنامج اليوم في Finca): لوحة أيقونات بدل ما العميل يدوّر على صورة
    var iconsBtn = (mode !== 'writing' && mode !== 'moving' && canPickIcon(el))
      ? '<button type="button" data-act="icons" title="اختار أيقونة">' + ICON_SHAPES + '</button>'
      : '';

    // باللمس: أيقونة التحريك (السحب المباشر بالصباع مقفول عشان السكرول)
    var moveBtn = (mode !== 'writing' && isTouchInput() && canMove(el))
      ? '<button type="button" data-act="move" title="حرّك">' + ICON_MOVE + '</button>'
      : '';

    if (mode === 'moving') {
      tools.innerHTML = '<button type="button" data-act="done-move" class="go" title="خلصت تحريك">' + ICON_CHECK + '</button>';
    } else {
      tools.innerHTML = iconsBtn + first + linkBtn + mapLinkBtn + moveBtn + downloadBtn + resizeBtn + rsvpBtn + alignBtn + colorBtn
        + '<button type="button" data-act="delete" class="danger" title="احذف">' + ICON_TRASH + '</button>';
    }

    var r = el.getBoundingClientRect();
    // الشريط بيتوسّط فوق الجزء — بس جوه الشاشة دايمًا: الجزء اللي على الحافة (أيقونة فقرة في Finca، صورة
    // في الركن) كان شريطه بيطلع نصه برّه الشاشة وزراير منه مش باينة خالص
    var cx = r.left + r.width / 2;
    var tw = tools.offsetWidth || 0;
    var vw = document.documentElement.clientWidth;
    if (tw && tw + 12 < vw) cx = Math.max(tw / 2 + 6, Math.min(cx, vw - tw / 2 - 6));
    tools.style.left = (cx + window.scrollX) + 'px';
    // الشريط بيطلع فوق العنصر. لو العنصر طويل وراسه برّه الشاشة (خريطة
    // Ivory مثلًا وإنت نازل في نصها)، الشريط كان بيطلع برّه الشاشة أو تحت
    // شارة "وضع التحرير" فمحدش يقدر يضغطه — فبننزّله لأول الجزء الظاهر.
    var anchor = r.top - 8;
    // على الموبايل الشارة صغيرة وبتختفي، فالشريط يقدر يطلع أعلى
    var MIN_ANCHOR = isNarrow() ? 50 : 104; // تحت الشارة + طول الشريط نفسه
    if (anchor < MIN_ANCHOR) {
      // مفيش مكان فوق العنصر: الشريط ينزل تحته بدل ما يقعد على الكلام نفسه
      // (لو فيه مكان تحته في الجزء الظاهر)
      // وإنت بتسحب الدعوة والجزء طلع لفوق: الشريط بيستخبى لحد ما يرجع —
      // لو نزل تحته كان بيقعد على السطر اللي بعده بالظبط، والعميل يدوس على
      // الشريط وهو قاصد السطر
      if (fromScroll && isNarrow() && mode !== 'writing') { tools.classList.remove('on'); return; }
      var below = r.bottom + 8 + (isNarrow() ? 46 : 40);
      if (below < visibleBottom() - 4) anchor = below;
      else anchor = Math.min(MIN_ANCHOR, Math.max(r.bottom - 4, 0));
    }
    tools.style.top = (anchor + window.scrollY) + 'px';
    tools.classList.add('on');
  }

  function hideTools() { tools.classList.remove('on'); }

  // ===== مقابض تكبير/تصغير الصورة =====
  // أربع مقابض في أركان الصورة المختارة. العميل بيسحب أي ركن فالصورة
  // بتكبر أو تصغر من مركزها (خاصية scale المستقلة). متاحة في أي باقة.
  var HANDLE_CORNERS = ['nw', 'ne', 'sw', 'se'];
  var handles = HANDLE_CORNERS.map(function (corner) {
    var h = document.createElement('div');
    h.className = 'wda-handle ' + corner;
    h.setAttribute('data-corner', corner);
    document.body.appendChild(h);
    return h;
  });
  // الحالة وقت السحب: العنصر، المسافة من مركزه لنقطة الإمساك، والمعامل
  // اللي كان عليه قبل ما نبدأ
  var resizing = null;

  /** بيبان المقابض على الصورة المختارة ويركنها في أركانها */
  function showHandles(el) {
    if (!el) { hideHandles(); return; }
    var r = el.getBoundingClientRect();
    var x = r.left + window.scrollX;
    var y = r.top + window.scrollY;
    var pos = {
      nw: [x, y], ne: [x + r.width, y],
      sw: [x, y + r.height], se: [x + r.width, y + r.height],
    };
    handles.forEach(function (h) {
      var p = pos[h.getAttribute('data-corner')];
      h.style.left = p[0] + 'px';
      h.style.top = p[1] + 'px';
      h.classList.add('on');
    });
  }

  function hideHandles() {
    handles.forEach(function (h) { h.classList.remove('on'); });
  }

  /** العنصر ده مقاسه قابل للتكبير؟ (الصور والفيديو) */
  function isResizable(el) {
    if (!el) return false;
    var kind = el.getAttribute('data-wda-kind');
    return kind === 'image' || kind === 'video';
  }

  handles.forEach(function (h) {
    h.addEventListener('pointerdown', function (e) {
      var el = state.selected;
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      if (state.writing) stopWriting(true);
      var r = el.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var startDist = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
      resizing = {
        el: el,
        startDist: startDist,
        startScale: currentScale(el),
        scaleBefore: JSON.parse(JSON.stringify(state.scales)),
      };
      try { h.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      setBadge('تكبير/تصغير الصورة');
    });

    h.addEventListener('pointermove', function (e) {
      if (!resizing) return;
      e.preventDefault();
      var r = resizing.el.getBoundingClientRect();
      // المركز بيتحرك مع scale، فبنحسبه من المكان الحالي — بس المسافة
      // النسبية هي اللي بتحدد المعامل الجديد نسبةً لبداية السحبة
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var dist = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
      var factor = resizing.startScale * (dist / resizing.startDist);
      factor = Math.max(0.2, Math.min(5, Math.round(factor * 100) / 100));
      state.scales[elemId(resizing.el)] = factor;
      applyScale(resizing.el, factor);
      showHandles(resizing.el);
      if (tools.classList.contains('on')) showTools(resizing.el, 'idle');
      setBadge('تكبير: ' + Math.round(factor * 100) + '%');
    });

    function endResize(e) {
      if (!resizing) return;
      try { h.releasePointerCapture(e.pointerId); } catch (err) { /* */ }
      var el = resizing.el;
      var before = resizing.scaleBefore;
      resizing = null;
      setBadge('وضع التحرير');
      send('scale', { scales: state.scales, before: before });
    }
    h.addEventListener('pointerup', endResize);
    h.addEventListener('pointercancel', endResize);
  });

  // الشريط والمقابض بيفضلوا ملزوقين بالعنصر مع أي تمرير أو تغيير حجم
  window.addEventListener('scroll', function () {
    // على الموبايل الشريط ممكن يكون مستخبي من سحبة قبل كده — بيرجع لوحده
    // أول ما الجزء يرجع مكان فيه مساحة فوقه
    if (state.selected && (tools.classList.contains('on') || isNarrow())) {
      showTools(state.selected, state.writing ? 'writing' : 'idle', true);
    }
    if (state.selected && isResizable(state.selected)) showHandles(state.selected);
  }, { passive: true });
  window.addEventListener('resize', function () {
    if (state.selected) showTools(state.selected, state.writing ? 'writing' : 'idle');
    if (state.selected && isResizable(state.selected)) showHandles(state.selected);
    if (state.selected) revealInView(state.selected);
  });

  // ===== الكتابة جوه العنصر نفسه =====
  /**
   * أعمق عنصر شايل النص فعلاً.
   *
   * في تصاميم Tilda النص جوه .tn-atom، بس أحيانًا جواه غلاف تاني
   * (<div> أو <span> واحد شايل نفس النص). لو كتبنا على الغلاف الخارجي
   * بنمسح الداخلي بستايله — وده اللي كان بيخلي الخط يرجع وحش. فبننزل
   * لحد آخر عنصر نصه هو نفس النص كله.
   */
  // العقدة اللي شايلة النص فعليًا جوه العنصر.
  //
  // مهم: الدالة دي (وكل دوال التطبيق التانية) بقت جاية من طبقة
  // التخصيصات نفسها (utils/customizations.js عبر window.__wda) مش
  // متكتوبة هنا تاني. السبب مباشر: لما كان فيه نسختين، المحرر كان
  // بيكتب على عقدة والدعوة المنشورة بتكتب على عقدة تانية — فالعميل
  // يظبط دعوته في المسودة وينشرها ويلاقي الكلام اتلخبط. دلوقتي نسخة
  // واحدة بتخدم الاتنين، فمفيش مجال أصلاً إنهم يفرقوا.
  // النسخة المحلية تحت للأمان بس، لو السكريبت اتأخر لأي سبب.
  function shared() { return window.__wda || null; }

  function textTarget(el) {
    var s = shared();
    if (s) return s.textTarget(el);
    var node = el.querySelector('.tn-atom') || el;
    var guard = 0;
    while (guard++ < 6) {
      var kids = [];
      for (var i = 0; i < node.children.length; i++) {
        if (node.children[i].tagName !== 'BR') kids.push(node.children[i]);
      }
      if (kids.length !== 1) break;
      var only = kids[0];
      if ((only.textContent || '').trim() !== (node.textContent || '').trim()) break;
      node = only;
    }
    return node;
  }

  /**
   * بيحط نص في عنصر بأمان: textContent مش innerHTML أبدًا.
   * ولو النص فيه سطور، بنخلي العنصر يحترمها بـ pre-wrap بدل ما
   * نحقن <br> — كده مفيش أي طريق لـ HTML يدخل التصميم.
   * @param {Element} host العنصر اللي عليه data-elem-id (مش العقدة الجوانية)
   */
  function setTextOn(host, text) {
    var s = shared();
    if (s) { s.setText(host, text); return; }
    var target = textTarget(host);
    target.textContent = text;
    if (String(text).indexOf('\n') !== -1) target.style.whiteSpace = 'pre-wrap';
  }

  /** مقاس الخط — نفس دالة الدعوة المنشورة بالظبط */
  // آخر مقاس اتحط على كل عنصر (بوحدات التصميم) — قوالب وحدات التصميم بتعيد حسابه لو عرض المعاينة اتغيّر
  var sizeMap = {};
  function setSizeOn(host, px) {
    var sid = elemId(host);
    if (sid) sizeMap[sid] = px;
    var s = shared();
    if (s) { s.setSize(host, px); return; }
    textTarget(host).style.setProperty('font-size', px + 'px', 'important');
    host.style.setProperty('font-size', px + 'px', 'important');
  }

  // وحدات التصميم (Lily Garden): المعاينة اتغيّر عرضها (موبايل ↔ كمبيوتر، لف الشاشة) — الإزاحات
  // والمقاسات بتتعاد بالمعامل الجديد عشان كل حاجة تفضل في مكانها بالنسبة للتصميم
  window.addEventListener('resize', function () {
    if (typeof window.__wdaUnitScale !== 'function') return;
    Object.keys(state.offsets || {}).forEach(function (oid) {
      var h = byUid(oid); var o = state.offsets[oid];
      if (h && o) applyOffset(h, o.dx || 0, o.dy || 0);
    });
    Object.keys(sizeMap).forEach(function (sid) {
      var h = byUid(sid);
      if (h && !h.getAttribute('data-wda-added')) setSizeOn(h, sizeMap[sid]);
    });
  });

  function clearSizeOn(host) {
    var sid0 = elemId(host);
    if (sid0) delete sizeMap[sid0];
    var s = shared();
    if (s) { s.clearSize(host); return; }
    textTarget(host).style.removeProperty('font-size');
    host.style.removeProperty('font-size');
  }

  // العنصر اللي فيه كلام بياخد لون خط؛ المربع الفاضي بياخد لون خلفية.
  // نفس قرار الدعوة المنشورة بالظبط (utils/customizations.js).
  function isSwatchEl(host) {
    return !(host.textContent || '').trim();
  }

  function setColorOn(host, color) {
    var s = shared();
    if (s) { s.setColor(host, color); return; }
    var target = isSwatchEl(host) ? (host.querySelector('.tn-atom') || host) : textTarget(host);
    var prop = isSwatchEl(host) ? 'background-color' : 'color';
    target.style.setProperty(prop, color, 'important');
    host.style.setProperty(prop, color, 'important');
  }

  function clearColorOn(host) {
    var s = shared();
    if (s) { s.clearColor(host); return; }
    [host.querySelector('.tn-atom') || host, textTarget(host), host].forEach(function (n) {
      if (!n) return;
      n.style.removeProperty('background-color');
      n.style.removeProperty('color');
    });
  }

  /** اللون الحالي للعنصر — لون الخط للكلام، ولون الخلفية للمربع */
  function currentColorOf(el) {
    if (el.hasAttribute && el.hasAttribute('data-wda-tint')) return el.getAttribute('data-wda-tint-color') || el.getAttribute('data-wda-tint-default') || '#4e1f2c';
    var cs = getComputedStyle(isSwatchEl(el) ? (el.querySelector('.tn-atom') || el) : textTarget(el));
    return rgbToHex(isSwatchEl(el) ? cs.backgroundColor : cs.color);
  }

  /** مدى بمؤشر عند نقطة الضغط (لو جوه عنصر الكتابة) — عشان المؤشر ينزل
   *  مكان ما العميل ضغط بالظبط، مش في آخر الكلام. */
  function caretRangeAt(x, y, target) {
    if (!isFinite(x) || !isFinite(y)) return null;
    var r = null;
    try {
      if (document.caretRangeFromPoint) {
        r = document.caretRangeFromPoint(x, y);
      } else if (document.caretPositionFromPoint) {
        var pos = document.caretPositionFromPoint(x, y);
        if (pos) { r = document.createRange(); r.setStart(pos.offsetNode, pos.offset); }
      }
    } catch (e) { return null; }
    if (r && target.contains(r.startContainer)) { r.collapse(true); return r; }
    return null;
  }

  function startWriting(el, clickX, clickY) {
    if (!el || state.writing) return;
    // عناصر متعلّم عليها إنها ديكورية (نقاط ألوان الزي، صندوق الهدية في
    // Royal Maroon) — التعديل النصي مقفول عليها. القفل محكوم بالسمة
    // data-wda-no-text اللي طبقة الإصلاحات بتحطها على عناصر معيّنة بس،
    // فمفيش أي تأثير على باقي القوالب أو باقي العناصر.
    if (el.closest && el.closest('[data-wda-no-text]')) return;
    var target = textTarget(el);
    state.writing = { host: el, target: target, before: (target.innerText || '').trim() };

    // العنصر لازم يخرج من دايرة السحب وهو بيتكتب، غير كده interact.js
    // هيخطف الماوس ومش هتقدر تحدد ولا تحط المؤشر في نص الكلام.
    el.classList.remove('wda-editable');
    el.classList.add('wda-writing');

    // plaintext-only بيمنع لصق HTML منسّق جوه التصميم؛ ولو المتصفح
    // مش داعمه بنرجع لـ true ونعقّم اللصق بإيدنا تحت.
    try { target.contentEditable = 'plaintext-only'; } catch (err) { target.contentEditable = 'true'; }
    if (target.contentEditable !== 'plaintext-only') target.contentEditable = 'true';

    // preventScroll: من غيرها الـ focus بيعمل سكرول عشان يوري العنصر،
    // والعناصر العريضة (زي بوكس الأسماء في Tilda، عرضه 560px وبيبدأ بره
    // الشاشة) كانت بتتزحلق وتبان كإنها "طارت يمين وبوّظت الصفحة".
    try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
    // المؤشر مكان الضغطة بالظبط — مش تحديد الكلام كله. تحديد الكل على
    // الموبايل بيطلّع شريط التحديد/الترجمة وبيعمل بلوك أزرق عريض على
    // العناصر الواسعة (والعنصر ده ساعات فيه اسمين مع بعض، فتحديد الكل
    // بيحدّد الاتنين). المؤشر مكان الضغطة أنضف وأدق.
    var sel = window.getSelection();
    sel.removeAllRanges();
    var caret = caretRangeAt(clickX, clickY, target);
    if (!caret) {
      caret = document.createRange();
      caret.selectNodeContents(target);
      caret.collapse(false); // للآخر لو مقدرناش نحدد مكان الضغطة
    }
    sel.addRange(caret);

    target.addEventListener('keydown', onWriteKey);
    target.addEventListener('paste', onWritePaste);
    target.addEventListener('blur', onWriteBlur);

    setBadge('اكتب... واضغط Enter لما تخلص');
    showTools(el, 'writing');
  }

  function onWriteKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); stopWriting(true); }
    if (e.key === 'Escape') { e.preventDefault(); stopWriting(false); }
  }

  // Ctrl+Z / Ctrl+Shift+Z وإنت واقف جوه الدعوة.
  // لازم يتمسك هنا ويتبعت للصفحة الأم: التركيز بيكون جوه الـ iframe،
  // فالاختصار عمره ما هيوصل لمستمع الصفحة الأم لوحده.
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || String(e.key).toLowerCase() !== 'z') return;
    e.preventDefault();
    if (state.writing) stopWriting(true);
    send('history', { redo: !!e.shiftKey });
  }, true);

  /** اللصق بيتحوّل لنص خام دايمًا — مفيش أي وسوم بتدخل التصميم */
  function onWritePaste(e) {
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, String(text || '').replace(/\s+/g, ' '));
  }

  function onWriteBlur() { stopWriting(true); }

  function stopWriting(save) {
    var w = state.writing;
    if (!w) return;
    state.writing = null;

    w.target.removeEventListener('keydown', onWriteKey);
    w.target.removeEventListener('paste', onWritePaste);
    w.target.removeEventListener('blur', onWriteBlur);
    w.target.contentEditable = 'false';
    w.host.classList.remove('wda-writing');

    // بنلمّ المسافات الزيادة بس ونسيب السطور زي ما هي — الفقرات
    // اللي فيها <br> كانت بتتلم في سطر واحد ويضيع تنسيقها.
    var after = (w.target.innerText || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

    // بنكتب على العنصر الأب (w.host) مش على w.target مباشرة: الدالة
    // المشتركة هي اللي بتقرر العقدة الجوانية الصح — نفس القرار اللي
    // بتاخده الدعوة المنشورة بالظبط، فالنتيجة واحدة في الحالتين.
    if (!save || !after) {
      setTextOn(w.host, w.before); // إلغاء أو نص فاضي = رجوع للأصل
    } else if (after !== w.before) {
      setTextOn(w.host, after);
      send('text-change', { id: elemId(w.host), oldText: w.before, newText: after });
    }

    // النص اللي العميل ضافه بنفسه: نزامن نصه جوّه طبقة التخصيص فورًا.
    // من غير ده، أول إعادة تطبيق بعد ما يخلّص (والمراقب بيتنده مع أي
    // تغيير في الصفحة) كانت بتدهس كلامه وترجّع النص القديم — وده اللي
    // كان مخلّي الكتابة في النص المضاف "مش بتحصل".
    if (w.host.getAttribute('data-wda-added') && window.__wdaSetAdded) {
      window.__wdaSetAdded(elemId(w.host), { text: (!save || !after) ? w.before : after });
    } else if (window.__wdaSetText) {
      // نفس المشكلة بالظبط لنصوص التصميم: من غير مزامنة، المراقب بيرجّع
      // النص المحفوظ القديم بعد ما العميل يخلّص الكتابة — فتعديله يبان
      // وكأنه ماتمّش خالص (شكوى "بعمل صح ولا كأني عملت تعديل" بعد النشر).
      window.__wdaSetText(elemId(w.host), (!save || !after) ? w.before : after);
    }

    if (state.editingOn) w.host.classList.add('wda-editable');
    setBadge('وضع التحرير');
    showTools(w.host, 'idle');
  }

  // ===== المحذوفات كـ CSS =====
  // السيرفر بيكتب الأجزاء المحذوفة المحفوظة كقواعد display:none !important في
  // <style id="wda-hidden-css"> (utils/customizations.js). قبل كده "رجّعه" كان بيشيل
  // علامة الحذف (wda-hidden-el) بس، والقاعدة اللي جت من السيرفر تفضل مخبّية العنصر
  // لحد ما الصفحة تتفتح من جديد — والصورة كانت بتختفي من شبكة الصور كمان (شكوى
  // Golden Calla "لحظاتنا" 2026-11-24). دلوقتي بنعيد كتابة القواعد من القايمة الحالية
  // مع كل تجهيز وحذف واسترجاع ورجوع — بنفس شكل قواعد السيرفر بالظبط.
  function syncHiddenCss(hidden) {
    var st = document.getElementById('wda-hidden-css');
    if (!st) {
      st = document.createElement('style');
      st.id = 'wda-hidden-css';
      (document.body || document.documentElement).appendChild(st);
    }
    var css = '';
    (hidden || []).forEach(function (id) {
      id = String(id);
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || Object.prototype.hasOwnProperty.call(Object.prototype, id)) return;
      css += '[data-elem-id="' + id + '"] { display: none !important; }\n';
    });
    if (st.textContent !== css) st.textContent = css;
  }

  // ===== الحذف =====
  // اسم الجزء بكلام مفهوم (لقايمة "الأجزاء المحذوفة" في الشريط الجانبي بدل المعرّف زي lg96):
  // data-wda-label من القالب، وإلا أول كلام فيه، وإلا نوعه
  function labelOf(el) {
    if (!el) return '';
    var l = el.getAttribute('data-wda-label');
    if (l) return l;
    var t = String(el.textContent || '').replace(/\s+/g, ' ').trim();
    if (t) return t.length > 42 ? t.slice(0, 40) + '…' : t;
    if (el.tagName === 'IMG' || el.querySelector('img, video')) return 'صورة';
    if (el.querySelector('iframe')) return 'الخريطة';
    if (el.tagName === 'svg' || el.querySelector('svg')) return 'رسمة';
    return '';
  }
  var lastHiddenLabels = '';
  function sendHiddenLabels() {
    var map = {};
    var hid = document.querySelectorAll('.wda-hidden-el[data-elem-id], .wda-hidden-el[data-wda-uid]');
    for (var i = 0; i < hid.length; i++) { var id = elemId(hid[i]); var lb = labelOf(hid[i]); if (id && lb) map[id] = lb; }
    var key = JSON.stringify(map);
    if (key !== lastHiddenLabels) { lastHiddenLabels = key; send('hidden-labels', { labels: map }); }
  }

  function removeElement(el) {
    if (!el) return;
    if (state.writing) stopWriting(false);
    el.classList.add('wda-hidden-el');
    hideTools();
    state.selected = null;
    send('hide', { id: elemId(el), label: labelOf(el) });
    setBadge('اتحذف — تقدر ترجّعه من الشريط الجانبي');
    setTimeout(function () { setBadge('وضع التحرير'); }, 2600);
  }

  // ===== الاختيار =====
  function select(el) {
    if (touchUI.moveEl && touchUI.moveEl !== el) endMove();
    if (state.writing && state.writing.host !== el) stopWriting(true);
    if (state.selected) state.selected.classList.remove('wda-selected');
    state.selected = el;
    if (el) {
      el.classList.add('wda-selected');
      showTools(el, 'idle');
      revealInView(el);
      // مقابض التكبير بتبان على الصور والفيديو بس
      if (isResizable(el)) showHandles(el); else hideHandles();
      var target = textTarget(el);
      send('selected', {
        id: elemId(el),
        kind: el.getAttribute('data-wda-kind') || 'text',
        text: (el.innerText || '').trim().slice(0, 120),
        // المقاس الحالي فعليًا زي ما المتصفح بيرسمه — عشان السلايدر
        // يبدأ من مكان صح مش من رقم مفترض
        fontSize: designPx(el, parseFloat(getComputedStyle(target).fontSize) || 0),
        isImage: !!el.getAttribute('data-wda-img'),
        // اللون الحالي بصيغة hex — عشان منتقي اللون يبدأ من اللون
        // اللي قدام العميل فعلاً (لون الخط للكلام، الخلفية للمربع)
        bgColor: currentColorOf(el),
        // زاوية الميل الحالية — عشان السلايدر يبدأ من مكانه الصح
        rotation: currentRotation(el),
        // معامل التكبير الحالي — عشان زرار "رجّع المقاس" يعرف إذا اتغيّر
        scale: currentScale(el),
        // يوم في نتيجة الشهر؟ الشريط بيقول لصاحب الدعوة إنه اتعلّم
        calDay: Number(el.getAttribute('data-cal-day')) || 0,
        // حتة من التاريخ (شهر/يوم/سنة)؟ الشريط بيفتح النتيجة والساعة على طول
        dateish: (el.getAttribute('data-wda-kind') || 'text') === 'text' && !el.getAttribute('data-cal-day') && isDateish(el),
        // كلام زرار خرايط جوجل ("View on map"): الشريط الجانبي بيوري خانة لينك المكان كمان
        mapLink: (el.getAttribute('data-wda-kind') || 'text') === 'text' && inMapLink(el),
        // جزء من العدّ التنازلي؟ المحرر بيفتح "غيّر التاريخ" بدل الدرج
        countdown: !!countdownHost(el),
      });
    } else {
      hideTools();
      hideHandles();
      send('selected', { id: null });
    }
  }

  // (إلغاء الاختيار عند الضغط على فاضي بقى جوه موجّه الضغطة فوق)

  /**
   * بتحط صورة في عنصر — سواء كان صورة عادية أو خلفية أو **فيديو**.
   * الفيديو بيتخفي وبيتحط مكانه <img> بنفس المقاس (بنبنيه بـ
   * createElement مش innerHTML).
   */
  function applyImageTo(host, url) {
    var s = shared();
    if (s) { s.setImage(host, url); return; }
    var video = host.querySelector('video');
    if (video) {
      if (video.pause) video.pause();
      video.style.display = 'none';
      var shot = host.querySelector('[data-wda-video-img]');
      if (!shot) {
        shot = document.createElement('img');
        shot.setAttribute('data-wda-video-img', '1');
        shot.style.width = '100%';
        shot.style.height = '100%';
        shot.style.objectFit = 'cover';
        shot.style.display = 'block';
        video.parentNode.insertBefore(shot, video);
      }
      shot.src = url;
      return;
    }

    var img = host.tagName === 'IMG' ? host : host.querySelector('img');
    if (img) {
      img.setAttribute('data-original', url);
      img.src = url;
    }
    var bg = host.querySelector('.tn-atom') || host;
    if (bg && getComputedStyle(bg).backgroundImage !== 'none') {
      bg.style.backgroundImage = 'url("' + url + '")';
    }
  }

  // ===== غطا الرفع فوق الصورة =====
  // عنصر منفصل position:fixed فوق مكان الصورة (الصورة ممكن تكون <img> مايتحطش جواها حاجة)،
  // ومكانه بيتحدّث مع كل فريم طول ما فيه رفع شغال بس. مابيمسكش أي ضغطة.
  var veils = {};
  var veilRaf = 0;
  function veilCss() {
    if (document.getElementById('wda-upl-css')) return;
    var st = document.createElement('style');
    st.id = 'wda-upl-css';
    st.textContent = ''
      + '.wda-upl{position:fixed;z-index:2147483000;pointer-events:none;display:flex;align-items:center;justify-content:center;'
      + 'border-radius:10px;background:rgba(15,29,24,.38);-webkit-backdrop-filter:blur(2px) saturate(.9);backdrop-filter:blur(2px) saturate(.9);'
      + 'opacity:0;transition:opacity .25s ease,background .3s ease}'
      + '.wda-upl.on{opacity:1}'
      + '.wda-upl .r{position:relative;width:var(--s,56px);height:var(--s,56px);filter:drop-shadow(0 6px 16px rgba(0,0,0,.35))}'
      + '.wda-upl svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}'
      + '.wda-upl .bg{fill:rgba(8,19,15,.55);stroke:rgba(255,255,255,.28);stroke-width:3}'
      + '.wda-upl .fg{fill:none;stroke:#e6c684;stroke-width:3.4;stroke-linecap:round;transition:stroke-dashoffset .3s ease-out}'
      + '.wda-upl .t{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;'
      + 'font:700 calc(var(--s,56px)*.27)/1 system-ui,-apple-system,"Segoe UI",sans-serif;direction:ltr;letter-spacing:0}'
      + '.wda-upl.proc .fg{stroke-dasharray:30 200;animation:wda-upl-spin 1s linear infinite;transform-origin:50% 50%}'
      + '.wda-upl.done{background:rgba(47,156,128,.22)}'
      + '.wda-upl.done .bg{fill:#2f9c80;stroke:#fff}'
      + '.wda-upl.done .fg{opacity:0}'
      + '.wda-upl.err{background:rgba(217,97,79,.28)}'
      + '.wda-upl.err .bg{fill:#d9614f;stroke:#fff}'
      + '.wda-upl.err .fg{opacity:0}'
      + '.wda-upl .t i{font-style:normal;display:inline-block;animation:wda-upl-pop .35s cubic-bezier(.3,1.6,.5,1) both}'
      + '@keyframes wda-upl-spin{to{transform:rotate(360deg)}}'
      + '@keyframes wda-upl-pop{0%{transform:scale(.3);opacity:0}100%{transform:scale(1);opacity:1}}';
    (document.head || document.documentElement).appendChild(st);
  }
  function veilPlace() {
    veilRaf = 0;
    var any = false;
    Object.keys(veils).forEach(function (id) {
      var v = veils[id];
      var host = byUid(id);
      if (!host || !host.isConnected) { v.el.style.display = 'none'; any = true; return; }
      var r = host.getBoundingClientRect();
      v.el.style.display = r.width && r.height ? 'flex' : 'none';
      v.el.style.left = r.left + 'px'; v.el.style.top = r.top + 'px';
      v.el.style.width = r.width + 'px'; v.el.style.height = r.height + 'px';
      v.el.style.setProperty('--s', Math.max(34, Math.min(62, Math.min(r.width, r.height) * 0.42)) + 'px');
      any = true;
    });
    if (any) veilRaf = requestAnimationFrame(veilPlace);
  }
  function veilDrop(id, delay) {
    var v = veils[id];
    if (!v) return;
    clearTimeout(v.timer);
    v.timer = setTimeout(function () {
      v.el.classList.remove('on');
      setTimeout(function () {
        if (veils[id] === v) { delete veils[id]; }
        if (v.el.parentNode) v.el.parentNode.removeChild(v.el);
      }, 300);
    }, delay || 0);
  }
  function uploadVeil(id, phase, frac) {
    try {
      if (phase === 'cancelled') { veilDrop(id, 0); return; }
      veilCss();
      var v = veils[id];
      if (!v) {
        var el = document.createElement('div');
        el.className = 'wda-upl';
        el.setAttribute('data-wda-ui', '1');
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = '<div class="r"><svg viewBox="0 0 48 48"><circle class="bg" cx="24" cy="24" r="21"/>'
          + '<circle class="fg" cx="24" cy="24" r="21" stroke-dasharray="131.95" stroke-dashoffset="131.95"/></svg><span class="t"></span></div>';
        document.body.appendChild(el);
        v = veils[id] = { el: el, timer: 0 };
        requestAnimationFrame(function () { el.classList.add('on'); });
      }
      clearTimeout(v.timer);
      v.el.classList.add('on');
      var fg = v.el.querySelector('.fg'), t = v.el.querySelector('.t');
      v.el.classList.toggle('proc', phase === 'processing' || phase === 'preparing');
      v.el.classList.toggle('done', phase === 'done');
      v.el.classList.toggle('err', phase === 'error');
      if (phase === 'uploading') {
        var f = Math.max(0.02, Math.min(1, +frac || 0));
        fg.setAttribute('stroke-dashoffset', String(131.95 * (1 - f)));
        t.textContent = Math.min(99, Math.round(f * 100)) + '%';
      } else if (phase === 'processing' || phase === 'preparing') {
        fg.removeAttribute('stroke-dashoffset');
        t.textContent = '';
      } else if (phase === 'done') {
        t.innerHTML = '<i>✓</i>';
        veilDrop(id, 900);
      } else if (phase === 'error') {
        t.innerHTML = '<i>!</i>';
        veilDrop(id, 2600);
      }
      if (!veilRaf) veilRaf = requestAnimationFrame(veilPlace);
    } catch (e) { /* الغطا شكل بس — مايوقفش أي حاجة */ }
  }

  // ===== الصور =====
  function markImages() {
    if (!state.imagesEnabled) return;
    document.querySelectorAll('.wda-img-editable').forEach(function (el) {
      if (!el.offsetHeight) el.classList.remove('wda-img-editable');
    });
    editableImages().forEach(function (el) {
      if (el.getAttribute('data-wda-img')) {
        el.classList.add('wda-img-editable');
        return;
      }
      // الاختيار نفسه بقى في markText (بيغطي كل الأنواع)، فهنا بنعلّم
      // الصورة بس عشان الشريط يعرف يعرض زرار تغيير الصورة
      el.setAttribute('data-wda-img', '1');
      el.classList.add('wda-img-editable');
    });
  }

  function enableImageEditing() {
    state.imagesEnabled = true;
    markImages();
  }

  function disableImageEditing() {
    state.imagesEnabled = false;
    document.querySelectorAll('[data-wda-img]').forEach(function (el) {
      el.classList.remove('wda-img-editable');
    });
  }

  // ===== شاشة الغلاف =====
  /**
   * سجل الغلاف = العنصر اللي جواه زرار الدخول (.popup-enter). التلات
   * تصاميم كلها بتستخدم نفس الكلاس ده، فمفيش داعي نعرف رقم كل سجل.
   */
  function coverRecord() {
    // قوالب Tilda: شاشة الغلاف جوه سجل .t-rec فيه .popup-enter
    var enter = document.querySelector('.popup-enter');
    if (enter) return enter.closest('.t-rec');
    // القوالب المكتوبة بإيدينا: شاشة الغلاف عنصر واحد بمعرّف معروف
    return document.getElementById('coverScreen');
  }

  function setCoverVisible(on) {
    var rec = coverRecord();
    if (!rec) return;
    state.coverVisible = !!on;
    rec.classList.toggle('wda-cover-off', !on);
    // بعض القوالب بتخفي غلافها بنفسها بـstyle مباشر وقت التحرير —
    // والـinline style بيغلب أي كلاس، فلازم نشيله عشان الزرار يرجّعه
    if (on) {
      rec.style.removeProperty('display');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    // عناصر الغلاف بتدخل وتخرج من دايرة التحرير مع الزرار ده
    select(null);
    rescan();
    send('cover', { visible: state.coverVisible, exists: true });
  }

  // إعادة المسح: التصميم بيكشف عناصر بعد فتح الغلاف وبعد التمرير، فبنفضل
  // نراجع كل شوية بدل ما نفترض إن كل حاجة ظهرت من أول لحظة.
  var lastCounts = '';
  function rescan() {
    markText();
    markImages();
    syncRowBadges();
    sendHiddenLabels();
    // العدّاد بيتحدّث مع ظهور العناصر (صور Tilda بتتحمّل كسول)، فبنبلّغ
    // الشريط الجانبي بس لما الرقم يتغيّر فعلاً.
    var texts = document.querySelectorAll('.wda-editable').length;
    var imgs = document.querySelectorAll('.wda-img-editable').length;
    var photos = photoList();
    // البصمة فيها الصور كمان مش العدد بس: لو العميل غيّر صورة، العدد
    // مابيتغيّرش لكن الشبكة لازم تعرض الصورة الجديدة
    var key = texts + '/' + imgs + '/' + photos.map(function (p) {
      return p.id + (p.hidden ? 'h' : '') + String(p.src).slice(-16);
    }).join(',');
    if (key !== lastCounts) {
      lastCounts = key;
      send('ready', { textCount: texts, imageCount: imgs, photos: photos });
    }
  }

  // ===== حذف جزء كامل بعلامة × =====
  // القالب بيعلّم الجزء اللي يتشال مرة واحدة بـ data-wda-row (ومعاه data-elem-id): فقرة في برنامج اليوم
  // بأيقونتها، فندق، سؤال، زرار، خانة في الفورم. الجزء ده جواه نصوص وصور كل واحدة بتتعدّل لوحدها،
  // فمش بيتختار بالضغط — بيبان جنبه × صغيرة، ضغطة عليها تشيله كله بمسافته والصفحة تتظبط مكانه.
  // بيرجع من "المحذوفات" في الشريط الجانبي أو بـ "رجوع" زي أي حذف تاني.
  var rowLayer = null;
  var rowRemovedAt = 0;
  var ROW_TITLES = {
    event: 'احذف الفقرة دي كلها (بأيقونتها)', hotel: 'احذف الفندق ده', faq: 'احذف السؤال ده',
    button: 'احذف الزرار ده', field: 'احذف الخانة دي من الفورم', block: 'احذف الجزء ده كله',
  };
  function rowOf(btn) { return btn ? byUid(btn.getAttribute('data-row')) : null; }
  function syncRowBadges() {
    var rows = state.editingOn ? document.querySelectorAll('[data-wda-row][data-elem-id]') : [];
    if (!rowLayer) {
      if (!rows.length) return;
      rowLayer = document.createElement('div');
      rowLayer.className = 'wda-rowx-layer';
      rowLayer.setAttribute('data-wda-ui', '1');
      document.body.appendChild(rowLayer);
      rowLayer.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('.wda-rowx');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        // ضغطتين ورا بعض: علامة الجزء اللي بعده بتيجي مكان اللي اتشال — الضغطة التانية ماتشيلوش هو كمان
        if (Date.now() - rowRemovedAt < 700) return;
        var row = rowOf(btn);
        if (!row) return;
        rowRemovedAt = Date.now();
        row.classList.remove('wda-row-hot');
        if (state.selected || state.writing) select(null);
        removeElement(row);
        rescan();
      });
      rowLayer.addEventListener('pointerover', function (e) {
        var row = rowOf(e.target.closest && e.target.closest('.wda-rowx'));
        if (row) row.classList.add('wda-row-hot');
      });
      rowLayer.addEventListener('pointerout', function (e) {
        var row = rowOf(e.target.closest && e.target.closest('.wda-rowx'));
        if (row) row.classList.remove('wda-row-hot');
      });
    }
    var rtl = getComputedStyle(document.documentElement).direction === 'rtl';
    var maxX = document.documentElement.clientWidth + window.scrollX;
    var seen = {};
    // جزء جوه جزء (اختيار جوه قسم في الفورم): العلامة اللي هتقع فوق علامة تانية بتنزل تحتها
    var placed = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var id = elemId(row);
      if (!id || seen[id] || row.classList.contains('wda-hidden-el') || row.closest('.wda-hidden-el')) continue;
      if (!row.offsetHeight || getComputedStyle(row).visibility === 'hidden') continue;
      var r = row.getBoundingClientRect();
      if (r.width < 8) continue;
      seen[id] = 1;
      var b = rowLayer.querySelector('[data-row="' + id + '"]');
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'wda-rowx';
        b.setAttribute('data-row', id);
        b.title = row.getAttribute('data-wda-label') ? 'احذف: ' + row.getAttribute('data-wda-label') : (ROW_TITLES[row.getAttribute('data-wda-row')] || ROW_TITLES.block);
        b.setAttribute('aria-label', b.title);
        b.innerHTML = ICON_X;
        rowLayer.appendChild(b);
      }
      var size = b.offsetWidth || 26;
      // في آخر السطر من فوق (الناحية التانية من الأيقونة)، وجوه الشاشة دايمًا
      var x = rtl ? r.left + window.scrollX - size * 0.3 : r.right + window.scrollX - size * 0.7;
      x = Math.max(window.scrollX + 2, Math.min(x, maxX - size - 2));
      var y = r.top + window.scrollY - size * 0.35;
      for (var tries = 0; tries < 4; tries++) {
        var hit = false;
        for (var q = 0; q < placed.length; q++) {
          if (Math.abs(placed[q][0] - x) < size && Math.abs(placed[q][1] - y) < size) { hit = true; break; }
        }
        if (!hit) break;
        y += size + 6;
      }
      placed.push([x, y]);
      b.style.left = Math.round(x) + 'px';
      b.style.top = Math.round(y) + 'px';
    }
    var all = rowLayer.querySelectorAll('.wda-rowx');
    for (var k = 0; k < all.length; k++) {
      if (!seen[all[k].getAttribute('data-row')]) all[k].remove();
    }
  }
  window.addEventListener('resize', function () { syncRowBadges(); });

  // ===== أيقونات جاهزة =====
  // القالب بيعلّم الأيقونة بـ data-wda-icons (فقرات برنامج اليوم في Finca) ويحط القايمة في
  // window.__wdaIcons = [{ url, label }]. اختيار أيقونة = نفس طريق "غيّر الصورة" بالظبط (الملف
  // بيترفع ويتحفظ كصورة العنصر)، فالرجوع والنشر وكل حاجة بتشتغل زي أي صورة. وتحت اللوحة زرار
  // يرفع صورة من عند العميل لو عايز حاجة مش موجودة.
  var iconPick = null;
  function iconChoices() { var l = window.__wdaIcons; return Array.isArray(l) ? l : []; }
  function canPickIcon(el) { return !!(el && el.closest && el.closest('[data-wda-icons]') && iconChoices().length); }
  function closeIconPicker() { if (iconPick) { iconPick.remove(); iconPick = null; } }

  // ===== لينك الزرار ([data-wda-link="<id العنصر اللي شايل اللينك>"]) =====
  // صاحب الدعوة بيحط لينكه (زي لينك InstaPay لزرار الهدية في Lace). اللينك بيتحفظ نص على عنصر مستخبي
  // (نفس مسار حفظ الكلام)، والقالب بيقراه ويحطه على الزرار. الدومينات المسموحة في data-wda-link-hosts.
  function linkHostOf(el) { return el && el.closest ? el.closest('[data-wda-link]') : null; }
  var linkPick = null;
  function closeLinkPanel() { if (linkPick) { linkPick.remove(); linkPick = null; } }
  function cleanLink(raw, hosts) {
    var u = String(raw || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u.replace(/^\/+/, '');
    try {
      var x = new URL(u);
      if (hosts.length && !hosts.some(function (h) { return x.hostname === h || x.hostname.slice(-(h.length + 1)) === '.' + h; })) return '';
      x.protocol = 'https:';
      return x.href;
    } catch (e) { return ''; }
  }
  function openLinkPanel(el) {
    closeLinkPanel();
    var host = linkHostOf(el);
    if (!host) return;
    var holderId = host.getAttribute('data-wda-link');
    var holder = byUid(holderId) || document.querySelector('[data-elem-id="' + holderId + '"]');
    if (!holder) return;
    var hosts = String(host.getAttribute('data-wda-link-hosts') || '').split(',').map(function (h) { return h.trim().toLowerCase(); }).filter(Boolean);
    linkPick = document.createElement('div');
    linkPick.className = 'wda-icon-pick wda-link-pick';
    linkPick.setAttribute('data-wda-ui', '1');
    linkPick.innerHTML = '<div class="wda-ip-head"></div><input type="url" class="wda-lp-in" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://' + (hosts[0] || '') + '/…">'
      + '<p class="wda-lp-note"></p><button type="button" class="wda-lp-save">حفظ اللينك</button><p class="wda-lp-err"></p>';
    linkPick.querySelector('.wda-ip-head').textContent = host.getAttribute('data-wda-link-title') || 'اللينك';
    linkPick.querySelector('.wda-lp-note').textContent = host.getAttribute('data-wda-link-note') || '';
    var input = linkPick.querySelector('.wda-lp-in');
    var err = linkPick.querySelector('.wda-lp-err');
    input.value = (holder.textContent || '').trim();
    document.body.appendChild(linkPick);
    var r = host.getBoundingClientRect();
    var w = linkPick.offsetWidth;
    var vw = document.documentElement.clientWidth;
    var left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
    var top = r.bottom + 12;
    if (top + linkPick.offsetHeight > visibleBottom() - 8 && r.top - linkPick.offsetHeight - 60 > 0) top = r.top - linkPick.offsetHeight - 60;
    linkPick.style.left = (left + window.scrollX) + 'px';
    linkPick.style.top = (top + window.scrollY) + 'px';
    try { input.focus({ preventScroll: true }); } catch (e) { /* */ }
    function save() {
      var url = cleanLink(input.value, hosts);
      if (!url) {
        err.textContent = hosts.length ? 'اللينك لازم يكون من ' + hosts.join(' أو ') + ' — انسخه زي ما هو من التطبيق' : 'اكتب لينك صحيح';
        return;
      }
      var before = (holder.textContent || '').trim();
      closeLinkPanel();
      if (url === before) return;
      holder.textContent = url;
      send('text-change', { id: elemId(holder), oldText: before, newText: url });
      setBadge('اتحفظ اللينك ✓');
      setTimeout(function () { setBadge('وضع التحرير'); }, 1800);
    }
    linkPick.addEventListener('click', function (e) {
      e.stopPropagation();
      if (e.target.closest('.wda-lp-save')) { e.preventDefault(); save(); }
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); save(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeLinkPanel(); }
      e.stopPropagation();
    });
  }
  document.addEventListener('pointerdown', function (e) {
    if (!linkPick) return;
    if (e.target.closest && (e.target.closest('.wda-link-pick') || e.target.closest('.wda-tools'))) return;
    closeLinkPanel();
  }, true);
  function openIconPicker(el) {
    closeIconPicker();
    if (!canPickIcon(el)) return;
    var host = el.closest('[data-wda-icons]');
    var id = elemId(host);
    var curImg = host.tagName === 'IMG' ? host : host.querySelector('img');
    var cur = curImg ? (curImg.getAttribute('src') || '') : '';
    iconPick = document.createElement('div');
    iconPick.className = 'wda-icon-pick';
    iconPick.setAttribute('data-wda-ui', '1');
    var html = '<div class="wda-ip-head">اختار أيقونة</div><div class="wda-ip-grid">';
    iconChoices().forEach(function (c, i) {
      if (!c || !c.url) return;
      var on = cur && cur.split('?')[0] === String(c.url).split('?')[0];
      html += '<button type="button" data-i="' + i + '"' + (on ? ' class="on"' : '') + ' title="' + String(c.label || '').replace(/"/g, '&quot;') + '">'
        + '<img src="' + String(c.url).replace(/"/g, '&quot;') + '" alt=""></button>';
    });
    html += '</div><button type="button" class="wda-ip-up">أو ارفع أيقونة / صورة من عندك</button>';
    iconPick.innerHTML = html;
    document.body.appendChild(iconPick);
    var r = host.getBoundingClientRect();
    var w = iconPick.offsetWidth;
    var vw = document.documentElement.clientWidth;
    var left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
    var top = r.bottom + 12;
    if (top + iconPick.offsetHeight > visibleBottom() - 8 && r.top - iconPick.offsetHeight - 60 > 0) top = r.top - iconPick.offsetHeight - 60;
    iconPick.style.left = (left + window.scrollX) + 'px';
    iconPick.style.top = (top + window.scrollY) + 'px';
    iconPick.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (e.target.closest('.wda-ip-up')) { closeIconPicker(); pickImageFile(id); return; }
      var b = e.target.closest('button[data-i]');
      if (!b) return;
      var c = iconChoices()[+b.getAttribute('data-i')];
      closeIconPicker();
      if (!c) return;
      applyImageTo(host, c.url);
      setBadge('بنحفظ الأيقونة…');
      fetch(c.url, { credentials: 'same-origin' }).then(function (res) {
        if (!res.ok) throw new Error('icon');
        return res.blob();
      }).then(function (blob) {
        var name = String(c.url).split('?')[0].split('/').pop() || 'icon.png';
        var file = new File([blob], name, { type: blob.type || 'image/png' });
        send('image-file', { id: id, file: file });
        setBadge('وضع التحرير');
      }).catch(function () {
        setBadge('ماقدرناش نحفظ الأيقونة — جرّب تاني');
      });
    });
  }
  document.addEventListener('pointerdown', function (e) {
    if (!iconPick) return;
    if (e.target.closest && (e.target.closest('.wda-icon-pick') || e.target.closest('.wda-tools'))) return;
    closeIconPicker();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeIconPicker(); });

  // طبقة التخصيصات بتنادي دي أول ما تدّي معرّف لصورة مكانش ليها معرّف
  // (صور المعارض اللي بتتحمّل متأخر) — عشان تدخل دايرة التحرير على طول
  // بدل ما تفضل ظاهرة والعميل يضغط عليها ومفيش رد فعل.
  window.__wdaRescan = rescan;
  // القوالب اللي صفحاتها بتتقلب بتنادي دي مع كل قلبة: الجزء المختار بقى في
  // صفحة مستخبية، فشريطه ومقابضه لازم يتشالوا (والكتابة تتحفظ)
  window.__wdaDeselect = function () { if (state.selected || state.writing) select(null); };

  /**
   * كل صور الدعوة بترتيبها في الصفحة — الشريط الجانبي بيبني منها شبكة
   * مصغّرات مرقّمة.
   *
   * ليه: صور الألبوم في القالب الملكي بتبان واحدة واحدة في شريط متحرّك،
   * فالعميل كان لازم يستنى الصورة تيجي قدامه عشان يضغط عليها — وأصلاً
   * مش شايف إن فيه 8 صور. بالشبكة بيشوفهم كلهم مرة واحدة ومرقّمين،
   * ويغيّر أو يشيل أي واحدة من غير ما يلاحق الشريط.
   */
  function photoList() {
    var out = [];
    var nodes = document.querySelectorAll('[data-elem-id]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var id = elemId(el);
      if (!id || el.closest('.wda-tools')) continue;
      if (isColorSwatch(el)) continue;
      // جزء كامل (فقرة/فندق…) والأيقونات الصغيرة مش صور — ليهم علامة × ولوحة أيقونات
      if (el.hasAttribute('data-wda-row') || el.hasAttribute('data-wda-icons')) continue;
      var pic = imageInside(el);
      if (!pic) continue;
      var isHidden = el.classList.contains('wda-hidden-el');
      // الصورة المشيلة ارتفاعها صفر، فبنعفيها من شرط المقاس — لازم
      // تفضل في الشبكة عشان العميل يقدر يرجّعها
      if (!isHidden && pic.height <= 24) continue;
      var r = el.getBoundingClientRect();
      out.push({
        id: id,
        src: imageSrcOf(pic.el),
        hidden: isHidden,
        // مكان الصورة في الصفحة — الترتيب بيمشي مع عين العميل
        top: Math.round(r.top + window.scrollY),
        // صور شريط الألبوم بنعلّمها عشان تتجمّع مع بعض في الأول
        group: el.classList.contains('slide') ? 'album' : '',
      });
    }
    out.sort(function (a, b) {
      if (a.group !== b.group) return a.group ? -1 : 1;
      return a.top - b.top;
    });
    return out.slice(0, 60);
  }

  document.addEventListener('click', function () { setTimeout(rescan, 400); }, true);
  window.addEventListener('scroll', function () { rescan(); }, { passive: true });
  setInterval(rescan, 1200);

  // ===== صوت واحد بس في نفس الوقت =====
  // الدعوة فيها موسيقاها، والشريط الجانبي فيه معاينة المكتبة ومشغّل
  // القص. الكل كان بيشتغل مع بعض ويطلع صوتين فوق بعض. بنبلّغ الصفحة
  // الأم أول ما أي صوت هنا يبدأ، وهي بتسكّت اللي عندها.
  document.addEventListener('play', function (e) {
    var el = e && e.target;
    if (!el || (el.tagName !== 'AUDIO' && el.tagName !== 'VIDEO')) return;
    // الفيديوهات الصامتة (خلفيات التصميم) مالهاش دعوة
    if (el.muted || el.volume === 0) return;
    send('audio-playing', {});
    // ولو فيه صوت تاني هنا نفسه شغال، بنوقفه
    var all = document.querySelectorAll('audio, video');
    for (var i = 0; i < all.length; i++) {
      if (all[i] !== el && !all[i].paused && !all[i].muted) {
        try { all[i].pause(); } catch (err) { /* */ }
      }
    }
  }, true);

  // ===== أوامر جاية من الصفحة الأم =====
  window.addEventListener('message', function (event) {
    if (event.origin !== window.location.origin) return;
    var msg = event.data || {};
    if (msg.source !== 'mithaq-shell') return;

    var p = msg.payload || {};

    // الموبايل: الجزء المغطّى من الدعوة تحت درج الأدوات
    if (msg.type === 'set-inset') {
      insetBottom = Math.max(0, Math.min(window.innerHeight - 80, Number(p.bottom) || 0));
      if (state.selected) {
        revealInView(state.selected);
        setTimeout(function () { if (state.selected) showTools(state.selected, state.writing ? 'writing' : 'idle'); }, 420);
      }
    }

    // قايمة المحذوفات كاملة من الشريط الجانبي (بعد حذف أو استرجاع)
    if (msg.type === 'apply-hidden') {
      var hidden = p.hidden || [];
      document.querySelectorAll('.wda-hidden-el').forEach(function (el) {
        if (hidden.indexOf(el.getAttribute('data-elem-id')) === -1) {
          el.classList.remove('wda-hidden-el');
        }
      });
      hidden.forEach(function (hid) {
        var el = byUid(hid);
        if (el) el.classList.add('wda-hidden-el');
      });
      syncHiddenCss(hidden);
      rescan();
    }

    // نص اتعدّل من بره (أو اترجّع) — بنطبّقه على العنصر
    if (msg.type === 'set-text' && p.id) {
      var host = byUid(p.id);
      if (host) setTextOn(host, p.text);
    }

    // حقل أساسي اتعدّل (اسم عروسة، قاعة...) وظاهر في أكتر من مكان —
    // بنحدّث باقي الأماكن اللي فيها نفس النص القديم **في مكانها** بدل
    // إعادة تحميل الصفحة كلها (العميل مكانش عايز ريلو مع كل تعديل).
    if (msg.type === 'propagate-text' && p.oldText) {
      var oldT = String(p.oldText).trim();
      var newT = String(p.newText == null ? '' : p.newText);
      if (oldT && oldT !== newT) {
        movableElements().forEach(function (el) {
          if (elementKind(el) !== 'text') return;
          if ((textTarget(el).innerText || '').trim() === oldT) setTextOn(el, newT);
        });
      }
    }

    if (msg.type === 'init') {
      state.offsets = p.offsets || {};
      state.calLang = p.calLang || '';
      // المقاسات المحفوظة بتتطبّق inline في وضع التحرير (زي الإزاحات)،
      // لأن قاعدة الـ CSS المحقونة بـ !important هتغلب على المعاينة
      // اللحظية وإنت بتحرّك السلايدر
      Object.keys(p.sizes || {}).forEach(function (sid) {
        var host = byUid(sid);
        if (!host) return;
        setSizeOn(host, p.sizes[sid]);
      });
      Object.keys(p.colors || {}).forEach(function (cid) {
        var host = byUid(cid);
        if (!host) return;
        setColorOn(host, p.colors[cid]);
      });
      (p.hidden || []).forEach(function (hid) {
        var el = byUid(hid);
        if (el) el.classList.add('wda-hidden-el');
      });
      syncHiddenCss(p.hidden || []);
      // نطبّق الإزاحات المحفوظة على طول
      Object.keys(state.offsets).forEach(function (id) {
        var el = byUid(id);
        if (el) applyOffset(el, state.offsets[id].dx, state.offsets[id].dy);
      });
      // وزوايا الميل كمان (زي المقاسات: inline عشان السلايدر يقدر
      // يغيّرها لحظيًا من غير ما تغلبه قاعدة !important المحقونة)
      state.rotations = p.rotations || {};
      Object.keys(state.rotations).forEach(function (rid) {
        var el = byUid(rid);
        if (el) applyRotation(el, state.rotations[rid]);
      });
      // ومعاملات التكبير (زي الميل: inline عشان السحب يقدر يغيّرها
      // لحظيًا من غير ما تغلبه قاعدة !important المحقونة)
      state.scales = p.scales || {};
      Object.keys(state.scales).forEach(function (sid) {
        var el = byUid(sid);
        if (el) applyScale(el, state.scales[sid]);
      });
      state.aligns = p.aligns || {};
      Object.keys(state.aligns).forEach(function (aid) {
        var el = byUid(aid);
        if (el) applyAlign(el, state.aligns[aid]);
      });
      // النصوص المضافة بتتبني من سكريبت التخصيصات وقت التحميل —
      // هنا بنفتح التفاعل معاها عشان تتمسك وتتعدّل
      document.querySelectorAll('[data-wda-added]').forEach(function (el) {
        el.style.pointerEvents = 'auto';
      });

      // الغلاف بيتشال من الطريق أول ما المحرر يفتح
      var rec = coverRecord();
      if (rec) rec.classList.add('wda-cover-off');
      send('cover', { visible: false, exists: !!rec });

      // التحرير مفتوح لأي صاحب دعوة مميزة — حتى الباقة الأساسية.
      // السحب هو اللي ميزة باقة لوحدها.
      enableEditing();
      state.colorsEnabled = !!(p.features && p.features.indexOf('colors') !== -1);
      if (p.features && p.features.indexOf('drag') !== -1) enableDragging();
      if (p.features && p.features.indexOf('images') !== -1) enableImageEditing();
      send('caps', { canDrag: state.dragEnabled, canImages: state.imagesEnabled });
      rescan(); // بيبعت العدّاد بنفسه
    }

    if (msg.type === 'set-font') {
      var id = 'wda-live-font';
      var old = document.getElementById(id);
      if (old) old.remove();
      if (p.font) {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=' + p.font.replace(/ /g, '+') + ':wght@400;700&display=swap';
        document.head.appendChild(link);
        var st = document.createElement('style');
        st.id = id;
        // السطر الأول لقوالب Tilda (كلاساتها)، والتاني للقوالب
        // المكتوبة بإيدينا اللي بتقرا خطوطها من متغيّرات CSS —
        // من غيره تغيير الخط مكانش بيعمل أي حاجة فيها
        st.textContent = ".t-text,.t-title,.t-descr,.t-name,.tn-atom,[data-wda-added],[data-wda-added] *{font-family:'" + p.font + "',sans-serif !important;}"
          + ":root{--serif-ar:'" + p.font + "',serif !important;--sans-ar:'" + p.font + "',sans-serif !important;}";
        document.head.appendChild(st);
      }
    }

    // خط جملة معيّنة (فوق خط الدعوة العام) — بنبني بلوك wda-elem-fonts
    // من الأول بالخريطة كلها، فالتغيير والإلغاء والرجوع للخلف كلهم واحد
    if (msg.type === 'set-elem-fonts') {
      var map = p.fonts || {};
      var st2 = document.getElementById('wda-elem-fonts');
      if (!st2) {
        st2 = document.createElement('style');
        st2.id = 'wda-elem-fonts';
        document.head.appendChild(st2);
      }
      var rules = [];
      Object.keys(map).forEach(function (fid) {
        var fam = String(map[fid] || '');
        // نفس شروط السيرفر: id آمن واسم خط حروف ومسافات بس
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(fid) || !/^[A-Za-z ]{2,40}$/.test(fam)) return;
        var lid = 'wda-font-' + fam.replace(/ /g, '-');
        if (!document.getElementById(lid)) {
          var fl = document.createElement('link');
          fl.id = lid;
          fl.rel = 'stylesheet';
          fl.href = 'https://fonts.googleapis.com/css2?family=' + fam.replace(/ /g, '+') + ':wght@400;700&display=swap';
          document.head.appendChild(fl);
        }
        // نفس طريقة الوصول للعنصر: data-wda-uid للمتكرر، وإلا data-elem-id
        var u = '[data-wda-uid="' + fid + '"]';
        var e2 = '[data-elem-id="' + fid + '"]:not([data-wda-uid])';
        rules.push(u + ', ' + u + ' *, ' + e2 + ', ' + e2 + ' * { font-family: \'' + fam + '\', serif !important; }');
      });
      st2.textContent = rules.join('\n');
    }

    if (msg.type === 'set-image' && p.id && p.url) {
      var host = byUid(p.id);
      if (host) applyImageTo(host, p.url);
    }

    // حالة رفع الصورة فوق الصورة نفسها (طلب المالك 2026-11-30): حلقة بالنسبة وهي بتترفع،
    // لفّة وهي بتتحفظ، وعلامة صح لما تخلص — والكارت العايم في المحرر بيقول نفس الكلام
    if (msg.type === 'upload-state' && p.id) uploadVeil(p.id, p.phase, p.p);

    // معاينة لحظية للون (مربعات الزي المقترح، أو لون خط من الشريط الجانبي)
    if (msg.type === 'set-color' && p.id) {
      var cHost = byUid(p.id);
      if (cHost) {
        if (p.color) setColorOn(cHost, p.color);
        else clearColorOn(cHost);
        // النص المضاف: نزامن لونه جوّه الـ item عشان إعادة البناء
        // ماترجّعوش (اللون لو من الشريط الجانبي بيعدي من هنا)
        if (p.color && cHost.getAttribute('data-wda-added') && window.__wdaSetAdded) {
          window.__wdaSetAdded(p.id, { color: p.color });
        }
      }
    }

    if (msg.type === 'set-audio' && p.url) {
      // بنزامن الأغنية الجديدة جوّه بيانات التخصيصات (utils/customizations.js) — غير كده أول إعادة تطبيق بترجّع القديمة
      if (typeof window.__wdaSetAudio === 'function') { try { window.__wdaSetAudio(p.url); } catch (e) { /* */ } }
      var audio = document.getElementById('invitation-audio');
      if (audio) {
        var src = audio.querySelector('source');
        if (src) src.src = p.url;
        audio.src = p.url;
        audio.load();
      }
    }

    // الشريط الجانبي بيشغّل أغنية (معاينة أو قص) — بنسكّت اللي جوه
    // الدعوة عشان مايبقاش فيه صوتين مع بعض
    if (msg.type === 'pause-audio') {
      var all = document.querySelectorAll('audio, video');
      for (var ai = 0; ai < all.length; ai++) {
        try { if (!all[ai].paused) all[ai].pause(); } catch (e) { /* */ }
      }
    }

    // ===== "وريني" من لوحة المساعدة =====
    // بيلاقي العنصر المطلوب في الدعوة كلها (مش في الجزء الظاهر بس)، ينزل له
    // بهدوء، ويختاره لو اتطلب — الاختيار بس (زي ضغطة واحدة)، من غير كتابة
    // ولا أي تعديل. كده "وريني التاريخ" بيوديه للتاريخ نفسه وبيفتحله
    // النتيجة في الشريط الجانبي على طول.
    if (msg.type === 'help-reveal') {
      var hel = helpTarget(p.kind);
      document.querySelectorAll('[data-wda-help-target]').forEach(function (x) {
        x.removeAttribute('data-wda-help-target');
      });
      if (hel) {
        hel.setAttribute('data-wda-help-target', p.kind || '1');
        // قالب بصفحات: نقلب للصفحة اللي فيها العنصر الأول
        var pageWait = 0;
        try { if (window.__wdaPages && window.__wdaPages.reveal) pageWait = Number(window.__wdaPages.reveal(hel)) || 0; } catch (e) { pageWait = 0; }
        var hr = hel.getBoundingClientRect();
        var hTop = window.scrollY + hr.top - Math.max(70, (window.innerHeight - hr.height) / 2);
        window.scrollTo({ top: Math.max(0, hTop), behavior: 'smooth' });
        if (p.select && state.editingOn) {
          setTimeout(function () { if (hel.isConnected) select(hel); }, 520 + pageWait);
        }
      }
      send('help-revealed', { kind: p.kind, found: !!hel });
    }

    if (msg.type === 'toggle-tools') {
      if (p.on) {
        enableEditing();
        enableImageEditing();
        badge.style.display = '';
      } else {
        // وضع المعاينة: كل أثر للتحرير بيختفي عشان يشوف شكل الضيف بالظبط
        if (state.writing) stopWriting(true);
        select(null);
        state.editingOn = false;
        disableDragging();
        disableImageEditing();
        document.querySelectorAll('.wda-editable').forEach(function (el) {
          el.classList.remove('wda-editable');
        });
        badge.style.display = 'none';
        // علامات × ولوحة الأيقونات مالهمش مكان في المعاينة
        closeIconPicker();
        syncRowBadges();
      }
    }

    // الشريط الجانبي بيحرّك بالأسهم بكسل بكسل — بيبعت الخريطة كاملة
    // وإحنا بنعيد تطبيقها (أرخص وأأمن من تتبع كل عنصر لوحده).
    if (msg.type === 'apply-offsets') {
      var incoming = p.offsets || {};
      Object.keys(state.offsets).forEach(function (oldId) {
        if (!incoming[oldId]) {
          var stale = byUid(oldId);
          if (stale) clearOffset(stale);
        }
      });
      state.offsets = incoming;
      Object.keys(incoming).forEach(function (oid) {
        var el = byUid(oid);
        if (el) applyOffset(el, incoming[oid].dx, incoming[oid].dy);
      });
    }

    if (msg.type === 'toggle-cover') setCoverVisible(!!p.on);

    // ===== النصوص المضافة =====
    // البناء نفسه بيتم بنفس الدالة اللي الضيف بيشوف بيها الدعوة
    // (utils/customizations.js بيعرّضها على window) — مصدر واحد، فاللي
    // بتشوفه وإنت بتعدّل هو اللي هيتشاف بالظبط.
    if (msg.type === 'apply-added') {
      if (typeof window.__wdaApplyAdded === 'function') {
        window.__wdaApplyAdded(p.added || []);
        // في وضع التحرير لازم تتمسك وتتضغط
        document.querySelectorAll('[data-wda-added]').forEach(function (el) {
          el.style.pointerEvents = 'auto';
        });
        rescan();
      }
    }

    // إضافة نص جديد: بيتحط في نص الشاشة الحالية عشان يبان قدام العميل
    // على طول من غير ما يدوّر عليه
    if (msg.type === 'add-text') {
      var docW = document.documentElement.scrollWidth || window.innerWidth;

      // كل نص جديد بينزل تحت اللي قبله بشوية.
      //
      // ليه: قبل كده كل نص مضاف كان بينزل في نص الشاشة بالظبط — نفس
      // المكان بالمليمتر. فالعميل يضيف كلمة، يضيف التانية، يلاقيهم
      // مركبين فوق بعض وقارياهم مع بعض كأنهم كلمة واحدة متلخبطة. ومن
      // غير ميزة السحب مكانش قادر يفصلهم أصلاً.
      // ===== بنربط النص الجديد بالقسم اللي قدام العميل =====
      // النص المضاف كان بيتعلّق على بكسل مطلق في الصفحة، فأول ما تختلف
      // الأقسام بين المحرر والمعاينة (الغلاف، الحركات، الصور الكسولة)
      // كان بيطير لمكان تاني. دلوقتي بنلاقي القسم (.t-rec) اللي في نص
      // الشاشة ونربط النص بيه بإزاحة **جواه** — فيفضل مكانه بالظبط في
      // التعديل والمعاينة والنشر.
      var cx = window.innerWidth / 2;
      var cy = window.innerHeight / 2;
      var stack = document.elementsFromPoint(cx, cy) || [];
      var rec = null;
      for (var si = 0; si < stack.length; si++) {
        // .t-rec لقوالب Tilda، <section> للقوالب المكتوبة بإيدينا
        var cand = stack[si].closest
          ? stack[si].closest('.t-rec, [data-record-type], section')
          : null;
        // نتجنب سجل الغلاف — النص لازم يروح لجسم الدعوة مش الغلاف
        if (cand && !cand.querySelector('.popup-enter')
          && cand.id !== 'coverScreen') { rec = cand; break; }
      }

      // مفتاح ثابت للقسم (من طبقة التخصيص) — بيشتغل حتى لو القسم مالوش id
      var anchorKey = (rec && typeof window.__wdaAnchorKey === 'function')
        ? window.__wdaAnchorKey(rec) : '';

      // مسافة بسيطة بين كل نص جديد والتاني عشان مايركبوش فوق بعض
      var taken = document.querySelectorAll('[data-wda-added]');
      var stagger = Math.min(taken.length, 8) * 34;

      var item = {
        id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        text: p.text || 'اكتب هنا',
        xPct: 50,
        size: 22,
        color: '#333333',
        align: 'center',
        // عرض سطر ثابت: الجملة بتتكسر عند 340px على أي شاشة — فاللي العميل
        // شايفه في معاينة الموبايل والكمبيوتر هو نفسه اللي الضيف هيشوفه
        ww: 340,
      };

      if (rec && anchorKey) {
        var rr = rec.getBoundingClientRect();
        item.anchor = anchorKey;
        // قسم بوحدات التصميم (Lily Garden): النص بيتحط جوه القسم وبيكبر ويصغر معاه على أي شاشة
        if (rec.getAttribute('data-wda-added-host') === 'fluid' && typeof window.__wdaUnitScale === 'function') {
          item.rw = Number(window.__wdaUnitRef) || 360;
        }
        // الإزاحة الرأسية جوه القسم = مكان نص الشاشة بالنسبة لأول القسم
        // (بوحدات اللوحة لو القسم مرسوم على لوحة متصغّرة — localScale)
        var als = localScale(rec);
        item.ay = Math.round((cy - rr.top) / als + stagger);
      } else {
        // مفيش قسم (نادر) — نرجع للبكسل المطلق زي الأول
        item.y = Math.round(window.scrollY + cy + stagger);
      }

      send('added-new', { item: item, docWidth: docW });
    }

    // ===== رجوع للخلف / إعادة =====
    // بتاخد نسخة كاملة من التخصيصات وتطبّقها على الدعوة مرة واحدة.
    // أي عنصر مش موجود في النسخة دي بيرجع لأصله من state.originals —
    // وده اللي بيخلي إلغاء تعديل نص أو مقاس يرجّع الشكل الأصلي فعلاً
    // بدل ما يسيبه على آخر قيمة.
    if (msg.type === 'restore') {
      var c = p.customizations || {};
      if (state.writing) stopWriting(false);

      // 1) النصوص
      var texts = c.texts || {};
      Object.keys(state.originals).forEach(function (oid) {
        var host = byUid(oid);
        if (!host) return;
        // النصوص العادية بس. العداد التنازلي (وأي عنصر مركّب) نصه بيتغيّر
        // لوحده كل ثانية، فكان "التراجع" بيرجّعه لنصه الأصلي بـ textContent
        // ويمسح الخانات اللي جواه (#days/#hours…) — والعداد يقف ويطلّع خطأ
        // كل ثانية (اتلاقت في Ivory Swans).
        var hk = elementKind(host);
        if (hk === 'live' || hk === 'rich' || hk === 'map') return;
        var want = (oid in texts) ? texts[oid] : state.originals[oid].text;
        if ((textTarget(host).innerText || '').trim() !== want) setTextOn(host, want);
      });

      // 2) المقاسات
      var sizes = c.sizes || {};
      Object.keys(state.originals).forEach(function (oid) {
        var host = byUid(oid);
        if (!host) return;
        if (oid in sizes) setSizeOn(host, sizes[oid]);
        else clearSizeOn(host);
      });

      // 3) الإزاحات
      Object.keys(state.offsets).forEach(function (oid) {
        if (!(c.offsets || {})[oid]) {
          var stale = byUid(oid);
          if (stale) clearOffset(stale);
        }
      });
      state.offsets = c.offsets || {};
      Object.keys(state.offsets).forEach(function (oid) {
        var el = byUid(oid);
        if (el) applyOffset(el, state.offsets[oid].dx, state.offsets[oid].dy);
      });

      // 4) المخفي
      var hidden = c.hidden || [];
      document.querySelectorAll('.wda-hidden-el').forEach(function (el) {
        if (hidden.indexOf(el.getAttribute('data-elem-id')) === -1) {
          el.classList.remove('wda-hidden-el');
        }
      });
      hidden.forEach(function (hid) {
        var el = byUid(hid);
        if (el) el.classList.add('wda-hidden-el');
      });
      syncHiddenCss(hidden);

      // 5) الصور
      Object.keys(c.images || {}).forEach(function (iid) {
        var host = byUid(iid);
        if (host) applyImageTo(host, c.images[iid]);
      });

      // 6) الألوان
      Object.keys(state.originals).forEach(function (oid) {
        var h = byUid(oid);
        if (!h) return;
        var wantColor = (c.colors || {})[oid];
        if (wantColor) setColorOn(h, wantColor);
        else clearColorOn(h);
      });

      // 7) زوايا الميل
      Object.keys(state.rotations).forEach(function (rid) {
        if (!((c.rotations || {})[rid] !== undefined)) {
          var stale = byUid(rid);
          if (stale) clearRotation(stale);
        }
      });
      state.rotations = c.rotations || {};
      Object.keys(state.rotations).forEach(function (rid) {
        var el = byUid(rid);
        if (el) applyRotation(el, state.rotations[rid]);
      });

      // 7b) معاملات التكبير
      Object.keys(state.scales).forEach(function (sid) {
        if ((c.scales || {})[sid] === undefined) {
          var stale = byUid(sid);
          if (stale) clearScale(stale);
        }
      });
      state.scales = c.scales || {};
      Object.keys(state.scales).forEach(function (sid) {
        var el = byUid(sid);
        if (el) applyScale(el, state.scales[sid]);
      });
      // المحاذاة (رجوع للخلف)
      Object.keys(state.aligns).forEach(function (aid) {
        if (!((c.aligns || {})[aid])) {
          var stale = byUid(aid);
          if (stale) { var sh = shared(); if (sh && sh.clearAlign) sh.clearAlign(stale); }
        }
      });
      state.aligns = c.aligns || {};
      Object.keys(state.aligns).forEach(function (aid) {
        var el = byUid(aid);
        if (el) applyAlign(el, state.aligns[aid]);
      });

      // 8) اليوم المعلّم في نتيجة الشهر
      if (c.calDay) {
        var wanted = document.querySelector('.cal-day[data-cal-day="' + c.calDay + '"]');
        if (wanted) {
          document.querySelectorAll('.cal-day.today').forEach(function (x) {
            x.classList.remove('today');
          });
          wanted.classList.add('today');
        }
      }

      // 8ب) لغة نتيجة الشهر ('' = عربي زي القالب)
      state.calLang = c.calLang || '';
      if (window.__wda && window.__wda.setCalLang) window.__wda.setCalLang(state.calLang);
      hideCalPicker();

      // 9) النصوص المضافة (إضافة أو حذف بيترجعوا من هنا)
      if (typeof window.__wdaApplyAdded === 'function') {
        window.__wdaApplyAdded(c.added || []);
        document.querySelectorAll('[data-wda-added]').forEach(function (el) {
          el.style.pointerEvents = 'auto';
        });
      }

      select(null);
      rescan();
    }

    // معاينة لحظية لمقاس الخط وإنت بتحرّك السلايدر
    if (msg.type === 'set-size' && p.id) {
      var sHost = byUid(p.id);
      if (sHost) {
        if (p.size) setSizeOn(sHost, p.size);
        // فاضي = رجّعه لمقاس التصميم الأصلي
        else clearSizeOn(sHost);
        // النص المضاف: نزامن مقاسه جوّه الـ item فورًا عشان إعادة البناء
        // ماترجّعوش لمقاسه القديم
        if (p.size && sHost.getAttribute('data-wda-added') && window.__wdaSetAdded) {
          window.__wdaSetAdded(p.id, { size: p.size });
        }
        if (state.selected === sHost) showTools(sHost, state.writing ? 'writing' : 'idle');
      }
    }

    // معاينة لحظية لزاوية الميل وإنت بتحرّك السلايدر
    if (msg.type === 'set-rotation' && p.id) {
      var rHost = byUid(p.id);
      if (rHost) {
        if (p.deg === null || p.deg === undefined || p.deg === '') {
          delete state.rotations[p.id];
          clearRotation(rHost);   // رجّعه لميل التصميم الأصلي
        } else {
          state.rotations[p.id] = Number(p.deg);
          applyRotation(rHost, Number(p.deg));
        }
        if (state.selected === rHost) showTools(rHost, state.writing ? 'writing' : 'idle');
      }
    }

    // معامل التكبير (بيتبعت من زرار "رجّع المقاس" في الشريط الجانبي)
    if (msg.type === 'set-scale' && p.id) {
      var scHost = byUid(p.id);
      if (scHost) {
        if (p.scale === null || p.scale === undefined || p.scale === '' || Number(p.scale) === 1) {
          delete state.scales[p.id];
          clearScale(scHost);   // رجّعه لمقاس الصورة الأصلي
        } else {
          state.scales[p.id] = Number(p.scale);
          applyScale(scHost, Number(p.scale));
        }
        if (state.selected === scHost) {
          showTools(scHost, state.writing ? 'writing' : 'idle');
          if (isResizable(scHost)) showHandles(scHost);
        }
      }
    }

    if (msg.type === 'reset-offsets') {
      Object.keys(state.offsets).forEach(function (oid) {
        var el = byUid(oid);
        if (el) clearOffset(el);
      });
      state.offsets = {};
      send('offsets', { offsets: {} });
    }
  });

  // ===== نتيجة الشهر: الضغط على الرقم بيعلّمه =====
  // العلامة بتتنقل فورًا في الدعوة، والشريط بيحفظها. الضغطة العادية
  // بتفضل شغالة كمان (العنصر بيتحدد زي أي عنصر تاني) — الاتنين مع بعض.
  document.addEventListener('click', function (e) {
    if (!state.editingOn || !e.isTrusted) return;
    var cell = e.target.closest && e.target.closest('.cal-day[data-cal-day]');
    if (!cell) return;
    var day = Number(cell.getAttribute('data-cal-day'));
    if (!day) return;
    document.querySelectorAll('.cal-day.today').forEach(function (c) {
      c.classList.remove('today');
    });
    cell.classList.add('today');
    send('cal-day', { day: day });
  }, true);

  // ===== نتيجة الشهر: لغتها (AR / EN) =====
  // ضغطة على أي مكان فاضي في كارت النتيجة (مش على رقم يوم) بتطلّع
  // زرارين صغيرين جنب الضغطة: ع / EN. الاختيار بيتطبّق فورًا (نفس دالة
  // الدعوة المنشورة window.__wda.setCalLang) والشريط بيحفظه.
  var calPicker = null;
  var calPickerAt = 0;
  function hideCalPicker() {
    if (calPicker) { calPicker.remove(); calPicker = null; }
  }
  function showCalPicker(x, y) {
    hideCalPicker();
    var cur = state.calLang || 'ar';
    var box = document.createElement('div');
    // كلاس لوحده (مش wda-tools — ده مخفي ومبيتضغطش لحد ما الشريط يتفعّل)،
    // وسكريبت التحديد بيتجاهل أي ضغطة جوّاه
    box.className = 'wda-cal-picker';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'لغة النتيجة');
    // absolute + إزاحة السكرول — نفس طريقة الشريط العائم بالظبط. fixed
    // كان بيترسم في مكان غير اللي بيبان فيه في بعض القوالب (Royal Maroon)
    box.style.cssText = 'position:absolute;z-index:2147483647;display:flex;gap:6px;padding:6px;'
      + 'background:#08130f;border:1px solid rgba(230,198,132,.45);border-radius:999px;'
      + 'box-shadow:0 10px 26px -10px rgba(0,0,0,.6);font-family:system-ui,sans-serif;';
    [['ar', 'ع', 'عربي'], ['en', 'EN', 'English']].forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-cal-lang', o[0]);
      b.setAttribute('aria-pressed', cur === o[0] ? 'true' : 'false');
      b.title = o[2];
      b.textContent = o[1];
      var on = cur === o[0];
      b.style.cssText = 'min-width:42px;height:34px;padding:0 12px;border-radius:999px;cursor:pointer;'
        + 'font-size:13px;font-weight:800;letter-spacing:.04em;transition:.15s;'
        + (on ? 'background:linear-gradient(90deg,#c9a24a,#e6c684);color:#241608;border:0;'
          : 'background:transparent;color:#e6c684;border:1px solid rgba(230,198,132,.35);');
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        state.calLang = o[0];
        if (window.__wda && window.__wda.setCalLang) window.__wda.setCalLang(o[0]);
        send('cal-lang', { lang: o[0] });
        hideCalPicker();
      });
      box.appendChild(b);
    });
    document.body.appendChild(box);
    // جنب الضغطة، ومن غير ما يطلع برّه الشاشة
    var w = box.offsetWidth || 110;
    var h = box.offsetHeight || 46;
    // clientWidth من غير شريط السكرول — عشان مايلزقش في الحرف
    var vw = document.documentElement.clientWidth || window.innerWidth;
    var left = Math.max(8, Math.min(vw - w - 10, x - w / 2));
    // فوق الضغطة عادةً، بس لو الضغطة قريبة من فوق الشاشة بيطلع تحتها —
    // عشان مايستخبّاش تحت النوتش/شريط الموبايل اللي فوق المعاينة
    var top = y < 140 ? y + 16 : y - h - 12;
    box.style.left = (left + window.scrollX) + 'px';
    box.style.top = (top + window.scrollY) + 'px';
    calPicker = box;
    calPickerAt = Date.now();
  }
  document.addEventListener('click', function (e) {
    if (!state.editingOn || !e.isTrusted) return;
    var t = e.target;
    if (!t.closest) return;
    if (t.closest('.wda-cal-picker')) return;
    var card = t.closest('.calendar-card');
    // برّه الكارت، أو على رقم يوم (ده بيعلّم اليوم)، أو على عنصر له تعديل خاص
    if (!card || !card.querySelector('#calGrid') || t.closest('.cal-day[data-cal-day]')
      || (t.closest('[data-elem-id]') && card.contains(t.closest('[data-elem-id]')))) {
      hideCalPicker();
      return;
    }
    showCalPicker(e.clientX, e.clientY);
  }, true);
  // بيتقفل لو العميل سحب الصفحة — بس مش من الهزّة الصغيرة اللي بتيجي مع
  // اللمسة نفسها على الموبايل (غير كده يختفي من تحت صباعه)
  window.addEventListener('scroll', function () {
    if (calPicker && Date.now() - calPickerAt > 500) hideCalPicker();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideCalPicker(); });

  // ===== التبليغ إن السكريبت جاهز =====
  // مانستناش حدث load: تصاميم Tilda بتفضل بتحمّل موارد خارجية (خطوط،
  // صور من الـ CDN) وممكن واحد منها يعلّق، فالحدث ميحصلش خالص والمحرر
  // يفضل ميت. بنبلّغ فورًا ونعيد التبليغ لحد ما الأم ترد بـ init.
  var announced = false;
  window.addEventListener('message', function (e) {
    var m = e.data || {};
    if (m.source === 'mithaq-shell' && m.type === 'init') announced = true;
  });

  var tries = 0;
  var announceTimer = setInterval(function () {
    if (announced || ++tries > 40) return clearInterval(announceTimer);
    send('loaded', {});
    return undefined;
  }, 500);
  send('loaded', {});
})();
