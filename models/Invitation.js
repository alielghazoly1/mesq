// models/Invitation.js
const mongoose = require('mongoose');

const invitationSchema = new mongoose.Schema({
  shortId: { type: String, required: true, unique: true, index: true },

  // اسم اختياري بيحطه صاحب الدعوة عشان يميّز دعواته عن بعض في لوحته
  // (مثلاً "فرح أختي"). مالوش أي تأثير على شكل الدعوة اللي الضيف بيشوفها.
  // الدعوات القديمة مالهاش الحقل ده (فارغ) — بتظهر في اللوحة بأسماء العروسين
  // زي ما كانت بالظبط.
  name: { type: String, default: '', maxlength: 80 },

  // توكن سري وصعب تخمينه لصفحة الإحصائيات المشاركة (/s/:token). بيتولّد
  // للدعوات الجديدة وقت الإنشاء، وللدعوات القديمة أول ما صاحبها يطلب رابط
  // الإحصائيات من لوحته. مفيش default عن قصد: من غير قيمة الحقل بيفضل
  // **غير موجود** خالص في المستند، فالفهرس الـ sparse بيتخطّاه — وكده
  // الدعوات القديمة (والمسودات) اللي ملهاش توكن ما بتتعارضش مع بعض.
  statsToken: { type: String, index: { unique: true, sparse: true } },

  // رابط سري لصفحة ألبوم صور الضيوف (/a/:token) — صاحب الدعوة بيبعته
  // لأي حد يشوف الصور وينزّلها. بيتولّد أول مرة يطلبه (الدعوات القديمة
  // مالهاش الحقل خالص).
  albumToken: { type: String, index: { unique: true, sparse: true } },
  // رابط سري لصفحة التهاني الصوتية (/v/:token) — صاحب الدعوة بيبعته لأي حد
  // يسمع التهاني وينزّلها. بيتولّد أول مرة يطلبه.
  voicesToken: { type: String, index: { unique: true, sparse: true } },

  // لو الحقل ده مش موجود (null/undefined) بيبقى معناه: دعوة قديمة اتعملت
  // قبل نظام القوالب، وبالتالي بتتعرض بالتصميم الأصلي بالظبط من غير أي تغيير.
  templateId: { type: String, default: null },
  language: { type: String, enum: ['ar', 'en', 'fr'], default: null },
  occasionType: { type: String, enum: ['wedding', 'engagement', 'birthday'], default: null },

  // أقسام اختارها صاحب الدعوة إنه يشيلها (زي: 'countdown', 'timeline', 'dressCode', 'rsvp', 'map')
  hiddenSections: { type: [String], default: [] },

  // جدول أوقات الحفلة (استقبال/عقد قران/عشاء/حفلة) — كل مرحلة بساعتها بس (مفيش دقايق)
  timeline: {
    type: [{ key: String, hour: Number }],
    default: [],
  },

  // كود الجهاز اللي أنشأ الدعوة (نفس الكوكي المستخدم في الليميتر) — بيسمحلنا
  // نحسب عدد المستخدمين الفريدين اللي استخدموا الموقع فعليًا وعملوا دعوة،
  // وكمان نحسب رصيد الدعوات المجانية اليومي (middleware/freeQuota.js).
  creatorDeviceId: { type: String, default: null },
  // بصمة الـIP مش الـIP نفسه — sha256 بمفتاح السيرفر. الغرض منها حاجة
  // واحدة: إن مسح الكوكيز مايديش رصيد مجاني جديد على طول. عمرنا ما
  // بنخزّن عنوان حقيقي، والبصمة مالهاش أي استخدام تاني.
  creatorIpHash: { type: String, default: null },

  // صاحب الدعوة لو كان مسجّل دخول وقت إنشائها — ده اللي بيسمح له يفتح
  // المحرر بعدين. الدعوات المجانية (من غير حساب) بتفضل ownerId = null.
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  // الدعوة دي استهلكت رصيد من باقة؟ يعني صاحبها يقدر يعدّل فيها بالمحرر
  isPremium: { type: Boolean, default: false },

  // 'draft' = العميل المشترك فتح القالب في المحرر لكن لسه منشرش. المسودة
  // مبتخصمش من رصيد باقته والضيوف مش شايفينها — الخصم والنشر بيحصلوا مع
  // بعض لما يضغط "انشر الدعوة".
  // الافتراضي 'published' عن قصد: كل الدعوات القديمة (اللي مفيهاش الحقل ده
  // أصلًا) لازم تفضل ظاهرة للضيوف زي ما هي بالظبط.
  status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
  publishedAt: { type: Date, default: null },

  // شكل فتحة الدعوة. الافتراضي '' (فارغ) عن قصد: كل الدعوات القديمة (اللي
  // مفيهاش الحقل ده أصلًا، والمشاركة فعلًا) لازم تفضل بغلافها الأصلي بالظبط
  // من غير أي تغيير. 'envelope' = غلاف المظروف بالفيديو، بيتحط للدعوات
  // الجديدة اللي بتتعمل من قالب Royal Maroon بعد إضافة الميزة دي بس.
  coverStyle: { type: String, default: '' },

  // نسخة طريقة القياس في القالب. 0 (الافتراضي) = زي ما كانت بالظبط — كل الدعوات القديمة.
  // 2 = "وحدات التصميم" في Lily Garden (2026-11-30): التحريك ومقاس الخط والنص المضاف بيكبروا
  // ويصغروا مع التصميم على أي شاشة (views/lily-garden.html + utils/customizations.js).
  // بيتحط للدعوات الجديدة، وللقديمة اللي لسه مفيهاش أي تحريك/مقاس/نص مضاف (routes/editor.js).
  layoutVersion: { type: Number, default: 0 },

  // إضافات للضيوف على دعوة معيّنة بالذات (مش جزء من القالب): تهنئة صوتية
  // ورفع صور. القوالب اللي فيها الميزتين أصلًا (Velvet Voice / Lily Garden)
  // مش محتاجة الحقل ده. الدعوات اللي مالهاش الحقل = زي ما هي بالظبط.
  // الواجهة بتتحقن وقت العرض (utils/guestExtras.js).
  guestExtras: {
    voice: { type: Boolean, default: undefined },
    photos: { type: Boolean, default: undefined },
  },

  // تخصيصات المحرر — بتتحقن وقت العرض كـ CSS/JS فوق التصميم
  // (utils/customizations.js). ملفات views/*.html مبتتغيّرش أبدًا.
  customizations: {
    fontFamily: { type: String, default: '' },        // اسم خط من Google Fonts
    audioUrl: { type: String, default: '' },          // موسيقى بديلة (Cloudinary)
    // قص الأغنية بالثواني: بتبدأ من audioStart وترجع لها عند audioEnd.
    // بنخزّن الحدود بس ومبنعملش إعادة ترميز للملف — أسرع، وبيسمح
    // للعميل يعدّل القص براحته من غير ما يرفع تاني.
    audioStart: { type: Number, default: 0 },
    audioEnd: { type: Number, default: 0 },           // 0 = لحد آخر الأغنية
    // { "data-elem-id": { dx, dy } } — إزاحة كل عنصر اتحرك بالسحب
    offsets: { type: mongoose.Schema.Types.Mixed, default: {} },
    // { "data-elem-id": "https://res.cloudinary.com/..." } — صور مستبدلة
    images: { type: mongoose.Schema.Types.Mixed, default: {} },
    // { "data-elem-id": "النص الجديد" } — نصوص العميل عدّلها بالضغط عليها
    // في المحرر. بيتحطّوا كـ textContent وقت العرض، مش innerHTML أبدًا.
    // ملحوظة: لو النص اللي اتعدّل كان أصلًا اسم عروسة/عريس/قاعة، السيرفر
    // بيعدّل الحقل نفسه بدل ما يخزّنه هنا — عشان الاسم يتغيّر في كل
    // مكان في الدعوة مرة واحدة (routes/editor.js).
    texts: { type: mongoose.Schema.Types.Mixed, default: {} },
    // { "data-elem-id": 24 } — مقاس الخط بالبكسل لكل جملة على حدة
    sizes: { type: mongoose.Schema.Types.Mixed, default: {} },
    // { "data-elem-id": "#c9a24a" } — ألوان (مربعات الزي المقترح مثلاً)
    colors: { type: mongoose.Schema.Types.Mixed, default: {} },
    // { "data-elem-id": -8 } — زاوية ميل العنصر بالدرجات (صورة
    // البولارويد في Royal Maroon مثلاً). بتتطبّق بخاصية rotate
    // المستقلة عشان متتخانقش مع إزاحة السحب (transform).
    rotations: { type: mongoose.Schema.Types.Mixed, default: {} },
    // { "data-elem-id": 1.4 } — معامل تكبير/تصغير العنصر (الصور بالذات).
    // بيتطبّق بخاصية scale المستقلة عشان يتعايش مع الإزاحة (transform)
    // والميل (rotate) من غير ما يمسح أي واحد فيهم. 1 = المقاس الأصلي.
    scales: { type: mongoose.Schema.Types.Mixed, default: {} },
    // { "data-elem-id": "center" } — محاذاة النص (شمال/توسيط/يمين) جوه
    // مساحة العنصر. تنسيق العميل، مش ميزة باقة.
    aligns: { type: mongoose.Schema.Types.Mixed, default: {} },
    // { "data-elem-id": "Amiri" } — خط لجملة معيّنة بس (اسم العريس والعروسة
    // مثلًا)، فوق خط الدعوة العام. من نفس قايمة الخطوط المسموحة.
    elemFonts: { type: mongoose.Schema.Types.Mixed, default: {} },
    // اليوم المعلّم في نتيجة الشهر. 0 = يوم الفرح زي ما هو.
    calDay: { type: Number, default: 0 },
    // لغة نتيجة الشهر (اسم الشهر وأيام الأسبوع): '' = زي القالب بالظبط
    // (الدعوات القديمة كلها كده ومبتتغيّرش)، 'ar' أو 'en' = اختيار العميل.
    calLang: { type: String, default: '' },
    // نصوص العميل ضافها بنفسه فوق التصميم.
    // كل واحد بياخد data-elem-id زي أي عنصر أصلي، فالسحب والمقاس واللون
    // والحذف والرجوع للخلف بيشتغلوا عليه من غير أي كود خاص.
    // [{ id, text, xPct, y, size, color, align }]
    added: { type: [mongoose.Schema.Types.Mixed], default: [] },

    // عناصر العميل اختار يخفيها
    hidden: { type: [String], default: [] },

    // تعديلات نصوص فورم تأكيد الحضور (عنوان/مقدمة/عناوين الحقول/نعم/لا).
    // { intro, button, deadline, nameLabel, comeLabel, yesLabel, noLabel,
    //   foodLabel } — المدخلات نفسها بتفضل موصّلة بالباك زي ما هي.
    rsvp: { type: mongoose.Schema.Types.Mixed, default: {} },

    // ألوان الزي المقترح (لوحة الألوان في Sage Garden): ['#7c8a6a', ...] —
    // 8 بحد أقصى. مش موجودة = ألوان القالب الأصلية. بتتغيّر من الباقة
    // المتقدمة والاحترافية بس (routes/editor.js).
    palette: { type: [String], default: undefined },

    // كارت المشاركة — اللي بيظهر لما اللينك يتبعت على واتساب أو فيسبوك.
    // لو فاضي، بيتبني تلقائيًا من أسماء العروسين والتاريخ والمكان
    // (utils/shareTags.js). الصورة لازم تعدي نفس فحص الروابط المسموحة.
    share: {
      title: { type: String, default: '', maxlength: 120 },
      description: { type: String, default: '', maxlength: 300 },
      image: { type: String, default: '', maxlength: 500 },
    },
  },

  brideName: { type: String, required: true, maxlength: 80 },
  groomName: { type: String, required: true, maxlength: 80 },
  brideNameAr: { type: String, required: true, maxlength: 80 },
  groomNameAr: { type: String, required: true, maxlength: 80 },

  venueName: { type: String, required: true, maxlength: 120 },
  venueCity: { type: String, required: true, maxlength: 120 },
  // ملحوظة: القيمة دي بتتقطع لـ 300 حرف في routes/invitations.js قبل ما توصل
  // هنا، فالحد الأقصى هنا لازم يفضل أكبر منه دايمًا (مش نفس الرقم بالظبط)،
  // غير كده أي لينك خرائط جوجل طويل (حاجة عادية جدًا) هيفشل الحفظ بالكامل.
  venueMapQuery: { type: String, maxlength: 500 },
  // رابط التضمين النهائي (iframe) ورابط "افتح في خرائط جوجل" — بيتحسبوا مرة
  // واحدة وقت إنشاء الدعوة (utils/mapsLink.js)، مش في كل زيارة، عشان الأداء.
  venueMapEmbedSrc: { type: String, default: '', maxlength: 2000 },
  venueMapDirectLink: { type: String, default: '', maxlength: 2000 },
  // عنوان تفصيلي اختياري (بيستخدمه بعض القوالب زي Viktor & Paula)
  venueAddress: { type: String, maxlength: 200, default: '' },

  // بيانات تواصل اختيارية لأي حد عنده استفسار عن الحفلة (بعض القوالب بتعرضها)
  contactName: { type: String, maxlength: 80, default: '' },
  contactPhone: { type: String, maxlength: 40, default: '' },

  // مصدر الحقيقة الوحيد للتاريخ — الأوقات التفصيلية بقت في timeline لأي دعوة جديدة
  weddingDateTime: { type: Date, required: true },

  viewCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  // updatedAt بيتحدّث تلقائيًا مع كل حفظ (timestamps تحت) — بنستخدمه في
  // لوحة التحكم عشان نعرف آخر مرة العميل عدّل دعوته كانت إمتى.
}, {
  // بنسيب createdAt اليدوي زي ما هو، ونخلي Mongoose يدير updatedAt بس
  timestamps: { createdAt: false, updatedAt: true },
});

invitationSchema.index({ updatedAt: -1 });

// فهارس عادية على الحقول اللي البحث في لوحة التحكم بيعتمد عليها، عشان
// الاستعلام يفضل سريع حتى مع آلاف الدعوات. البحث نفسه بيتم بـ regex جزئي
// (مش $text) عشان ندعم "جزء من الاسم" مش كلمة كاملة بس.
invitationSchema.index({ brideName: 1 });
invitationSchema.index({ groomName: 1 });
invitationSchema.index({ brideNameAr: 1 });
invitationSchema.index({ groomNameAr: 1 });
invitationSchema.index({ venueName: 1 });
invitationSchema.index({ createdAt: -1 });
// "دعوات اتنشرت النهارده" بيتسأل كل كام ثانية من اللوحة — كان بيلفّ على كل الدعوات المنشورة
invitationSchema.index({ publishedAt: -1 });
// distinct('creatorDeviceId', ...) بيتنادى في كل مرة الكاش بتاع الإحصائيات
// العامة بينتهي، وكمان من غير أي كاش في لوحة التحكم — من غير فهرس، ده
// بيبقى full collection scan مع تزايد عدد الدعوات (وده فعلاً بيهم مع
// آلاف/عشرات آلاف المستخدمين).
invitationSchema.index({ creatorDeviceId: 1 });
// فحص الرصيد المجاني بيتنادى مع كل محاولة إنشاء: "كام دعوة مجانية من
// الجهاز ده / الشبكة دي النهارده؟". من غير الفهارس المركّبة دي كل
// محاولة كانت هتمسح الكوليكشن كله.
invitationSchema.index({ creatorDeviceId: 1, createdAt: -1 });
invitationSchema.index({ creatorIpHash: 1, createdAt: -1 });

// قفل نهائي للدعوات المجانية: أي دعوة **جديدة** لازم تكون مدفوعة (من رصيد
// باقة) وليها صاحب حساب. ده آخر خط دفاع تحت كل المسارات — حتى لو أي كود
// اتغيّر بعدين بالغلط، مونجو مش هيحفظ دعوة مجانية جديدة أبدًا.
// الدعوات القديمة المجانية مش متأثرة: الشرط على الجديد بس (isNew)،
// فعرضها وتعديلها شغالين زي ما هم.
invitationSchema.pre('validate', function blockFreeInvitations(next) {
  if (this.isNew && (!this.isPremium || !this.ownerId)) {
    const err = new Error('إنشاء الدعوات بباقة بس — مفيش دعوات مجانية.');
    err.status = 403;
    err.code = 'SUBSCRIPTION_REQUIRED';
    return next(err);
  }
  return next();
});

module.exports = mongoose.model('Invitation', invitationSchema);
