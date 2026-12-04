// routes/editor.js
// حفظ تخصيصات الدعوة. كل طلب هنا بيعدي على 3 فحوصات:
//   1) مسجّل دخول
//   2) الدعوة دي بتاعته هو (ownerId) — مش أي دعوة
//   3) الميزة دي مسموحة في باقته (packages/registry.js)
const express = require('express');

const Invitation = require('../models/Invitation');
const User = require('../models/User');
const Track = require('../models/Track');
const { requireAuth } = require('../middleware/auth');
const { packageHasFeature, packageAllowsDressColors } = require('../packages/registry');
const { getTemplate } = require('../templates/registry');
const { generateShortId } = require('../utils/idGenerator');
const { buildInvitationDataFromRequest } = require('../utils/invitationData');
const { sanitizeText } = require('../utils/sanitize');
const {
  ALLOWED_FONTS, isAllowedFont, isAllowedMediaUrl, isSafeElemId, isSafeColor,
  sanitizeAddedItem, BUILT_IN_SEALS, SEAL_ELEM_ID,
} = require('../utils/customizations');
const { sanitizeShare, defaultShare } = require('../utils/shareTags');
const { isEditWindowOpen, editWindowEndedBody } = require('../utils/editWindow');

const router = express.Router();

// أقصى عدد مسودات مفتوحة في نفس الوقت لكل عميل — utils/drafts.js
const { MAX_OPEN_DRAFTS, TOO_MANY_DRAFTS } = require('../utils/drafts');
const { cairoParts } = require('../utils/cairoTime');

/**
 * بيجيب الدعوة ويتأكد إنها بتاعت اللي طالبها وإنها مميزة، وإن مدة التعديل
 * لسه مفتوحة (اقرا utils/editWindow.js). المسح بس (allowExpired) مسموح بعد
 * ما المدة تخلص — مسح مسودة مش تعديل.
 */
async function loadOwnedInvitation(req, res, { allowExpired = false } = {}) {
  const invitation = await Invitation.findOne({ shortId: req.params.shortId });
  if (!invitation) {
    res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
    return null;
  }
  if (!invitation.ownerId || String(invitation.ownerId) !== req.user.id) {
    // نفس رد "مش موجودة" عشان محدش يعرف إن الكود ده لدعوة موجودة فعلاً
    res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
    return null;
  }
  if (!invitation.isPremium) {
    res.status(403).json({ error: 'المحرر متاح للدعوات المميزة بس — اشترك في باقة.' });
    return null;
  }
  if (!allowExpired && !isEditWindowOpen(req.user.subscription)) {
    res.status(403).json(editWindowEndedBody(req.user.subscription));
    return null;
  }
  return invitation;
}

/** هل باقة العميل موقوفة من لوحة التحكم؟ */
function isSuspended(user) {
  return !!(user.subscription && user.subscription.status === 'suspended');
}

/** الميزات المتاحة في باقة المستخدم الحالية */
function featuresFor(user) {
  const packageId = user.subscription && user.subscription.packageId;
  if (!packageId) return [];
  // الباقة الموقوفة = مفيش ولا ميزة. الرصيد بيفضل محفوظ زي ما هو لحد ما
  // اللوحة تشغّلها تاني.
  if (isSuspended(user)) return [];
  // ومدة التعديل الخالصة زيها: مفيش ميزات لحد ما يجدّد
  if (!isEditWindowOpen(user.subscription)) return [];
  const list = ['fonts', 'images', 'music', 'drag', 'videoToImage', 'sections', 'colors'].filter((f) =>
    packageHasFeature(packageId, f)
  );
  // ألوان الزي (لوحة الألوان في Sage Garden) — المتقدمة والاحترافية بس
  if (packageAllowsDressColors(packageId)) list.push('dressColors');
  return list;
}

/** ألوان الزي: لستة hex نضيفة (8 بحد أقصى) — أي حاجة تانية بتتشال */
function sanitizePalette(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((c) => String(c || '').trim().toLowerCase())
    .filter((c) => /^#[0-9a-f]{6}$/.test(c))
    .slice(0, 8);
}

/** البيانات الأساسية بالشكل اللي فورم المحرر بيتوقعه */
function detailsOf(invitation) {
  const d = invitation.weddingDateTime ? new Date(invitation.weddingDateTime) : null;
  const pad = (n) => String(n).padStart(2, '0');
  return {
    templateId: invitation.templateId,
    occasionType: invitation.occasionType,
    language: invitation.language,
    brideName: invitation.brideName,
    groomName: invitation.groomName,
    brideNameAr: invitation.brideNameAr,
    groomNameAr: invitation.groomNameAr,
    venueName: invitation.venueName,
    venueCity: invitation.venueCity,
    venueAddress: invitation.venueAddress || '',
    // لو العميل مادخلش لينك خرائط، السيرفر بيخزّن "اسم القاعة، المدينة"
    // كقيمة مشتقة. لو رجّعناها للفورم زي ما هي، هتفضل متعلقة بالقاعة
    // القديمة لما يغيّر اسم القاعة. فبنسيب الخانة فاضية وهي تتشتق من
    // جديد مع كل حفظ.
    venueMapQuery: invitation.venueMapQuery === `${invitation.venueName}, ${invitation.venueCity}`
      ? ''
      : (invitation.venueMapQuery || ''),
    contactName: invitation.contactName || '',
    contactPhone: invitation.contactPhone || '',
    // <input type="date"> عايز YYYY-MM-DD بالتوقيت المحلي، و toISOString
    // بيحوّل لـ UTC فبيرجّع اليوم اللي قبله لأي حفلة بالليل.
    weddingDate: d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '',
    // وقت الحفلة "HH:MM" — العدّاد التنازلي بينزل عنده. بيرجع للفورم عشان
    // العميل يعدّله ويشوف الوقت المحفوظ.
    weddingTime: d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '',
    timeline: (invitation.timeline || []).map((s) => ({ key: s.key, hour: s.hour })),
    hiddenSections: invitation.hiddenSections || [],
  };
}

// POST /api/editor/draft — العميل المشترك ضغط "استخدم القالب ده"
// بننشئ دعوة **مسودة** فورًا (عشان يبقى فيه shortId نفتح عليه المحرر)
// من غير ما نخصم من رصيده. الخصم بيحصل عند النشر بس.
router.post('/api/editor/draft', requireAuth, async (req, res) => {
  try {
    const template = getTemplate((req.body || {}).templateId);
    if (!template) return res.status(400).json({ error: 'القالب ده مش موجود.' });

    if (isSuspended(req.user)) {
      return res.status(403).json({ error: 'باقتك موقوفة مؤقتًا — كلّمنا من خانة الدعم.' });
    }

    if (!isEditWindowOpen(req.user.subscription)) {
      return res.status(403).json(editWindowEndedBody(req.user.subscription));
    }

    const left = (req.user.subscription && req.user.subscription.invitationsLeft) || 0;
    if (left <= 0) {
      return res.status(403).json({ error: 'مافيش رصيد دعوات مميزة في باقتك.' });
    }

    const openDrafts = await Invitation.countDocuments({ ownerId: req.user.id, status: 'draft' });
    if (openDrafts >= MAX_OPEN_DRAFTS) {
      return res.status(429).json({
        error: `عندك ${openDrafts} مسودات مفتوحة — انشر واحدة أو امسحها الأول.`,
        // الواجهة بتودّي العميل لمسوداته على طول وتوريه زرار المسح (TemplateCard → /dashboard?drafts=1)
        code: TOO_MANY_DRAFTS,
        drafts: openDrafts,
        limit: MAX_OPEN_DRAFTS,
      });
    }

    // بيانات مبدئية معقولة عشان التصميم يتعرض من أول لحظة والعميل يشوف
    // شكله وهو بيملا — بيغيّرها كلها من تبويب "بيانات الدعوة".
    const inThreeMonths = new Date();
    inThreeMonths.setMonth(inThreeMonths.getMonth() + 3);
    const pad = (n) => String(n).padStart(2, '0');

    const data = await buildInvitationDataFromRequest({
      templateId: template.id,
      occasionType: template.occasionTypes[0],
      // لغة النسخة اللي العميل اختارها من نافذة الاختيار (لو القالب بيدعمها)،
      // وإلا أول لغة في القالب زي ما كان
      language: (template.designLanguages || template.languages).includes((req.body || {}).language)
        ? req.body.language
        : (template.designLanguages ? template.designLanguages[0] : template.languages[0]),
      brideName: 'Bride', groomName: 'Groom',
      brideNameAr: 'العروسة', groomNameAr: 'العريس',
      venueName: 'Venue', venueCity: 'City',
      // قالب ليه بيانات مبدئية خاصة (هدية عيد الميلاد: اسم صاحبة العيد واسم الباعت)
      ...(template.draftDefaults || {}),
      weddingDate: `${inThreeMonths.getFullYear()}-${pad(inThreeMonths.getMonth() + 1)}-${pad(inThreeMonths.getDate())}`,
      timeline: template.timelineStages.map((key) => ({ key, hour: 18 })),
      // أقسام القالب اللي بتبدأ مقفولة (Rosewater: "حفل بدون موسيقى" والإقامة والأسئلة والهدية) — العميل بيفتحها من "الأقسام"
      hiddenSections: template.defaultHiddenSections || [],
    }, { skipMapNetwork: true, user: req.user });

    let invitation = null;
    let attempts = 0;
    while (!invitation && attempts < 5) {
      attempts += 1;
      try {
        invitation = await Invitation.create({
          shortId: generateShortId(7),
          creatorDeviceId: req.deviceId || null,
          ownerId: req.user.id,
          isPremium: true,
          status: 'draft',
          ...data,
          // غلاف المظروف بالفيديو للدعوات الجديدة من Royal Maroon بس —
          // الدعوات القديمة المشاركة مالهاش الحقل ده فبتفضل بغلافها الأصلي.
          coverStyle: template.id === 'royal-maroon' ? 'envelope' : '',
          // طريقة القياس الجديدة للقوالب اللي بتدعمها (Lily Garden) — الدعوات القديمة مالهاش الحقل
          layoutVersion: Number(template.layoutVersion) || 0,
        });
      } catch (err) {
        if (err.code === 11000) continue;
        throw err;
      }
    }
    if (!invitation) return res.status(500).json({ error: 'حصل خطأ في توليد اللينك، حاول تاني.' });

    return res.status(201).json({ shortId: invitation.shortId });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
    console.error('Error creating draft:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// GET /api/editor/tracks?q= — مكتبة الموسيقى للبحث.
// لازم تكون قبل /api/editor/:shortId عشان "tracks" ماتتقراش كـ shortId.
router.get('/api/editor/tracks', requireAuth, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 80);
    const filter = { active: true };
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(safe, 'i');
      filter.$or = [{ title: re }, { artist: re }, { mood: re }];
    }
    const tracks = await Track.find(filter).sort({ createdAt: -1 }).limit(80).lean();
    return res.json({
      tracks: tracks.map((t) => ({
        id: String(t._id),
        title: t.title,
        artist: t.artist,
        mood: t.mood,
        url: t.url,
        duration: t.duration || 0,
      })),
    });
  } catch (err) {
    console.error('Error listing tracks for editor:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// GET /api/editor/:shortId — بيانات المحرر (التخصيصات الحالية + المسموح)
router.get('/api/editor/:shortId', requireAuth, async (req, res) => {
  try {
    const invitation = await loadOwnedInvitation(req, res);
    if (!invitation) return undefined;
    await upgradeLayoutIfUntouched(invitation);

    return res.json({
      shortId: invitation.shortId,
      templateId: invitation.templateId,
      status: invitation.status,
      customizations: invitation.customizations || {},
      details: detailsOf(invitation),
      features: featuresFor(req.user),
      // الأقسام اللي القالب ده بيسمح بشيلها — المحرر بيبني منها لوحة
      // "أقسام الدعوة" بدل ما يبقى الكلام ده متاح وقت الإنشاء بس
      optionalSections: (getTemplate(invitation.templateId) || {}).optionalSections || [],
      fonts: ALLOWED_FONTS,
      // أختام التصاميم التلاتة — العميل يبدّل ختم دعوته بأي واحد فيهم
      seals: BUILT_IN_SEALS,
      sealElemId: SEAL_ELEM_ID,
      // العنوان والوصف اللي هيظهروا على واتساب لو العميل مكتبش حاجة —
      // المحرر بيعرضهم كـ placeholder فالعميل شايف الكارت الحقيقي من
      // غير ما يكتب حرف
      shareDefaults: defaultShare(invitation),
      invitationsLeft: (req.user.subscription && req.user.subscription.invitationsLeft) || 0,
    });
  } catch (err) {
    console.error('Error loading editor data:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// عناصر التاريخ/الساعة اللي التصميم بيكتبها لوحده من ميعاد الفرح (data-wda-live) — Ivory Swans:
// التاريخ تحت الأسامي في أول الدعوة، وسطر "احفظ الموعد" (التاريخ + الساعة).
const LIVE_DATE_TEXT_IDS = {
  'ivory-swans': ['1779566247730000003', 'iv40'],
  // Finca: تاريخ الهيرو والختام، ساعة البداية في كارت المكان، والتاريخ في رسالة الشكر (views/finca.html — data-wda-live)
  finca: ['fc6', 'fc103', 'fc104', 'fc107'],
  // Rosewater: التاريخ تحت الأسامي وفي الختام، الساعة في الكبسولة وكارت المكان، والتاريخ في رسالة الشكر — عربي وإنجليزي (views/rosewater.html)
  rosewater: ['fc6', 'fc6e', 'pt12', 'fc103', 'fc103e', 'fc104', 'fc104e', 'fc107', 'fc107e'],
};

// PATCH /api/editor/:shortId/details — بيانات الدعوة (أسماء/تاريخ/قاعة)
// بتعدي على نفس التحقق بتاع الإنشاء بالظبط (utils/invitationData.js)،
// فمفيش طريق جانبي بيدخل منه إدخال مش متفحوص.
router.patch('/api/editor/:shortId/details', requireAuth, async (req, res) => {
  try {
    const invitation = await loadOwnedInvitation(req, res);
    if (!invitation) return undefined;

    // القالب مبيتغيّرش من هنا — اللي عايز قالب تاني يعمل دعوة جديدة.
    // ownsTemplate: الدعوة دي مدفوعة وبتاعته أصلًا (loadOwnedInvitation
    // تأكدت من الاتنين)، فمش بنعيد فحص الباقة — غير كده أول ما رصيده
    // يخلص كان هيقف عن تعديل دعوته اللي دفع فيها.
    const data = await buildInvitationDataFromRequest(
      { ...(req.body || {}), templateId: invitation.templateId },
      { user: req.user, ownsTemplate: true }
    );

    const beforeWhen = invitation.weddingDateTime ? new Date(invitation.weddingDateTime).getTime() : null;
    Object.assign(invitation, data);
    // العميل غيّر ميعاد الفرح (تاريخ أو ساعة) → عناصر التاريخ "الحية" في التصميم ترجع تكتب الميعاد الجديد
    // لوحدها: أي نص قديم كان كاتبه بإيده عليها بيتشال (من غير كده يفضل التاريخ القديم مكتوب والعدّاد بالجديد).
    const afterWhen = invitation.weddingDateTime ? new Date(invitation.weddingDateTime).getTime() : null;
    const liveIds = LIVE_DATE_TEXT_IDS[invitation.templateId];
    if (beforeWhen !== afterWhen) {
      const c = cloneCustomizations(invitation.customizations || {});
      let touched = false;
      if (liveIds && liveIds.some((id) => Object.prototype.hasOwnProperty.call(c.texts, id))) {
        liveIds.forEach((id) => { delete c.texts[id]; });
        touched = true;
      }
      // نتيجة الشهر (Royal Maroon / Ivory Swans) بتتبني من الميعاد وبتعلّم يومه لوحدها — يوم كان معلّم
      // بالإيد على الميعاد القديم يبقى غلط (العدّاد على يوم والنتيجة على يوم تاني)، فبيرجع للتلقائي
      const dayOf = (ms) => { if (ms == null) return ''; const d = cairoParts(new Date(ms)); return `${d.year}-${d.month}-${d.day}`; };
      if (c.calDay && dayOf(beforeWhen) !== dayOf(afterWhen)) { c.calDay = 0; touched = true; }
      if (touched) invitation.customizations = c;
    }
    await invitation.save();

    return res.json({ ok: true, details: detailsOf(invitation) });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error('Error saving invitation details:', err);
    return res.status(500).json({ error: 'حصل خطأ في الحفظ.' });
  }
});

/**
 * نسخة صريحة من تخصيصات الدعوة، كل حقل بالاسم.
 *
 * ليه مش `{ ...c }`: التخصيصات جاية من Mongoose، والحقول اللي فاضية
 * (زي كارت المشاركة) بتيجي undefined لما بننسخ بالـ spread، وتعيين
 * undefined لحقل متعرّف في السكيما بيوقع الحفظ كله بخطأ 500. كل حقل هنا
 * ليه قيمة افتراضية سليمة. وأي حقل جديد يتضاف للسكيما لازم يتضاف هنا كمان
 * — غير كده تخصيصه بيتمسح أول ما العميل يعدّل أي كلمة.
 */
function cloneCustomizations(c = {}) {
  const out = {
    fontFamily: c.fontFamily || '',
    audioUrl: c.audioUrl || '',
    audioStart: c.audioStart || 0,
    audioEnd: c.audioEnd || 0,
    offsets: { ...(c.offsets || {}) },
    images: { ...(c.images || {}) },
    sizes: { ...(c.sizes || {}) },
    colors: { ...(c.colors || {}) },
    rotations: { ...(c.rotations || {}) },
    scales: { ...(c.scales || {}) },
    aligns: { ...(c.aligns || {}) },
    elemFonts: { ...(c.elemFonts || {}) },
    rsvp: { ...(c.rsvp || {}) },
    calDay: c.calDay || 0,
    calLang: c.calLang || '',
    added: [...(c.added || [])],
    texts: { ...(c.texts || {}) },
    hidden: [...(c.hidden || [])],
    share: { ...(c.share || {}) },
  };
  // ألوان الزي (Sage Garden): موجودة بس لو صاحب الدعوة غيّرها — من غيرها
  // القالب بيعرض ألوانه الأصلية
  if (Array.isArray(c.palette)) out.palette = sanitizePalette(c.palette);
  return out;
}

// الحقول اللي لو العميل عدّل نص بيساويها، بنعدّل الحقل نفسه بدل ما
// نخزّن تعديل على عنصر واحد. السبب: اسم العروسة بيظهر في الشاشة
// الرئيسية وفي الفقرة وفي عنوان التاب — لو خزّناه كتعديل عنصر واحد بس،
// هيتغيّر في مكان ويفضل قديم في باقي الدعوة.
const PROPAGATED_FIELDS = [
  'brideNameAr', 'groomNameAr', 'brideName', 'groomName',
  'venueName', 'venueCity', 'venueAddress', 'contactName', 'contactPhone',
];
// نفس الشخص بلغتين
const NAME_PAIRS = [['brideNameAr', 'brideName'], ['groomNameAr', 'groomName']];

/** النص يدخل في الحقل الأساسي؟ (اسم القاعة 120 حرف، الأسماء 80، التليفون 40 — من الـ schema نفسها) */
function fitsField(field, text) {
  const p = Invitation.schema.path(field);
  let max = p && p.options && p.options.maxlength;
  if (Array.isArray(max)) max = max[0];
  return !max || String(text).length <= max;
}

// PATCH /api/editor/:shortId/text — تعديل نص بالضغط عليه في الدعوة
router.patch('/api/editor/:shortId/text', requireAuth, async (req, res) => {
  try {
    const invitation = await loadOwnedInvitation(req, res);
    if (!invitation) return undefined;

    const { id, oldText } = req.body || {};
    if (!isSafeElemId(id)) return res.status(400).json({ error: 'العنصر ده مش معروف.' });

    // sanitizeText بيشيل أي وسوم/حروف تحكم — والنص بيتعرض كـ textContent
    // برضو وقت العرض، فالحماية من الحقن في طبقتين مش واحدة.
    const newText = sanitizeText((req.body || {}).newText, 600);
    if (!newText) return res.status(400).json({ error: 'النص مايصحش يبقى فاضي.' });

    const c0 = invitation.customizations || {};

    // نص العميل ضافه بنفسه؟ يبقى بيتعدّل في مكانه في قايمة المضاف،
    // مش في خريطة تعديلات نصوص التصميم — وإلا التعديل هيتكتب في مكان
    // والعرض هيقرا من مكان تاني ومش هيبان.
    if (id.indexOf('add_') === 0) {
      const addedId = id.slice(4);
      const list = (c0.added || []).map((item) => (
        String(item.id) === addedId ? { ...item, text: newText } : item
      ));
      invitation.customizations = {
        ...cloneCustomizations(c0),
        added: list.map(sanitizeAddedItem).filter(Boolean),
      };
      invitation.markModified('customizations');
      await invitation.save();
      return res.json({
        ok: true,
        propagatedField: null,
        texts: invitation.customizations.texts || {},
        added: invitation.customizations.added,
        details: detailsOf(invitation),
      });
    }

    const previous = String(oldText || '').trim();
    const valueOf = (f) => String(invitation[f] || '').trim();
    let propagated = PROPAGATED_FIELDS.find((f) => previous && valueOf(f) === previous);
    // العميل كتب اسم الطرف التاني مكان ده (بيبدّل مين فوق ومين تحت — زي
    // "اسم العريس الأول" في Champagne Lace). قبل كده الاسم الجديد كان بيتكتب
    // في حقل العروسة نفسه فالاسمين يبقوا واحد، والتعديل التاني يرجّع كل حاجة
    // زي ما كانت ("بعدّل وبنشر ومابيسمعش"). دلوقتي التبديل بيتحفظ على العنصر
    // ده بس، وبيانات العرسان نفسها مابتتلخبطش.
    const takenByOther = PROPAGATED_FIELDS.some((f) => valueOf(f) === newText && valueOf(f) !== previous);
    if (takenByOther) propagated = null;
    // النص أطول من المسموح للحقل الأساسي (زي آية مكتوبة مكان اسم القاعة): قبل
    // كده الحفظ كان بيقع بـ 500 "حصل خطأ في الحفظ" (L819xwV). دلوقتي بيتحفظ على
    // العنصر ده بس — الحقل الأساسي (الخريطة/كارت اللينك) بيفضل زي ما هو.
    if (propagated && !fitsField(propagated, newText)) propagated = null;

    if (propagated) {
      // النص ده هو حقل أساسي — نعدّله في مكانه الأصلي فيتغيّر في الدعوة كلها.
      // ونفس الاسم لو مكتوب بالعربي والإنجليزي بنفس الشكل بيتغيّر في الاتنين —
      // وإلا القالب اللي بيقرا الحقل التاني كان بيفضل عارض الاسم القديم.
      const same = NAME_PAIRS.find((pair) => pair.includes(propagated)) || [propagated];
      same.forEach((f) => { if (f === propagated || valueOf(f) === previous) invitation[f] = newText; });
      const texts = invitation.customizations && invitation.customizations.texts;
      if (texts && texts[id] != null) {
        // العنصر ده العميل كان مثبّت عليه اسم بإيده (بعد تبديل) — يفضل مثبّت
        // بالاسم الجديد، وإلا كان هيرجع يعرض اسم الطرف التاني
        invitation.customizations = { ...cloneCustomizations(invitation.customizations), texts: { ...texts, [id]: newText } };
        invitation.markModified('customizations');
      }
    } else {
      const c = invitation.customizations || {};
      // كل الحقول بتتنسخ بالاسم (cloneCustomizations) — قبل كده النسخة هنا
      // كانت ناسية elemFonts وcalLang، فأول تعديل نص كان بيمسح خطوط الجمل
      // ولغة النتيجة من غير ما حد ياخد باله.
      const base = cloneCustomizations(c);
      invitation.customizations = { ...base, texts: { ...base.texts, [id]: newText } };
      invitation.markModified('customizations');
    }

    await invitation.save();

    return res.json({
      ok: true,
      // الواجهة محتاجة تعرف: التعديل مشي على حقل أساسي ولا على عنصر واحد؟
      // لو حقل، لازم تعيد تحميل الدعوة عشان باقي الأماكن تتحدّث.
      propagatedField: propagated || null,
      texts: (invitation.customizations && invitation.customizations.texts) || {},
      details: detailsOf(invitation),
    });
  } catch (err) {
    // قيمة مرفوضة في حقل من الحقول اللي بتتعدّل هنا — رسالة مفهومة بدل "حصل خطأ"
    if (err && err.name === 'ValidationError' && Object.keys(err.errors || {}).every((p) => PROPAGATED_FIELDS.includes(p))) {
      console.warn('Inline text rejected by validation:', err.message);
      return res.status(400).json({ error: 'النص ده مش هينفع يتحفظ في المكان ده — جرّب نص أقصر.' });
    }
    console.error('Error saving inline text:', err);
    return res.status(500).json({ error: 'حصل خطأ في الحفظ.' });
  }
});

// POST /api/editor/:shortId/publish — دلوقتي بس بيتخصم رصيد واحد
// POST /api/editor/:shortId/reset — رجّع الدعوة لأصلها (امسح كل التخصيصات).
// العميل بيقدر يبدأ التعديل من جديد من غير ما يفضل يلغي حاجة حاجة.
router.post('/api/editor/:shortId/reset', requireAuth, async (req, res) => {
  try {
    const invitation = await loadOwnedInvitation(req, res);
    if (!invitation) return undefined;
    // {} = كل الحقول ترجع لقيمها الافتراضية في الـ schema
    invitation.customizations = {};
    invitation.markModified('customizations');
    await invitation.save();
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error resetting invitation:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

/** لينك صفحة الإحصائيات (بيتعمل لو مش موجود) — لو حصل أي مشكلة: null والنشر نفسه مايتأثرش */
async function statsPathOf(invitation) {
  try {
    const { ensureStatsToken } = require('../utils/statsPage');
    const token = invitation.statsToken || await ensureStatsToken(invitation);
    return token ? `/s/${token}` : null;
  } catch (e) {
    return null;
  }
}

router.post('/api/editor/:shortId/publish', requireAuth, async (req, res) => {
  try {
    const invitation = await loadOwnedInvitation(req, res);
    if (!invitation) return undefined;

    if (invitation.status !== 'draft') {
      return res.json({ ok: true, alreadyPublished: true, path: `/i/${invitation.shortId}`, statsPath: await statsPathOf(invitation) });
    }

    if (isSuspended(req.user)) {
      return res.status(403).json({ error: 'باقتك موقوفة مؤقتًا — كلّمنا من خانة الدعم.' });
    }

    // الشرط جوه الاستعلام نفسه: لو بعت طلبين نشر في نفس اللحظة، واحد بس
    // هيلاقي رصيد ويخصم — مستحيل الرصيد ينزل تحت الصفر.
    const consumed = await User.findOneAndUpdate(
      { _id: req.user.id, 'subscription.invitationsLeft': { $gt: 0 } },
      { $inc: { 'subscription.invitationsLeft': -1 } },
      { new: true }
    );
    if (!consumed) {
      return res.status(403).json({ error: 'مافيش رصيد دعوات مميزة في باقتك.' });
    }

    invitation.status = 'published';
    invitation.publishedAt = new Date();
    try {
      await invitation.save();
    } catch (err) {
      // الحفظ وقع بعد ما خصمنا — نرجّع الرصيد بدل ما يضيع من العميل
      await User.updateOne({ _id: req.user.id }, { $inc: { 'subscription.invitationsLeft': 1 } });
      throw err;
    }

    return res.json({
      ok: true,
      path: `/i/${invitation.shortId}`,
      // لينك صفحة الإحصائيات الخاصة (/s/:token) — بيظهر للعميل في رسالة "دعوتك اتنشرت"
      statsPath: await statsPathOf(invitation),
      invitationsLeft: (consumed.subscription && consumed.subscription.invitationsLeft) || 0,
    });
  } catch (err) {
    console.error('Error publishing invitation:', err);
    return res.status(500).json({ error: 'حصل خطأ في النشر.' });
  }
});

// DELETE /api/editor/:shortId — مسح مسودة بس (الدعوة المنشورة مبتتمسحش
// من هنا: ممكن تكون متبعوتة لضيوف فعلاً)
router.delete('/api/editor/:shortId', requireAuth, async (req, res) => {
  try {
    const invitation = await loadOwnedInvitation(req, res, { allowExpired: true });
    if (!invitation) return undefined;

    if (invitation.status !== 'draft') {
      return res.status(400).json({ error: 'الدعوة دي منشورة — مش هينفع تتمسح من هنا.' });
    }

    await Invitation.deleteOne({ _id: invitation._id });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error deleting draft:', err);
    return res.status(500).json({ error: 'حصل خطأ في المسح.' });
  }
});

/**
 * دعوة قديمة على قالب بيدعم طريقة القياس الجديدة (Lily Garden — layoutVersion 2) ولسه مفيهاش ولا تحريك
 * ولا مقاس خط ولا نص مضاف: بتتنقل للطريقة الجديدة أول ما تتفتح في المحرر — مفيش أي حاجة شكلها هيتغيّر
 * (الطريقة دي بتأثر على الحاجات التلاتة دول بس)، ومن هنا ورايح اللي العميل يعمله بيثبت على أي شاشة.
 * أي دعوة فيها حاجة منهم بتفضل على طريقتها القديمة بالظبط.
 */
async function upgradeLayoutIfUntouched(invitation) {
  try {
    const want = Number((getTemplate(invitation.templateId) || {}).layoutVersion) || 0;
    if (!want || (Number(invitation.layoutVersion) || 0) >= want) return;
    const c = invitation.customizations || {};
    const has = (o) => o && Object.keys(o).length > 0;
    if (has(c.offsets) || has(c.sizes) || (Array.isArray(c.added) && c.added.length)) return;
    invitation.layoutVersion = want;
    await Invitation.updateOne({ _id: invitation._id, layoutVersion: { $in: [null, 0] } }, { $set: { layoutVersion: want } });
  } catch (e) { /* مش ضروري — الدعوة بتفضل على الطريقة القديمة */ }
}

// PATCH /api/editor/:shortId — حفظ تخصيص واحد أو أكتر
router.patch('/api/editor/:shortId', requireAuth, async (req, res) => {
  try {
    const invitation = await loadOwnedInvitation(req, res);
    if (!invitation) return undefined;

    const allowed = featuresFor(req.user);
    const body = req.body || {};
    const current = invitation.customizations || {};
    const next = {
      fontFamily: current.fontFamily || '',
      audioUrl: current.audioUrl || '',
      audioStart: current.audioStart || 0,
      audioEnd: current.audioEnd || 0,
      offsets: { ...(current.offsets || {}) },
      images: { ...(current.images || {}) },
      // النصوص بتتعدّل من مسار /text لوحده — بنحافظ عليها هنا بس عشان
      // الحفظ التلقائي للتخصيصات التانية مايمسحهاش
      texts: { ...(current.texts || {}) },
      sizes: { ...(current.sizes || {}) },
      colors: { ...(current.colors || {}) },
      rotations: { ...(current.rotations || {}) },
      scales: { ...(current.scales || {}) },
      aligns: { ...(current.aligns || {}) },
      elemFonts: { ...(current.elemFonts || {}) },
      rsvp: { ...(current.rsvp || {}) },
      calDay: current.calDay || 0,
      calLang: current.calLang || '',
      added: [...(current.added || [])],
      hidden: [...(current.hidden || [])],
      share: { ...(current.share || {}) },
    };
    if (Array.isArray(current.palette)) next.palette = sanitizePalette(current.palette);

    // كارت المشاركة (اللي بيظهر على واتساب)
    if (body.share !== undefined) {
      const clean = sanitizeShare(body.share);
      // الصورة بتترفع زي أي صورة تانية، فبتتبع نفس صلاحية الصور
      if (clean && clean.image && !allowed.includes('images')) {
        return res.status(403).json({ error: 'باقتك مافيهاش تغيير الصور.' });
      }
      next.share = clean || { title: '', description: '', image: '' };
    }

    // الخط
    if (body.fontFamily !== undefined) {
      if (!allowed.includes('fonts')) return res.status(403).json({ error: 'باقتك مافيهاش تغيير الخط.' });
      if (body.fontFamily && !isAllowedFont(body.fontFamily)) {
        return res.status(400).json({ error: 'الخط ده مش متاح.' });
      }
      next.fontFamily = body.fontFamily || '';
    }

    // خط جملة معيّنة (فوق خط الدعوة العام) — نفس ميزة الخط في الباقة.
    // استبدال كامل عشان "رجّع للأصل" والرجوع للخلف يشتغلوا صح.
    if (body.elemFonts !== undefined) {
      if (!allowed.includes('fonts')) return res.status(403).json({ error: 'باقتك مافيهاش تغيير الخط.' });
      next.elemFonts = {};
      Object.keys(body.elemFonts || {}).slice(0, 200).forEach((id) => {
        const f = body.elemFonts[id];
        if (isSafeElemId(id) && f && isAllowedFont(f)) next.elemFonts[id] = f;
      });
    }

    // الموسيقى
    if (body.audioUrl !== undefined) {
      if (!allowed.includes('music')) return res.status(403).json({ error: 'باقتك مافيهاش تغيير الموسيقى.' });
      if (body.audioUrl && !isAllowedMediaUrl(body.audioUrl)) {
        return res.status(400).json({ error: 'رابط الملف مش مقبول.' });
      }
      next.audioUrl = body.audioUrl || '';
    }

    // حدود قص الأغنية بالثواني
    if (body.audioStart !== undefined || body.audioEnd !== undefined) {
      if (!allowed.includes('music')) return res.status(403).json({ error: 'باقتك مافيهاش تغيير الموسيقى.' });
      const sec = (v, fallback) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? Math.min(36000, Math.round(n * 10) / 10) : fallback;
      };
      next.audioStart = sec(body.audioStart, next.audioStart || 0);
      next.audioEnd = sec(body.audioEnd, next.audioEnd || 0);
      // نهاية قبل البداية مالهاش معنى — بنلغي القص بدل ما نسيب قيمة غلط
      if (next.audioEnd && next.audioEnd <= next.audioStart) next.audioEnd = 0;
    }

    // الإزاحات (السحب)
    // استبدال كامل مش دمج: المحرر بيبعت الخريطة كاملة في كل حفظة، ولو
    // دمجنا كان "رجّع كل الأماكن زي الأصل" هيبان إنه اشتغل على الشاشة
    // والإزاحات القديمة تفضل في الداتابيز وترجع مع أول إعادة تحميل.
    if (body.offsets !== undefined) {
      // النص اللي العميل ضافه بنفسه بيتحرّك في **أي** باقة (هو مش جزء من
      // التصميم عشان نقول مكانه مظبوط) — تحريك عناصر التصميم هو اللي ميزة
      // باقة. فبنقبل إزاحات النص المضاف دايمًا، وإزاحات التصميم بالباقة بس.
      const canDrag = allowed.includes('drag');
      next.offsets = {};
      Object.keys(body.offsets || {}).forEach((id) => {
        if (!isSafeElemId(id)) return;
        if (!canDrag && id.indexOf('add_') !== 0) return;   // تصميم من غير سحب = يتتجاهل
        const o = body.offsets[id] || {};
        next.offsets[id] = { dx: Number(o.dx) || 0, dy: Number(o.dy) || 0 };
      });
    }

    // الصور
    if (body.images !== undefined) {
      if (!allowed.includes('images')) return res.status(403).json({ error: 'باقتك مافيهاش تغيير الصور.' });
      Object.keys(body.images || {}).forEach((id) => {
        if (!isSafeElemId(id)) return;
        const url = body.images[id];
        if (url && isAllowedMediaUrl(url)) next.images[id] = url;
        else if (!url) delete next.images[id];
      });
    }

    // مقاس الخط لكل جملة — مش ميزة باقة، ده تنسيق دعوته هو.
    // استبدال كامل زي الإزاحات: أي مقاس مش موجود في اللي اتبعت معناه
    // إن العميل رجّعه لمقاس التصميم الأصلي.
    if (body.sizes !== undefined) {
      next.sizes = {};
      Object.keys(body.sizes || {}).forEach((id) => {
        if (!isSafeElemId(id)) return;
        const px = Number(body.sizes[id]);
        if (!Number.isFinite(px)) return;
        next.sizes[id] = Math.max(8, Math.min(200, Math.round(px)));
      });
    }

    // الألوان (مربعات الزي المقترح) — ميزة باقة زي ما هي معلن عليها
    if (body.colors !== undefined) {
      if (!allowed.includes('colors')) {
        return res.status(403).json({ error: 'تغيير الألوان مش في باقتك.' });
      }
      next.colors = {};
      Object.keys(body.colors || {}).forEach((id) => {
        if (!isSafeElemId(id) || !isSafeColor(body.colors[id])) return;
        next.colors[id] = String(body.colors[id]).toLowerCase();
      });
    }

    // ألوان الزي (لوحة الألوان في Sage Garden) — المتقدمة والاحترافية بس.
    // null = رجّع ألوان القالب الأصلية.
    if (body.palette !== undefined) {
      if (!allowed.includes('dressColors')) {
        return res.status(403).json({ error: 'تغيير ألوان الزي متاح في الباقة المتقدمة والاحترافية بس.' });
      }
      if (body.palette === null) delete next.palette;
      else next.palette = sanitizePalette(body.palette);
    }

    // زوايا الميل — زي المقاس: تنسيق العميل في دعوته، مش ميزة باقة.
    // استبدال كامل عشان "رجّع للأصل" يشتغل صح.
    if (body.rotations !== undefined) {
      next.rotations = {};
      Object.keys(body.rotations || {}).forEach((id) => {
        if (!isSafeElemId(id)) return;
        const deg = Number(body.rotations[id]);
        if (!Number.isFinite(deg)) return;
        next.rotations[id] = Math.max(-180, Math.min(180, Math.round(deg * 10) / 10));
      });
    }

    // معامل التكبير/التصغير — زي الميل: تنسيق العميل في دعوته، مش ميزة
    // باقة، ومتاح في أي باقة. استبدال كامل عشان "رجّع للأصل" يشتغل صح.
    if (body.scales !== undefined) {
      next.scales = {};
      Object.keys(body.scales || {}).forEach((id) => {
        if (!isSafeElemId(id)) return;
        const f = Number(body.scales[id]);
        if (!Number.isFinite(f)) return;
        // نسيب 1 بره (المقاس الأصلي = مفيش تخصيص) عشان الخريطة ماتكبرش
        // من غير داعي
        const clamped = Math.max(0.2, Math.min(5, Math.round(f * 1000) / 1000));
        if (clamped !== 1) next.scales[id] = clamped;
      });
    }

    // محاذاة النص — مش ميزة باقة. استبدال كامل عشان "رجّع للأصل" يشتغل.
    if (body.aligns !== undefined) {
      next.aligns = {};
      Object.keys(body.aligns || {}).forEach((id) => {
        if (isSafeElemId(id) && ['right', 'center', 'left'].includes(body.aligns[id])) {
          next.aligns[id] = body.aligns[id];
        }
      });
    }

    // نصوص فورم تأكيد الحضور — مش ميزة باقة، متاح للكل. كل قيمة نص
    // منظّف قصير، والمفاتيح المسموح بيها بس.
    if (body.rsvp !== undefined) {
      const allowedKeys = ['title', 'intro', 'button', 'submit', 'deadline',
        'nameLabel', 'comeLabel', 'yesLabel', 'noLabel', 'foodLabel'];
      next.rsvp = {};
      const src = body.rsvp || {};
      allowedKeys.forEach((k) => {
        if (src[k] === undefined || src[k] === null) return;
        const v = sanitizeText(String(src[k]), 200);
        if (v) next.rsvp[k] = v;
      });
      // إخفاء/تغيير صورة النموذج
      if (src.hideImage) next.rsvp.hideImage = true;
      if (src.image && isAllowedMediaUrl(src.image)) next.rsvp.image = String(src.image);
      // إخفاء خانة ملاحظات الأكل (مدخل اختياري يقدر العميل يشيله)
      if (src.hideFood) next.rsvp.hideFood = true;
    }

    // اليوم المعلّم في نتيجة الشهر (1–31، و0 معناها يوم الفرح زي ما هو)
    if (body.calDay !== undefined) {
      const day = Math.round(Number(body.calDay));
      next.calDay = Number.isFinite(day) && day >= 1 && day <= 31 ? day : 0;
    }

    // لغة نتيجة الشهر — تنسيق العميل في دعوته، مش ميزة باقة.
    // '' يرجّعها زي القالب بالظبط.
    if (body.calLang !== undefined) {
      next.calLang = ['ar', 'en'].includes(body.calLang) ? body.calLang : '';
    }

    // النصوص المضافة — استبدال كامل، وكل عنصر بيتنضّف ويتحط في حدوده.
    // مش ميزة باقة لوحدها: أي صاحب دعوة مميزة يقدر يضيف كلام في دعوته.
    if (body.added !== undefined) {
      const list = Array.isArray(body.added) ? body.added : [];
      if (list.length > 60) {
        return res.status(400).json({ error: 'أقصى عدد نصوص مضافة 60.' });
      }
      next.added = list.map(sanitizeAddedItem).filter(Boolean);
    }

    // إخفاء عناصر مفردة (زرار السلة اللي بيظهر لما يضغط على أي جزء).
    // مش مربوط بميزة باقة: ده تعديل العميل في دعوته هو، زي تعديل النص
    // بالظبط. ميزة 'sections' في الباقات معناها إخفاء أقسام كاملة من
    // تبويب البيانات، وده حقل تاني خالص (invitation.hiddenSections).
    if (body.hidden !== undefined) {
      next.hidden = (body.hidden || []).filter(isSafeElemId).slice(0, 200);
    }

    invitation.customizations = next;
    invitation.markModified('customizations');
    await invitation.save();

    return res.json({ ok: true, customizations: next });
  } catch (err) {
    console.error('Error saving customizations:', err);
    return res.status(500).json({ error: 'حصل خطأ في الحفظ.' });
  }
});

module.exports = router;
