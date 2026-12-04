// routes/dashboard.js
// لوحة العميل: دعواته، إحصائياتها، ردود الحضور اللي وصلته، حالة اشتراكه،
// ومحادثة الدعم. كل حاجة هنا محصورة على بيانات صاحب الحساب نفسه بس.
const express = require('express');

const Invitation = require('../models/Invitation');
const Rsvp = require('../models/Rsvp');
const SupportMessage = require('../models/SupportMessage');
const { sendSupportAutoReply } = require('../utils/supportAutoReply');
const {
  voiceUpload, serializeMessage, previewOf, storeVoice, userVoiceFlood, adminOnline,
} = require('../utils/support');
const User = require('../models/User');
const Withdrawal = require('../models/Withdrawal');
const GuestPhoto = require('../models/GuestPhoto');
const GuestVoice = require('../models/GuestVoice');
const { requireAuth } = require('../middleware/auth');
const { sanitizeText } = require('../utils/sanitize');
const { ensureStatsToken, headcount, noteCounts } = require('../utils/statsPage');
const { computeUgcStats, CURRENCIES } = require('../utils/ugc');
const { getPackage, EDIT_WINDOW_DAYS } = require('../packages/registry');
const { editWindowInfo } = require('../utils/editWindow');
const { invitationHasAlbum, ensureAlbumToken } = require('../utils/guestPhotos');
const { invitationHasVoice } = require('../utils/guestVoices');
const { MAX_OPEN_DRAFTS } = require('../utils/drafts');
const { invitationInsights, cairoDay, lastDays } = require('../utils/inviteAnalytics');
const InvitationDay = require('../models/InvitationDay');
const { ensureVoicesToken } = require('../utils/voicesPage');

const router = express.Router();

// GET /api/dashboard — ملخص كامل للعميل
router.get('/api/dashboard', requireAuth, async (req, res) => {
  try {
    const invitations = await Invitation.find({ ownerId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .select('shortId templateId language name statsToken brideNameAr groomNameAr brideName groomName weddingDateTime viewCount isPremium status createdAt guestExtras occasionType')
      .lean();

    const shortIds = invitations.map((i) => i.shortId);

    // عدد ردود الحضور لكل دعوة (استعلام واحد بدل استعلام لكل دعوة)
    const rsvpCounts = await Rsvp.aggregate([
      { $match: { shortId: { $in: shortIds } } },
      { $group: { _id: { shortId: '$shortId', attending: '$attending' }, count: { $sum: 1 } } },
    ]);

    // عدد صور الضيوف لكل دعوة (للقوالب اللي فيها ألبوم بس)
    const albumIds = invitations.filter(invitationHasAlbum).map((i) => i.shortId);
    const photoCounts = albumIds.length
      ? await GuestPhoto.aggregate([
        { $match: { shortId: { $in: albumIds } } },
        { $group: { _id: '$shortId', count: { $sum: 1 } } },
      ])
      : [];
    const photosByShortId = {};
    photoCounts.forEach((row) => { photosByShortId[row._id] = row.count; });

    // عدد التهاني الصوتية لكل دعوة (واللي صاحبها لسه ماسمعهاش) — للقوالب اللي بتدعمها بس
    const voiceIds = invitations.filter(invitationHasVoice).map((i) => i.shortId);
    const voiceCounts = voiceIds.length
      ? await GuestVoice.aggregate([
        { $match: { shortId: { $in: voiceIds } } },
        { $group: { _id: '$shortId', count: { $sum: 1 }, unheard: { $sum: { $cond: [{ $eq: [{ $ifNull: ['$heardAt', null] }, null] }, 1, 0] } } } },
      ])
      : [];
    const voicesByShortId = {};
    voiceCounts.forEach((row) => { voicesByShortId[row._id] = { count: row.count, unheard: row.unheard }; });

    const countsByShortId = {};
    rsvpCounts.forEach((row) => {
      const id = row._id.shortId;
      if (!countsByShortId[id]) countsByShortId[id] = { yes: 0, no: 0 };
      if (row._id.attending) countsByShortId[id].yes = row.count;
      else countsByShortId[id].no = row.count;
    });

    const sub = req.user.subscription || {};
    const pkg = sub.packageId ? getPackage(sub.packageId) : null;

    const totals = invitations.reduce(
      (acc, inv) => {
        acc.views += inv.viewCount || 0;
        const c = countsByShortId[inv.shortId] || { yes: 0, no: 0 };
        acc.rsvpYes += c.yes;
        acc.rsvpNo += c.no;
        return acc;
      },
      { views: 0, rsvpYes: 0, rsvpNo: 0 }
    );

    // المشاهدات آخر 14 يوم لكل الدعوات مع بعض (الخط الصغير في كروت اللوحة)
    const trendDays = lastDays(14);
    const trendRows = shortIds.length
      ? await InvitationDay.aggregate([
        { $match: { shortId: { $in: shortIds }, day: { $gte: trendDays[0] } } },
        { $group: { _id: '$day', views: { $sum: '$views' }, uniques: { $sum: '$uniques' } } },
      ])
      : [];
    const trendMap = Object.fromEntries(trendRows.map((r) => [r._id, r]));
    const trend = trendDays.map((day) => ({ day, views: (trendMap[day] || {}).views || 0, uniques: (trendMap[day] || {}).uniques || 0 }));
    const weekViews = trend.slice(7).reduce((a, p) => a + p.views, 0);
    const prevWeekViews = trend.slice(0, 7).reduce((a, p) => a + p.views, 0);

    const unreadSupport = await SupportMessage.countDocuments({
      userId: req.user.id,
      from: 'admin',
      readByUser: false,
    });

    return res.json({
      // لو الحساب مسوّق (UGC)، الواجهة بتحوّل للوحة المسوّق بالكامل
      isUgc: !!req.user.isUgc,
      // أقصى عدد مسودات مفتوحة (utils/drafts.js) — اللوحة بتنبّه العميل لما يوصله
      draftsLimit: MAX_OPEN_DRAFTS,
      user: { name: req.user.name, email: req.user.email, country: req.user.country },
      subscription: {
        packageId: sub.packageId || null,
        packageName: pkg ? pkg.name : null,
        features: pkg ? pkg.features : [],
        invitationsLeft: sub.invitationsLeft || 0,
        activatedAt: sub.activatedAt || null,
        // مدة التعديل: مفتوحة لحد إمتى، ولسه مفتوحة ولا خلصت
        ...editWindowInfo(sub),
        editWindowDays: EDIT_WINDOW_DAYS,
        // مدة التعديل الكاملة للباقة (عشان شريط "فاضل كام يوم") — null = مدى الحياة
        editDays: pkg ? (Number.isFinite(pkg.editDays) ? pkg.editDays : (pkg.editDays === undefined ? EDIT_WINDOW_DAYS : null)) : null,
      },
      totals: { invitations: invitations.length, ...totals },
      trend,
      weekViews,
      prevWeekViews,
      unreadSupport,
      invitations: invitations.map((inv) => ({
        shortId: inv.shortId,
        templateId: inv.templateId,
        language: inv.language || 'ar',
        // اسم الدعوة اللي حطه صاحبها (فاضي في الدعوات القديمة)
        name: inv.name || '',
        // رابط صفحة الإحصائيات السري لو اتولّد قبل كده (null لو لسه)
        statsPath: inv.statsToken ? `/s/${inv.statsToken}` : null,
        names: inv.occasionType === 'birthday' ? {
          ar: `هدية ${inv.brideNameAr || inv.brideName || ''} 🎁`.trim(),
          en: `${inv.brideName || inv.brideNameAr || ''} — Birthday Gift 🎁`.trim(),
        } : {
          ar: `${inv.brideNameAr || ''} & ${inv.groomNameAr || ''}`.trim(),
          en: `${inv.brideName || ''} & ${inv.groomName || ''}`.trim(),
        },
        occasionType: inv.occasionType || 'wedding',
        weddingDate: inv.weddingDateTime,
        views: inv.viewCount || 0,
        rsvp: countsByShortId[inv.shortId] || { yes: 0, no: 0 },
        // ألبوم صور الضيوف: القالب بيدعمه؟ وكام صورة اترفعت
        album: invitationHasAlbum(inv)
          ? { photos: photosByShortId[inv.shortId] || 0 }
          : null,
        // التهاني الصوتية من الضيوف: كام واحدة، وكام واحدة لسه ماتسمعتش
        voices: invitationHasVoice(inv)
          ? voicesByShortId[inv.shortId] || { count: 0, unheard: 0 }
          : null,
        isPremium: !!inv.isPremium,
        // 'draft' = لسه متنشرتش (الدعوات القديمة مفيهاش الحقل ده أصلًا،
        // فبتتحسب منشورة زي ما هي بالظبط)
        isDraft: inv.status === 'draft',
        createdAt: inv.createdAt,
        url: `/i/${inv.shortId}`,
      })),
    });
  } catch (err) {
    console.error('Error loading dashboard:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// GET /api/dashboard/invitations/:shortId/insights?range=7|30|90|0 — إحصائيات
// الدعوة بالتفصيل: يوم بيوم، مصادر الزيارات، الأجهزة، أكتر ساعة، وردود الحضور.
router.get('/api/dashboard/invitations/:shortId/insights', requireAuth, async (req, res) => {
  try {
    const inv = await Invitation.findOne({ shortId: req.params.shortId, ownerId: req.user.id })
      .select('shortId templateId hiddenSections guestExtras viewCount weddingDateTime createdAt')
      .lean();
    if (!inv) return res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
    const range = [7, 30, 90, 0].includes(Number(req.query.range)) ? Number(req.query.range) : 30;
    const [ins, rsvps, photos, voices] = await Promise.all([
      invitationInsights(inv.shortId, range),
      Rsvp.find({ shortId: inv.shortId }).select('attending createdAt').lean(),
      invitationHasAlbum(inv) ? GuestPhoto.countDocuments({ shortId: inv.shortId }) : null,
      invitationHasVoice(inv) ? GuestVoice.countDocuments({ shortId: inv.shortId }) : null,
    ]);
    // ردود الحضور يوم بيوم على نفس أيام الرسم
    const rsvpByDay = {};
    rsvps.forEach((r) => {
      const d = cairoDay(new Date(r.createdAt));
      rsvpByDay[d] = rsvpByDay[d] || { yes: 0, no: 0 };
      if (r.attending) rsvpByDay[d].yes += 1; else rsvpByDay[d].no += 1;
    });
    const yes = rsvps.filter((r) => r.attending).length;
    return res.json({
      range,
      since: ins.since,
      totalViews: inv.viewCount || 0,
      views: ins.views,
      uniques: ins.uniques,
      prevViews: ins.prevViews,
      prevUniques: ins.prevUniques,
      series: ins.series.map((p) => ({
        ...p,
        yes: (rsvpByDay[p.day] || {}).yes || 0,
        no: (rsvpByDay[p.day] || {}).no || 0,
      })),
      sources: ins.sources,
      devices: ins.devices,
      hours: ins.hours,
      rsvp: { yes, no: rsvps.length - yes, total: rsvps.length },
      photos,
      voices,
      weddingDate: inv.weddingDateTime,
    });
  } catch (err) {
    console.error('Error loading insights:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// POST /api/dashboard/invitations/:shortId/share-links — كل لينكات المشاركة
// مرة واحدة: الدعوة، الإحصائيات، الألبوم، التهاني (بيولّد التوكنات اللي ناقصة).
router.post('/api/dashboard/invitations/:shortId/share-links', requireAuth, async (req, res) => {
  try {
    const inv = await Invitation.findOne({ shortId: req.params.shortId, ownerId: req.user.id })
      .select('_id shortId templateId hiddenSections guestExtras statsToken albumToken voicesToken status')
      .lean();
    if (!inv) return res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
    const stats = inv.statsToken || await ensureStatsToken(await Invitation.findById(inv._id));
    const album = invitationHasAlbum(inv) ? (inv.albumToken || await ensureAlbumToken(inv._id)) : null;
    const voices = invitationHasVoice(inv) ? (inv.voicesToken || await ensureVoicesToken(Invitation, inv._id)) : null;
    return res.json({
      invite: `/i/${inv.shortId}`,
      stats: `/s/${stats}`,
      album: album ? `/a/${album}` : null,
      voices: voices ? `/v/${voices}` : null,
      isDraft: inv.status === 'draft',
    });
  } catch (err) {
    console.error('Error building share links:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// GET /api/dashboard/rsvps/:shortId — ردود الحضور بالتفصيل لدعوة واحدة
router.get('/api/dashboard/rsvps/:shortId', requireAuth, async (req, res) => {
  try {
    // بنتأكد إن الدعوة دي بتاعته فعلاً قبل ما نرجّع أي بيانات ضيوف
    const owns = await Invitation.exists({ shortId: req.params.shortId, ownerId: req.user.id });
    if (!owns) return res.status(404).json({ error: 'الدعوة دي مش موجودة.' });

    const rsvps = await Rsvp.find({ shortId: req.params.shortId })
      .sort({ createdAt: -1 })
      .limit(500)
      .select('guestName attending note createdAt')
      .lean();

    // عدد الأشخاص (المالك 2026-11-24 — XIUXYIT): فورم الحضور اللي بيسأل "كام شخص" بيكتب العدد في رسالة الرد
    // ("عدد الحضور: 3"، "Guests: 3"، "الكبار: 2 · الأطفال: 1" — utils/statsPage.js، نفس حساب صفحة الإحصائيات).
    // بنحسبه بس لو فيه رد فيه عدد — غير كده الرد زي الأول بالظبط (من غير people ولا n).
    const countOf = (note) => {
      const c = noteCounts(note);
      return c.adults != null || c.kids != null ? (c.adults || 0) + (c.kids || 0) : c.total;
    };
    if (rsvps.some((r) => r.attending && countOf(r.note) != null)) {
      const going = await Rsvp.find({ shortId: req.params.shortId, attending: true })
        .sort({ createdAt: -1 })
        .limit(5000)
        .select('guestName attending note deviceId')
        .lean();
      const people = headcount(going);
      if (people) {
        rsvps.forEach((r) => { const n = r.attending ? countOf(r.note) : null; if (n != null) r.n = n; });
        return res.json({ rsvps, people });
      }
    }

    return res.json({ rsvps });
  } catch (err) {
    console.error('Error loading rsvps:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// PATCH /api/dashboard/invitations/:shortId/name — تغيير اسم الدعوة (بيميّزها
// في اللوحة بس). بيشتغل على أي دعوة يملكها العميل، قديمة أو جديدة.
router.patch('/api/dashboard/invitations/:shortId/name', requireAuth, async (req, res) => {
  try {
    const name = sanitizeText((req.body || {}).name, 80);
    const result = await Invitation.updateOne(
      { shortId: req.params.shortId, ownerId: req.user.id },
      { $set: { name } }
    );
    if (!result.matchedCount) return res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
    return res.json({ name });
  } catch (err) {
    console.error('Error renaming invitation:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// POST /api/dashboard/invitations/:shortId/stats-link — بيرجّع رابط صفحة
// الإحصائيات السري للدعوة، وبيولّد التوكن أول مرة لو الدعوة قديمة ومالهاش
// واحد. بيتأكد إن الدعوة بتاعت العميل قبل ما يديله أي رابط.
router.post('/api/dashboard/invitations/:shortId/stats-link', requireAuth, async (req, res) => {
  try {
    const invitation = await Invitation.findOne({ shortId: req.params.shortId, ownerId: req.user.id });
    if (!invitation) return res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
    const token = await ensureStatsToken(invitation);
    return res.json({ statsPath: `/s/${token}` });
  } catch (err) {
    console.error('Error creating stats link:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// ===== لوحة المسوّق (UGC) =====
// كل ده لصاحب حساب UGC نفسه بس.
function requireUgc(req, res) {
  if (!req.user.isUgc || !req.user.referralCode) {
    res.status(403).json({ error: 'الحساب ده مش حساب تسويق.' });
    return false;
  }
  return true;
}

// GET /api/dashboard/ugc — كل بيانات لوحة المسوّق (إحصائيات + سحوباته)
router.get('/api/dashboard/ugc', requireAuth, async (req, res) => {
  try {
    if (!requireUgc(req, res)) return undefined;
    const stats = await computeUgcStats(req.user);
    const withdrawals = await Withdrawal.find({ ugcUserId: req.user.id })
      .sort({ createdAt: -1 }).limit(50).lean();
    return res.json({
      referralCode: req.user.referralCode,
      commissionRate: req.user.commissionRate || 0,
      payoutPhone: req.user.payoutPhone || '',
      stats,
      withdrawals: withdrawals.map((w) => ({
        id: String(w._id), amount: w.amount, currency: w.currency,
        status: w.status, createdAt: w.createdAt, resolvedAt: w.resolvedAt || null,
      })),
    });
  } catch (err) {
    console.error('Error loading ugc dashboard:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// POST /api/dashboard/ugc/payout-phone — حفظ رقم فودافون كاش بتاعه
router.post('/api/dashboard/ugc/payout-phone', requireAuth, async (req, res) => {
  try {
    if (!requireUgc(req, res)) return undefined;
    const phone = String((req.body || {}).phone || '')
      .replace(/[^\d+\-() ]/g, '').trim().slice(0, 30);
    await User.updateOne({ _id: req.user.id }, { $set: { payoutPhone: phone } });
    return res.json({ ok: true, payoutPhone: phone });
  } catch (err) {
    console.error('Error saving payout phone:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// POST /api/dashboard/ugc/withdraw — طلب سحب مبلغ من الرصيد المتاح
router.post('/api/dashboard/ugc/withdraw', requireAuth, async (req, res) => {
  try {
    if (!requireUgc(req, res)) return undefined;
    const currency = String((req.body || {}).currency || '');
    const amount = Number((req.body || {}).amount);
    if (!CURRENCIES.includes(currency)) return res.status(400).json({ error: 'العملة مش صحيحة.' });
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'اكتب مبلغ صحيح.' });
    if (!req.user.payoutPhone) return res.status(400).json({ error: 'ضيف رقم فودافون كاش الأول.' });
    // قفل لحظي: لو اتبعت طلبين سحب في نفس اللحظة (ضغطتين ورا بعض أو سكريبت)
    // الاتنين كانوا بيشوفوا نفس الرصيد قبل ما أي واحد يتسجّل — فيتسحب الرصيد
    // مرتين. دلوقتي طلب واحد بس يعدّي في المرة، والتاني يستنى أو يترفض.
    const now = new Date();
    const lock = await User.updateOne(
      { _id: req.user.id, $or: [{ withdrawLockUntil: null }, { withdrawLockUntil: { $lte: now } }] },
      { $set: { withdrawLockUntil: new Date(now.getTime() + 20000) } },
    );
    if (!lock.modifiedCount) return res.status(429).json({ error: 'فيه طلب سحب بيتسجّل دلوقتي — استنى ثواني وجرّب تاني.' });
    try {
      // بنعيد حساب المتاح لحظيًا (المعلّق داخل الحساب) عشان مايطلبش أكتر من رصيده
      const stats = await computeUgcStats(req.user);
      if (amount > stats.available[currency]) {
        return res.status(400).json({ error: `المبلغ أكبر من رصيدك المتاح (${stats.available[currency]}).` });
      }
      const w = await Withdrawal.create({
        ugcUserId: req.user.id, currency, amount, phone: req.user.payoutPhone, status: 'pending',
      });
      return res.status(201).json({ ok: true, id: String(w._id) });
    } finally {
      await User.updateOne({ _id: req.user.id }, { $set: { withdrawLockUntil: null } }).catch(() => {});
    }
  } catch (err) {
    console.error('Error requesting withdrawal:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// ===== الدعم =====
// الرسايل كلام أو فويس. "اتشافت" (✓✓) بتتعلّم لما الطرف التاني يفتح المحادثة.

// GET /api/dashboard/support/status — خفيف، الويدجت بيسأله كل شوية:
// كام رسالة من الدعم لسه ماشافهاش + الدعم متصل دلوقتي ولا لأ
router.get('/api/dashboard/support/status', requireAuth, async (req, res) => {
  try {
    const [unread, last] = await Promise.all([
      SupportMessage.countDocuments({ userId: req.user.id, from: 'admin', readByUser: false }),
      SupportMessage.findOne({ userId: req.user.id, from: 'admin', readByUser: false })
        .sort({ createdAt: -1 }).select('kind body createdAt').lean(),
    ]);
    return res.json({
      unread,
      adminOnline: adminOnline(),
      // معاينة آخر رسالة مش مقروءة (للفقاعة اللي بتطلع جنب الزرار)
      latest: last ? { id: String(last._id), preview: previewOf(last).slice(0, 140), createdAt: last.createdAt } : null,
    });
  } catch (err) {
    console.error('Error loading support status:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// GET /api/dashboard/support — المحادثة. بتتعلّم مقروءة إلا لو ?peek=1
router.get('/api/dashboard/support', requireAuth, async (req, res) => {
  try {
    const messages = await SupportMessage.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    messages.reverse();

    if (req.query.peek !== '1') {
      await SupportMessage.updateMany(
        { userId: req.user.id, from: 'admin', readByUser: false },
        { $set: { readByUser: true, readAt: new Date() } }
      );
    }

    return res.json({ messages: messages.map(serializeMessage), adminOnline: adminOnline() });
  } catch (err) {
    console.error('Error loading support thread:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// POST /api/dashboard/support — العميل يبعت رسالة
router.post('/api/dashboard/support', requireAuth, async (req, res) => {
  try {
    const body = sanitizeText(req.body && req.body.body, 2000);
    if (!body) return res.status(400).json({ error: 'اكتب رسالتك الأول.' });
    const recent = await SupportMessage.countDocuments({
      userId: req.user.id, from: 'user', createdAt: { $gte: new Date(Date.now() - 3600 * 1000) },
    });
    if (recent >= 80) return res.status(429).json({ error: 'بعت رسايل كتير — استنى شوية وهنرد عليك.' });

    const msg = await SupportMessage.create({
      userId: req.user.id, from: 'user', kind: 'text', body, readByUser: true,
    });
    // "وصلتنا رسالتك" + رقم الواتساب — قبل الرد، فالعميل يلاقيهم أول ما المحادثة تتحدّث
    await sendSupportAutoReply(req.user.id, msg);
    return res.status(201).json({ message: serializeMessage(msg) });
  } catch (err) {
    console.error('Error sending support message:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر.' });
  }
});

// POST /api/dashboard/support/voice — العميل يبعت فويس
router.post('/api/dashboard/support/voice', requireAuth, (req, res, next) => {
  voiceUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'الفويس كبير — سجّل أقصر.' : 'الفويس ماوصلش، جرّب تاني.' });
    return next();
  });
}, async (req, res) => {
  try {
    if (await userVoiceFlood(req.user.id)) {
      return res.status(429).json({ error: 'بعت فويسات كتير — استنى شوية وهنرد عليك.' });
    }
    const v = await storeVoice(req.file, {
      folder: `mithaq/support-voices/${req.user.id}`,
      claimed: req.body && req.body.duration,
      where: 'upload-support-voice', path: req.originalUrl,
    });
    if (v.error) return res.status(v.status).json({ error: v.error });
    const msg = await SupportMessage.create({
      userId: req.user.id, from: 'user', kind: 'voice', body: '',
      voice: { url: v.url, publicId: v.publicId, duration: v.duration }, readByUser: true,
    });
    await sendSupportAutoReply(req.user.id, msg);
    return res.status(201).json({ message: serializeMessage(msg) });
  } catch (err) {
    console.error('Error sending support voice:', err);
    return res.status(500).json({ error: 'الفويس مابعتش، جرّب تاني.' });
  }
});

module.exports = router;
