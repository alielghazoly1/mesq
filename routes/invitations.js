// routes/invitations.js
const crypto = require('crypto');
const express = require('express');
const { recordInvitationView, invitationInsights } = require('../utils/inviteAnalytics');
const InvitationDay = require('../models/InvitationDay');
const GuestVoice = require('../models/GuestVoice');
const GuestPhoto = require('../models/GuestPhoto');
const { serializeVoice, invitationHasVoice } = require('../utils/guestVoices');
const { serializePhoto, invitationHasAlbum, ensureAlbumToken } = require('../utils/guestPhotos');
const { ensureVoicesToken } = require('../utils/voicesPage');

const Invitation = require('../models/Invitation');
const Rsvp = require('../models/Rsvp');
const GuestWish = require('../models/GuestWish');
const GuestLink = require('../models/GuestLink');
const User = require('../models/User');
const { sanitizeText } = require('../utils/sanitize');
const { generateShortId } = require('../utils/idGenerator');
const { renderNewPathHtml, renderLegacyHtml } = require('../utils/renderInvitation');
const { getCustomInvitation, applyCustomData, customLang, injectCustomInvitation } = require('../utils/customInvitations');
const { optimizeTemplateAssets } = require('../utils/assetOptimize');
const { rewriteSongUrls } = require('../utils/mediaCache');
const { injectBeforeBodyEnd } = require('../utils/templateFixes');
const { guestExtrasTags, hasGuestExtras } = require('../utils/guestExtras');
const { shareImageSize: shareImageSize_, cachedShareImageSize, warmShareImageSize } = require('../utils/shareImageSize');
const { cloudinaryShareImageOf } = require('../utils/shareTags');
const { applyPreviewMeta } = require('../utils/seo');
const { buildInvitationDataFromRequest, hasActivePackage } = require('../utils/invitationData');
const { buildStatsPage, loadStatsData, ensureStatsToken } = require('../utils/statsPage');
const { isEditWindowOpen, editWindowEndedBody } = require('../utils/editWindow');
const { hashIp } = require('../middleware/freeQuota');
const { getPublicStats } = require('../utils/publicStats');
const { getTemplate, TEMPLATES } = require('../templates/registry');
const { injectPixel } = require('../utils/metaPixel');
const { viewContentMoney } = require('../utils/pricing');
const { captureMetaParams, isPrefetchReq } = require('../utils/metaParams');
/** دولة الزائر اللي لسه مسجّلش زي ما الموقع خمّنها من جهازه (client/src/lib/metaPixel.js ← كوكي mithaq_cc) */
const guessedCountry = (req) => {
  const v = String((req.cookies && req.cookies.mithaq_cc) || '').toUpperCase();
  return /^[A-Z]{2}$/.test(v) ? v : undefined;
};
const metaCapi = require('../utils/metaCapi');
const { buildEventIcs } = require('../utils/calendarIcs');
const { buildDisplayFields } = require('../utils/dateFormatter');
// بوتات معاينة اللينكات والكرولرز — مش زوار حقيقيين، مانبلّغش ميتا عنهم
const PREVIEW_BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp|telegram|preview|headless|lighthouse/i;
// مقاس صورة كارت المشاركة: بوت المعاينة (واتساب/فيسبوك/إنستجرام) بس هو اللي بيستنى سؤال Cloudinary (لحد ثانيتين ونص)
// زي الأول — هو اللي محتاج og:image:width/height. الضيف الحقيقي مابيستناش: المقاس لو متخزّن بيتكتب، ولو لأ
// السؤال بيبدأ في الخلفية (للمرة الجاية) والصفحة بتطلع على طول من غير المقاس — الضيف مابيشوفش الوسوم دي أصلًا.
function shareImageSizeFor(req, url) {
  if (PREVIEW_BOT_RE.test(String(req.get('user-agent') || ''))) return shareImageSize_(url);
  const known = cachedShareImageSize(url);
  if (known !== undefined) return known;
  warmShareImageSize(url);
  return null;
}
const {
  getHiddenTemplateIds, getTemplateLayout, sortByOrder, defaultTemplateLayout,
} = require('../utils/siteConfig');
const connectDB = require('../config/db');
const { localizeTemplate } = require('../templates/i18n');
const { ensureDeviceId, rsvpLimiter } = require('../middleware/deviceLimiter');

const router = express.Router();

// GET /api/templates — القوالب المتاحة (الفورم بيبني نفسه منها تلقائيًا)
router.get('/api/templates', async (req, res) => {
  try {
    // ?lang=ar|en — بترجّع أسماء الأقسام والحقول والوصف باللغة المطلوبة.
    // بنشيل القوالب اللي المالك مخفيها من لوحة التحكم — بس من القايمة اللي
    // بتظهر للعملاء؛ الدعوات الموجودة اللي بتستخدمها بتفضل شغالة عادي.
    // بنوصل لقاعدة البيانات هنا (المسار ده مش تحت requireDB عن قصد — لازم
    // يشتغل حتى لو القاعدة واقعة). من غير السطر ده، أول طلب بعد ما السيرفر
    // يصحى كان بيستنى 10 ثواني لحد ما mongoose يستسلم، وبعدين يرجّع الافتراضي.
    await connectDB();
    const hidden = new Set(await getHiddenTemplateIds());
    // الترتيب وشارة "جديد" زي ما المالك ظبطهم من لوحة التحكم
    const { order, newIds } = await getTemplateLayout();
    const fresh = new Set(newIds);
    const publicList = sortByOrder(TEMPLATES.filter((t) => !hidden.has(t.id)), order)
      .map((t) => ({ ...localizeTemplate(t, req.query.lang), isNew: fresh.has(t.id) }));
    res.json(publicList);
  } catch (err) {
    console.error('Error listing templates:', err);
    // لو حصل خطأ في قراءة الإعدادات، نعرض الكل بالترتيب الافتراضي بدل ما
    // نكسر المعرض (الجديد الأول وعليه "جديد" زي ما السجل بيقول)
    const { order, newIds } = defaultTemplateLayout();
    const fresh = new Set(newIds);
    res.json(sortByOrder(TEMPLATES, order)
      .map((t) => ({ ...localizeTemplate(t, req.query.lang), isNew: fresh.has(t.id) })));
  }
});

// GET /api/public-stats — أرقام حقيقية آمنة بتتعرض للزوار في الصفحة الرئيسية
// (الحساب والكاش في utils/publicStats.js — نفس الأرقام في صفحات جوجل).
router.get('/api/public-stats', async (req, res) => {
  try {
    return res.json(await getPublicStats());
  } catch (err) {
    console.error('Error fetching public stats:', err);
    // في أسوأ الأحوال بنرجع أصفار بدل ما نكسر تحميل الصفحة الرئيسية
    return res.json({ totalInvitations: 0, totalViews: 0, totalUsers: 0 });
  }
});

// POST /api/preview — معاينة حية للتصميم الحقيقي، من غير أي حفظ في قاعدة البيانات
router.post('/api/preview', async (req, res) => {
  try {
    const data = await buildInvitationDataFromRequest(req.body || {}, { skipMapNetwork: true, user: req.user });
    // المعاينة الحية توري نفس فتحة الدعوات الجديدة — Royal Maroon بغلاف
    // المظروف بالفيديو (الدعوات القديمة المشاركة مالهاش الحقل ده فتفضل زيها).
    if (data.templateId === 'royal-maroon') data.coverStyle = 'envelope';
    const html = renderNewPathHtml(data);
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  } catch (err) {
    if (err.status) return res.status(err.status).send('');
    console.error('Error building preview:', err);
    return res.status(500).send('');
  }
});

// POST /api/invitations — إنشاء دعوة فعلية (بتتحفظ في قاعدة البيانات).
//
// كل القوالب بباقة: مفيش إنشاء مجاني تاني. الفحص هنا قبل أي شغل تاني
// (التحقق من الفورم ولا جلب لينك الخريطة)، وبرسالة وكود واضحين عشان
// الواجهة توديه لصفحة الباقات. الدعوات القديمة المجانية مش متأثرة:
// عرضها وتعديلها وتنضيفها مالهمش علاقة بالمسار ده.
function requireSubscriber(req, res, next) {
  // بصمة الشبكة بتتخزن على الدعوة للمتابعة بس (اقرا middleware/freeQuota.js)
  req.ipHash = hashIp(req.ip);
  if (!req.user) {
    return res.status(401).json({
      code: 'AUTH_REQUIRED',
      error: 'سجّل دخول الأول عشان تعمل دعوة.',
    });
  }
  if (!hasActivePackage(req.user)) {
    return res.status(403).json({
      code: 'SUBSCRIPTION_REQUIRED',
      error: 'إنشاء الدعوات بقى بباقة — اختار الباقة المناسبة وابدأ.',
    });
  }
  if (!isEditWindowOpen(req.user.subscription)) {
    return res.status(403).json(editWindowEndedBody(req.user.subscription));
  }
  return next();
}

async function refundCredit(userId) {
  try {
    await User.updateOne({ _id: userId }, { $inc: { 'subscription.invitationsLeft': 1 } });
  } catch (e) {
    console.error('Credit refund failed for user', userId, e);
  }
}

router.post('/api/invitations', requireSubscriber, async (req, res) => {
  let consumedCredit = false;
  try {
    const data = await buildInvitationDataFromRequest(req.body || {}, { user: req.user });

    // بنستهلك دعوة واحدة من رصيد الباقة، والدعوة بتبقى "مميزة" (يقدر يفتح
    // المحرر عليها بعدين). الشرط (الرصيد > 0) جوه الاستعلام نفسه: لو بعت
    // طلبين في نفس اللحظة مايستهلكش أكتر من رصيده. ولو الخصم فشل، بنرفض —
    // مافيش دعوة بتتعمل من غير رصيد أبدًا (قبل كده كانت بتتعمل "مجانية").
    const consumed = await User.findOneAndUpdate(
      { _id: req.user.id, 'subscription.status': { $ne: 'suspended' }, 'subscription.invitationsLeft': { $gt: 0 } },
      { $inc: { 'subscription.invitationsLeft': -1 } },
      { new: true }
    );
    if (!consumed) {
      return res.status(403).json({
        code: 'SUBSCRIPTION_REQUIRED',
        error: 'مافيش رصيد دعوات في باقتك — اختار باقة عشان تكمّل.',
      });
    }
    consumedCredit = true;
    const ownerId = req.user.id;
    const isPremium = true;

    let invitation = null;
    let attempts = 0;
    while (!invitation && attempts < 5) {
      attempts += 1;
      const shortId = generateShortId(7);
      try {
        invitation = await Invitation.create({
          shortId,
          // توكن سري لصفحة الإحصائيات المشاركة — طويل عشان صعب يتخمّن.
          // لو اتصادف تكرار (نادر جدًا) بيرمي 11000 زي الـ shortId ونعيد
          // المحاولة بتوكن وكود جداد.
          statsToken: generateShortId(24),
          creatorDeviceId: req.deviceId || null,
          // بصمة الشبكة — بتتحسب في فحص الرصيد، وبتتخزن هنا عشان
          // الفحص اللي بعده يعرف يعدّ. مفيش عنوان حقيقي بيتخزن.
          creatorIpHash: req.ipHash || null,
          ownerId,
          isPremium,
          ...data,
        });
      } catch (err) {
        if (err.code === 11000) continue;
        throw err;
      }
    }

    if (!invitation) {
      await refundCredit(req.user.id);
      return res.status(500).json({ error: 'حصل خطأ في توليد اللينك، حاول تاني.' });
    }

    return res.status(201).json({
      id: invitation.shortId,
      path: `/i/${invitation.shortId}`,
      isPremium: invitation.isPremium,
    });
  } catch (err) {
    // الرصيد اتخصم والدعوة ماتحفظتش؟ نرجّعه — العميل دفع فلوس، مايضيعش منه
    if (consumedCredit) await refundCredit(req.user.id);
    if (err.status) return res.status(err.status).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
    console.error('Error creating invitation:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر، حاول تاني بعد شوية.' });
  }
});

// GET /i/:shortId/n — نسخة تانية من دعوة كاستم (custom.variants.n) على نفس الدعوة، زي E3iWqZ9/n من غير صور العرسان.
// اللينك بيفضل /n. الدعوات اللي مالهاش نسخة: 404 زي ما كانت.
router.get('/i/:shortId/n', (req, res, next) => {
  const custom = getCustomInvitation(req.params.shortId);
  if (!custom || !custom.variants || !custom.variants.n) return next();
  const q = req.url.indexOf('?');
  req.inviteVariant = 'n';
  req.url = `/i/${encodeURIComponent(req.params.shortId)}${q === -1 ? '' : req.url.slice(q)}`;
  return next();
});

// GET /i/:shortId — عرض دعوة (دعوات قديمة بدون templateId بتتعرض بالتصميم
// الأصلي حرفيًا، من غير أي تغيير)
router.get('/i/:shortId', async (req, res) => {
  try {
    const invitation = await Invitation.findOne({ shortId: req.params.shortId });

    const isOwner = !!invitation && !!req.user && !!invitation.ownerId
      && String(invitation.ownerId) === req.user.id;

    // المسودة (دعوة اتفتحت في المحرر ولسه متنشرتش) بتبان لصاحبها بس —
    // لأي حد تاني هي "مش موجودة" بالظبط زي أي لينك غلط، من غير ما نلمّح
    // إنها موجودة فعلاً.
    if (!invitation || (invitation.status === 'draft' && !isOwner)) {
      return res
        .status(404)
        .set('Content-Type', 'text/html; charset=utf-8')
        .send(
          '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
          '<body style="font-family:sans-serif;text-align:center;margin-top:15%;color:#444">' +
          '<h1>الدعوة دي مش موجودة</h1><p>تأكد إن اللينك متنسوخ صح.</p></body></html>'
        );
    }

    // ?edit=1 بيشغّل المحرر — بس لصاحب الدعوة، ولو الدعوة مميزة، ولو مدة
    // التعديل لسه مفتوحة. أي حد تاني (أو صاحبها بعد المدة) بيشوف الدعوة
    // عادي من غير أي أدوات تحرير — والدعوة نفسها بتفضل شغالة.
    const editMode = req.query.edit === '1' && isOwner && invitation.isPremium
      && isEditWindowOpen(req.user.subscription);

    // عدّاد المشاهدات للضيوف بس — صاحب الدعوة وهو بيعدّل مايزوّدش أرقامه
    // بنفسه (بيفتح ويقفل عشرات المرات وهو شغال).
    if (!editMode) {
      Invitation.updateOne({ _id: invitation._id }, { $inc: { viewCount: 1 } }).catch(() => {});
    }
    // إحصائيات اليوم (لوحة العميل): ضيوف حقيقيين بس — من غير البوتات وصاحب الدعوة
    if (!editMode && !isOwner) recordInvitationView(req, res, invitation.shortId);

    // اللينك الكامل — بيتحط في كارت المشاركة عشان واتساب يعرف يرجّع
    // للصفحة نفسها لما حد يضغط على الكارت
    // بصمة الكارت (?c=) — لينك المشاركة بيتغيّر مع كل تعديل في الكارت
    // (client/src/lib/shareLink.js). بنحطها في og:url كمان: فيسبوك
    // وإنستجرام بيعتمدوا عليه كمعرّف للكارت، فلو فضل ثابت بيرجّعوا القديم.
    const cardVer = /^[a-z0-9]{1,12}$/.test(String(req.query.c || '')) ? `?c=${req.query.c}` : '';

    // دعوة "كاستم" معمولة لعميل معيّن (custom-invitations/) — محتواها فوق المحفوظ
    const baseCustom = invitation.templateId ? getCustomInvitation(invitation.shortId) : null;
    const variant = req.inviteVariant || '';
    const custom = baseCustom && variant ? { ...baseCustom, ...baseCustom.variants[variant] } : baseCustom;
    // دعوة كاستم بلغتين: ?lang=ar|en (لينك /ar و /en بيحوّل هنا) — الصفحة وكارت المشاركة باللغة دي،
    // ولينك الكارت (og:url) بلغته كمان عشان واتساب/فيسبوك يرجّعوا الضيف لنفس اللغة
    const lang = customLang(custom, req.query.lang);
    const pageUrl = `${req.protocol}://${req.get('host')}/i/${invitation.shortId}${lang ? `/${lang}` : ''}${custom && variant ? `/${variant}` : ''}${cardVer}`;
    const renderData = invitation.templateId ? (custom ? applyCustomData(invitation, custom, { lang }) : invitation) : null;
    // مقاس صورة كارت المشاركة الحقيقي — إنستجرام/فيسبوك محتاجينه عشان يعرضوا
    // الصورة من أول مرة (utils/shareImageSize.js). متخزّن في الذاكرة بعد أول مرة.
    const shareImageSize = custom && custom.share && custom.share.overrideImage && custom.share.width
      // كارت كاستم مقاسه معروف — بنكتبه على طول (إنستجرام محتاجه من أول مشاركة)
      ? { width: custom.share.width, height: custom.share.height, fixed: true }
      : (renderData && !editMode ? await shareImageSizeFor(req, cloudinaryShareImageOf(renderData)) : null);
    let html = invitation.templateId
      ? renderNewPathHtml(renderData, {
        editMode,
        pageUrl,
        shareImageSize,
        // الدعوة الكاستم بتعدّل كود القالب الأصلي بنفسها (زي فيديوهات Mother of Pearl) — من غير تعديلات القالب العامة
        customInvitation: !!custom,
        // دعوة كاستم متثبّتة على نسخة متجمّدة من القالب (مثلًا J3dUWhh → views/finca-classic.html)
        ...(custom && custom.templateFile ? { templateFile: custom.templateFile } : {}),
        // صورة الكارت باللغة المطلوبة لو الدعوة الكاستم عاملة صورة لكل لغة (shareByLang[lang].image — زي nseQJ0k /en)
        ...(custom && ((lang && custom.shareByLang && custom.shareByLang[lang] && custom.shareByLang[lang].image) || (custom.share && custom.share.image))
          ? { shareFallbackImage: `${req.protocol}://${req.get('host')}${(lang && custom.shareByLang && custom.shareByLang[lang] && custom.shareByLang[lang].image) || custom.share.image}` }
          : {}),
      })
      : renderLegacyHtml(invitation, { pageUrl });
    if (custom) html = injectCustomInvitation(html, custom, { editMode, data: renderData });
    // إضافات للضيوف على الدعوة دي بالذات (تهنئة صوتية / رفع صور) — utils/guestExtras.js
    if (invitation.templateId && hasGuestExtras(invitation)) html = injectBeforeBodyEnd(html, guestExtrasTags(invitation, { editMode }));
    // الصور والفيديوهات التقيلة في قوالب Tilda → نسخ خفيفة عندنا (للضيوف بس، بعد تعديلات الكاستم)
    if (!editMode) html = optimizeTemplateAssets(html, invitation.templateId);
    // الأغنية من سيرفرنا بدل Cloudinary (كل أغنية بتتحسب على Cloudinary مرة واحدة بس) — utils/mediaCache.js
    if (!editMode) html = rewriteSongUrls(html, `${req.protocol}://${req.get('host')}`);

    res.set('Content-Type', 'text/html; charset=utf-8');
    // مهم: الصفحة دي لازم تتقدّم طازة كل مرة — لو اتكاشت (في المتصفح أو أي
    // CDN)، أي تعديل بيعمله صاحب الدعوة (مكان، تاريخ، أسماء...) مايوصلش
    // لناس شافوا نسخة قديمة، فيبقى ناس شايفين القديم وناس الجديد. وكمان
    // عدّاد المشاهدات لازم يزيد مع كل فتحة حقيقية.
    res.set('Cache-Control', 'no-store, must-revalidate');
    return res.send(html);
  } catch (err) {
    console.error('Error rendering invitation:', err);
    return res.status(500).send('حصل خطأ في السيرفر');
  }
});

// GET /i/:shortId/ar و /i/:shortId/en — لينك مشاركة بلغة معيّنة (المالك بيكتب /AR أو /EN في آخر لينك الدعوة).
// بيحوّل لنفس الدعوة بـ ?lang= ومعاه أي باراميترز تانية (زي ?g= كود الضيف). الدعوات اللي بلغة واحدة بتتعرض عادي.
router.get(['/i/:shortId/ar', '/i/:shortId/en'], (req, res) => {
  const m = /\/(ar|en)\/?$/i.exec(req.path);
  const raw = req.originalUrl.indexOf('?') === -1 ? '' : req.originalUrl.slice(req.originalUrl.indexOf('?') + 1);
  const qs = new URLSearchParams(raw);
  qs.set('lang', (m ? m[1] : 'en').toLowerCase());
  res.set('Cache-Control', 'no-store');
  return res.redirect(302, `/i/${encodeURIComponent(req.params.shortId)}?${qs.toString()}`);
});

// POST /i/:shortId/rsvp — ضيف بيبعت تأكيد حضوره على دعوة معينة. عام بدون
// أي تسجيل دخول (زي أي RSVP حقيقي)، بس محدود بمعدّل لكل جهاز عشان يصعب
// إغراق دعوة معينة بردود وهمية.
router.post('/i/:shortId/rsvp', ensureDeviceId, rsvpLimiter, async (req, res) => {
  try {
    // $ne بدل status:'published' عن قصد: الدعوات القديمة مفيهاش الحقل ده
    // أصلًا في قاعدة البيانات، فأي مقارنة بالتساوي هتستبعدها بالغلط.
    const invitationExists = await Invitation.exists({
      shortId: req.params.shortId,
      status: { $ne: 'draft' },
    });
    if (!invitationExists) {
      return res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
    }

    const guestName = sanitizeText(req.body && req.body.guestName, 80);
    if (!guestName) {
      return res.status(400).json({ error: 'من فضلك اكتب اسمك.' });
    }

    const rawAttending = req.body && req.body.attending;
    let attending;
    if (rawAttending === true || rawAttending === 'yes' || rawAttending === 'true') attending = true;
    else if (rawAttending === false || rawAttending === 'no' || rawAttending === 'false') attending = false;
    else return res.status(400).json({ error: 'من فضلك حدد هتحضر ولا لأ.' });

    const note = sanitizeText(req.body && req.body.note, 200);

    await Rsvp.create({
      shortId: req.params.shortId,
      guestName,
      attending,
      note,
      deviceId: req.deviceId || null,
    });

    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Error saving RSVP:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر، حاول تاني بعد شوية.' });
  }
});

// ===== سجل التهاني العام (الدعوات الكاستم اللي فيها publicWishes بس — زي KycrQqs) =====
// الضيف بيكتب اسمه وتهنئته، والتهاني بتظهر لكل الضيوف تحت الفورم.
function wishesEnabled(shortId) {
  const custom = getCustomInvitation(shortId);
  return !!(custom && custom.publicWishes);
}

router.get('/i/:shortId/wishes', async (req, res) => {
  try {
    if (!wishesEnabled(req.params.shortId)) return res.status(404).json({ error: 'not found' });
    const list = await GuestWish.find({ shortId: req.params.shortId, hidden: { $ne: true } })
      .sort({ createdAt: -1 }).limit(100).select('guestName message createdAt').lean();
    // الدعوات اللي طالبة كده (publicRsvpCount — زي JlZYcU7): عدد تأكيدات الحضور فوق فورم الرد ("61 تأكيدات الحضور").
    // رقم بس من غير أي أسامي؛ الضيف اللي غيّر رده بيتحسب آخر رد ليه (نفس الجهاز ونفس الاسم).
    const custom = getCustomInvitation(req.params.shortId);
    let going;
    if (custom && custom.publicRsvpCount) {
      const replies = await Rsvp.find({ shortId: req.params.shortId }).sort({ createdAt: -1 }).limit(5000)
        .select('guestName deviceId attending').lean();
      const seen = new Set();
      going = 0;
      for (const r of replies) {
        const key = `${r.deviceId || ''}|${String(r.guestName || '').replace(/\s+/g, ' ').trim().toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (r.attending === true) going += 1;
      }
    }
    res.set('Cache-Control', 'no-store');
    return res.json({
      wishes: list.map((w) => ({ name: w.guestName, message: w.message, at: w.createdAt })),
      ...(going !== undefined ? { going } : {}),
    });
  } catch (err) {
    console.error('Error listing wishes:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر، حاول تاني بعد شوية.' });
  }
});

router.post('/i/:shortId/wishes', ensureDeviceId, rsvpLimiter, async (req, res) => {
  try {
    if (!wishesEnabled(req.params.shortId)) return res.status(404).json({ error: 'not found' });
    const exists = await Invitation.exists({ shortId: req.params.shortId, status: { $ne: 'draft' } });
    if (!exists) return res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
    const guestName = sanitizeText(req.body && req.body.guestName, 60);
    const message = sanitizeText(req.body && req.body.message, 400);
    if (!guestName) return res.status(400).json({ error: 'من فضلك اكتب اسمك.' });
    if (!message) return res.status(400).json({ error: 'من فضلك اكتب تهنئتك.' });
    const w = await GuestWish.create({ shortId: req.params.shortId, guestName, message, deviceId: req.deviceId || null });
    return res.status(201).json({ ok: true, wish: { name: w.guestName, message: w.message, at: w.createdAt } });
  } catch (err) {
    console.error('Error saving wish:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر، حاول تاني بعد شوية.' });
  }
});

// ===== رسايل الحبايب آخر الدعوة (الدعوات الكاستم اللي فيها guestWall بس — زي 7f7FjCL) =====
// اللي الضيوف بعتوه من الدعوة: رسالة فورم الحضور (الاسم والرسالة بس — هيحضر ولا لأ مابيطلعش
// من هنا خالص، ده لصاحب الدعوة في لوحته)، والتهاني الصوتية، والصور. الواجهة client/public/guest-wall.js.
function wallEnabled(shortId) {
  const custom = getCustomInvitation(shortId);
  return !!(custom && custom.guestWall);
}

router.get('/i/:shortId/wall', async (req, res) => {
  try {
    const shortId = String(req.params.shortId || '');
    if (!wallEnabled(shortId)) return res.status(404).json({ error: 'not found' });
    const exists = await Invitation.exists({ shortId, status: { $ne: 'draft' } });
    if (!exists) return res.status(404).json({ error: 'not found' });
    const [rsvps, photos, voices] = await Promise.all([
      Rsvp.find({ shortId, note: { $nin: ['', null] } }).sort({ createdAt: -1 }).limit(500)
        .select('guestName note deviceId createdAt').lean(),
      GuestPhoto.find({ shortId }).sort({ _id: -1 }).limit(1000).lean(),
      GuestVoice.find({ shortId }).sort({ _id: -1 }).limit(300).lean(),
    ]);
    // الضيف اللي غيّر رده: رسالته الأخيرة بس (نفس الجهاز ونفس الاسم)
    const seen = new Set();
    const messages = [];
    for (const r of rsvps) {
      const text = String(r.note || '').trim();
      if (!text) continue;
      const key = `${r.deviceId || ''}|${String(r.guestName || '').replace(/\s+/g, ' ').trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      messages.push({ name: r.guestName || '', message: text, at: r.createdAt });
    }
    res.set('Cache-Control', 'no-store');
    return res.json({
      messages,
      voices: voices.map((v) => {
        const s = serializeVoice(v);
        return { id: s.id, name: s.guestName, url: s.url, duration: s.duration, at: s.createdAt };
      }),
      photos: photos.map((p) => {
        const s = serializePhoto(p, null);
        return { id: s.id, name: s.guestName, thumb: s.thumb, large: s.large, w: s.width, h: s.height };
      }),
    });
  } catch (err) {
    console.error('Error listing wall:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر، حاول تاني بعد شوية.' });
  }
});


// لأنها مش زيارة فعلية للدعوة نفسها)
// GET /s/:token — صفحة إحصائيات الدعوة المشاركة (رابط سري). عامة عن قصد:
// أي حد معاه اللينك السري ده يقدر يشوفها، فصاحب الدعوة يبعتها للي هو عايزه.
router.get('/s/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '');
    const invitation = token ? await Invitation.findOne({ statsToken: token }) : null;
    if (!invitation) {
      return res
        .status(404)
        .set('Content-Type', 'text/html; charset=utf-8')
        .send(
          '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
          '<body style="font-family:sans-serif;text-align:center;margin-top:15%;color:#444">' +
          '<h1>الرابط ده مش موجود</h1><p>تأكد إن رابط الإحصائيات متنسوخ صح.</p></body></html>'
        );
    }
    const stats = await loadStatsData(Rsvp, invitation.shortId);
    // كل حاجة عن الدعوة في الصفحة دي: المشاهدات يوم بيوم والمصادر، والتهاني
    // تتسمع، وصور الضيوف — ولينكات صفحة التهاني والألبوم كاملين
    const sid = invitation.shortId;
    const [ins, voiceCount, voiceList, photoCount, photoList] = await Promise.all([
      invitationInsights(sid, 30),
      invitationHasVoice(invitation) ? GuestVoice.countDocuments({ shortId: sid }) : null,
      invitationHasVoice(invitation) ? GuestVoice.find({ shortId: sid }).sort({ _id: -1 }).limit(10).lean() : [],
      invitationHasAlbum(invitation) ? GuestPhoto.countDocuments({ shortId: sid }) : null,
      invitationHasAlbum(invitation) ? GuestPhoto.find({ shortId: sid }).sort({ _id: -1 }).limit(12).lean() : [],
    ]);
    stats.totalViews = invitation.viewCount || 0;
    if (ins.since) {
      stats.uniques = (await InvitationDay.aggregate([
        { $match: { shortId: sid } }, { $group: { _id: null, u: { $sum: '$uniques' } } },
      ]))[0]?.u || 0;
      stats.series = ins.series;
      stats.sources = ins.sources;
    }
    if (voiceCount != null) {
      const vt = voiceCount ? (invitation.voicesToken || await ensureVoicesToken(Invitation, invitation._id)) : null;
      stats.voices = { count: voiceCount, list: voiceList.map(serializeVoice), link: vt ? `/v/${vt}` : null };
    }
    if (photoCount != null) {
      const at = photoCount ? (invitation.albumToken || await ensureAlbumToken(invitation._id)) : null;
      stats.photos = { count: photoCount, list: photoList.map((p) => serializePhoto(p, null)), link: at ? `/a/${at}` : null };
    }
    if (guestLinksEnabled(sid)) {
      const list = await GuestLink.find({ shortId: sid }).sort({ _id: -1 }).limit(500).lean();
      stats.guestLinks = {
        base: `${req.protocol}://${req.get('host')}/i/${sid}`,
        couple: [invitation.groomNameAr || invitation.groomName, invitation.brideNameAr || invitation.brideName].filter(Boolean).join(' و'),
        list: list.map((g) => ({ code: g.code, name: g.name, seats: g.seats })),
      };
    }
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Cache-Control', 'no-store');
    return res.send(buildStatsPage(invitation, stats));
  } catch (err) {
    console.error('Error rendering stats page:', err);
    return res.status(500).send('حصل خطأ في السيرفر');
  }
});

// GET /i/:shortId/stats — الرابط القديم. كان مكشوفًا لأي حد بالـ shortId،
// وده كان بيسمح لأي ضيف معاه لينك الدعوة يشوف قايمة باقي الضيوف. دلوقتي
// بقى لصاحب الدعوة بس: بيولّد له التوكن السري (لو مش موجود) ويوجّهه لصفحته
// الجديدة (/s/:token). أي حد تاني بيتعامل معاه كأن الصفحة مش موجودة.
router.get('/i/:shortId/stats', async (req, res) => {
  try {
    const invitation = await Invitation.findOne({ shortId: req.params.shortId });
    const isOwner = !!invitation && !!req.user && !!invitation.ownerId
      && String(invitation.ownerId) === req.user.id;
    if (!invitation || !isOwner) {
      return res
        .status(404)
        .set('Content-Type', 'text/html; charset=utf-8')
        .send(
          '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
          '<body style="font-family:sans-serif;text-align:center;margin-top:15%;color:#444">' +
          '<h1>الصفحة دي مش موجودة</h1></body></html>'
        );
    }
    const token = await ensureStatsToken(invitation);
    return res.redirect(302, `/s/${encodeURIComponent(token)}`);
  } catch (err) {
    console.error('Error redirecting to stats page:', err);
    return res.status(500).send('حصل خطأ في السيرفر');
  }
});

// ===== لينكات الدعوة الشخصية (الدعوات الكاستم اللي فيها guestLinks بس — زي j4jpczb) =====
// صاحب الدعوة بيعمل من صفحة الإحصائيات لينك لكل ضيف باسمه وعدد الأشخاص المسموح لهم،
// والضيف لما يفتح اللينك بيلاقي اسمه والعدد في الدعوة نفسها (/i/:shortId?g=code).
function guestLinksEnabled(shortId) {
  const custom = getCustomInvitation(shortId);
  return !!(custom && custom.guestLinks);
}
const GUEST_CODE_RE = /^[A-Za-z0-9]{6,12}$/;
const B62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function newGuestCode() {
  const bytes = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i += 1) out += B62[bytes[i] % 62];
  return out;
}

// POST /s/:token/guest-links — لينك جديد {name, seats}
router.post('/s/:token/guest-links', async (req, res) => {
  try {
    const token = String(req.params.token || '');
    const invitation = token ? await Invitation.findOne({ statsToken: token }).select('shortId').lean() : null;
    if (!invitation || !guestLinksEnabled(invitation.shortId)) return res.status(404).json({ error: 'not found' });
    const name = sanitizeText(req.body && req.body.name, 60);
    const seats = parseInt(req.body && req.body.seats, 10);
    if (!name) return res.status(400).json({ error: 'اكتب اسم الضيف.' });
    if (!(seats >= 1 && seats <= 20)) return res.status(400).json({ error: 'عدد الأشخاص من 1 لـ 20.' });
    if (await GuestLink.countDocuments({ shortId: invitation.shortId }) >= 1000) {
      return res.status(400).json({ error: 'وصلت لأقصى عدد لينكات للدعوة دي.' });
    }
    let doc = null;
    for (let i = 0; i < 4 && !doc; i += 1) {
      try {
        doc = await GuestLink.create({ shortId: invitation.shortId, code: newGuestCode(), name, seats });
      } catch (e) {
        if (!(e && e.code === 11000)) throw e;
      }
    }
    if (!doc) return res.status(500).json({ error: 'حصل خطأ، جرّب تاني.' });
    return res.status(201).json({ code: doc.code, name: doc.name, seats: doc.seats });
  } catch (err) {
    console.error('Error creating guest link:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر، حاول تاني بعد شوية.' });
  }
});

// DELETE /s/:token/guest-links/:code
router.delete('/s/:token/guest-links/:code', async (req, res) => {
  try {
    const token = String(req.params.token || '');
    const invitation = token ? await Invitation.findOne({ statsToken: token }).select('shortId').lean() : null;
    if (!invitation || !guestLinksEnabled(invitation.shortId) || !GUEST_CODE_RE.test(String(req.params.code || ''))) {
      return res.status(404).json({ error: 'not found' });
    }
    await GuestLink.deleteOne({ shortId: invitation.shortId, code: req.params.code });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error deleting guest link:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر، حاول تاني بعد شوية.' });
  }
});

// GET /i/:shortId/guest/:code — الدعوة بتسأل عن اسم الضيف وعدده
router.get('/i/:shortId/guest/:code', async (req, res) => {
  try {
    const { shortId, code } = req.params;
    if (!guestLinksEnabled(shortId) || !GUEST_CODE_RE.test(String(code || ''))) return res.status(404).json({ error: 'not found' });
    const g = await GuestLink.findOne({ shortId, code }).lean();
    res.set('Cache-Control', 'no-store');
    if (!g) return res.status(404).json({ error: 'not found' });
    return res.json({ name: g.name, seats: g.seats });
  } catch (err) {
    console.error('Error reading guest link:', err);
    return res.status(500).json({ error: 'server error' });
  }
});

// GET /i/:shortId/calendar.ics — ملف موعد الفرح لزرار "احفظ الموعد" (utils/calendarIcs.js):
// الآيفون بيفتحه في تقويم أبل على طول. شغال بس للدعوات اللي ملفها الكاستم طالبه
// (custom-invitations/<id>.js → calendar)؛ أي دعوة تانية "مش موجود" زي الأول.
router.get('/i/:shortId/calendar.ics', async (req, res) => {
  try {
    const custom = getCustomInvitation(req.params.shortId);
    const invitation = custom && custom.calendar
      ? await Invitation.findOne({ shortId: req.params.shortId }).lean()
      : null;
    if (!invitation || invitation.status === 'draft' || !invitation.weddingDateTime) {
      return res.status(404).type('text/plain; charset=utf-8').send('Not found');
    }
    const pageUrl = `${req.protocol}://${req.get('host')}/i/${invitation.shortId}`;
    // دعوة فيها أكتر من مناسبة (زي lqxsipV: كتب الكتاب والفرح): ?e=<key> بيختار مناسبة من
    // custom.calendar.events {title, start:'YYYY-MM-DDTHH:mm', hours, location, map, lang?}. من غيره زي الأول.
    const events = custom.calendar.events || null;
    const evKey = typeof req.query.e === 'string' ? req.query.e : '';
    const ev = events && evKey && Object.prototype.hasOwnProperty.call(events, evKey) ? events[evKey] : null;
    // الدعوة اللي بلغتين (XIUXYIT): ?e=ar|en — سطور الملاحظات (الخريطة/الدعوة) بلغة الضيف. غير كده لغة الدعوة زي الأول.
    const isAr = ev && (ev.lang === 'ar' || ev.lang === 'en')
      ? ev.lang === 'ar'
      : String(invitation.language || 'ar').toLowerCase() === 'ar';
    const evStart = ev && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(ev.start || ''));
    const map = ev ? (ev.map || '') : (invitation.venueMapDirectLink || '');
    const ics = buildEventIcs({
      uid: ev ? `${invitation.shortId}-${evKey}@${req.get('host')}` : `${invitation.shortId}@${req.get('host')}`,
      title: ev ? ev.title : custom.calendar.title,
      // نفس الساعة اللي في الدعوة والعداد (utils/dateFormatter.js)
      start: evStart
        ? { year: +evStart[1], monthIndex: +evStart[2] - 1, day: +evStart[3], hour: +evStart[4], minute: +evStart[5] }
        : buildDisplayFields(new Date(invitation.weddingDateTime)).countdown,
      hours: (ev && ev.hours) || custom.calendar.hours || 6,
      location: ev ? (ev.location || '') : [invitation.venueName, invitation.venueCity].filter(Boolean).join(isAr ? '، ' : ', '),
      description: [
        map ? `${isAr ? 'الموقع على الخريطة' : 'Map'}: ${map}` : '',
        `${isAr ? 'الدعوة' : 'Invitation'}: ${pageUrl}`,
      ].filter(Boolean).join('\n'),
      url: pageUrl,
      alarms: custom.calendar.alarms,
    });
    res.set('Content-Type', 'text/calendar; charset=utf-8');
    // inline مش attachment: سفاري الآيفون بيعرض "إضافة إلى التقويم" بدل ما ينزّل الملف
    res.set('Content-Disposition', `inline; filename="${evStart ? evKey.replace(/[^a-z0-9-]/gi, '') || 'event' : 'wedding'}.ics"`);
    res.set('Cache-Control', 'no-store');
    return res.send(ics);
  } catch (err) {
    console.error('Error building calendar file:', err);
    return res.status(500).type('text/plain; charset=utf-8').send('Server error');
  }
});

// GET /preview-sample/:templateId — معاينة القالب ببيانات وهمية جاهزة (زرار
// "شوف شكل الدعوة" في معرض القوالب)، بدون أي حفظ ومن غير ما يحتاج المستخدم
// يفتح الفورم أصلًا.
router.get('/preview-sample/:templateId', async (req, res) => {
  try {
  const template = getTemplate(req.params.templateId);
  if (!template) return res.status(404).send('القالب ده مش موجود');
  // المعاينة مفتوحة للكل حتى في التصاميم المدفوعة — الناس لازم تشوف
  // اللي هتدفع فيه قبل ما تدفع. المقفول هو **الإنشاء**
  // (utils/invitationData.js: assertPremiumTemplateAccess).

  const now = new Date();
  const sampleDate = new Date(now.getFullYear(), now.getMonth() + 2, 15, 18, 0, 0);
  const timeline = template.timelineStages.map((key, i) => ({ key, hour: 17 + i }));

  // القوالب اللي ليها نسختين لغة (Lily Garden): المعاينة إنجليزي افتراضيًا —
  // ده شكل التصميم الأصلي — و?lang=ar بتوري النسخة العربي (نافذة الاختيار).
  const designLangs = template.designLanguages || null;
  const previewLang = designLangs
    ? (designLangs.includes(req.query.lang) ? req.query.lang : designLangs[0])
    : 'ar';

  const data = {
    templateId: template.id,
    language: previewLang,
    occasionType: template.occasionTypes.includes('wedding') ? 'wedding' : template.occasionTypes[0],
    // نفس شكل الدعوة الجديدة: الأقسام اللي بتبدأ مقفولة (Rosewater) مقفولة هنا كمان
    hiddenSections: template.defaultHiddenSections || [],
    timeline,
    brideName: 'Amira', groomName: 'Yusuf',
    brideNameAr: 'أميرة', groomNameAr: 'يوسف',
    // هدية عيد الميلاد: صاحبة العيد واللي باعت الهدية
    ...(template.category === 'birthday' ? { brideName: 'Sarah', brideNameAr: 'سارة', groomName: 'Omar', groomNameAr: 'عمر' } : {}),
    // النسخة الإنجليزي (المعاينة الافتراضية لـ Lily Garden) لازم تبقى إنجليزي
    // بالكامل — حتى اسم القاعة والعنوان والخريطة. باقي القوالب زي ما كانت.
    venueName: previewLang === 'en' ? 'Rose Garden Hall' : 'قاعة النموذج',
    venueCity: previewLang === 'en' ? 'New Cairo, Egypt' : 'القاهرة، مصر',
    venueMapQuery: '',
    venueMapEmbedSrc: previewLang === 'en'
      ? 'https://www.google.com/maps?q=Cairo&hl=en&output=embed'
      : 'https://www.google.com/maps?q=Cairo&output=embed',
    venueMapDirectLink: 'https://www.google.com/maps/search/?api=1&query=Cairo',
    contactName: '', contactPhone: '', venueAddress: '',
    weddingDateTime: sampleDate,
    // اتقرر إن المعاينة تفضل بشاشة الغلاف الطبيعية من غير فتح تلقائي
    autoOpen: false,
    // معاينة القالب لازم توري نفس فتحة الدعوات الجديدة — Royal Maroon
    // بغلاف المظروف بالفيديو (الدعوات القديمة المشاركة مالهاش الحقل ده).
    coverStyle: template.id === 'royal-maroon' ? 'envelope' : '',
  };

  // عنوان ووصف ورابط أصلي لجوجل بدل "دعوة فرح يوسف و أميرة" ورابط Tilda
  // + الصور والفيديوهات التقيلة في قوالب Tilda → نسخ خفيفة عندنا (utils/assetOptimize.js)
  let html = optimizeTemplateAssets(applyPreviewMeta(renderNewPathHtml(data), template), template.id);
  // أغنية الديمو من سيرفرنا بدل Cloudinary — utils/mediaCache.js
  html = rewriteSongUrls(html, `${req.protocol}://${req.get('host')}`);
  // بيكسل ميتا: الزائر فتح ديمو التصميم ده (على الموقع الحقيقي بس)
  if (process.env.NODE_ENV === 'production' || process.env.META_PIXEL_ON === '1') {
    // نفس الحدث من السيرفر كمان (Conversions API) بنفس event_id: ميتا كانت
    // بتقول إن السيرفر بيبعت أقل بكتير من البيكسل في ViewContent. الزوار اللي
    // مانعين البيكسل (آيفون/مانع إعلانات) بيوصلوا كده. بوتات المعاينة لأ.
    const vcId = 'vc_' + crypto.randomBytes(8).toString('hex');
    // PageView بـ event_id كمان، ونفس الحدث من السيرفر (2026-11-20: "جودة المطابقة" لـ PageView كانت 0 من 10
    // لأنه مكانش بيتبعت من سيرفرنا خالص)
    const pvId = 'pv_' + crypto.randomBytes(8).toString('hex');
    // ميتا (Diagnostics 2026-11-15): "100% من ViewContent مالهاش عملة صالحة" — بنبعت قيمة وعملة
    // (أرخص باقة بعملة الزائر) من المتصفح والسيرفر بنفس الأرقام. الزائر اللي لسه مسجّلش: بدولته
    // المتوقعة من جهازه (كوكي mithaq_cc من الموقع — نفس اللي بتتختار له وهو بيسجّل)، وإلا مصر.
    const money = await viewContentMoney((req.user && req.user.country) || guessedCountry(req));
    let mp = {};
    if (!PREVIEW_BOT_RE.test(String(req.get('user-agent') || ''))) {
      // fbc/fbp من أول لحظة (لو اللينك جاي من إعلان): كوكي من السيرفر — utils/metaParams.js
      mp = captureMetaParams(req, res) || {};
    }
    // مطابقة البيكسل في المتصفح (ميتا 2026-11-20 "Increase coverage" لـ ViewContent): نفس اللي السيرفر
    // بيبعته — العميل المسجّل ببياناته المتشفّرة، والزائر برقمه (External ID) ودولته المتوقعة من جهازه
    const match = req.user ? { ...metaCapi.hashedUser(req.user) } : {};
    if (!match.external_id && mp.xid) match.external_id = mp.xid;
    if (!match.country && guessedCountry(req)) match.country = guessedCountry(req).toLowerCase();
    html = injectPixel(html, { viewContent: { id: template.id, name: template.name, ...money }, eventId: vcId, pageViewId: pvId, match });
    // تحميل مسبق (تطبيق فيسبوك/إنستجرام بيجيب الصفحة قبل الضغط): لسه محدش شافها — مفيش أحداث من السيرفر
    if (!PREVIEW_BOT_RE.test(String(req.get('user-agent') || '')) && !isPrefetchReq(req)) {
      const ctx = { ...metaCapi.contextFromReq(req), url: 'https://mithaq-invitation.com' + req.originalUrl.slice(0, 300) };
      metaCapi.queue('PageView', { eventId: pvId, user: req.user || undefined, ctx });
      metaCapi.fire('ViewContent', {
        eventId: vcId,
        // عميل مسجّل بيتفرّج على تصميم: إيميله وتليفونه متشفّرين (ميتا كانت بتقترحهم لـ View content)
        user: req.user || undefined,
        ctx,
        custom: { content_ids: [template.id], content_name: template.name || template.id, content_type: 'product', ...money },
      });
    }
  }
  res.set('Content-Type', 'text/html; charset=utf-8');
  // كل فتحة ليها أرقام أحداث خاصة بيها (ميتا) وكوكيز — الصفحة دي عمرها ما تتخزّن في الـ CDN أو المتصفح
  res.set('Cache-Control', 'no-store');
  return res.send(html);
  } catch (err) {
    console.error('Error rendering preview sample:', err);
    return res.status(500).send('حصل خطأ في السيرفر');
  }
});

// GET /r/:code — لينك إحالة الـ UGC. بيعدّ زيارة، بيحط كوكي إحالة يعيش طويل
// (لحد ما يسجّل)، وبيوجّه للصفحة الرئيسية. لو الكود مش بتاع UGC شغّال، بيوجّه
// عادي من غير ما يعدّ أو يحط كوكي.
router.get('/r/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').slice(0, 40);
    const ugc = code
      ? await User.findOne({ referralCode: code, isUgc: true }).select('_id')
      : null;
    if (ugc) {
      // بنعدّ الزيارة قبل التوجيه عشان الرقم يكون مضمون ودقيق للمسوّق
      await User.updateOne({ _id: ugc._id }, { $inc: { referralClicks: 1 } });
      res.cookie('mithaq_ref', code, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 5 * 365 * 24 * 60 * 60 * 1000, // ~5 سنين = "للأبد" عمليًا
        path: '/',
      });
    }
    return res.redirect(302, '/');
  } catch (err) {
    console.error('Referral link error:', err);
    return res.redirect(302, '/');
  }
});

module.exports = router;
