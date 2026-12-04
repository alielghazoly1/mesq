// models/User.js
// حساب مستخدم مسجل — التسجيل بإيميل + باسورد، أو بجوجل (googleId). الباسورد
// بيتخزن كـ hash بس (bcrypt)، مفيش نص صريح أبدًا (routes/auth.js). حساب جوجل
// ممكن يبقى من غير باسورد (passwordHash فاضي) — الدخول بالباسورد بيترفض له.
const mongoose = require('mongoose');

// مكان العميل (من الـ IP) ونوع جهازه — نفس الشكل في الحساب وفي الزيارات
function geoSchema() {
  return new mongoose.Schema({
    country: { type: String, default: '', maxlength: 2 },
    region: { type: String, default: '', maxlength: 60 },
    at: { type: Date, default: Date.now },
  }, { _id: false });
}
function deviceSchema() {
  return new mongoose.Schema({
    type: { type: String, default: '', maxlength: 10 },
    brand: { type: String, default: '', maxlength: 40 },
    model: { type: String, default: '', maxlength: 60 },
    os: { type: String, default: '', maxlength: 30 },
    osVersion: { type: String, default: '', maxlength: 15 },
    browser: { type: String, default: '', maxlength: 40 },
    browserVersion: { type: String, default: '', maxlength: 10 },
    at: { type: Date, default: Date.now },
  }, { _id: false });
}

const userSchema = new mongoose.Schema({
  email: {
    type: String, required: true, unique: true, index: true,
    lowercase: true, trim: true, maxlength: 200,
  },
  passwordHash: { type: String, default: '' },
  // رقم حساب جوجل الثابت (sub) — بيتحط أول مرة يدخل بجوجل (جديد أو حساب
  // قديم بنفس الإيميل). sparse: الحسابات اللي مدخلتش بجوجل مالهاش الحقل.
  googleId: { type: String, index: { unique: true, sparse: true } },
  name: { type: String, required: true, maxlength: 80 },
  // كود الدولة (ISO 3166-1 alpha-2, زي "EG"، "SA") — من 2026-12-04 بيتعرف لوحده من الـ IP (utils/geo.js)
  // والعميل يقدر يغيّره؛ قبل كده كان بيختاره بنفسه — مبعوت من الفرونت إند
  // (client/src/components/form/CountrySelect.jsx، مكتبة world-countries)
  country: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },

  // رقم الموبايل (واتساب) — إجباري في التسجيل من 2026-11-15، ومتخزّن بشكل دولي موحّد
  // E.164 (+201012345678) بعد ما utils/phone.js يتأكد إنه موبايل صحيح في دولته.
  // حسابات قديمة: ممكن تكون فاضية (كان اختياري) أو بشكل قديم لو الرقم مش صحيح (utils/phoneMigration.js).
  phone: { type: String, default: '', maxlength: 30 },
  // الرقم زي ما كان متخزّن قبل التوحيد (للرجوع لو احتجنا) — بيتملي بس لما الرقم القديم اتغيّر شكله
  phoneRaw: { type: String, default: '', maxlength: 40 },

  // ===== نظام التسويق بالعمولة (UGC / أفلييت) =====
  // حساب UGC = مسوّق بياخد نسبة على كل عميل بيجي من لينك إحالته. الأدمن هو
  // اللي بيفعّله ويحدّد نسبته. الحسابات العادية كل الحقول دي فاضية/false.
  isUgc: { type: Boolean, default: false },
  // كود الإحالة الفريد — بيتولّد أول ما الأدمن يعمل الحساب UGC. لينكه /r/<code>
  referralCode: { type: String, index: { unique: true, sparse: true } },
  // نسبة عمولته (٪) — الأدمن بيحددها لكل UGC لوحده
  commissionRate: { type: Number, default: 0, min: 0, max: 100 },
  // رقم فودافون كاش اللي بيسحب عليه (بيدخله هو من لوحته)
  payoutPhone: { type: String, default: '', maxlength: 30 },
  // قفل لحظي على طلب السحب: طلبين في نفس اللحظة مايقدروش يسحبوا نفس الرصيد مرتين
  withdrawLockUntil: { type: Date, default: null },
  // عدد مرات فتح لينك إحالته (زيارات)
  referralClicks: { type: Number, default: 0 },
  // للحسابات العادية: كود الـ UGC اللي جابهم لو سجّلوا من لينك إحالة. بيتحط
  // مرة واحدة وقت التسجيل ومبيتغيّرش. الحسابات القديمة = null (مش تابعة لحد).
  referredBy: { type: String, default: null, index: true },

  // ===== لينكات الإعلانات =====
  // كود الإعلان اللي العميل دخل منه قبل ما يسجّل (آخر إعلان فتحه خلال 30 يوم).
  // بيتحط مرة واحدة وقت التسجيل. الحسابات القديمة = null.
  campaign: { type: String, default: null, index: true },
  campaignAt: { type: Date, default: null },

  // الاشتراك — بيتفعّل يدويًا من لوحة التحكم بعد ما العميل يدفع
  // (packages/registry.js فيه تعريف الباقات ومميزاتها)
  subscription: {
    packageId: { type: String, default: null },      // basic | plus | pro
    invitationsLeft: { type: Number, default: 0 },   // رصيد الدعوات المميزة المتبقي
    activatedAt: { type: Date, default: null },
    // 'active' = شغالة، 'suspended' = موقوفة من لوحة التحكم (الرصيد بيفضل
    // زي ما هو، بس كل مميزات الباقة بتتقفل لحد ما تشغّلها تاني).
    // الافتراضي 'active' عشان كل الاشتراكات القديمة (اللي مفيهاش الحقل ده)
    // تفضل شغالة زي ما هي بالظبط.
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    suspendedAt: { type: Date, default: null },
    // سبب الإيقاف/ملاحظة إدارية — بتظهر للأدمن بس، مش للعميل
    adminNote: { type: String, default: '', maxlength: 500 },
    // آخر يوم للتعديل (المحرر) بعد تفعيل الباقة — packages/registry.js:
    // EDIT_WINDOW_DAYS. الدعوة نفسها بتفضل شغالة مدى الحياة، اللي بيتقفل
    // هو التعديل بس. null = تعديل مفتوح من غير حد: ده وضع كل الاشتراكات
    // اللي اتفعّلت قبل القاعدة دي، وأي حساب الأدمن فتحله التعديل بلا حدود.
    editUntil: { type: Date, default: null },
    // (2026-11-27) الأدمن لغى الباقة: من غير باقة + الحقل ده = مفيش تعديل ولا دعوات جديدة خالص (زي العميل
    // المجاني) — utils/editWindow.js. أي تفعيل باقة جديدة بيحط packageId فبيرجّع كل حاجة. null = الوضع القديم.
    cancelledAt: { type: Date, default: null },
  },

  // حظر الحساب كله: مش بس الباقة — الجلسات بتتلغي ومبيقدرش يدخل تاني
  isBlocked: { type: Boolean, default: false },
  blockedAt: { type: Date, default: null },

  // آخر مرة كان فاتح الموقع (routes/presence.js — بيتكتب كل دقيقتين على الأكتر).
  // null = من قبل الميزة دي أو لسه مفتحش من ساعتها
  lastSeenAt: { type: Date, default: null },

  // كام مرة فتح الموقع (زيارة = رجع بعد 15 دقيقة من غير نشاط) وأول زيارة
  // اتحسبت. العدّ بدأ من يوم الميزة دي — الحسابات القديمة بتبدأ من صفر.
  visitCount: { type: Number, default: 0 },
  firstVisitAt: { type: Date, default: null },

  // العميل منين وداخل بإيه (utils/geo.js + utils/deviceInfo.js — من 2026-12-04). signup* وقت التسجيل
  // (مرة واحدة)، last* آخر دخول/زيارة. المكان من الـ IP: الدولة دقيقة، المحافظة تقريبية — للعرض بس.
  // country هنا = اللي الـ IP قاله، وممكن يختلف عن country فوق (اللي العميل أكّده/غيّره — هو اللي بيحدد السعر).
  signupGeo: { type: geoSchema(), default: undefined },
  lastGeo: { type: geoSchema(), default: undefined },
  signupDevice: { type: deviceSchema(), default: undefined },
  lastDevice: { type: deviceSchema(), default: undefined },

  createdAt: { type: Date, default: Date.now },
});

// لوحة التحكم بترتّب العملاء بالأحدث وبتفلتر على حالة الاشتراك
userSchema.index({ createdAt: -1 });
// فلتر "الأكثر زيارة" في لوحة التحكم
userSchema.index({ visitCount: -1 });
// "مين فتح الموقع النهارده" بيتسأل كل كام ثانية من اللوحة — كان بيلفّ على كل العملاء
userSchema.index({ lastSeenAt: -1 });
userSchema.index({ 'subscription.packageId': 1 });

// رقم التليفون فريد — بس لما يكون مكتوب فعلًا. partialFilterExpression
// بـ { $gt: '' } بتغطي أي نص مش فاضي، فالعملاء اللي سايبين التليفون فاضي
// ('') مش بيتعارضوا مع بعض (التليفون اختياري)، وفي نفس الوقت مينفعش
// رقمين حقيقيين يتكرروا. الاسم صريح عشان يتطابق مع utils/ensureIndexes.js
// (اللي بيشيل أي فهرس phone قديم مش جزئي على قواعد الإنتاج).
userSchema.index(
  { phone: 1 },
  { unique: true, name: 'phone_unique_nonempty', partialFilterExpression: { phone: { $gt: '' } } }
);

module.exports = mongoose.model('User', userSchema);
