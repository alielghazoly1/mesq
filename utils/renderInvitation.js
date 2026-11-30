// utils/renderInvitation.js
// الدالة دي بتبني صفحة الدعوة الكاملة (HTML) من بيانات خام، من غير ما تحتاج
// حفظ في قاعدة البيانات. مستخدمة في مكانين:
//   1) POST /api/preview   — معاينة حية وهي بتتكتب في الفورم (بدون حفظ)
//   2) GET  /i/:shortId     — العرض النهائي بعد ما الدعوة اتحفظت فعلاً
// كده الاتنين شغالين بنفس المنطق بالظبط، ومفيش احتمال يحصل فرق بينهم بمرور الوقت.

const fs = require('fs');
const path = require('path');

const { buildDisplayFields, formatHour, getMonthName } = require('./dateFormatter');
const { cairoWallToDate } = require('./cairoTime');
const { getStrings } = require('../i18n/strings');
const { buildMainParagraph } = require('../i18n/invitationText');
const { getTemplate, getDefaultTemplate } = require('../templates/registry');
const { safeJsonForScript } = require('./sanitize');
const { injectTemplateFixes, injectBeforeBodyEnd } = require('./templateFixes');
const { buildCustomizationTags, isAllowedMediaUrl, isSafeElemId } = require('./customizations');
const { buildShareTags, injectShareTags } = require('./shareTags');
const { makeOneVideo } = require('../custom-invitations/_oneVideo');
const { asset } = require('../custom-invitations/_asset');

// (المالك 2026-11-23) قالب Mother of Pearl: فيديو فتح واحد (الختم + الفيونكة في ملف واحد open.mp4) بدل
// فيديوهين — الفيونكة كانت بتعلق في النقلة بين الملفين. نفس الكود الشغال على AxAg1X0 و 5vKDyVK
// (custom-invitations/_oneVideo.js). لو أي حتة من كود القالب اتغيّرت أو الملف مش موجود → الفيديوهين زي ما كانوا.
// 2.55 ميجا في 10.08 ثانية ≈ 253000 بايت في الثانية.
const mopOneVideo = makeOneVideo({ short: 'mother-of-pearl', openSrc: asset('/templates/mother-of-pearl/open.mp4'), bps: 253000, dur: 10.08 });

// بيتحقن بس في وضع التحرير (routes/invitations.js بيتأكد إن اللي فاتح هو
// صاحب الدعوة فعلاً) — الضيوف عمرهم ما يشوفوا الملفات دي.
// بصمة نسخة على لينك سكريبت المحرر.
//
// من غيرها المتصفح بيفضل شغال بنسخة قديمة متخزّنة عنده حتى بعد ما
// نصلّح حاجة — والعميل بيشوف مشكلة اتصلحت خلاص ومش فاهم ليه.
// البصمة بتتحسب مرة واحدة عند تشغيل السيرفر من تاريخ تعديل الملف.
const RUNTIME_VERSION = (() => {
  try {
    const file = path.join(__dirname, '..', 'client', 'dist', 'editor-runtime.js');
    return String(Math.floor(fs.statSync(file).mtimeMs));
  } catch {
    // الملف لسه ما اتبنيش (وقت التطوير) — وقت التشغيل يكفي
    return String(Date.now());
  }
})();

const EDITOR_RUNTIME_TAGS = [
  `<script src="/vendor/interact.min.js?v=${RUNTIME_VERSION}"></script>`,
  `<script src="/editor-runtime.js?v=${RUNTIME_VERSION}"></script>`,
].join('\n');

const VIEWS_DIR = path.join(__dirname, '..', 'views');
const templateFileCache = {};

/**
 * لما عنصر في قالب بيتقسم لعنصرين (زي اسم العريس في Lily Garden اللي بقى جواه
 * الاسم + حرف "و" كعنصر مستقل)، النص المحفوظ على المعرّف القديم بيروح للمعرّف
 * الجديد اللي شايل الكلام — وقت العرض بس، من غير أي تعديل في الداتا.
 * من غيره، النص القديم كان بيتكتب على الغلاف كله ويمسح حرف "و".
 */
function withTextAliases(customizations, template) {
  const aliases = template && template.textAliases;
  const texts = customizations && customizations.texts;
  if (!aliases || !texts) return customizations;
  const moved = { ...texts };
  let changed = false;
  Object.keys(aliases).forEach((from) => {
    const to = aliases[from];
    if (typeof moved[from] === 'string' && moved[to] == null) {
      moved[to] = moved[from];
      delete moved[from];
      changed = true;
    }
  });
  if (!changed) return customizations;
  const base = typeof customizations.toObject === 'function' ? customizations.toObject() : customizations;
  return { ...base, texts: moved };
}

function readTemplateFile(fileName) {
  if (!templateFileCache[fileName]) {
    templateFileCache[fileName] = fs.readFileSync(path.join(VIEWS_DIR, fileName), 'utf8');
  }
  return templateFileCache[fileName];
}

/**
 * @param {object} data - بيانات الدعوة (نفس شكل مستند MongoDB أو مدخلات خام مؤقتة)
 * @returns {string} HTML كامل جاهز للعرض
 */
function renderNewPathHtml(data, options) {
  const template = getTemplate(data.templateId) || getDefaultTemplate();
  const display = buildDisplayFields(data.weddingDateTime);
  const strings = getStrings(data.language, data.occasionType);

  const heroDateDisplay = data.language === 'en' ? display.dateDisplayEn
    : data.language === 'fr' ? display.dateDisplay
    : display.dateArabicDisplay;
  const heroTimeDisplay = data.language === 'en' ? display.timeDisplayEn
    : data.language === 'fr' ? display.timeDisplay
    : display.hourArabicDisplay;

  // مهم جدًا: أسماء العروسين اللي بتظهر في الشاشة الرئيسية (وعنوان التاب)
  // لازم تتبع اللغة المختارة زي أي نص تاني — لو اخترت عربي، تفضل أسماء
  // لاتينية ظاهرة فوق كان أكبر مصدر للّخبطة والكلام المتناقض في اللغة.
  const heroBrideName = data.language === 'ar' ? data.brideNameAr : data.brideName;
  const heroGroomName = data.language === 'ar' ? data.groomNameAr : data.groomName;
  const nameConnector = data.language === 'ar' ? ' و ' : ' &amp; ';

  const mainParagraphHtml = buildMainParagraph({
    language: data.language,
    occasionType: data.occasionType,
    brideName: data.brideName,
    groomName: data.groomName,
    brideNameAr: data.brideNameAr,
    groomNameAr: data.groomNameAr,
    venueName: data.venueName,
    display,
  });

  const timelineStages = (data.timeline || []).map((stage) => ({
    label: strings.timelineStages[stage.key] || stage.key,
    // صيغة مختصرة: خانة الوقت في الجدول عرضها ثابت صغير، والوقت العربي
    // الطويل ("مساءً") كان بيطفح على خط الجدول والنقط
    time: formatHour(stage.hour, data.language, true),
  }));

  // تجاوزات نصوص فورم تأكيد الحضور (العميل عدّلها من المحرر)
  const rsvpOv = (data.customizations && data.customizations.rsvp) || {};

  const config = {
    brideName: heroBrideName,
    groomName: heroGroomName,
    nameConnector,
    heroEyebrow: strings.heroEyebrow,
    heroDateDisplay,
    heroTimeDisplay,
    mainParagraphHtml,
    openingTitle: strings.openingTitle,
    openingBody: strings.openingBody,
    venueName: data.venueName,
    venueCity: data.venueCity,
    venueAddress: data.venueAddress || '',
    // قالب Lace: مكان تجمّع الباص (زرار "View Pick-Up Point") — حقل إضافي اختياري
    pickupPlace: data.pickupPlace || '',
    venueMapQuery: data.venueMapQuery,
    // رابط التضمين النهائي ورابط الفتح المباشر بيتحسبوا مسبقًا (utils/mapsLink.js)
    // من أي مدخل (لينك جوجل مابس كامل، لينك مصغّر، أو نص عادي). الـ fallback هنا
    // للحماية بس لو الدالة دي اتنادت من كود قديم من غير الحقول الجديدة.
    venueMapEmbedSrc: data.venueMapEmbedSrc
      || `https://www.google.com/maps?q=${encodeURIComponent(data.venueMapQuery || `${data.venueName}, ${data.venueCity}`)}&output=embed`,
    venueMapDirectLink: data.venueMapDirectLink
      || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.venueMapQuery || `${data.venueName}, ${data.venueCity}`)}`,
    venueTitle: strings.venueTitle,
    tapToOpen: strings.tapToOpen,
    celebrationBegins: strings.celebrationBegins,
    countdownLabels: strings.countdown,
    countdown: display.countdown,
    timelineTitle: strings.timelineTitle,
    timelineStages,
    dressCodeTitle: strings.dressCodeTitle,
    colorPalette: strings.colorPalette,
    ladiesLabel: strings.ladies,
    gentlemenLabel: strings.gentlemen,
    ladiesDesc: strings.ladiesDesc,
    gentlemenDesc: strings.gentlemenDesc,
    detailsTitle: strings.detailsTitle,
    contactIntro: strings.contactIntro,
    giftNote: strings.giftNote,
    contactName: data.contactName || '',
    contactPhone: data.contactPhone || '',
    // العميل يقدر يعدّل نصوص فورم تأكيد الحضور من المحرر (متخزّنة في
    // customizations.rsvp). لو عدّل حاجة بنستخدمها، وإلا النص الافتراضي.
    // كده الفورم يفضل موصّل بالباك (المدخلات زي ما هي) والعميل بس بيغيّر
    // الكلام اللي فوقها — على كل القوالب من غير استهداف DOM.
    rsvpTitle: rsvpOv.title || strings.rsvpTitle,
    rsvpIntro: rsvpOv.intro || strings.rsvpIntro,
    rsvpButtonText: rsvpOv.button || strings.rsvpButtonText,
    rsvpDeadlineNote: rsvpOv.deadline || strings.rsvpDeadlineNote,
    yourNameLabel: rsvpOv.nameLabel || strings.yourNameLabel,
    willYouComeLabel: rsvpOv.comeLabel || strings.willYouComeLabel,
    yesOption: rsvpOv.yesLabel || strings.yesOption,
    noOption: rsvpOv.noLabel || strings.noOption,
    foodIntoleranceLabel: rsvpOv.foodLabel || strings.foodIntoleranceLabel,
    // زرار الإرسال جوه الفورم (Submit) — العميل يقدر يغيّر كلامه من البانل.
    // قبل كده كان ثابت من ملف اللغة فمكانش بيتغير أبدًا (شكوى العميل).
    submitButtonText: rsvpOv.submit || strings.submitButtonText,
    rsvpSubmittingText: strings.rsvpSubmittingText,
    rsvpSuccessText: strings.rsvpSuccessText,
    rsvpErrorText: strings.rsvpErrorText,
    mapTitle: strings.mapTitle,
    openInMapsText: strings.openInMapsText,
    closingLine: strings.closingLine,
    // حقول خاصة بقالب Dolce Vita (بدون ضرر على القوالب التانية، ببساطة
    // بتفضل جوه الـ config من غير ما أي كود تاني يستخدمها)
    heroTagline: strings.heroTagline,
    dressCodeIntro: strings.dressCodeIntro,
    scratchSectionTitle: strings.scratchSectionTitle,
    scratchInstruction: strings.scratchInstruction,
    scratchDayLabel: strings.scratchDayLabel,
    scratchMonthLabel: strings.scratchMonthLabel,
    scratchYearLabel: strings.scratchYearLabel,
    scratchRevealMessage: strings.scratchRevealMessage,
    scratchDay: String(display.countdown.day),
    scratchMonthName: getMonthName(display.countdown.monthIndex, data.language),
    scratchYear: String(display.countdown.year),
    // حقول بيحتاجها قالب Royal Maroon (والقوالب التانية بتتجاهلها):
    // التاريخ بصيغة قياسية للعد التنازلي وإضافة الحدث للتقويم، واسم
    // الشهر واليوم بلغة الدعوة
    // العدّاد التنازلي والإضافة للتقويم بيعتمدوا على اللحظة دي. العميل
    // بيختار الساعة بتوقيت مصر، بس متخزّنة كساعة حائط بتوقيت السيرفر
    // (الإنتاج UTC) — يعني new Date(y,m,d,h) بتطلع h:00 UTC. لو رجّعناها
    // زي ما هي، العدّاد بينزل عند h:00 UTC = h+2/h+3 في مصر (شكوى العميل
    // "بيزود ٣ ساعات"). فبناخد مكوّنات ساعة الحائط ونحوّلها للحظة UTC
    // الصح بتوقيت مصر (مع التوقيت الصيفي). بيصلّح القديم والجديد سوا من
    // غير أي migration للبيانات المخزّنة.
    weddingDateTimeISO: (() => {
      const d = new Date(data.weddingDateTime);
      if (Number.isNaN(d.getTime())) return '';
      return cairoWallToDate(
        d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()
      ).toISOString();
    })(),
    monthName: getMonthName(display.countdown.monthIndex, data.language),
    weekdayName: data.language === 'ar' ? display.dayNameAr : display.dayNameEn,
    language: data.language,
    // نوع المناسبة وتعديلات فورم الحضور الخام — القوالب اللي ليها كلامها
    // الخاص (Lily Garden) بتعرف منهم: خطوبة ولا فرح، وصاحب الدعوة غيّر
    // أنهي نص بنفسه (يغلب كلام التصميم). القوالب التانية بتتجاهلهم.
    occasionType: data.occasionType || 'wedding',
    // الأسماء اللاتيني دايمًا (أيًا كانت اللغة) — Lily Garden تصميم إنجليزي
    // ثابت فبيعرضها هي حتى في الدعوة العربي
    brideNameLatin: data.brideName || '',
    groomNameLatin: data.groomName || '',
    rsvpOverrides: rsvpOv,
    // ألوان الزي اللي صاحب الدعوة اختارها (Sage Garden) — null = ألوان القالب
    dressPalette: (data.customizations && Array.isArray(data.customizations.palette))
      ? data.customizations.palette.filter((c) => /^#[0-9a-f]{6}$/i.test(String(c))).slice(0, 8)
      : null,
    hiddenSections: data.hiddenSections || [],
    // بيخلي شاشة "اضغط للفتح" تتخطى نفسها تلقائيًا — مستخدم بس في صفحات
    // المعاينة (زي كروت المعرض) اللي محدش هيضغط عليها فعليًا
    // في وضع التحرير بنتخطى شاشة "اضغط للفتح": صاحب الدعوة جاي يعدّل
    // المحتوى، ولو سيبناها هيفضل محبوس على الغلاف (الضغط على عناصره
    // بيتحسب اختيار للتعديل مش فتح).
    autoOpen: !!data.autoOpen || !!(options && options.editMode),
    // لازم في أي دعوة متحفظة فعليًا عشان نعرف نربط ردود الحضور (RSVP)
    // بيها؛ بيفضل null في وضع المعاينة (مفيش دعوة محفوظة أصلاً نربط بيها)
    shortId: data.shortId || null,
    // شكل الفتحة ('' = الأصلي، 'envelope' = غلاف المظروف بالفيديو). الدعوات
    // القديمة مالهاش الحقل ده فبتفضل بالأصلي — طبقة الحقن بتشوف القيمة دي.
    coverStyle: data.coverStyle || '',
    // طريقة القياس في القالب (0 = القديمة — models/Invitation.js)
    layoutVersion: Number(data.layoutVersion) || 0,
  };

  // دعوة كاستم ممكن تكون متثبّتة على نسخة متجمّدة من ملف القالب (templateFile في custom-invitations/) —
  // عشان تعديلات القالب العام بعد كده ماتغيّرش دعوة العميل ده (J3dUWhh على finca-classic.html)
  const pinnedFile = options && typeof options.templateFile === 'string' && /^[a-z0-9-]+\.html$/.test(options.templateFile)
    && fs.existsSync(path.join(VIEWS_DIR, options.templateFile)) ? options.templateFile : '';
  let html = readTemplateFile(pinnedFile || template.file).replace(
    '__INVITATION_CONFIG_JSON__',
    safeJsonForScript(config)
  );

  // Mother of Pearl بفيديو فتح واحد — بس للدعوات العادية. الدعوات الكاستم على القالب (cPcTTdw بختمها هي على
  // الفيديوهين، AxAg1X0 و 5vKDyVK بفيديوهم الواحد) بتعدّل كود القالب الأصلي بنفسها، فلازم توصلها زي ما هو.
  if (template.id === 'mother-of-pearl' && !(options && options.customInvitation)) {
    html = mopOneVideo(html) || html;
  }

  // غلاف المظروف: بنخفي غلاف التصميم الأبيض **من أول لحظة** عبر CSS في
  // الـ <head> — من غير كده كان بيظهر جزء من الثانية قبل ما سكريبت
  // الغلاف الجديد يركب فوقه (ومضة المربع الأبيض اللي شكا منها العميل).
  // وبنظهر صورة المظروف فورًا كخلفية (body::before) عشان مفيش أي فراغ
  // لحد ما الطبقة التفاعلية (الفيديو/الضغط) تجهز. مش بيتحقن في وضع
  // التحرير (autoOpen) عشان العميل يقدر يعدّل المحتوى عادي.
  if (config.coverStyle === 'envelope' && !config.autoOpen) {
    const bootCss = '<style id="wda-env-boot">'
      + '#coverScreen{display:none!important;}'
      // خلفية ماروني **قبل الفتح بس** (منع ومضة بيضا لحد ما المظروف يبان).
      // بعد الفتح (body.wda-env-open) بنسيب القالب يرجع للون خلفيته الطبيعي
      // (الكريمي) — من غير كده كان اللون الأبيض بيختفي بعد التشغيل.
      + 'body:not(.wda-env-open){background-color:#3a0011!important;}'
      + "body::before{content:'';position:fixed;inset:0;z-index:1500;"
      + "background:#3a0011 url('/royal/envelope-cover.jpg') center center/cover no-repeat;"
      // نفس الصورة WebP (أخف بـ 60%) للمتصفحات اللي بتفهم image-set بالنوع؛
      // القديمة بتتجاهل السطر ده وبتفضل على الـ JPG اللي فوق
      + "background-image:image-set(url('/royal/envelope-cover.webp') type('image/webp'),url('/royal/envelope-cover.jpg') type('image/jpeg'));"
      + 'pointer-events:none;}'
      + 'body.wda-env-open::before{display:none!important;}'
      + '</style>';
    html = html.indexOf('</head>') !== -1
      ? html.replace('</head>', bootCss + '</head>')
      : bootCss + html;
  }

  html = injectTemplateFixes(html);

  // كارت المشاركة (واتساب/فيسبوك). لازم يتحقن حتى لو العميل مغيّرش
  // حاجة: ملفات التصاميم جواها وسوم Tilda الأصلية، فمن غير ده كل
  // دعوة بتظهر باسم التصميم وصورة شعار مالهاش علاقة بالعروسين.
  html = injectShareTags(html, buildShareTags(
    data,
    (options && options.pageUrl) || '',
    (options && options.shareFallbackImage) || (template && template.preview) || '',
    (options && options.shareImageSize) || null
  ));

  // تخصيصات العميل (خط/صور/موسيقى/إزاحات) بتتحقن كطبقة فوق التصميم
  html = injectBeforeBodyEnd(html, buildCustomizationTags(withTextAliases(data.customizations, template), options));
  if (options && options.editMode) {
    html = injectBeforeBodyEnd(html, EDITOR_RUNTIME_TAGS);
  }
  return usesCloudinaryMedia(data.customizations) ? withCloudinaryPreconnect(html) : html;
}

// صور/أغنية العميل على Cloudinary: المتصفح بيعرف إنه هيحتاجهم بس لما يوصل لسكريبت التخصيصات
// في آخر الصفحة — على نت الموبايل فتح الاتصال لوحده (DNS + TCP + TLS) بياخد ثانية تقريبًا.
// السطر ده في أول الـ <head> بيخلي الاتصال يتفتح من أول لحظة. مابيتحطش لو التخصيصات مافيهاش
// صورة/أغنية على Cloudinary أو الصفحة فيها preconnect ليه أصلًا — وغير كده الصفحة زي ما هي بالظبط.
// نفس الحقول ونفس الفلتر اللي utils/customizations.js بيحط بيهم الروابط في الصفحة (صورة كارت المشاركة
// مش منهم: دي لواتساب بس، المتصفح مابيحمّلهاش).
const CLOUDINARY_PRECONNECT = '<link rel="preconnect" href="https://res.cloudinary.com">';
const isCloudinaryMedia = (url) => isAllowedMediaUrl(url) && /^https:\/\/res\.cloudinary\.com\//.test(String(url));
function usesCloudinaryMedia(c) {
  if (!c) return false;
  const images = c.images || {};
  return Object.keys(images).some((id) => isSafeElemId(id) && isCloudinaryMedia(images[id]))
    || isCloudinaryMedia(c.audioUrl)
    || isCloudinaryMedia((c.rsvp || {}).image);
}
function withCloudinaryPreconnect(html) {
  const already = (html.match(/<link\b[^>]*>/gi) || []).some((tag) => /\brel\s*=\s*["']?[^"'>]*\bpreconnect\b/i.test(tag)
    && /\bhref\s*=\s*["']?https:\/\/res\.cloudinary\.com(?:[/"'\s>]|$)/i.test(tag));
  if (already) return html;
  const head = /<head(?=[\s>])[^>]*>/i.exec(html);
  if (!head) return html;
  const at = head.index + head[0].length;
  return html.slice(0, at) + CLOUDINARY_PRECONNECT + html.slice(at);
}

function renderLegacyHtml(invitation, options) {
  const display = buildDisplayFields(invitation.weddingDateTime);
  const config = {
    brideName: invitation.brideName,
    groomName: invitation.groomName,
    brideNameAr: invitation.brideNameAr,
    groomNameAr: invitation.groomNameAr,
    venueName: invitation.venueName,
    venueCity: invitation.venueCity,
    venueMapQuery: invitation.venueMapQuery,
    shortId: invitation.shortId || null,
    ...display,
  };
  const html = readTemplateFile('blossom-oud-legacy.html').replace(
    '__INVITATION_CONFIG_JSON__',
    safeJsonForScript(config)
  );
  // الدعوات القديمة كمان بتاخد كارت مشاركة بأسماء العروسين (وصورة العميل
  // لو حطها) — قبل كده كانت بتطلع بوسوم Tilda الأصلية ("Blossom & Oud" وشعارهم)
  const tags = buildShareTags(
    { ...(invitation.toObject ? invitation.toObject() : invitation), language: invitation.language || 'ar' },
    (options && options.pageUrl) || '',
    ''
  );
  return injectShareTags(injectTemplateFixes(html), tags);
}

module.exports = { renderNewPathHtml, renderLegacyHtml };
