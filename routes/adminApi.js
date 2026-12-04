// routes/adminApi.js
// كل بيانات لوحة التحكم كـ JSON. الواجهة نفسها بقت React
// (client/src/pages/admin)، فالملف ده مالوش أي علاقة بالـ HTML.
//
// كل مسار هنا وراه requireAdminSession — اللي بيتأكد من جلسة الأدمن
// ومن هيدر X-Admin-Request (middleware/adminAuth.js).
const express = require('express');
const mongoose = require('mongoose');

const { cached } = require('../utils/microCache');
const Invitation = require('../models/Invitation');
const User = require('../models/User');
const Order = require('../models/Order');
const { HAS_PROOF, hasProof } = require('../utils/orderProof');
const Rsvp = require('../models/Rsvp');
const Session = require('../models/Session');
const SupportMessage = require('../models/SupportMessage');
const { NOT_AUTO } = require('../utils/supportAutoReply');
const {
  voiceUpload, serializeMessage, previewOf, storeVoice, touchAdmin,
} = require('../utils/support');
const AdminAudit = require('../models/AdminAudit');
const Track = require('../models/Track');
const SiteTotals = require('../models/SiteTotals');
const WhatsAppState = require('../models/WhatsAppState');
const WhatsAppOutbox = require('../models/WhatsAppOutbox');
const waOutbox = require('../utils/whatsapp/outbox');
const Withdrawal = require('../models/Withdrawal');
const Presence = require('../models/Presence');
const Visit = require('../models/Visit');
const Campaign = require('../models/Campaign');
const SiteDeviceDay = require('../models/SiteDeviceDay');
const AdminPin = require('../models/AdminPin');
const { activatedRangeFilter, getRates } = require('../utils/finance');
const { removalPreview, archiveForUser } = require('../utils/packageRemoval');
const { cairoParts, cairoWallToDate } = require('../utils/cairoTime');
const {
  onlineUserIds, allOnlineUserIds, onlineSince, liveCounts, cairoTodayStart, cairoMonthStart, ONLINE_WINDOW_MS,
} = require('../utils/presence');
const { computeUgcStats, generateReferralCode, round2 } = require('../utils/ugc');
const { cleanupExpiredInvitations, buildFilter, paidOwnerIds, DEFAULT_GRACE_DAYS } = require('../utils/cleanupExpired');
const { TEMPLATES } = require('../templates/registry');
const {
  getHiddenTemplateIds, setHiddenTemplateIds, getTemplateLayout, setTemplateLayout, sortByOrder,
} = require('../utils/siteConfig');
const {
  getPackage, PACKAGES, packageAllowedInCountry, EDIT_WINDOW_DAYS, editDaysFor,
} = require('../packages/registry');
const PricingSettings = require('../models/PricingSettings');
const {
  getPaymentSettings, updatePaymentSettings, TAPTAP_COUNTRIES, SEPA_COUNTRIES, sepaAllowed,
} = require('../utils/paymentSettings');
const {
  getPricingSettings, getPricingSettingsCached, priceFor, clampPercent,
  invalidateCache: invalidatePricingCache,
  listPriceFor, isPackageEnabled, savePackagePrices, savePricingPage, cairoDayOf,
  discountPercentFor, MAX_PRICE,
} = require('../utils/pricing');
const { sanitizeText } = require('../utils/sanitize');
const { phoneSearchClauses, normalizePhone, phoneOwnerFilter } = require('../utils/phone');
const { hashPassword } = require('../utils/password');
const { isValidPassword } = require('../utils/validators');
const {
  editUntilAfterActivation, extendEditUntil, editWindowInfo,
} = require('../utils/editWindow');
const { logAdminAction } = require('../utils/adminAudit');
const { requireAdminSession, destroyOtherAdminSessions } = require('../middleware/adminAuth');
const twoFactor = require('../utils/adminTwoFactor');
const metaCapi = require('../utils/metaCapi');
const { clientWhereAndDevices } = require('../utils/clientProfile');

const router = express.Router();

// كل الأرباح بتتحسب بالعملتين على حدة — مفيش سعر صرف ثابت نعتمد عليه،
// وجمع جنيه على دولار في رقم واحد بيدي رقم كذّاب.
const CURRENCIES = ['EGP', 'USD', 'SAR', 'EUR'];

/**
 * بيحفظ حقول محددة من حساب العميل — بدل `user.save()`.
 *
 * ليه ده مهم: `user.save()` بيعمل تحقق على المستند **كله**. يعني حساب
 * قديم اتسجّل قبل ما نضيف حقل مطلوب (زي `country`) أو فيه قيمة مش
 * مطابقة للسكيما الحالية، أي إجراء إداري عليه كان بيقع بـ 500 — حتى لو
 * اللي بنغيّره حاجة تانية خالص. الأدمن كان بيشوف "حصل خطأ في السيرفر"
 * ومايعرفش السبب.
 *
 * الحل: نكتب الحقول المقصودة لوحدها. `runValidators` بيتأكد من اللي
 * بنكتبه هو بس، والباقي من المستند القديم مابيتلمسش.
 */
async function saveUserFields(user, fields) {
  await User.updateOne({ _id: user._id }, { $set: fields }, { runValidators: true });
}

/** الاشتراك بعد التعديل، جاهز للكتابة (من غير خصائص Mongoose الداخلية) */
function subscriptionOf(user) {
  const sub = (user.toObject ? user.toObject() : user).subscription || {};
  return {
    packageId: sub.packageId || null,
    invitationsLeft: sub.invitationsLeft || 0,
    activatedAt: sub.activatedAt || null,
    status: sub.status || 'active',
    suspendedAt: sub.suspendedAt || null,
    adminNote: sub.adminNote || '',
    // بيتكتب هنا لأن الكتابة بتستبدل الاشتراك كله — لو اتنسى هنا أي إجراء
    // من اللوحة كان هيمسح تاريخ انتهاء التعديل من غير ما حد يلاحظ
    editUntil: sub.editUntil || null,
    cancelledAt: sub.cancelledAt || null,
  };
}

/** بيهرّب أي حرف خاص بالـ regex عشان نص البحث يتعامل كنص عادي */
function escapeRegex(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** الفترة المطلوبة بالأيام — 7/30/90/365، والافتراضي 30 */
// كل أيام اللوحة بتوقيت مصر — زي لوحة "النهارده" بالظبط. قبل كده الرسوم
// كانت بتعدّ اليوم بتوقيت السيرفر (UTC، متأخر 2–3 ساعات)، فرقم "سجّلوا
// النهارده" فوق كان بيختلف عن آخر نقطة في رسم التسجيلات تحت.
const CAIRO_TZ = 'Africa/Cairo';
/** مفتاح اليوم (YYYY-MM-DD) بتوقيت مصر */
function cairoDayKey(date) {
  const p = cairoParts(date);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** الدعوات اللي اتنشرت من لحظة معيّنة (publishedAt، والقديمة من غيره بتاريخ إنشائها) */
function publishedSince(from) {
  return { status: 'published', $or: [{ publishedAt: { $gte: from } }, { publishedAt: null, createdAt: { $gte: from } }] };
}

/** جاي منين: إعلان (اسم الحملة) / مسوّق / مباشر — للشارة جنب اسم العميل */
async function sourcesFor(users) {
  const codes = [...new Set(users.map((u) => u.campaign).filter(Boolean))];
  const cmps = codes.length ? await Campaign.find({ code: { $in: codes } }).select('code name').lean() : [];
  const names = new Map(cmps.map((c) => [c.code, c.name]));
  return (u) => (u.campaign
    ? { type: 'ad', code: u.campaign, name: names.get(u.campaign) || u.campaign }
    : u.referredBy ? { type: 'ugc', code: u.referredBy } : { type: 'direct' });
}

const signupOf = (u) => (u.googleId ? (u.passwordHash ? 'both' : 'google') : 'email');

function periodOf(req) {
  const days = parseInt(req.query.period, 10);
  const allowed = [7, 30, 90, 365];
  const period = allowed.includes(days) ? days : 30;
  // بداية أول يوم في الفترة بتوقيت مصر
  const p = cairoParts(new Date());
  const from = cairoWallToDate(p.year, p.month - 1, p.day - (period - 1), 0, 0);
  return { period, from };
}

/** بيحوّل نتيجة تجميع يومية لسلسلة كاملة من غير أيام ناقصة */
function fillDailySeries(rows, from, days, valueKeys) {
  const byDay = {};
  rows.forEach((r) => { byDay[r._id] = r; });

  const out = [];
  for (let i = 0; i < days; i++) {
    // نص اليوم (12 الضهر) عشان تغيير التوقيت الصيفي مايوقعناش في يوم غلط
    const key = cairoDayKey(new Date(from.getTime() + i * 86400000 + 12 * 3600000));
    const row = byDay[key] || {};
    const point = { date: key };
    valueKeys.forEach((k) => { point[k] = row[k] || 0; });
    out.push(point);
  }
  return out;
}

/** تجميع يومي موحّد لأي مجموعة، بتوقيت مصر */
function dailyGroup(dateField, extraFields = {}) {
  return {
    $group: {
      _id: { $dateToString: { format: '%Y-%m-%d', date: `$${dateField}`, timezone: CAIRO_TZ } },
      count: { $sum: 1 },
      ...extraFields,
    },
  };
}

// ==========================================================================
// نظرة عامة — الأرقام الكبيرة + الرسوم البيانية
// ==========================================================================
router.get('/admin/api/overview', requireAdminSession, async (req, res) => {
  try {
    const { period, from } = periodOf(req);

    const [
      totalUsers, premiumUsers, blockedUsers, suspendedSubs,
      totalInvitations, draftInvitations, premiumInvitations,
      viewsAgg, totalRsvps, pendingOrders,
      revenueAll, revenuePeriod,
      usersSeries, invitationsSeries, ordersSeries, rsvpSeries,
      byTemplate, byPackage, byCountry, totals,
      byTemplatePeriod, byPackagePeriod,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ 'subscription.packageId': { $ne: null } }),
      User.countDocuments({ isBlocked: true }),
      User.countDocuments({ 'subscription.status': 'suspended' }),

      Invitation.countDocuments({ status: { $ne: 'draft' } }),
      Invitation.countDocuments({ status: 'draft' }),
      Invitation.countDocuments({ isPremium: true, status: { $ne: 'draft' } }),

      // إجماليات من أول يوم بتلفّ على كل الدعوات/العملاء — بتتحسب مرة كل 5 دقايق (utils/microCache.js)
      cached('ov:views', 300000, () => Invitation.aggregate([{ $group: { _id: null, total: { $sum: '$viewCount' } } }])),
      Rsvp.countDocuments({}),
      Order.countDocuments({ status: 'pending' }),

      // الأرباح = الطلبات المفعّلة بس (اللي استلمت فلوسها فعلًا)
      Order.aggregate([
        { $match: { status: 'activated' } },
        { $group: { _id: '$currency', total: { $sum: '$price' }, count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { status: 'activated', activatedAt: { $gte: from } } },
        { $group: { _id: '$currency', total: { $sum: '$price' }, count: { $sum: 1 } } },
      ]),

      User.aggregate([{ $match: { createdAt: { $gte: from } } }, dailyGroup('createdAt')]),
      Invitation.aggregate([
        { $match: { createdAt: { $gte: from }, status: { $ne: 'draft' } } },
        dailyGroup('createdAt', { premium: { $sum: { $cond: ['$isPremium', 1, 0] } } }),
      ]),
      Order.aggregate([
        { $match: { status: 'activated', activatedAt: { $gte: from } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$activatedAt', timezone: CAIRO_TZ } },
            count: { $sum: 1 },
            egp: { $sum: { $cond: [{ $eq: ['$currency', 'EGP'] }, '$price', 0] } },
            usd: { $sum: { $cond: [{ $eq: ['$currency', 'USD'] }, '$price', 0] } },
            sar: { $sum: { $cond: [{ $eq: ['$currency', 'SAR'] }, '$price', 0] } }, eur: { $sum: { $cond: [{ $eq: ['$currency', 'EUR'] }, '$price', 0] } },
          },
        },
      ]),
      Rsvp.aggregate([
        { $match: { createdAt: { $gte: from } } },
        dailyGroup('createdAt', { yes: { $sum: { $cond: ['$attending', 1, 0] } } }),
      ]),

      cached('ov:byTemplate', 300000, () => Invitation.aggregate([
        { $match: { templateId: { $ne: null }, status: { $ne: 'draft' } } },
        { $group: { _id: '$templateId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ])),
      Order.aggregate([
        { $match: { status: 'activated' } },
        { $group: { _id: '$packageId', count: { $sum: 1 }, egp: { $sum: { $cond: [{ $eq: ['$currency', 'EGP'] }, '$price', 0] } }, usd: { $sum: { $cond: [{ $eq: ['$currency', 'USD'] }, '$price', 0] } }, sar: { $sum: { $cond: [{ $eq: ['$currency', 'SAR'] }, '$price', 0] } }, eur: { $sum: { $cond: [{ $eq: ['$currency', 'EUR'] }, '$price', 0] } } } },
        { $sort: { count: -1 } },
      ]),
      // العملاء حسب الدولة: كام واحد مسجّل، وكام منهم دفع
      cached('ov:byCountry', 300000, () => User.aggregate([
        {
          $group: {
            _id: '$country',
            count: { $sum: 1 },
            paid: { $sum: { $cond: [{ $ifNull: ['$subscription.packageId', false] }, 1, 0] } },
          },
        },
        { $sort: { count: -1, _id: 1 } },
      ])),
      SiteTotals.findOne({ key: 'default' }).lean(),

      // نفس التوزيعين بس جوه الفترة المختارة — عشان المالك يشوف جنب كل
      // تصميم/باقة "كام في آخر 30 يوم" مش الإجمالي بس
      Invitation.aggregate([
        { $match: { templateId: { $ne: null }, status: { $ne: 'draft' }, createdAt: { $gte: from } } },
        { $group: { _id: '$templateId', count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { status: 'activated', activatedAt: { $gte: from } } },
        { $group: { _id: '$packageId', count: { $sum: 1 } } },
      ]),
    ]);

    // الدعوات المجانية المنتهية بتتمسح (utils/cleanupExpired.js) وأرقامها
    // بتتحفظ في SiteTotals — فبنضيفها هنا عشان الأرقام والرسوم ماتنقصش
    const ar = totals || {};
    const withArchived = (rows, map, extra = {}) => {
      const byDay = {};
      rows.forEach((r) => { byDay[r._id] = { ...r }; });
      Object.entries(map || {}).forEach(([day, n]) => {
        if (!byDay[day]) byDay[day] = { _id: day, count: 0 };
        byDay[day].count += n;
        Object.entries(extra).forEach(([k, m]) => { byDay[day][k] = (byDay[day][k] || 0) + ((m || {})[day] || 0); });
      });
      return Object.values(byDay);
    };
    const tplCounts = {};
    byTemplate.forEach((r) => { tplCounts[r._id] = r.count; });
    Object.entries(ar.archivedByTemplate || {}).forEach(([id, n]) => {
      if (id !== 'unknown') tplCounts[id] = (tplCounts[id] || 0) + n;
    });
    // كل التصاميم تظهر في الترتيب — حتى اللي محدش استخدمه لسه (صفر)، عشان
    // المالك يعرف أنهي تصميم مش ماشي
    TEMPLATES.forEach((t) => { if (!(t.id in tplCounts)) tplCounts[t.id] = 0; });
    const tplPeriod = {};
    byTemplatePeriod.forEach((r) => { tplPeriod[r._id] = r.count; });
    const pkgPeriod = {};
    byPackagePeriod.forEach((r) => { pkgPeriod[r._id] = r.count; });
    // وكل الباقات كمان، حتى اللي ماتباعتش
    const pkgRows = [...byPackage];
    PACKAGES.forEach((p) => {
      if (!pkgRows.some((r) => r._id === p.id)) pkgRows.push({ _id: p.id, count: 0, egp: 0, usd: 0, sar: 0, eur: 0 });
    });
    pkgRows.sort((a, b) => b.count - a.count);
    const templatesAll = Object.entries(tplCounts)
      .map(([id, count]) => ({ _id: id, count }))
      .sort((a, b) => b.count - a.count || String(a._id).localeCompare(String(b._id)));

    const revenueBy = (rows) => CURRENCIES.reduce((acc, c) => {
      const found = rows.find((r) => r._id === c);
      acc[c] = { total: found ? found.total : 0, orders: found ? found.count : 0 };
      return acc;
    }, {});

    return res.json({
      period,
      from,
      kpis: {
        users: totalUsers,
        premiumUsers,
        blockedUsers,
        suspendedSubs,
        invitations: totalInvitations + (ar.archivedInvitations || 0),
        draftInvitations,
        premiumInvitations,
        views: (viewsAgg[0] ? viewsAgg[0].total : 0) + (ar.archivedViews || 0),
        rsvps: totalRsvps + (ar.archivedRsvps || 0),
        pendingOrders,
      },
      // rates: أسعار الصرف اللي المالك حاطها في صفحة الأرباح (جنيه لكل وحدة) — عشان "الإجمالي بالجنيه" في النظرة العامة
      revenue: { all: revenueBy(revenueAll), period: revenueBy(revenuePeriod), rates: await getRates().catch(() => null) },
      series: {
        users: fillDailySeries(usersSeries, from, period, ['count']),
        invitations: fillDailySeries(withArchived(invitationsSeries, ar.archivedDaily), from, period, ['count', 'premium']),
        revenue: fillDailySeries(ordersSeries, from, period, ['count', 'egp', 'usd']),
        rsvps: fillDailySeries(withArchived(rsvpSeries, ar.archivedRsvpDaily, { yes: ar.archivedRsvpYesDaily }), from, period, ['count', 'yes']),
      },
      breakdown: {
        templates: templatesAll.map((r) => {
          const tpl = TEMPLATES.find((x) => x.id === r._id);
          return {
            // اسم التصميم في الريجستري نص عادي (مش {ar,en}) — قبل كده كان بيبان الـ id
            id: r._id,
            label: (tpl && (typeof tpl.name === 'string' ? tpl.name : (tpl.name.ar || tpl.name.en))) || r._id,
            count: r.count, periodCount: tplPeriod[r._id] || 0,
          };
        }),
        packages: pkgRows.map((r) => {
          const pkg = getPackage(r._id);
          return {
            id: r._id,
            label: pkg ? (pkg.name.ar || pkg.name.en) : r._id,
            count: r.count, egp: r.egp, usd: r.usd, sar: r.sar || 0, eur: r.eur || 0,
            periodCount: pkgPeriod[r._id] || 0,
          };
        }),
        // أول 12 دولة، والباقي مجمّعين في سطر واحد
        countries: byCountry.slice(0, 12).map((r) => ({ id: r._id || '', count: r.count, paid: r.paid })),
        countriesOther: byCountry.slice(12).reduce((acc, r) => ({
          countries: acc.countries + 1, count: acc.count + r.count, paid: acc.paid + r.paid,
        }), { countries: 0, count: 0, paid: 0 }),
        countriesTotal: byCountry.length,
      },
    });
  } catch (err) {
    console.error('Error building admin overview:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// اللحظة دي — مين على الموقع دلوقتي + أرقام النهارده (بتوقيت مصر)
// اللوحة بتسأل كل 15 ثانية، فالاستعلامات هنا خفيفة ومتفهرسة.
// ==========================================================================
router.get('/admin/api/live', requireAdminSession, async (req, res) => {
  try {
    const todayStart = cairoTodayStart();
    const todayKey = (() => { const q = cairoParts(new Date()); return `${q.year}-${String(q.month).padStart(2, '0')}-${String(q.day).padStart(2, '0')}`; })();
    const [online, onlineRows, signupsToday, ordersToday, invitationsToday, pendingToday, activeToday, returningToday, devicesToday, newDevicesToday] = await Promise.all([
      liveCounts(),
      Presence.find({ lastSeen: { $gte: onlineSince() }, userId: { $ne: null } })
        .sort({ lastSeen: -1 }).limit(30).lean(),
      User.countDocuments({ createdAt: { $gte: todayStart } }),
      Order.aggregate([
        { $match: { status: 'activated', activatedAt: { $gte: todayStart } } },
        { $group: { _id: '$currency', total: { $sum: '$price' }, count: { $sum: 1 } } },
      ]),
      Invitation.countDocuments(publishedSince(todayStart)),
      Order.countDocuments({ createdAt: { $gte: todayStart } }),
      // فتحوا الموقع النهارده (أي حد مسجّل) — ومنهم اللي مسجّل من قبل النهارده
      User.countDocuments({ lastSeenAt: { $gte: todayStart } }),
      User.countDocuments({ lastSeenAt: { $gte: todayStart }, createdAt: { $lt: todayStart } }),
      // كام جهاز شاف الموقع النهارده (زوار + عملاء) — صفحة التحليلات
      SiteDeviceDay.countDocuments({ day: todayKey }),
      SiteDeviceDay.countDocuments({ day: todayKey, newDevice: true }),
    ]);

    const users = onlineRows.length
      ? await User.find({ _id: { $in: onlineRows.map((r) => r.userId) } })
        .select('name email country subscription googleId passwordHash campaign referredBy createdAt').lean()
      : [];
    const byId = new Map(users.map((u) => [String(u._id), u]));
    const sourceOf = await sourcesFor(users);

    const money = (c) => {
      const row = ordersToday.find((r) => r._id === c);
      return { total: row ? row.total : 0, orders: row ? row.count : 0 };
    };

    return res.json({
      at: new Date(),
      windowSeconds: Math.round(ONLINE_WINDOW_MS / 1000),
      online,
      onlineUsers: onlineRows.map((r) => {
        const u = byId.get(String(r.userId));
        if (!u) return null;
        return {
          id: String(u._id),
          name: u.name,
          email: u.email,
          country: u.country,
          isPremium: !!(u.subscription && u.subscription.packageId),
          path: r.path || '/',
          lastSeen: r.lastSeen,
          signup: signupOf(u),
          source: sourceOf(u),
          newToday: u.createdAt >= todayStart,
        };
      }).filter(Boolean),
      today: {
        signups: signupsToday,
        activeUsers: activeToday,
        devices: devicesToday,
        newDevices: newDevicesToday,
        returning: returningToday,
        invitations: invitationsToday,
        orders: pendingToday,
        revenue: { EGP: money('EGP'), USD: money('USD'), SAR: money('SAR'), EUR: money('EUR') },
      },
    });
  } catch (err) {
    console.error('Error loading live stats:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الأرباح شهر بشهر (بتوقيت مصر) — كل عملة لوحدها، ومعاها عدد الطلبات
// والتسجيلات في نفس الشهر. الطلبات المفعّلة بس (اللي الفلوس وصلت فعلًا).
// ==========================================================================
router.get('/admin/api/revenue-monthly', requireAdminSession, async (req, res) => {
  try {
    const months = Math.max(1, Math.min(36, parseInt(req.query.months, 10) || 12));
    const now = new Date();
    const from = cairoMonthStart(now, months - 1);
    const monthKey = (field) => ({ $dateToString: { format: '%Y-%m', date: field, timezone: 'Africa/Cairo' } });

    const [orders, signups, firstOrder] = await Promise.all([
      Order.aggregate([
        { $match: { status: 'activated', activatedAt: { $gte: from } } },
        {
          $group: {
            _id: monthKey('$activatedAt'),
            egp: { $sum: { $cond: [{ $eq: ['$currency', 'EGP'] }, '$price', 0] } },
            usd: { $sum: { $cond: [{ $eq: ['$currency', 'USD'] }, '$price', 0] } },
            sar: { $sum: { $cond: [{ $eq: ['$currency', 'SAR'] }, '$price', 0] } }, eur: { $sum: { $cond: [{ $eq: ['$currency', 'EUR'] }, '$price', 0] } },
            egpOrders: { $sum: { $cond: [{ $eq: ['$currency', 'EGP'] }, 1, 0] } },
            usdOrders: { $sum: { $cond: [{ $eq: ['$currency', 'USD'] }, 1, 0] } },
            sarOrders: { $sum: { $cond: [{ $eq: ['$currency', 'SAR'] }, 1, 0] } },
            eurOrders: { $sum: { $cond: [{ $eq: ['$currency', 'EUR'] }, 1, 0] } },
          },
        },
      ]),
      User.aggregate([
        { $match: { createdAt: { $gte: from } } },
        { $group: { _id: monthKey('$createdAt'), count: { $sum: 1 } } },
      ]),
      Order.findOne({ status: 'activated', activatedAt: { $ne: null } }).sort({ activatedAt: 1 }).select('activatedAt').lean(),
    ]);

    const o = new Map(orders.map((r) => [r._id, r]));
    const s = new Map(signups.map((r) => [r._id, r.count]));
    const list = [];
    for (let i = months - 1; i >= 0; i -= 1) {
      const start = cairoMonthStart(now, i);
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit' }).format(new Date(start.getTime() + 12 * 3600 * 1000));
      const key = parts.slice(0, 7);
      const row = o.get(key) || {};
      list.push({
        month: key,
        egp: row.egp || 0,
        usd: row.usd || 0,
        sar: row.sar || 0,
        eur: row.eur || 0,
        egpOrders: row.egpOrders || 0,
        usdOrders: row.usdOrders || 0,
        sarOrders: row.sarOrders || 0,
        eurOrders: row.eurOrders || 0,
        orders: (row.egpOrders || 0) + (row.usdOrders || 0) + (row.sarOrders || 0) + (row.eurOrders || 0),
        signups: s.get(key) || 0,
        current: i === 0,
      });
    }
    const sum = (k) => list.reduce((a, r) => a + r[k], 0);
    return res.json({
      months: list,
      totals: { egp: sum('egp'), usd: sum('usd'), sar: sum('sar'), eur: sum('eur'), orders: sum('orders'), signups: sum('signups') },
      firstSale: firstOrder ? firstOrder.activatedAt : null,
    });
  } catch (err) {
    console.error('Error loading monthly revenue:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// العملاء
// ==========================================================================
router.get('/admin/api/users', requireAdminSession, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const status = String(req.query.status || 'all');
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = 25;

    const filter = {};
    if (q) {
      const re = new RegExp(escapeRegex(q), 'i');
      // بالاسم أو الإيميل أو الموبايل (بأي شكل اتكتب: 010… أو +20…)
      filter.$or = [{ name: re }, { email: re }, { phone: re }, ...phoneSearchClauses(q)];
    }
    if (status === 'premium') filter['subscription.packageId'] = { $ne: null };
    if (status === 'free') filter['subscription.packageId'] = null;
    if (status === 'suspended') filter['subscription.status'] = 'suspended';
    if (status === 'blocked') filter.isBlocked = true;
    // المتصلين دلوقتي بس — من سجل الحضور (نفس اللي في النظرة العامة و"مباشر")
    if (status === 'online') filter._id = { $in: await allOnlineUserIds() };
    // طريقة التسجيل: بجوجل (فيه googleId) ولا بالإيميل والباسورد
    if (status === 'google') filter.googleId = { $exists: true, $ne: null };
    if (status === 'email') filter.$and = [{ $or: [{ googleId: { $exists: false } }, { googleId: null }] }];
    // النهارده (بتوقيت مصر): سجّلوا النهارده / فتحوا الموقع النهارده (أي حد مسجّل)
    const todayStart = cairoTodayStart();
    if (status === 'today') filter.createdAt = { $gte: todayStart };
    if (status === 'activeToday') filter.lastSeenAt = { $gte: todayStart };

    // "الأكثر زيارة": الترتيب بعدد مرات فتح الموقع بدل الأحدث تسجيلًا
    const sort = status === 'visits' ? { visitCount: -1, createdAt: -1 }
      : status === 'activeToday' ? { lastSeenAt: -1 } : { createdAt: -1 };
    if (status === 'visits') filter.visitCount = { $gt: 0 };

    const [users, total, googleTotal] = await Promise.all([
      User.find(filter)
        .sort(sort)
        .skip((page - 1) * perPage)
        .limit(perPage)
        .select('name email country phone subscription isBlocked createdAt lastSeenAt visitCount googleId passwordHash campaign referredBy')
        .lean(),
      User.countDocuments(filter),
      User.countDocuments({ googleId: { $exists: true, $ne: null } }),
    ]);

    const ids = users.map((u) => u._id);
    const invCounts = await Invitation.aggregate([
      { $match: { ownerId: { $in: ids } } },
      {
        $group: {
          _id: '$ownerId',
          total: { $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 0, 1] } },
          premium: { $sum: { $cond: ['$isPremium', 1, 0] } },
          drafts: { $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 1, 0] } },
        },
      },
    ]);
    const byUser = invCounts.reduce((acc, r) => { acc[String(r._id)] = r; return acc; }, {});
    const sourceOf = await sourcesFor(users);
    const onNow = await onlineUserIds(ids);
    // في "فتحوا الموقع النهارده": كام واحد منهم رجع (مسجّل من قبل النهارده)
    const returningCount = status === 'activeToday'
      ? await User.countDocuments({ ...filter, createdAt: { $lt: todayStart } }) : undefined;

    return res.json({
      page,
      perPage,
      total,
      returningCount,
      pages: Math.max(1, Math.ceil(total / perPage)),
      googleTotal,
      users: users.map((u) => {
        const sub = u.subscription || {};
        const pkg = sub.packageId ? getPackage(sub.packageId) : null;
        const counts = byUser[String(u._id)] || { total: 0, premium: 0, drafts: 0 };
        return {
          id: String(u._id),
          name: u.name,
          email: u.email,
          country: u.country,
          phone: u.phone || '',
          isPremium: !!sub.packageId,
          isSuspended: sub.status === 'suspended',
          isBlocked: !!u.isBlocked,
          packageId: sub.packageId || null,
          packageName: pkg ? (pkg.name.ar || pkg.name.en) : null,
          invitationsLeft: sub.invitationsLeft || 0,
          activatedAt: sub.activatedAt || null,
          ...(sub.packageId ? editWindowInfo(sub) : {}),
          invitations: counts.total,
          premiumInvitations: counts.premium,
          drafts: counts.drafts,
          createdAt: u.createdAt,
          // فاتح الموقع دلوقتي؟ وآخر مرة فتحه
          online: onNow.has(String(u._id)),
          lastSeenAt: u.lastSeenAt || null,
          visitCount: u.visitCount || 0,
          // 'google' = بيدخل بجوجل بس، 'both' = عنده باسورد كمان وربط جوجل، 'email' = إيميل وباسورد
          signup: signupOf(u),
          source: sourceOf(u),
          newToday: u.createdAt >= todayStart,
        };
      }),
    });
  } catch (err) {
    console.error('Error listing users:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ملف العميل الكامل — كل حاجة عنه في طلب واحد
router.get('/admin/api/users/:id', requireAdminSession, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash').lean();
    if (!user) return res.status(404).json({ error: 'العميل ده مش موجود.' });

    const [invitations, orders, supportCount, sessions] = await Promise.all([
      Invitation.find({ ownerId: user._id })
        .sort({ updatedAt: -1, createdAt: -1 }).limit(50)
        .select('shortId templateId brideNameAr groomNameAr weddingDateTime viewCount isPremium status createdAt updatedAt')
        .lean(),
      Order.find({ userId: user._id }).sort({ createdAt: -1 }).limit(50).lean(),
      SupportMessage.countDocuments({ userId: user._id }),
      Session.countDocuments({ userId: user._id, expiresAt: { $gt: new Date() } }),
    ]);

    const shortIds = invitations.map((i) => i.shortId);
    const rsvps = shortIds.length
      ? await Rsvp.aggregate([
        { $match: { shortId: { $in: shortIds } } },
        { $group: { _id: null, total: { $sum: 1 }, yes: { $sum: { $cond: ['$attending', 1, 0] } } } },
      ])
      : [];

    const sub = user.subscription || {};
    const pkg = sub.packageId ? getPackage(sub.packageId) : null;

    // إجمالي اللي دفعه فعلًا
    const paid = {};
    CURRENCIES.forEach((c) => {
      paid[c] = orders
        .filter((o) => o.status === 'activated' && o.currency === c)
        .reduce((sum, o) => sum + (o.price || 0), 0);
    });

    // طريقة التسجيل (الباسورد نفسه مش بيطلع — بس هل فيه باسورد ولا لأ)
    const hasPassword = !!(await User.exists({ _id: user._id, passwordHash: { $nin: ['', null] } }));
    // منين وداخل بإيه وإمتى (utils/clientProfile.js)
    const profile = await clientWhereAndDevices(user);

    return res.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        country: user.country,
        phone: user.phone || '',
        createdAt: user.createdAt,
        signup: user.googleId ? (hasPassword ? 'both' : 'google') : 'email',
        online: (await onlineUserIds([user._id])).has(String(user._id)),
        lastSeenAt: user.lastSeenAt || null,
        isBlocked: !!user.isBlocked,
        blockedAt: user.blockedAt || null,
        activeSessions: sessions,
        visitCount: user.visitCount || 0,
        firstVisitAt: user.firstVisitAt || null,
        // جه من لينك إعلان؟ (كود الإعلان — صفحة الإعلانات)
        campaign: user.campaign || null,
        where: profile.where,
        device: profile.device,
        visitHours: profile.hours,
        subscription: {
          packageId: sub.packageId || null,
          packageName: pkg ? (pkg.name.ar || pkg.name.en) : null,
          invitationsLeft: sub.invitationsLeft || 0,
          activatedAt: sub.activatedAt || null,
          status: sub.packageId ? (sub.status || 'active') : 'none',
          suspendedAt: sub.suspendedAt || null,
          adminNote: sub.adminNote || '',
          ...editWindowInfo(sub),
        },
        ugc: {
          isUgc: !!user.isUgc,
          referralCode: user.referralCode || null,
          commissionRate: user.commissionRate || 0,
          payoutPhone: user.payoutPhone || '',
          referredBy: user.referredBy || null,
          stats: user.isUgc ? await computeUgcStats(user) : null,
        },
      },
      totals: {
        invitations: invitations.filter((i) => i.status !== 'draft').length,
        drafts: invitations.filter((i) => i.status === 'draft').length,
        views: invitations.reduce((s, i) => s + (i.viewCount || 0), 0),
        rsvps: rsvps[0] ? rsvps[0].total : 0,
        rsvpYes: rsvps[0] ? rsvps[0].yes : 0,
        supportMessages: supportCount,
        paid,
      },
      invitations: invitations.map((i) => ({
        shortId: i.shortId,
        templateId: i.templateId,
        names: `${i.brideNameAr || ''} & ${i.groomNameAr || ''}`.trim(),
        weddingDate: i.weddingDateTime,
        views: i.viewCount || 0,
        isPremium: !!i.isPremium,
        isDraft: i.status === 'draft',
        createdAt: i.createdAt,
        // آخر مرة العميل عدّل فيها الدعوة (للوحة التحكم)
        updatedAt: i.updatedAt || i.createdAt,
      })),
      orders: orders.map((o) => {
        const p = getPackage(o.packageId);
        return {
          id: String(o._id),
          packageId: o.packageId,
          packageName: p ? (p.name.ar || p.name.en) : o.packageId,
          price: o.price,
          currency: o.currency,
          status: o.status,
          paymentProofUrl: o.paymentProofUrl || null,
          paymentSenderPhone: o.paymentSenderPhone || null,
          createdAt: o.createdAt,
          activatedAt: o.activatedAt || null,
        };
      }),
    });
  } catch (err) {
    console.error('Error loading user profile:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// زيارات العميل للموقع (كل جلسة تصفح: بدأت إمتى، قعد قد إيه، من أنهي جهاز)
// — أحدث الأول، 30 في الصفحة
router.get('/admin/api/users/:id/visits', requireAdminSession, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'العميل ده مش موجود.' });
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = 30;
    const userId = new mongoose.Types.ObjectId(req.params.id);
    const [visits, total] = await Promise.all([
      Visit.find({ userId }).sort({ startedAt: -1 }).skip((page - 1) * perPage).limit(perPage).lean(),
      Visit.countDocuments({ userId }),
    ]);
    return res.json({
      page,
      total,
      hasMore: page * perPage < total,
      visits: visits.map((v) => ({
        id: String(v._id),
        startedAt: v.startedAt,
        lastSeenAt: v.lastSeenAt || v.startedAt,
        path: v.path || '',
        device: v.device || 'desktop',
        os: v.os || '',
      })),
    });
  } catch (err) {
    console.error('Error listing user visits:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// التحكم في اشتراك العميل: إيقاف / تشغيل / إلغاء / تعديل الرصيد / منح باقة
// اللي هيتشال لو الأدمن ضغط "ألغِ الباقة" / "إزالة الباقة نهائيًا" — شاشة التأكيد بتعرضه قبل أي حاجة
router.get('/admin/api/users/:id/removal-preview', requireAdminSession, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'العميل ده مش موجود.' });
    return res.json(await removalPreview(req.params.id));
  } catch (err) {
    console.error('Error loading removal preview:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.patch('/admin/api/users/:id/subscription', requireAdminSession, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'العميل ده مش موجود.' });

    const action = String((req.body || {}).action || '');
    const sub = user.subscription || {};
    const before = {
      packageId: sub.packageId || null,
      invitationsLeft: sub.invitationsLeft || 0,
      status: sub.status || 'active',
      editUntil: sub.editUntil || null,
    };

    if (action === 'suspend') {
      if (!sub.packageId) return res.status(400).json({ error: 'العميل ده مش مشترك أصلًا.' });
      user.subscription.status = 'suspended';
      user.subscription.suspendedAt = new Date();
    } else if (action === 'resume') {
      user.subscription.status = 'active';
      user.subscription.suspendedAt = null;
    } else if (action === 'cancel' || action === 'remove') {
      // إلغاء كامل — الرصيد بيروح والباقة بتتشال، و cancelledAt بيقفل التعديل والدعوات الجديدة خالص
      // (utils/editWindow.js — زي العميل المجاني). المسودات بتتشال (للأرشيف). "remove" = إزالة نهائية:
      // كمان كل دعواته وطلباته (utils/packageRemoval.js) — بعد ما حالة الاشتراك تتحفظ تحت.
      user.subscription = {
        packageId: null, invitationsLeft: 0, activatedAt: null,
        status: 'active', suspendedAt: null, adminNote: sub.adminNote || '',
        editUntil: null, cancelledAt: new Date(),
      };
    } else if (action === 'grant') {
      const pkg = getPackage(String((req.body || {}).packageId || ''));
      if (!pkg) return res.status(400).json({ error: 'الباقة دي مش موجودة.' });
      // مدة التعديل بتتحسب من حالة الاشتراك **قبل** المنح (before) مش بعدها
      const editUntil = editUntilAfterActivation({
        packageId: before.packageId, editUntil: before.editUntil,
      }, new Date(), editDaysFor(pkg));
      user.subscription.packageId = pkg.id;
      user.subscription.invitationsLeft = (sub.invitationsLeft || 0) + pkg.invitations;
      user.subscription.activatedAt = new Date();
      user.subscription.status = 'active';
      user.subscription.suspendedAt = null;
      user.subscription.editUntil = editUntil;
      user.subscription.cancelledAt = null;
    } else if (action === 'extendEdit') {
      // مدّ فترة التعديل (مثلًا لعميل محتاج تعديل بعد ما مدته خلصت)
      if (!sub.packageId) return res.status(400).json({ error: 'العميل ده مش مشترك أصلًا.' });
      const days = parseInt((req.body || {}).days, 10);
      if (Number.isNaN(days) || days < 1 || days > 365) {
        return res.status(400).json({ error: 'عدد الأيام لازم يكون بين 1 و 365.' });
      }
      user.subscription.editUntil = extendEditUntil({ editUntil: before.editUntil }, days);
    } else if (action === 'unlimitedEdit') {
      // تعديل مفتوح من غير حد (باقات البيزنس والقاعات مثلًا)
      if (!sub.packageId) return res.status(400).json({ error: 'العميل ده مش مشترك أصلًا.' });
      user.subscription.editUntil = null;
    } else if (action === 'setCredits') {
      const credits = parseInt((req.body || {}).invitationsLeft, 10);
      if (Number.isNaN(credits) || credits < 0 || credits > 10000) {
        return res.status(400).json({ error: 'الرصيد لازم يكون رقم بين 0 و 10000.' });
      }
      user.subscription.invitationsLeft = credits;
    } else if (action === 'note') {
      user.subscription.adminNote = sanitizeText((req.body || {}).adminNote, 500);
    } else {
      return res.status(400).json({ error: 'الإجراء ده مش معروف.' });
    }

    await saveUserFields(user, { subscription: subscriptionOf(user) });

    // بعد ما الباقة اتقفلت فعلًا: المسودات (إلغاء) أو كل الدعوات والطلبات (إزالة) للأرشيف
    let removed = null;
    if (action === 'cancel' || action === 'remove') {
      removed = await archiveForUser(user._id, action, 'admin');
    }

    logAdminAction(req, `subscription.${action}`, {
      type: 'user', id: user._id, label: user.email,
    }, {
      before,
      after: {
        packageId: user.subscription.packageId,
        invitationsLeft: user.subscription.invitationsLeft,
        status: user.subscription.status,
        editUntil: user.subscription.editUntil || null,
      },
      removed,
    });

    return res.json({ ok: true, removed });
  } catch (err) {
    console.error('Error updating subscription:', err);
    // رسالة أوضح للأدمن بدل "خطأ في السيرفر" الصمّاء — ده مسار محمي
    // بجلسة أدمن، فمفيش مشكلة إننا نقول السبب الحقيقي.
    if (err && err.name === 'ValidationError') {
      return res.status(400).json({ error: 'بيانات الاشتراك مرفوضة: ' + err.message });
    }
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// حظر / رفع الحظر عن الحساب كله
router.patch('/admin/api/users/:id/block', requireAdminSession, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'العميل ده مش موجود.' });

    const blocked = !!(req.body || {}).blocked;
    user.isBlocked = blocked;
    user.blockedAt = blocked ? new Date() : null;
    await saveUserFields(user, { isBlocked: user.isBlocked, blockedAt: user.blockedAt });

    // الحظر لازم يشتغل فورًا: بنلغي كل جلساته المفتوحة، مش بس نمنع الدخول
    // الجديد — غير كده هيفضل داخل من التاب المفتوح لحد ما الكوكي تنتهي.
    let killedSessions = 0;
    if (blocked) {
      const result = await Session.deleteMany({ userId: user._id });
      killedSessions = result.deletedCount || 0;
    } else {
      // رفع الحظر بيرجّع أجهزته كمان (حظر الجهاز في utils/banGate.js)
      try { await require('../utils/banGate').clearBansFor(user._id); } catch (e) { console.error('[ban] clear failed:', e.message); }
    }

    logAdminAction(req, blocked ? 'user.block' : 'user.unblock', {
      type: 'user', id: user._id, label: user.email,
    }, { killedSessions });

    return res.json({ ok: true, killedSessions });
  } catch (err) {
    console.error('Error blocking user:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// تغيير باسورد العميل — بيتعمل لما العميل ينسى باسورده ويطلب منك تغييره.
//
// ⚠ الباسورد الجديد بيعدّي من هنا مرة واحدة بس وبيتشفّر على طول: مفيش
// أي مكان في السيرفر بيخزّنه أو يسجّله كنص صريح — لا في سجل الإجراءات
// ولا في رسالة الدعم ولا في الـ logs. اللي بيوصل للعميل بيوصل منك إنت
// بره الموقع (واتساب/مكالمة).
//
// وبيقفل كل جلساته المفتوحة افتراضيًا: ده الصح لما السبب يكون حساب
// اتسرب أو باسورد وصل لحد غلط — من غير كده اللي داخل من تاب مفتوح
// بيفضل داخل بالباسورد القديم. تقدر تسيبها مفتوحة (keepSessions) لما
// يكون العميل معاك بيشتغل على دعوته دلوقتي ومش عايز تقطع عليه.
router.patch('/admin/api/users/:id/password', requireAdminSession, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'العميل ده مش موجود.' });

    const password = String((req.body || {}).password || '');
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: 'الباسورد لازم يكون من 8 لـ 200 حرف.' });
    }

    const passwordHash = await hashPassword(password);
    await saveUserFields(user, { passwordHash });

    // بنقفل الجلسات **بعد** ما الباسورد يتغيّر فعلًا — لو قفلناها الأول
    // وفشل الحفظ، كنا هنطلّع العميل بره على الفاضي.
    let killedSessions = 0;
    const keepSessions = !!(req.body || {}).keepSessions;
    if (!keepSessions) {
      const result = await Session.deleteMany({ userId: user._id });
      killedSessions = result.deletedCount || 0;
    }

    // رسالة في صندوق رسايله تقوله إن الباسورد اتغيّر — من غير الباسورد
    // نفسه. الرسايل دي متخزّنة كنص عادي في الداتابيز وبتفضل في حسابه
    // للأبد، فحط سر جواها غلط مهما كان مريح.
    const notify = (req.body || {}).notify !== false;
    if (notify) {
      SupportMessage.create({
        userId: user._id,
        from: 'admin',
        body: [
          'غيّرنا باسورد حسابك بناءً على طلبك.',
          '',
          keepSessions
            ? 'حسابك لسه مفتوح على أجهزتك زي ما هو، والباسورد الجديد هتستخدمه في أي تسجيل دخول جديد.'
            : 'قفلنا كل الجلسات المفتوحة للأمان، فهتحتاج تسجّل دخول من تاني بالباسورد الجديد.',
          '',
          'الباسورد الجديد بيوصلك مننا مباشرة، مش في الرسالة دي — دي مش مكان آمن لسر زي ده.',
          'ولو مش إنت اللي طلبت التغيير، ردّ عليّ هنا فورًا.',
        ].join('\n'),
        // متقرّية من ناحيتك: دي رسالة إخطار، مش عميل مستنيك ترد عليه
        readByAdmin: true,
        readByUser: false,
      }).catch((err) => {
        // الباسورد اتغيّر خلاص — رسالة إخطار فشلت مايصحّش تفشّل الإجراء
        console.error('Password-change notice failed:', err.message);
      });
    }

    // السجل بيقول **إن** الباسورد اتغيّر وإمتى وكام جلسة اتقفلت — عمره
    // ما بيقول الباسورد نفسه
    logAdminAction(req, 'user.password', {
      type: 'user', id: user._id, label: user.email,
    }, { killedSessions, keptSessions: keepSessions, notified: notify });

    return res.json({ ok: true, killedSessions });
  } catch (err) {
    console.error('Error changing user password:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// PATCH /admin/api/users/:id/phone — {phone, phoneCountry}. المالك بيغيّر رقم عميل أو يمسحه (phone: '').
// ليه: الرقم بقى إجباري ومش بيتكرر، فلو حد كتب رقم غيره غلط صاحب الرقم الحقيقي مابيعرفش يسجّل
// ("كلّمنا على واتساب") — المالك بيصلّح الرقم الغلط أو يمسحه من هنا. نفس قواعد التسجيل، والرقم القديم
// بيتحفظ في phoneRaw (لو فاضي) وفي سجل الإدارة.
router.patch('/admin/api/users/:id/phone', requireAdminSession, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('phone phoneRaw country email');
    if (!user) return res.status(404).json({ error: 'العميل ده مش موجود.' });
    const b = req.body || {};
    const before = user.phone || '';
    let phone = '';
    if (String(b.phone || '').trim()) {
      const n = normalizePhone(b.phone, b.phoneCountry || user.country);
      if (!n.ok) return res.status(400).json({ error: n.error, code: 'phone_' + n.code });
      if (await User.exists({ ...phoneOwnerFilter(n.e164), _id: { $ne: user._id } })) {
        return res.status(409).json({ error: 'الرقم ده متسجّل على عميل تاني — امسحه من عنده الأول.', code: 'phone_taken' });
      }
      phone = n.e164;
    }
    if (phone === before) return res.json({ ok: true, phone });
    const set = { phone };
    if (before && !user.phoneRaw) set.phoneRaw = before;
    try {
      await saveUserFields(user, set);
    } catch (err) {
      if (err && err.code === 11000) return res.status(409).json({ error: 'الرقم ده متسجّل على عميل تاني — امسحه من عنده الأول.', code: 'phone_taken' });
      throw err;
    }
    logAdminAction(req, phone ? 'user.phone' : 'user.phone.clear', { type: 'user', id: user._id, label: user.email }, { before, after: phone });
    return res.json({ ok: true, phone });
  } catch (err) {
    console.error('Error changing user phone:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الطلبات
// ==========================================================================
router.get('/admin/api/orders', requireAdminSession, async (req, res) => {
  try {
    const status = String(req.query.status || 'pending');
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = 25;

    // الفلاتر: إيصالات مستنية تفعيل / مستني / مفعّل / ملغي / رفعوا إيصال / الكل
    let filter = {};
    if (status === 'review') filter = { status: 'pending', ...HAS_PROOF };
    else if (['pending', 'activated', 'cancelled'].includes(status)) filter = { status };
    else if (status === 'receipt') filter = { ...HAS_PROOF };

    // الترتيب بآخر حركة على الطلب: إمتى اتطلب أو إمتى اترفع إيصاله — أيهم
    // أحدث. فالعميل اللي طلب من 3 أيام ورفع الإيصال دلوقتي بيطلع أول القايمة
    // على طول. محسوب وقت الطلب (مفيش أي تعديل على الطلبات القديمة).
    const [orders, total, review] = await Promise.all([
      Order.aggregate([
        { $match: filter },
        { $addFields: { activityAt: { $max: ['$createdAt', '$paymentProofAt'] } } },
        { $sort: { activityAt: -1, _id: -1 } },
        { $skip: (page - 1) * perPage },
        { $limit: perPage },
      ]),
      Order.countDocuments(filter),
      Order.countDocuments({ status: 'pending', ...HAS_PROOF }),
    ]);
    const userIds = [...new Set(orders.map((o) => String(o.userId)))];
    const users = await User.find({ _id: { $in: userIds } }).select('name email country phone').lean();
    const byId = users.reduce((acc, u) => { acc[String(u._id)] = u; return acc; }, {});

    return res.json({
      page,
      perPage,
      total,
      pages: Math.max(1, Math.ceil(total / perPage)),
      hasMore: page * perPage < total,
      // عدد الإيصالات اللي مستنية تفعيل (للعداد على التاب)
      counts: { review },
      orders: orders.map((o) => {
        const u = byId[String(o.userId)] || {};
        const pkg = getPackage(o.packageId);
        return {
          id: String(o._id),
          userId: String(o.userId),
          packageId: o.packageId,
          packageName: pkg ? (pkg.name.ar || pkg.name.en) : o.packageId,
          invitations: pkg ? pkg.invitations : 0,
          price: o.price,
          currency: o.currency,
          status: o.status,
          createdAt: o.createdAt,
          activatedAt: o.activatedAt || null,
          paymentProofUrl: o.paymentProofUrl || null,
          paymentSenderPhone: o.paymentSenderPhone || null,
          paymentProofAt: o.paymentProofAt || null,
          activityAt: o.activityAt || o.createdAt,
          user: {
            name: u.name || 'عميل محذوف', email: u.email || '',
            country: u.country || '', phone: u.phone || '',
          },
        };
      }),
    });
  } catch (err) {
    console.error('Error listing orders:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// عدد الإيصالات اللي مستنية تفعيل — للعداد اللي جنب "الطلبات" في القايمة
// الجانبية. اللوحة بتسأل كل 30 ثانية؛ استعلام عدّ واحد على فهرس الحالة.
router.get('/admin/api/orders/attention', requireAdminSession, async (req, res) => {
  try {
    const review = await Order.countDocuments({ status: 'pending', ...HAS_PROOF });
    return res.json({ review });
  } catch (err) {
    console.error('Error counting orders to review:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.post('/admin/api/orders/:id/activate', requireAdminSession, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'الطلب ده مش موجود.' });
    if (order.status !== 'pending') {
      return res.status(409).json({ error: 'الطلب ده متفعّل أو ملغي بالفعل.' });
    }

    const pkg = getPackage(order.packageId);
    if (!pkg) return res.status(400).json({ error: 'الباقة دي مش موجودة.' });

    const user = await User.findById(order.userId);
    if (!user) return res.status(404).json({ error: 'المستخدم ده مش موجود.' });

    // الرصيد بيتجمع مش بيتستبدل — لو اشترى باقة تانية، الدعوات بتتضاف
    const current = (user.subscription && user.subscription.invitationsLeft) || 0;
    // مدة التعديل الجديدة — بتتحسب من الاشتراك **قبل** ما نستبدله (utils/editWindow.js):
    // عميل جديد ← 30 يوم من دلوقتي، عميل جدّد ← بتتضاف فوق اللي فاضل،
    // عميل قديم (تعديله مفتوح) ← بيفضل مفتوح.
    // مدة الباقة نفسها (30 / 60 / 90 / مدى الحياة) — packages/registry.js
    const editUntil = editUntilAfterActivation(user.subscription, new Date(), editDaysFor(pkg));
    user.subscription = {
      packageId: pkg.id,
      invitationsLeft: current + pkg.invitations,
      activatedAt: new Date(),
      status: 'active',
      suspendedAt: null,
      adminNote: (user.subscription && user.subscription.adminNote) || '',
      editUntil,
    };
    await saveUserFields(user, { subscription: subscriptionOf(user) });

    order.status = 'activated';
    order.activatedAt = new Date();
    // العميل هيشوف "باقتك اتفعّلت" مرة واحدة أول ما يفتح الموقع
    order.notice = 'activated';
    order.noticeSeenAt = null;
    await order.save();

    logAdminAction(req, 'order.activate', {
      type: 'order', id: order._id, label: user.email,
    }, { packageId: pkg.id, price: order.price, currency: order.currency, creditsAfter: user.subscription.invitationsLeft });

    // بيكسل ميتا: ده الشراء الحقيقي (الفلوس اتأكدت). بيانات المتصفح من آخر خطوة
    // عملها العميل (الأوردر) — مش من جهازك إنت. نفس event_id اللي متصفح العميل
    // بيبعته لما يشوف "باقتك اتفعّلت" (purchase_<order>)
    // أوردر من غير فلوس (هدية/خصم 100%) مش "شراء" — مانعلّمش ميتا إنه بيع
    if (Number(order.price) > 0 && !(order.metaSent && order.metaSent.purchase)) {
      Order.updateOne({ _id: order._id }, { $set: { 'metaSent.purchase': new Date() } }).catch(() => {});
      // fbc المقصوص في الأوردرات القديمة (قبل 2026-11-16) مابيتبعتش — metaCapi.storedContext
      metaCapi.fire('Purchase', {
        eventId: 'purchase_' + order._id,
        user,
        ctx: metaCapi.storedContext(order.metaCtx),
        custom: metaCapi.orderCustom(order),
      });
    }

    return res.json({
      ok: true,
      invitationsLeft: user.subscription.invitationsLeft,
      editUntil: editUntil ? editUntil.toISOString() : null,
    });
  } catch (err) {
    console.error('Error activating order:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// إلغاء طلب — سواء كان لسه معلّق أو **متفعّل ومدفوع**.
// لو كان متفعّل، بنسحب الرصيد اللي اتضاف منه كمان، وإلا يبقى الإلغاء
// على الورق بس والعميل ماشي بالباقة.
router.post('/admin/api/orders/:id/cancel', requireAdminSession, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'الطلب ده مش موجود.' });
    if (order.status === 'cancelled') {
      return res.status(409).json({ error: 'الطلب ده ملغي بالفعل.' });
    }

    const wasActivated = order.status === 'activated';
    let creditsRemoved = 0;

    if (wasActivated) {
      const pkg = getPackage(order.packageId);
      const user = await User.findById(order.userId);
      if (user && pkg) {
        const current = (user.subscription && user.subscription.invitationsLeft) || 0;
        // بنسحب بقدر الباقة، وبحد أدنى صفر — لو كان استهلك منها فعلاً،
        // اللي اتستهلك مش هيرجع (الدعوات اتعملت خلاص)
        creditsRemoved = Math.min(current, pkg.invitations);
        user.subscription.invitationsLeft = current - creditsRemoved;

        // مالهوش طلبات مفعّلة تانية؟ يبقى مفيش باقة أصلاً
        const otherActive = await Order.countDocuments({
          userId: user._id, status: 'activated', _id: { $ne: order._id },
        });
        if (otherActive === 0) {
          user.subscription.packageId = null;
          user.subscription.activatedAt = null;
          user.subscription.editUntil = null;
          // مفيش باقة خالص → مفيش تعديل (زي إلغاء الباقة من ملف العميل)
          user.subscription.cancelledAt = new Date();
        }
        await saveUserFields(user, { subscription: subscriptionOf(user) });
      }
    }

    // رفض إيصال = إلغاء طلب كان مستني ومرفوع له إيصال. العميل بيشوف "الإيصال
    // ماتقبلش" مرة واحدة ويقدر يرفع إيصال تاني. (إلغاء باقة مفعّلة أو طلب
    // مهجور من غير إيصال مالوش رسالة.)
    const rejectedReceipt = !wasActivated && hasProof(order);
    order.status = 'cancelled';
    order.cancelledAt = new Date();
    if (rejectedReceipt) {
      order.notice = 'rejected';
      order.noticeSeenAt = null;
    } else if (order.notice === 'activated') {
      // الباقة اتلغت قبل ما يشوف رسالة التفعيل — ماينفعش يشوفها بعد كده
      order.notice = '';
    }
    await order.save();

    logAdminAction(req, wasActivated ? 'order.revoke' : 'order.cancel', {
      type: 'order', id: order._id,
    }, {
      packageId: order.packageId, price: order.price, currency: order.currency,
      wasActivated, creditsRemoved,
    });

    return res.json({ ok: true, wasActivated, creditsRemoved });
  } catch (err) {
    console.error('Error cancelling order:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// UGC (التسويق بالعمولة)
// ==========================================================================
// تفعيل/إلغاء حساب UGC + تحديد نسبة العمولة. بيولّد كود إحالة فريد أول تفعيل.
router.post('/admin/api/users/:id/ugc', requireAdminSession, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'العميل ده مش موجود.' });
    const action = String((req.body || {}).action || '');
    const before = { isUgc: !!user.isUgc, commissionRate: user.commissionRate || 0 };

    // مهم: بنستخدم updateOne مش user.save() — عشان save() بيعمل تحقق (validation)
    // على المستند كله، فأي حساب قديم فيه حقل مايوافقش السكيمة الحالية (مثلاً
    // دولة فاضية من قبل ما تبقى إجبارية) كان بيرمي خطأ. updateOne بيغيّر
    // الحقول المطلوبة بس من غير ما يلمس أو يتحقق من باقي المستند.
    let { isUgc, commissionRate, referralCode } = {
      isUgc: !!user.isUgc, commissionRate: user.commissionRate || 0, referralCode: user.referralCode || null,
    };

    if (action === 'enable' || action === 'setRate') {
      const rate = Number((req.body || {}).commissionRate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
        return res.status(400).json({ error: 'نسبة العمولة لازم تكون رقم بين 0 و 100.' });
      }
      if (action === 'setRate' && !user.isUgc) {
        return res.status(400).json({ error: 'الحساب ده مش UGC أصلًا.' });
      }
      commissionRate = rate;
      const set = { commissionRate: rate };
      if (action === 'enable') { set.isUgc = true; isUgc = true; }

      if (action === 'enable' && !referralCode) {
        // نولّد كود إحالة فريد ونحفظه؛ لو اتكرر (نادر جدًا) نجرّب تاني
        let done = false;
        for (let i = 0; i < 6 && !done; i += 1) {
          const code = generateReferralCode();
          try {
            await User.updateOne({ _id: user._id }, { $set: { ...set, referralCode: code } });
            referralCode = code; done = true;
          } catch (e) {
            if (e && e.code === 11000) continue;
            throw e;
          }
        }
        if (!done) throw new Error('could not generate a unique referralCode');
      } else {
        await User.updateOne({ _id: user._id }, { $set: set });
      }
    } else if (action === 'disable') {
      // بنسيب الكود والتاريخ زي ما هما (عشان الإحالات القديمة تفضل صح)، بس
      // الحساب مبقاش UGC — لوحته بترجع عادية.
      await User.updateOne({ _id: user._id }, { $set: { isUgc: false } });
      isUgc = false;
    } else {
      return res.status(400).json({ error: 'الإجراء ده مش معروف.' });
    }

    logAdminAction(req, `ugc.${action}`, { type: 'user', id: user._id, label: user.email }, {
      before, after: { isUgc, commissionRate, referralCode },
    });
    return res.json({ ok: true, isUgc, referralCode, commissionRate });
  } catch (err) {
    console.error('Error updating UGC:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// قائمة طلبات السحب (مع بيانات المسوّق) — بترقيم + فلتر حالة
router.get('/admin/api/withdrawals', requireAdminSession, async (req, res) => {
  try {
    const status = String(req.query.status || 'pending');
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = 25;
    const filter = ['pending', 'paid', 'rejected'].includes(status) ? { status } : {};
    const [rows, total] = await Promise.all([
      Withdrawal.find(filter).sort({ createdAt: -1 }).skip((page - 1) * perPage).limit(perPage).lean(),
      Withdrawal.countDocuments(filter),
    ]);
    const ids = [...new Set(rows.map((r) => String(r.ugcUserId)))];
    const users = await User.find({ _id: { $in: ids } }).select('name email phone country').lean();
    const byId = users.reduce((a, u) => { a[String(u._id)] = u; return a; }, {});
    return res.json({
      page, total, hasMore: page * perPage < total,
      withdrawals: rows.map((w) => {
        const u = byId[String(w.ugcUserId)] || {};
        return {
          id: String(w._id), ugcUserId: String(w.ugcUserId),
          amount: w.amount, currency: w.currency, phone: w.phone, status: w.status,
          adminNote: w.adminNote || '', createdAt: w.createdAt, resolvedAt: w.resolvedAt || null,
          user: { name: u.name || 'عميل محذوف', email: u.email || '', phone: u.phone || '', country: u.country || '' },
        };
      }),
    });
  } catch (err) {
    console.error('Error listing withdrawals:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// معالجة طلب سحب: paid (اتحوّل واتأكد) / rejected (مرفوض)
router.post('/admin/api/withdrawals/:id', requireAdminSession, async (req, res) => {
  try {
    const w = await Withdrawal.findById(req.params.id);
    if (!w) return res.status(404).json({ error: 'الطلب ده مش موجود.' });
    if (w.status !== 'pending') return res.status(409).json({ error: 'الطلب ده اتعالج بالفعل.' });
    const action = String((req.body || {}).action || '');
    if (action !== 'paid' && action !== 'rejected') {
      return res.status(400).json({ error: 'الإجراء ده مش معروف.' });
    }
    w.status = action;
    w.adminNote = sanitizeText((req.body || {}).adminNote, 300);
    w.resolvedAt = new Date();
    await w.save();
    logAdminAction(req, `withdrawal.${action}`, { type: 'withdrawal', id: w._id }, {
      amount: w.amount, currency: w.currency,
    });
    return res.json({ ok: true, status: w.status });
  } catch (err) {
    console.error('Error resolving withdrawal:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// المسوّقين (UGC) — كل حسابات العمولة + إحصائياتهم + إجمالي المستحقات
// عشان المالك يشوف مين اللي عامله UGC، وعليه فلوس قد إيه لكل واحد.
// ==========================================================================
router.get('/admin/api/ugc', requireAdminSession, async (req, res) => {
  try {
    const users = await User.find({ isUgc: true })
      .select('name email phone country payoutPhone referralCode commissionRate referralClicks createdAt subscription')
      .sort({ createdAt: -1 })
      .lean();

    const zero = () => ({ EGP: 0, USD: 0, SAR: 0, EUR: 0 });
    const totals = {
      count: users.length,
      registrations: 0,
      paidCustomers: 0,
      earned: zero(), withdrawn: zero(), pending: zero(), available: zero(),
    };

    const affiliates = [];
    for (const u of users) {
      // نفس دالة حساب أرباح لوحة المسوّق نفسها — عشان الأرقام هنا وعنده واحدة
      const stats = await computeUgcStats(u);
      affiliates.push({
        id: String(u._id),
        name: u.name || 'عميل محذوف',
        email: u.email || '',
        phone: u.phone || '',
        payoutPhone: u.payoutPhone || '',
        country: u.country || '',
        referralCode: u.referralCode || null,
        commissionRate: u.commissionRate || 0,
        createdAt: u.createdAt,
        stats,
      });
      CURRENCIES.forEach((c) => {
        totals.earned[c] = round2(totals.earned[c] + (stats.earned[c] || 0));
        totals.withdrawn[c] = round2(totals.withdrawn[c] + stats.withdrawn[c]);
        totals.pending[c] = round2(totals.pending[c] + stats.pending[c]);
        totals.available[c] = round2(totals.available[c] + stats.available[c]);
      });
      totals.registrations += stats.registrations;
      totals.paidCustomers += stats.paidCustomers;
    }

    return res.json({ affiliates, totals });
  } catch (err) {
    console.error('Error listing UGC affiliates:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الأرباح — الفلوس جت من مين (كل عميل دافع + إجمالي اللي دفعه)
// ==========================================================================
router.get('/admin/api/revenue', requireAdminSession, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = 25;
    // شهر معيّن (YYYY-MM بتوقيت مصر) أو كل الوقت
    const range = activatedRangeFilter(req.query.month);
    const match = range ? { status: 'activated', activatedAt: range } : { status: 'activated' };

    // كل عميل: مجموع اللي دفعه فعلًا (الطلبات المفعّلة بس)، وعدد طلباته، وآخر دفعة
    const groupStage = {
      $group: {
        _id: '$userId',
        egp: { $sum: { $cond: [{ $eq: ['$currency', 'EGP'] }, '$price', 0] } },
        usd: { $sum: { $cond: [{ $eq: ['$currency', 'USD'] }, '$price', 0] } },
        sar: { $sum: { $cond: [{ $eq: ['$currency', 'SAR'] }, '$price', 0] } }, eur: { $sum: { $cond: [{ $eq: ['$currency', 'EUR'] }, '$price', 0] } },
        orders: { $sum: 1 },
        lastPaidAt: { $max: '$activatedAt' },
      },
    };

    const [rows, totalsAgg, grandAgg] = await Promise.all([
      Order.aggregate([
        { $match: match },
        groupStage,
        { $sort: { egp: -1, usd: -1, sar: -1, eur: -1, lastPaidAt: -1 } },
        { $skip: (page - 1) * perPage },
        { $limit: perPage },
      ]),
      // عدد العملاء الدافعين (للترقيم)
      Order.aggregate([
        { $match: match },
        { $group: { _id: '$userId' } },
        { $count: 'n' },
      ]),
      // الإجمالي الكلي
      Order.aggregate([
        { $match: match },
        { $group: { _id: '$currency', total: { $sum: '$price' } } },
      ]),
    ]);

    const totalPayers = (totalsAgg[0] && totalsAgg[0].n) || 0;
    const userIds = rows.map((r) => r._id);
    const users = await User.find({ _id: { $in: userIds } })
      .select('name email country phone subscription createdAt').lean();
    const byId = users.reduce((acc, u) => { acc[String(u._id)] = u; return acc; }, {});

    const grand = CURRENCIES.reduce((acc, c) => {
      const f = grandAgg.find((r) => r._id === c);
      acc[c] = f ? f.total : 0;
      return acc;
    }, {});

    return res.json({
      page,
      perPage,
      totalPayers,
      pages: Math.max(1, Math.ceil(totalPayers / perPage)),
      hasMore: page * perPage < totalPayers,
      grand,
      customers: rows.map((r) => {
        const u = byId[String(r._id)] || {};
        const sub = u.subscription || {};
        const pkg = sub.packageId ? getPackage(sub.packageId) : null;
        return {
          userId: String(r._id),
          name: u.name || 'عميل محذوف',
          email: u.email || '',
          country: u.country || '',
          phone: u.phone || '',
          egp: r.egp || 0,
          usd: r.usd || 0,
          sar: r.sar || 0,
          eur: r.eur || 0,
          orders: r.orders || 0,
          lastPaidAt: r.lastPaidAt || null,
          packageName: pkg ? (pkg.name.ar || pkg.name.en) : null,
        };
      }),
    });
  } catch (err) {
    console.error('Error building revenue breakdown:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الدعوات
// ==========================================================================
router.get('/admin/api/invitations', requireAdminSession, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = 25;

    const which = String(req.query.filter || 'all');
    const parts = [];
    if (q) {
      const re = new RegExp(escapeRegex(q), 'i');
      // البحث كمان باسم/إيميل/موبايل صاحب الدعوة
      const ownerIds = (await User.find({ $or: [{ name: re }, { email: re }, { phone: re }, ...phoneSearchClauses(q)] })
        .select('_id').limit(200).lean()).map((u) => u._id);
      parts.push({ $or: [
        { shortId: re }, { brideName: re }, { groomName: re },
        { brideNameAr: re }, { groomNameAr: re }, { venueName: re },
        ...(ownerIds.length ? [{ ownerId: { $in: ownerIds } }] : []),
      ] });
    }
    // "اتنشرت النهارده" (بتوقيت مصر) — نفس الرقم اللي في النظرة العامة
    if (which === 'today') parts.push(publishedSince(cairoTodayStart()));
    const filter = parts.length ? { $and: parts } : {};

    const [invitations, total] = await Promise.all([
      Invitation.find(filter)
        .sort(which === 'today' ? { publishedAt: -1, createdAt: -1 } : { createdAt: -1 })
        .skip((page - 1) * perPage)
        .limit(perPage)
        .select('shortId templateId brideNameAr groomNameAr brideName groomName venueName weddingDateTime viewCount isPremium status ownerId createdAt publishedAt language')
        .lean(),
      Invitation.countDocuments(filter),
    ]);

    const ownerIds = [...new Set(invitations.map((i) => i.ownerId).filter(Boolean).map(String))];
    const owners = await User.find({ _id: { $in: ownerIds } }).select('name email').lean();
    const byOwner = owners.reduce((acc, u) => { acc[String(u._id)] = u; return acc; }, {});

    return res.json({
      page, perPage, total, pages: Math.max(1, Math.ceil(total / perPage)),
      invitations: invitations.map((i) => {
        const tpl = TEMPLATES.find((x) => x.id === i.templateId);
        const owner = i.ownerId ? byOwner[String(i.ownerId)] : null;
        return {
          shortId: i.shortId,
          // اسم التصميم في الريجستري نص عادي — قبل كده كان بيطلع فاضي هنا
          templateName: tpl ? (typeof tpl.name === 'string' ? tpl.name : (tpl.name.ar || tpl.name.en)) : (i.templateId || 'تصميم قديم'),
          language: i.language || '',
          publishedAt: i.status === 'draft' ? null : (i.publishedAt || i.createdAt),
          namesAr: `${i.brideNameAr || ''} & ${i.groomNameAr || ''}`.trim(),
          namesEn: `${i.brideName || ''} & ${i.groomName || ''}`.trim(),
          venueName: i.venueName,
          weddingDate: i.weddingDateTime,
          views: i.viewCount || 0,
          isPremium: !!i.isPremium,
          isDraft: i.status === 'draft',
          owner: owner ? { id: String(i.ownerId), name: owner.name, email: owner.email } : null,
          createdAt: i.createdAt,
        };
      }),
    });
  } catch (err) {
    console.error('Error listing invitations:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// المثبّتين — عملاء ودعوات المالك بيثبّتهم عشان يفضلوا قدامه على طول
// ==========================================================================
const MAX_PINS = 300;

router.get('/admin/api/pins', requireAdminSession, async (req, res) => {
  try {
    const pins = await AdminPin.find({}).sort({ createdAt: -1 }).lean();
    const userPins = pins.filter((p) => p.kind === 'user' && mongoose.isValidObjectId(p.ref));
    const invPins = pins.filter((p) => p.kind === 'invitation');

    const [users, invitations] = await Promise.all([
      userPins.length
        ? User.find({ _id: { $in: userPins.map((p) => p.ref) } })
          .select('name email country phone subscription isBlocked createdAt lastSeenAt visitCount googleId passwordHash')
          .lean()
        : [],
      invPins.length
        ? Invitation.find({ shortId: { $in: invPins.map((p) => p.ref) } })
          .select('shortId templateId brideNameAr groomNameAr brideName groomName venueName weddingDateTime viewCount isPremium status ownerId createdAt language')
          .lean()
        : [],
    ]);
    const userById = new Map(users.map((u) => [String(u._id), u]));
    const invById = new Map(invitations.map((i) => [i.shortId, i]));
    const onNow = await onlineUserIds(users.map((u) => u._id));

    const [invCounts, owners, rsvps] = await Promise.all([
      users.length ? Invitation.aggregate([
        { $match: { ownerId: { $in: users.map((u) => u._id) }, status: { $ne: 'draft' } } },
        { $group: { _id: '$ownerId', n: { $sum: 1 } } },
      ]) : [],
      invitations.length
        ? User.find({ _id: { $in: [...new Set(invitations.map((i) => i.ownerId).filter(Boolean).map(String))] } }).select('name').lean()
        : [],
      invitations.length ? Rsvp.aggregate([
        { $match: { shortId: { $in: invitations.map((i) => i.shortId) } } },
        { $group: { _id: '$shortId', n: { $sum: 1 } } },
      ]) : [],
    ]);
    const invCountOf = new Map(invCounts.map((r) => [String(r._id), r.n]));
    const ownerName = new Map(owners.map((u) => [String(u._id), u.name]));
    const rsvpOf = new Map(rsvps.map((r) => [r._id, r.n]));

    return res.json({
      // اللي اتمسح من الموقع بيفضل ظاهر كـ "اتمسح" عشان تقدر تشيله بنفسك
      users: userPins.map((p) => {
        const u = userById.get(p.ref);
        const base = { ref: p.ref, note: p.note || '', pinnedAt: p.createdAt };
        if (!u) return { ...base, missing: true };
        const sub = u.subscription || {};
        const pkg = sub.packageId ? getPackage(sub.packageId) : null;
        return {
          ...base,
          id: String(u._id),
          name: u.name,
          email: u.email,
          phone: u.phone || '',
          country: u.country,
          isPremium: !!sub.packageId,
          packageName: pkg ? (pkg.name.ar || pkg.name.en) : null,
          isSuspended: sub.status === 'suspended',
          isBlocked: !!u.isBlocked,
          invitations: invCountOf.get(String(u._id)) || 0,
          online: onNow.has(String(u._id)),
          lastSeenAt: u.lastSeenAt || null,
          visitCount: u.visitCount || 0,
          signup: signupOf(u),
        };
      }),
      invitations: invPins.map((p) => {
        const i = invById.get(p.ref);
        const base = { ref: p.ref, note: p.note || '', pinnedAt: p.createdAt };
        if (!i) return { ...base, missing: true };
        const tpl = TEMPLATES.find((x) => x.id === i.templateId);
        return {
          ...base,
          shortId: i.shortId,
          namesAr: `${i.brideNameAr || ''} & ${i.groomNameAr || ''}`.trim(),
          namesEn: `${i.brideName || ''} & ${i.groomName || ''}`.trim(),
          templateName: tpl ? (typeof tpl.name === 'string' ? tpl.name : (tpl.name.ar || tpl.name.en)) : (i.templateId || ''),
          venueName: i.venueName,
          weddingDate: i.weddingDateTime,
          views: i.viewCount || 0,
          rsvps: rsvpOf.get(i.shortId) || 0,
          isPremium: !!i.isPremium,
          isDraft: i.status === 'draft',
          owner: i.ownerId ? { id: String(i.ownerId), name: ownerName.get(String(i.ownerId)) || '' } : null,
        };
      }),
    });
  } catch (err) {
    console.error('Error loading pins:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// تثبيت (أو تعديل الملاحظة لو متثبّت قبل كده)
router.put('/admin/api/pins', requireAdminSession, async (req, res) => {
  try {
    const kind = req.body && req.body.kind;
    const ref = String((req.body && req.body.ref) || '').trim().slice(0, 64);
    if (!['user', 'invitation'].includes(kind) || !ref) return res.status(400).json({ error: 'طلب مش صحيح.' });
    let label = '';
    if (kind === 'user') {
      if (!mongoose.isValidObjectId(ref)) return res.status(400).json({ error: 'طلب مش صحيح.' });
      const u = await User.findById(ref).select('name').lean();
      if (!u) return res.status(404).json({ error: 'العميل ده مش موجود.' });
      label = u.name;
    } else {
      const i = await Invitation.findOne({ shortId: ref }).select('shortId brideNameAr groomNameAr brideName groomName').lean();
      if (!i) return res.status(404).json({ error: 'الدعوة دي مش موجودة.' });
      label = `${i.brideNameAr || i.brideName || ''} & ${i.groomNameAr || i.groomName || ''} (${i.shortId})`;
    }
    const exists = await AdminPin.exists({ kind, ref });
    if (!exists && (await AdminPin.countDocuments({})) >= MAX_PINS) {
      return res.status(400).json({ error: `وصلت لأقصى عدد (${MAX_PINS}) — شيل حاجة الأول.` });
    }
    const set = { kind, ref };
    if (req.body.note !== undefined) set.note = sanitizeText(req.body.note, 120);
    await AdminPin.updateOne({ kind, ref }, { $set: set, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
    if (!exists) logAdminAction(req, 'pin.add', { type: kind, id: ref, label });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error pinning:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.delete('/admin/api/pins/:kind/:ref', requireAdminSession, async (req, res) => {
  try {
    const { kind } = req.params;
    const ref = String(req.params.ref || '').slice(0, 64);
    if (!['user', 'invitation'].includes(kind)) return res.status(400).json({ error: 'طلب مش صحيح.' });
    const r = await AdminPin.deleteOne({ kind, ref });
    if (r.deletedCount) logAdminAction(req, 'pin.remove', { type: kind, id: ref });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error unpinning:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الدعم
// ==========================================================================
// عدد الرسايل اللي مستنياك (جنب "الدعم" في القايمة) — بيتسأل كل شوية من أي صفحة
router.get('/admin/api/support/unread', requireAdminSession, async (req, res) => {
  try {
    touchAdmin();
    const [unread, people] = await Promise.all([
      SupportMessage.countDocuments({ from: 'user', readByAdmin: false }),
      SupportMessage.distinct('userId', { from: 'user', readByAdmin: false }),
    ]);
    return res.json({ unread, people: people.length });
  } catch (err) {
    console.error('Error counting support unread:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

/** حروف البحث تتعامل كنص عادي مش regex */
function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// قايمة المحادثات: ?filter=unread|waiting|all  &q=اسم/إيميل/موبايل
router.get('/admin/api/support', requireAdminSession, async (req, res) => {
  try {
    touchAdmin();
    const filter = String(req.query.filter || 'all');
    const q = sanitizeText(req.query.q, 80);
    const pre = [];
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const ids = await User.find({ $or: [{ name: rx }, { email: rx }, { phone: rx }, ...phoneSearchClauses(q)] }).select('_id').limit(300).lean();
      pre.push({ $match: { userId: { $in: ids.map((u) => u._id) } } });
    }
    const threads = await SupportMessage.aggregate([
      ...pre,
      // الرد التلقائي مش رد منك — مايخبّيش إن العميل لسه مستنيك
      { $match: NOT_AUTO },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$userId',
          lastBody: { $first: '$body' },
          lastKind: { $first: '$kind' },
          lastFrom: { $first: '$from' },
          lastAt: { $first: '$createdAt' },
          lastSeenByUser: { $first: '$readByUser' },
          total: { $sum: 1 },
          fromUser: { $sum: { $cond: [{ $eq: ['$from', 'user'] }, 1, 0] } },
          unread: { $sum: { $cond: [{ $and: [{ $eq: ['$from', 'user'] }, { $eq: ['$readByAdmin', false] }] }, 1, 0] } },
        },
      },
      // محادثات فيها رسايل منك بس (ترحيب/إشعار) والعميل عمره ما كتب — مالهاش لازمة هنا
      { $match: { fromUser: { $gt: 0 } } },
      ...(filter === 'unread' ? [{ $match: { unread: { $gt: 0 } } }] : []),
      // "مستني ردك": آخر رسالة في المحادثة من العميل
      ...(filter === 'waiting' ? [{ $match: { lastFrom: 'user' } }] : []),
      { $sort: { lastAt: -1 } },
      { $limit: 150 },
    ]);

    const users = await User.find({ _id: { $in: threads.map((t) => t._id) } })
      .select('name email phone country subscription isBlocked lastSeenAt')
      .lean();
    const byId = users.reduce((acc, u) => { acc[String(u._id)] = u; return acc; }, {});
    const onNow = await onlineUserIds(users.map((u) => u._id));

    const [unreadTotal, waitingTotal] = await Promise.all([
      SupportMessage.countDocuments({ from: 'user', readByAdmin: false }),
      SupportMessage.aggregate([
        { $match: NOT_AUTO },
        { $sort: { createdAt: -1 } },
        { $group: { _id: '$userId', lastFrom: { $first: '$from' } } },
        { $match: { lastFrom: 'user' } },
        { $count: 'n' },
      ]).then((r) => (r[0] ? r[0].n : 0)),
    ]);

    return res.json({
      unreadTotal,
      waitingTotal,
      threads: threads.map((t) => {
        const u = byId[String(t._id)] || {};
        return {
          userId: String(t._id),
          name: u.name || 'عميل محذوف',
          email: u.email || '',
          country: u.country || '',
          isPremium: !!(u.subscription && u.subscription.packageId),
          isBlocked: !!u.isBlocked,
          online: onNow.has(String(u._id)),
          lastMessage: previewOf({ kind: t.lastKind, body: t.lastBody }).slice(0, 160),
          lastKind: t.lastKind || 'text',
          lastFrom: t.lastFrom,
          lastAt: t.lastAt,
          // آخر رسالة منك اتشافت؟ (null لو آخر رسالة من العميل)
          lastSeen: t.lastFrom === 'admin' ? !!t.lastSeenByUser : null,
          total: t.total,
          unread: t.unread,
        };
      }),
    });
  } catch (err) {
    console.error('Error listing support threads:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.get('/admin/api/support/:userId', requireAdminSession, async (req, res) => {
  try {
    touchAdmin();
    if (!mongoose.isValidObjectId(req.params.userId)) return res.status(404).json({ error: 'المحادثة مش موجودة' });
    const [messages, user] = await Promise.all([
      SupportMessage.find({ userId: req.params.userId }).sort({ createdAt: -1 }).limit(300).lean(),
      User.findById(req.params.userId).select('name email phone country subscription isBlocked lastSeenAt createdAt googleId').lean(),
    ]);
    messages.reverse();

    await SupportMessage.updateMany(
      { userId: req.params.userId, from: 'user', readByAdmin: false },
      { $set: { readByAdmin: true, readAt: new Date() } }
    );

    return res.json({
      user: user ? {
        id: String(user._id),
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        country: user.country || '',
        packageId: (user.subscription && user.subscription.packageId) || null,
        isBlocked: !!user.isBlocked,
        online: (await onlineUserIds([user._id])).has(String(user._id)),
        lastSeenAt: user.lastSeenAt || null,
        createdAt: user.createdAt,
        google: !!user.googleId,
      } : null,
      messages: messages.map(serializeMessage),
    });
  } catch (err) {
    console.error('Error loading support thread:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.post('/admin/api/support/:userId', requireAdminSession, async (req, res) => {
  try {
    touchAdmin();
    if (!mongoose.isValidObjectId(req.params.userId)) return res.status(404).json({ error: 'المحادثة مش موجودة' });
    const body = sanitizeText(req.body && req.body.body, 2000);
    if (!body) return res.status(400).json({ error: 'اكتب الرد الأول.' });
    // رسالة لعميل من ملفه (حتى لو مفيش محادثة قبل كده) — لازم يكون حساب موجود
    if (!(await User.exists({ _id: req.params.userId }))) return res.status(404).json({ error: 'العميل ده مش موجود' });

    const msg = await SupportMessage.create({
      userId: req.params.userId, from: 'admin', kind: 'text', body, readByAdmin: true,
    });
    return res.status(201).json({ message: serializeMessage(msg) });
  } catch (err) {
    console.error('Error replying to support thread:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// رد بفويس
router.post('/admin/api/support/:userId/voice', requireAdminSession, (req, res, next) => {
  voiceUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'الفويس كبير — سجّل أقصر.' : 'الفويس ماوصلش، جرّب تاني.' });
    return next();
  });
}, async (req, res) => {
  try {
    touchAdmin();
    if (!mongoose.isValidObjectId(req.params.userId)) return res.status(404).json({ error: 'المحادثة مش موجودة' });
    const v = await storeVoice(req.file, {
      folder: `mithaq/support-voices/${req.params.userId}`,
      claimed: req.body && req.body.duration,
      where: 'upload-support-voice-admin', path: req.originalUrl,
    });
    if (v.error) return res.status(v.status).json({ error: v.error });
    const msg = await SupportMessage.create({
      userId: req.params.userId, from: 'admin', kind: 'voice', body: '',
      voice: { url: v.url, publicId: v.publicId, duration: v.duration }, readByAdmin: true,
    });
    return res.status(201).json({ message: serializeMessage(msg) });
  } catch (err) {
    console.error('Error sending admin support voice:', err);
    return res.status(500).json({ error: 'الفويس مابعتش، جرّب تاني.' });
  }
});

// ==========================================================================
// بيانات الدفع
// ==========================================================================
router.get('/admin/api/payment-settings', requireAdminSession, async (req, res) => {
  try {
    const doc = await getPaymentSettings();
    return res.json({
      vodafone: doc.vodafone || {},
      instapay: doc.instapay || { enabled: false, link: '', address: '', phone: '', name: '', note: '' },
      bank: doc.bank || {},
      kast: doc.kast || { enabled: false, link: '', holderName: '', note: '' },
      usdt: doc.usdt || { enabled: false, address: '', note: '' },
      taptap: doc.taptap || { enabled: false, phone: '', recipientName: '', location: '', note: '' },
      // البلاد اللي بتشوف Taptap Send (للعرض في اللوحة)
      taptapCountries: [...TAPTAP_COUNTRIES],
      // تحويل SEPA باليورو (KAST) + البلاد اللي بتشوفه فعلًا (أوروبا اللي بتدفع باليورو)
      sepa: doc.sepa || { enabled: false, beneficiary: '', iban: '', bic: '', bankName: '', bankAddress: '', note: '' },
      sepaCountries: [...SEPA_COUNTRIES].filter(sepaAllowed),
      // طرق الدفع للعملاء في السعودية (بالريال)
      saudi: doc.saudi || {},
      whatsapp: doc.whatsapp || '',
      updatedAt: doc.updatedAt,
    });
  } catch (err) {
    console.error('Error loading payment settings:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.put('/admin/api/payment-settings', requireAdminSession, async (req, res) => {
  try {
    const doc = await updatePaymentSettings(req.body);
    logAdminAction(req, 'settings.payment', { type: 'settings', id: 'default' });
    return res.json({ ok: true, updatedAt: doc.updatedAt });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('Error saving payment settings:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الدخول بجوجل — الـ Client ID من Google Cloud + تشغيل/قفل + كام حساب بيدخل بجوجل
// ==========================================================================
router.get('/admin/api/google-login', requireAdminSession, async (req, res) => {
  try {
    const SiteConfig = require('../models/SiteConfig');
    const doc = await SiteConfig.findOne({ key: 'default' }).select('googleClientId googleLoginEnabled').lean();
    const [googleUsers, googleNew] = await Promise.all([
      User.countDocuments({ googleId: { $exists: true } }),
      User.countDocuments({ googleId: { $exists: true }, passwordHash: '' }),
    ]);
    return res.json({
      clientId: (doc && doc.googleClientId) || '',
      enabled: !(doc && doc.googleLoginEnabled === false),
      envClientId: !!process.env.GOOGLE_CLIENT_ID,
      origin: `${req.protocol}://${req.get('host')}`,
      googleUsers, googleNew,
    });
  } catch (err) {
    console.error('Error loading google login settings:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.put('/admin/api/google-login', requireAdminSession, async (req, res) => {
  try {
    const { CLIENT_ID_RE } = require('../utils/googleAuth');
    const SiteConfig = require('../models/SiteConfig');
    const clientId = String((req.body && req.body.clientId) || '').trim();
    if (clientId && !CLIENT_ID_RE.test(clientId)) {
      return res.status(400).json({ error: 'الـ Client ID شكله مش مظبوط — لازم يخلص بـ .apps.googleusercontent.com (انسخه من Google Cloud زي ما هو).' });
    }
    const enabled = !!(req.body && req.body.enabled);
    await SiteConfig.findOneAndUpdate(
      { key: 'default' },
      { $set: { googleClientId: clientId, googleLoginEnabled: enabled, updatedAt: new Date() } },
      { upsert: true }
    );
    logAdminAction(req, 'settings.google', { type: 'settings', id: 'default' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error saving google login settings:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// تتبع ميتا (Conversions API) — الـ Token + كود التجربة + سجل كل حدث ونتيجته من ميتا
// الـ Token مابيرجعش للوحة أبدًا (آخر 4 حروف بس)
// ==========================================================================
const META_EVENTS = ['CompleteRegistration', 'InitiateCheckout', 'AddPaymentInfo', 'Purchase'];
router.get('/admin/api/meta-tracking', requireAdminSession, async (req, res) => {
  try {
    const SiteConfig = require('../models/SiteConfig');
    const MetaEvent = require('../models/MetaEvent');
    const doc = await SiteConfig.findOne({ key: 'default' }).select('+metaCapiToken metaCapiPixel metaCapiTokenExpiresAt metaTestCode metaTestCodeAt metaCapiEnabled').lean();
    // Token بتاع بكسل قديم = كأنه مش موجود (لازم واحد جديد للبكسل الحالي)
    const token = metaCapi.tokenFor(doc);
    // Token اتحفظ قبل ما نسجّل تاريخ انتهائه: نسأل ميتا مرة واحدة ونحفظه
    let tokenExpiresAt = doc ? doc.metaCapiTokenExpiresAt : null;
    if (token && tokenExpiresAt === undefined) {
      const exp = await metaCapi.tokenExpiry(token);
      tokenExpiresAt = exp.ok ? exp.expiresAt : null;
      await SiteConfig.updateOne({ key: 'default' }, { $set: { metaCapiTokenExpiresAt: tokenExpiresAt } });
    }
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const [recent, agg] = await Promise.all([
      MetaEvent.find({}).sort({ $natural: -1 }).limit(40).lean(),
      MetaEvent.aggregate([
        { $match: { at: { $gte: since }, test: false } },
        { $group: { _id: { name: '$name', ok: '$ok' }, n: { $sum: 1 } } },
      ]),
    ]);
    const week = META_EVENTS.map((name) => ({
      name,
      ok: (agg.find((a) => a._id.name === name && a._id.ok) || {}).n || 0,
      failed: (agg.find((a) => a._id.name === name && !a._id.ok) || {}).n || 0,
    }));
    return res.json({
      pixelId: require('../utils/metaPixel').PIXEL_ID,
      hasToken: !!token,
      tokenHint: token ? '…' + token.slice(-4) : '',
      tokenExpiresAt: token ? (tokenExpiresAt || null) : null,
      testCode: (doc && doc.metaTestCode) || '',
      // لسه بيأثر على الأحداث الحقيقية؟ (بيقف لوحده بعد ساعتين من الحفظ)
      testLiveUntil: doc && doc.metaTestCode && doc.metaTestCodeAt
        && Date.now() - new Date(doc.metaTestCodeAt).getTime() < 2 * 3600 * 1000
        ? new Date(new Date(doc.metaTestCodeAt).getTime() + 2 * 3600 * 1000) : null,
      enabled: !(doc && doc.metaCapiEnabled === false),
      week,
      recent: recent.map((e) => ({
        name: e.name, ok: e.ok, error: e.error, test: e.test, value: e.value, currency: e.currency,
        matchKeys: e.matchKeys || [], at: e.at,
      })),
    });
  } catch (err) {
    console.error('Error loading meta tracking:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.put('/admin/api/meta-tracking', requireAdminSession, async (req, res) => {
  try {
    const SiteConfig = require('../models/SiteConfig');
    const b = req.body || {};
    const set = { updatedAt: new Date() };
    if (typeof b.token === 'string' && b.token.trim()) {
      const token = b.token.trim();
      if (!/^[A-Za-z0-9_-]{40,600}$/.test(token)) {
        return res.status(400).json({ error: 'الـ Token شكله مش مظبوط — انسخه من ميتا زي ما هو (حروف وأرقام من غير مسافات).' });
      }
      const check = await metaCapi.checkToken(token);
      if (!check.ok) {
        return res.status(400).json({ error: 'ميتا رفضت الـ Token ده: ' + check.error });
      }
      set.metaCapiToken = token;
      set.metaCapiPixel = metaCapi.PIXEL_ID;
      const exp = await metaCapi.tokenExpiry(token);
      set.metaCapiTokenExpiresAt = exp.ok ? exp.expiresAt : null;
    }
    if (b.clearToken === true) { set.metaCapiToken = ''; set.metaCapiTokenExpiresAt = null; }
    if (typeof b.testCode === 'string') {
      const tc = b.testCode.trim();
      if (tc && !/^[A-Za-z0-9]{3,40}$/.test(tc)) return res.status(400).json({ error: 'كود التجربة شكله مش مظبوط (زي TEST12345).' });
      set.metaTestCode = tc;
      set.metaTestCodeAt = tc ? new Date() : null;
    }
    if (typeof b.enabled === 'boolean') set.metaCapiEnabled = b.enabled;
    await SiteConfig.findOneAndUpdate({ key: 'default' }, { $set: set }, { upsert: true });
    metaCapi.clearConfigCache();
    logAdminAction(req, 'settings.meta', { type: 'settings', id: 'default' }, {
      token: set.metaCapiToken === undefined ? 'unchanged' : (set.metaCapiToken ? 'set' : 'cleared'),
      testCode: set.metaTestCode === undefined ? 'unchanged' : (set.metaTestCode ? 'set' : 'cleared'),
    });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error saving meta tracking:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// حدث تجربة: بيظهر في Events Manager ← Test events (محتاج كود التجربة — من غيره
// الحدث هيتحسب حقيقي، فمش بنبعته)
router.post('/admin/api/meta-tracking/test', requireAdminSession, async (req, res) => {
  try {
    const cfg = await metaCapi.config();
    if (!cfg.token) return res.status(400).json({ error: 'حط الـ Token الأول.' });
    if (!cfg.testCode) return res.status(400).json({ error: 'حط كود التجربة (Test event code) الأول — من غيره الحدث هيتحسب زيارة حقيقية.' });
    const r = await metaCapi.sendEvent('PageView', { eventId: 'admin_test_' + Date.now(), ctx: metaCapi.contextFromReq(req), test: cfg.testCode });
    if (!r.ok) return res.status(502).json({ error: 'ميتا مارضيتش تستلم: ' + (r.error || 'سبب مش معروف') });
    return res.json({ ok: true, received: r.received });
  } catch (err) {
    console.error('Error sending meta test event:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// التحكم في القوالب — إخفاء/إظهار، الترتيب في المعرض، وشارة "جديد"
// ==========================================================================
router.get('/admin/api/site-templates', requireAdminSession, async (req, res) => {
  try {
    const hidden = new Set(await getHiddenTemplateIds());
    const { order, newIds } = await getTemplateLayout();
    const fresh = new Set(newIds);
    return res.json({
      // بنفس ترتيب المعرض بالظبط
      templates: sortByOrder(TEMPLATES, order).map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description || '',
        thumb: `/img/template-thumbs/${t.id}.jpg`,
        isPremium: !!t.isPremium,
        hidden: hidden.has(t.id),
        isNew: fresh.has(t.id),
      })),
    });
  } catch (err) {
    console.error('Error loading site templates:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.put('/admin/api/site-templates', requireAdminSession, async (req, res) => {
  try {
    const body = req.body || {};
    // كل جزء بيتحفظ لو اتبعت بس — الإخفاء لوحده، أو الترتيب و"جديد" لوحدهم
    const result = {};
    if (Array.isArray(body.hiddenTemplates)) {
      result.hiddenTemplates = await setHiddenTemplateIds(body.hiddenTemplates);
    }
    if (Array.isArray(body.templateOrder) || Array.isArray(body.newTemplates)) {
      const current = await getTemplateLayout();
      const layout = await setTemplateLayout({
        order: Array.isArray(body.templateOrder) ? body.templateOrder : current.order,
        newIds: Array.isArray(body.newTemplates) ? body.newTemplates : current.newIds,
      });
      result.templateOrder = layout.order;
      result.newTemplates = layout.newIds;
    }
    logAdminAction(req, 'settings.templates', { type: 'settings', id: 'default' }, result);
    return res.json({ ok: true, ...result });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('Error saving site templates:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الباقات المتاحة (للوحة عشان تعرف تمنح باقة يدويًا)
// ==========================================================================
router.get('/admin/api/packages', requireAdminSession, async (req, res) => {
  try {
    const settings = await getPricingSettingsCached();
    res.json({
      // مدة التعديل بعد التفعيل (0 = القاعدة متقفلة) — اللوحة بتكتبها في شرح التفعيل
      editWindowDays: EDIT_WINDOW_DAYS,
      packages: PACKAGES.map((p) => {
        const egp = priceFor(p, 'EGP', settings);
        const usd = priceFor(p, 'USD', settings);
        const sar = priceFor(p, 'SAR', settings);
        const eur = priceFor(p, 'EUR', settings);
        return {
          id: p.id,
          name: p.name.ar || p.name.en,
          invitations: p.invitations,
          priceSAR: listPriceFor(p, 'SAR', settings),
          finalSAR: sar.price,
          priceEUR: listPriceFor(p, 'EUR', settings),
          finalEUR: eur.price,
          // سعر القايمة (قبل الخصم) — بعد أي سعر حدّده المالك من اللوحة
          priceEGP: listPriceFor(p, 'EGP', settings),
          priceUSD: listPriceFor(p, 'USD', settings),
          // مقفولة للعملاء؟ (المالك يقدر يمنحها يدويًا برضو)
          enabled: isPackageEnabled(p.id, settings),
          // السعر اللي العميل بيدفعه فعلاً دلوقتي
          finalEGP: egp.price,
          finalUSD: usd.price,
          discountPercent: egp.discountPercent,
          // الباقة دي مستثناة من الخصومات نهائيًا؟
          noDiscount: !!p.noDiscount,
          // متاحة في دول معيّنة بس؟ (فاضية = متاحة للكل)
          countries: p.countries || [],
        };
      }),
    });
  } catch (err) {
    console.error('Error listing packages:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الباقات والأسعار — المالك بيحدد سعر كل باقة بالجنيه والدولار، وبيقفل
// أو يفتح أي باقة. اللي مش متحدد بيفضل على سعر packages/registry.js.
// ==========================================================================
router.get('/admin/api/package-prices', requireAdminSession, async (req, res) => {
  try {
    const doc = await getPricingSettings();
    const settings = {
      enabled: !!doc.enabled,
      percent: Number(doc.percent) || 0,
      perPackage: doc.perPackage || {},
      endsAt: doc.endsAt || null,
      prices: doc.prices || {},
      disabledPackages: doc.disabledPackages || [],
    };
    const own = settings.prices;
    return res.json({
      maxPrice: MAX_PRICE,
      updatedAt: doc.updatedAt,
      packages: PACKAGES.map((p) => {
        const egp = priceFor(p, 'EGP', settings);
        const usd = priceFor(p, 'USD', settings);
        const sar = priceFor(p, 'SAR', settings);
        const eur = priceFor(p, 'EUR', settings);
        return {
          id: p.id,
          name: p.name.ar || p.name.en,
          nameEn: p.name.en,
          defaultSAR: (p.price && p.price.SAR) || 0,
          customSAR: (own[p.id] && own[p.id].SAR) || null,
          listSAR: sar.listPrice,
          finalSAR: sar.price,
          defaultEUR: (p.price && p.price.EUR) || 0,
          customEUR: (own[p.id] && own[p.id].EUR) || null,
          listEUR: eur.listPrice,
          finalEUR: eur.price,
          invitations: p.invitations,
          // متاحة في دول معيّنة بس؟ (باقة الدعوة الواحدة = مصر بس)
          countries: p.countries || [],
          // السعر الأصلي في الكود — "ارجع للأصلي" بيرجعله
          defaultEGP: (p.price && p.price.EGP) || 0,
          defaultUSD: (p.price && p.price.USD) || 0,
          // السعر اللي المالك حاطه (null = ماشي على الأصلي)
          customEGP: (own[p.id] && own[p.id].EGP) || null,
          customUSD: (own[p.id] && own[p.id].USD) || null,
          // سعر القايمة الفعلي، واللي العميل بيدفعه بعد أي خصم شغال
          listEGP: egp.listPrice,
          listUSD: usd.listPrice,
          finalEGP: egp.price,
          finalUSD: usd.price,
          discountPercent: egp.discountPercent,
          enabled: isPackageEnabled(p.id, settings),
        };
      }),
    });
  } catch (err) {
    console.error('Error loading package prices:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.put('/admin/api/package-prices', requireAdminSession, async (req, res) => {
  try {
    const doc = await savePackagePrices(req.body);
    logAdminAction(req, 'settings.packagePrices', { type: 'settings', id: 'default' }, {
      prices: doc.prices || {}, disabled: doc.disabledPackages || [],
    });
    return res.json({ ok: true, updatedAt: doc.updatedAt });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('Error saving package prices:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// صفحة "الباقات والأسعار" — الأسعار والتشغيل والخصم على كل باقة في مكان واحد
// (حفظ واحد). /package-prices و /pricing-settings فاضلين زي ما هما للتوافق.
// ==========================================================================
router.get('/admin/api/pricing', requireAdminSession, async (req, res) => {
  try {
    const doc = await getPricingSettings();
    const settings = {
      enabled: !!doc.enabled,
      percent: Number(doc.percent) || 0,
      perPackage: doc.perPackage || {},
      labelAr: doc.labelAr || '',
      labelEn: doc.labelEn || '',
      endsAt: doc.endsAt || null,
      prices: doc.prices || {},
      disabledPackages: doc.disabledPackages || [],
    };
    const per = settings.perPackage;
    const own = settings.prices;
    return res.json({
      maxPrice: MAX_PRICE,
      updatedAt: doc.updatedAt,
      discount: {
        enabled: settings.enabled,
        labelAr: settings.labelAr,
        labelEn: settings.labelEn,
        endsAt: settings.endsAt,
        endsDay: cairoDayOf(settings.endsAt),
        expired: !!(settings.endsAt && new Date(settings.endsAt).getTime() < Date.now()),
      },
      packages: PACKAGES.map((p) => {
        const has = Object.prototype.hasOwnProperty.call(per, p.id);
        // الخصم المتظبط على الباقة (حتى لو الخصومات مقفولة دلوقتي) — البيانات
        // القديمة كانت بنسبة عامة + استثناءات، فبنحسبها لكل باقة بنفس القاعدة
        const configured = has ? clampPercent(per[p.id]) : (p.noDiscount ? 0 : clampPercent(settings.percent));
        const cur = (c) => ({
          def: (p.price && p.price[c]) || 0,
          custom: (own[p.id] && own[p.id][c]) || null,
          list: listPriceFor(p, c, settings),
          final: priceFor(p, c, settings).price,
        });
        return {
          id: p.id,
          name: p.name.ar || p.name.en,
          nameEn: p.name.en,
          invitations: p.invitations,
          countries: p.countries || [],
          noDiscount: !!p.noDiscount,
          enabled: isPackageEnabled(p.id, settings),
          discount: configured,
          liveDiscount: discountPercentFor(p, settings),
          EGP: cur('EGP'), USD: cur('USD'), SAR: cur('SAR'), EUR: cur('EUR'),
        };
      }),
    });
  } catch (err) {
    console.error('Error loading pricing page:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.put('/admin/api/pricing', requireAdminSession, async (req, res) => {
  try {
    const before = await getPricingSettings();
    const doc = await savePricingPage(req.body);
    logAdminAction(req, 'settings.pricingPage', { type: 'settings', id: 'default' }, {
      before: { prices: before.prices || {}, disabled: before.disabledPackages || [], enabled: !!before.enabled, percent: before.percent || 0, perPackage: before.perPackage || {}, endsAt: before.endsAt || null },
      after: { prices: doc.prices || {}, disabled: doc.disabledPackages || [], enabled: !!doc.enabled, perPackage: doc.perPackage || {}, endsAt: doc.endsAt || null },
    });
    return res.json({ ok: true, updatedAt: doc.updatedAt });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ error: err.message });
    console.error('Error saving pricing page:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الخصومات
// ==========================================================================
// الخصم بيتظبط من هنا وبس — مفيش أي رقم متكتوب في الكود. بيتطبّق على
// سعر الجنيه وسعر الدولار مع بعض بنفس النسبة.
router.get('/admin/api/pricing-settings', requireAdminSession, async (req, res) => {
  try {
    const doc = await getPricingSettings();
    const settings = {
      enabled: !!doc.enabled,
      percent: Number(doc.percent) || 0,
      perPackage: doc.perPackage || {},
      labelAr: doc.labelAr || '',
      labelEn: doc.labelEn || '',
      endsAt: doc.endsAt || null,
      // الأسعار اللي المالك حدّدها — عشان المعاينة تحسب الخصم على السعر الحقيقي
      prices: doc.prices || {},
      disabledPackages: doc.disabledPackages || [],
    };
    return res.json({
      ...settings,
      updatedAt: doc.updatedAt,
      // معاينة مباشرة: كل باقة بسعرها قبل وبعد الخصم بالعملتين، عشان
      // تشوف أثر اللي بتظبطه قبل ما تحفظه
      preview: PACKAGES.map((p) => ({
        id: p.id,
        name: p.name.ar || p.name.en,
        invitations: p.invitations,
        noDiscount: !!p.noDiscount,
        countries: p.countries || [],
        egp: priceFor(p, 'EGP', settings),
        usd: priceFor(p, 'USD', settings),
        sar: priceFor(p, 'SAR', settings),
        eur: priceFor(p, 'EUR', settings),
      })),
    });
  } catch (err) {
    console.error('Error loading pricing settings:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.put('/admin/api/pricing-settings', requireAdminSession, async (req, res) => {
  try {
    const b = req.body || {};

    // النِسب الخاصة: مفاتيح الباقات الموجودة فعلاً بس، وكل نسبة في
    // حدودها. أي مفتاح غريب بيتترمي — مش بيتخزن ويتنسي.
    const perPackage = {};
    const incoming = (b.perPackage && typeof b.perPackage === 'object') ? b.perPackage : {};
    PACKAGES.forEach((p) => {
      if (!Object.prototype.hasOwnProperty.call(incoming, p.id)) return;
      const raw = incoming[p.id];
      // فاضي/null = امسح النسبة الخاصة وارجع للنسبة العامة
      if (raw === '' || raw === null || raw === undefined) return;
      perPackage[p.id] = clampPercent(raw);
    });

    // ميعاد انتهاء غير صالح = مفيش ميعاد (العرض شغال لحد ما توقفه بإيدك)
    let endsAt = null;
    if (b.endsAt) {
      const d = new Date(b.endsAt);
      if (!Number.isNaN(d.getTime())) endsAt = d;
    }

    const update = {
      enabled: !!b.enabled,
      percent: clampPercent(b.percent),
      perPackage,
      labelAr: sanitizeText(b.labelAr, 60),
      labelEn: sanitizeText(b.labelEn, 60),
      endsAt,
      updatedAt: new Date(),
    };

    const doc = await PricingSettings.findOneAndUpdate(
      { key: 'default' }, update, { new: true, upsert: true }
    );
    // الكاش لازم يتفضّى على طول، وإلا العميل يفضل شايف السعر القديم
    invalidatePricingCache();

    logAdminAction(req, 'settings.pricing', { type: 'settings', id: 'default' }, {
      enabled: update.enabled, percent: update.percent, perPackage: update.perPackage,
    });
    return res.json({ ok: true, updatedAt: doc.updatedAt });
  } catch (err) {
    console.error('Error saving pricing settings:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// مكتبة الموسيقى — إنت بترفع الأغاني، والعملاء بيدوّروا فيها
// ==========================================================================
router.get('/admin/api/tracks', requireAdminSession, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 80);
    const filter = q
      ? { $or: ['title', 'artist', 'mood'].map((f) => ({ [f]: new RegExp(escapeRegex(q), 'i') })) }
      : {};
    const tracks = await Track.find(filter).sort({ createdAt: -1 }).limit(300).lean();
    return res.json({
      tracks: tracks.map((t) => ({
        id: String(t._id),
        title: t.title,
        artist: t.artist,
        mood: t.mood,
        url: t.url,
        duration: t.duration || 0,
        active: t.active !== false,
        createdAt: t.createdAt,
      })),
    });
  } catch (err) {
    console.error('Error listing tracks:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// الملف نفسه بيترفع بـ POST /admin/api/tracks/upload (routes/uploads.js
// بيتحقق منه بنفس فحص الصوت العادي)، وده بيسجّل بياناته
router.post('/admin/api/tracks', requireAdminSession, async (req, res) => {
  try {
    const body = req.body || {};
    const title = sanitizeText(body.title, 120);
    const url = String(body.url || '');
    if (!title) return res.status(400).json({ error: 'اكتب اسم الأغنية.' });
    if (!/^https:\/\/res\.cloudinary\.com\//.test(url)) {
      return res.status(400).json({ error: 'رابط الملف مش مقبول.' });
    }

    const track = await Track.create({
      title,
      artist: sanitizeText(body.artist, 120),
      mood: sanitizeText(body.mood, 60),
      url,
      publicId: String(body.publicId || '').slice(0, 300),
      duration: Math.max(0, Math.min(36000, Number(body.duration) || 0)),
    });

    logAdminAction(req, 'track.add', { type: 'track', id: track._id, label: title });
    return res.status(201).json({ ok: true, id: String(track._id) });
  } catch (err) {
    console.error('Error adding track:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.patch('/admin/api/tracks/:id', requireAdminSession, async (req, res) => {
  try {
    const track = await Track.findById(req.params.id);
    if (!track) return res.status(404).json({ error: 'الأغنية دي مش موجودة.' });
    const body = req.body || {};
    if (body.title !== undefined) track.title = sanitizeText(body.title, 120) || track.title;
    if (body.artist !== undefined) track.artist = sanitizeText(body.artist, 120);
    if (body.mood !== undefined) track.mood = sanitizeText(body.mood, 60);
    if (body.active !== undefined) track.active = !!body.active;
    await track.save();
    logAdminAction(req, 'track.update', { type: 'track', id: track._id, label: track.title });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error updating track:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// المسح بيشيلها من المكتبة بس. الدعوات اللي اختارتها بتفضل شغالة —
// الرابط متخزّن جوه الدعوة نفسها، مش مربوط بالسجل ده.
router.delete('/admin/api/tracks/:id', requireAdminSession, async (req, res) => {
  try {
    const track = await Track.findById(req.params.id);
    if (!track) return res.status(404).json({ error: 'الأغنية دي مش موجودة.' });
    await Track.deleteOne({ _id: track._id });
    logAdminAction(req, 'track.delete', { type: 'track', id: track._id, label: track.title });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Error deleting track:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// تنضيف الدعوات المنتهية
// ==========================================================================

let cleanupRunning = false;

// GET — معاينة بس: بيقولك هيتمسح إيه من غير ما يمسح أي حاجة
router.get('/admin/api/cleanup/preview', requireAdminSession, async (req, res) => {
  try {
    const graceDays = Math.max(0, Math.min(365, parseInt(req.query.graceDays, 10) || DEFAULT_GRACE_DAYS));
    const summary = await cleanupExpiredInvitations({ graceDays, dryRun: true, limit: 5000 });
    // الصورة الكاملة: كام دعوة في القاعدة، وكام منها محمي ومش هيتلمس
    const paidOwners = await paidOwnerIds();
    const [totals, totalInvitations, premium, paidOwnerFree, viewsAgg] = await Promise.all([
      SiteTotals.findOne({ key: 'default' }).lean(),
      Invitation.countDocuments({}),
      Invitation.countDocuments({ isPremium: true }),
      Invitation.countDocuments({ isPremium: { $ne: true }, ownerId: { $in: paidOwners } }),
      Invitation.aggregate([
        { $match: buildFilter(graceDays, paidOwners) },
        { $group: { _id: null, views: { $sum: '$viewCount' } } },
      ]),
    ]);
    return res.json({
      ...summary,
      views: viewsAgg[0] ? viewsAgg[0].views : 0,
      totalInvitations,
      protected: { premium, paidOwnerFree },
      running: cleanupRunning,
      archived: totals ? {
        invitations: totals.archivedInvitations || 0,
        views: totals.archivedViews || 0,
        lastCleanupAt: totals.lastCleanupAt || null,
        lastCleanupDeleted: totals.lastCleanupDeleted || 0,
      } : null,
    });
  } catch (err) {
    console.error('Cleanup preview failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// POST — التنفيذ الفعلي. بيطلب تأكيد نصي صريح في الجسم عشان طلب
// بالغلط (أو ضغطة زرار غلط) ماينفّذش مسح.
router.post('/admin/api/cleanup/run', requireAdminSession, async (req, res) => {
  try {
    const body = req.body || {};
    if (body.confirm !== 'DELETE') {
      return res.status(400).json({ error: 'محتاج تأكيد صريح.' });
    }
    // دفعة واحدة بس في نفس الوقت — لو اللوحة مفتوحة في تابين والاتنين
    // داسوا، الأرقام المحفوظة ماتتحسبش مرتين
    if (cleanupRunning) {
      return res.status(409).json({ error: 'فيه تنضيف شغال دلوقتي — استنى لما يخلص.' });
    }
    const graceDays = Math.max(0, Math.min(365, parseInt(body.graceDays, 10) || DEFAULT_GRACE_DAYS));
    const limit = Math.max(1, Math.min(5000, parseInt(body.limit, 10) || 1000));

    cleanupRunning = true;
    let summary;
    try {
      summary = await cleanupExpiredInvitations({ graceDays, dryRun: false, limit });
    } finally {
      cleanupRunning = false;
    }

    logAdminAction(req, 'cleanup.run', { type: 'invitation', id: 'batch' }, {
      graceDays, deleted: summary.deleted, views: summary.views, rsvps: summary.rsvps,
    });

    return res.json({ ...summary, remaining: Math.max(0, summary.totalMatching - summary.deleted) });
  } catch (err) {
    console.error('Cleanup run failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// واتساب: ربط رقم المالك بـ QR + رسالة "محتاج مساعدة في الدفع؟" التلقائية
// ==========================================================================
// اللوحة بتكتب الطلب (اربط/افصل/الإعدادات) في WhatsAppState، والسيرفر اللي
// ماسك الاتصال بينفّذه (utils/whatsapp/manager.js) — واللوحة بتقرا الحالة كل ثانيتين.
router.get('/admin/api/whatsapp', requireAdminSession, async (req, res) => {
  try {
    const st = await waOutbox.getState();
    const p = cairoParts(new Date());
    const todayStart = cairoWallToDate(p.year, p.month - 1, p.day, 0, 0);
    const [sentToday, pending, sentTotal, recent] = await Promise.all([
      WhatsAppOutbox.countDocuments({ reason: 'checkout', status: 'sent', sentAt: { $gte: todayStart } }),
      WhatsAppOutbox.countDocuments({ reason: 'checkout', status: { $in: ['pending', 'sending'] } }),
      WhatsAppOutbox.countDocuments({ reason: 'checkout', status: 'sent' }),
      WhatsAppOutbox.find({}).sort({ createdAt: -1 }).limit(40)
        .select('reason userId name phone packageId status note sendAfter sentAt createdAt').lean(),
    ]);
    // السيرفر اللي ماسك الاتصال بيجدّد نبضه كل دقيقة تقريبًا
    const alive = !!(st.heartbeatAt && Date.now() - new Date(st.heartbeatAt).getTime() < 3 * 60 * 1000);
    return res.json({
      link: {
        wantLinked: !!st.wantLinked,
        status: alive ? st.status : (st.wantLinked ? 'connecting' : 'off'),
        qr: st.status === 'qr' ? st.qr : '',
        qrAt: st.qrAt,
        phone: st.phone || '',
        name: st.name || '',
        connectedAt: st.connectedAt,
        lastError: st.lastError || '',
        alive,
        diag: st.diag || null,
      },
      settings: {
        enabled: !!st.enabled,
        message: st.message || WhatsAppState.DEFAULT_MESSAGE,
        defaultMessage: WhatsAppState.DEFAULT_MESSAGE,
        delayMinutes: st.delayMinutes,
        dailyLimit: st.dailyLimit,
        sendFromHour: st.sendFromHour,
        sendToHour: st.sendToHour,
      },
      stats: { sentToday, pending, sentTotal },
      recent: recent.map((r) => ({
        id: String(r._id),
        reason: r.reason,
        userId: r.userId ? String(r.userId) : null,
        name: r.name || '',
        phone: r.phone,
        packageId: r.packageId || '',
        status: r.status,
        note: r.note || '',
        sendAfter: r.sendAfter,
        sentAt: r.sentAt,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    console.error('WhatsApp status failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.post('/admin/api/whatsapp/link', requireAdminSession, async (req, res) => {
  try {
    await WhatsAppState.updateOne(
      { key: 'default' },
      { $set: { wantLinked: true, linkRequestedAt: new Date(), unlinkRequestedAt: null, lastError: '' } },
      { upsert: true }
    );
    logAdminAction(req, 'whatsapp.link', { type: 'whatsapp', id: 'default' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('WhatsApp link failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.post('/admin/api/whatsapp/unlink', requireAdminSession, async (req, res) => {
  try {
    const st = await waOutbox.getState();
    await WhatsAppState.updateOne(
      { key: 'default' },
      { $set: { wantLinked: false, enabled: false, unlinkRequestedAt: new Date(), qr: '' } }
    );
    logAdminAction(req, 'whatsapp.unlink', { type: 'whatsapp', id: 'default', label: st.phone || '' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('WhatsApp unlink failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.put('/admin/api/whatsapp/settings', requireAdminSession, async (req, res) => {
  try {
    const b = req.body || {};
    const int = (v, min, max, def) => {
      const n = parseInt(v, 10);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
    };
    const message = String(b.message || '').replace(/\r\n/g, '\n').trim().slice(0, 1000);
    if (!message) return res.status(400).json({ error: 'اكتب نص الرسالة.' });
    const st = await waOutbox.getState();
    const enabled = !!b.enabled;
    if (enabled && !(st.wantLinked && st.status === 'connected')) {
      return res.status(400).json({ error: 'اربط واتساب الأول قبل ما تشغّل الرسايل.' });
    }
    const update = {
      enabled,
      message,
      delayMinutes: int(b.delayMinutes, 1, 1440, 10),
      dailyLimit: int(b.dailyLimit, 1, 300, 40),
      sendFromHour: int(b.sendFromHour, 0, 23, 9),
      sendToHour: int(b.sendToHour, 1, 24, 23),
    };
    await WhatsAppState.updateOne({ key: 'default' }, { $set: update }, { upsert: true });
    logAdminAction(req, 'whatsapp.settings', { type: 'whatsapp', id: 'default' }, {
      enabled, delayMinutes: update.delayMinutes, dailyLimit: update.dailyLimit,
    });
    return res.json({ ok: true });
  } catch (err) {
    console.error('WhatsApp settings failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// رسالة تجربة لرقم المالك — بنفس نص الرسالة الحقيقية
router.post('/admin/api/whatsapp/test', requireAdminSession, async (req, res) => {
  try {
    const st = await waOutbox.getState();
    if (!(st.wantLinked && st.status === 'connected')) {
      return res.status(400).json({ error: 'واتساب مش متصل دلوقتي.' });
    }
    const text = waOutbox.buildMessage((req.body && req.body.message) || st.message, { name: 'أحمد', packageName: 'الباقة الأساسية' });
    const item = await waOutbox.enqueueTest(String((req.body && req.body.phone) || ''), text);
    if (!item) return res.status(400).json({ error: 'الرقم ده مش مظبوط — اكتبه زي 01001234567 أو بكود الدولة.' });
    return res.json({ ok: true, id: String(item._id), phone: item.phone });
  } catch (err) {
    console.error('WhatsApp test failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// الأمان: التحقق بخطوتين (Google Authenticator)
// ==========================================================================
router.get('/admin/api/security', requireAdminSession, async (req, res) => {
  try {
    return res.json(await twoFactor.status());
  } catch (err) {
    console.error('Security status failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ===== الأجهزة اللي فاتحة اللوحة =====
// المالك يشوف كل جهاز داخل على اللوحة دلوقتي (نوعه، آخر مرة، IP مخفي جزئيًا)
// ويقفل أي جهاز مش بتاعه بضغطة — أو يقفل الكل غير الجهاز اللي في إيده.
router.get('/admin/api/security/devices', requireAdminSession, async (req, res) => {
  try {
    const AdminSession = require('../models/AdminSession');
    const list = await AdminSession.find({}).sort({ lastSeenAt: -1 }).select('device ip createdAt lastSeenAt expiresAt').lean();
    return res.json({
      devices: list.map((d) => ({
        id: String(d._id), device: d.device || 'جهاز', ip: d.ip || '', createdAt: d.createdAt,
        lastSeenAt: d.lastSeenAt, current: String(d._id) === req.adminSessionId,
      })),
    });
  } catch (err) {
    console.error('Admin devices failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.delete('/admin/api/security/devices/:id', requireAdminSession, async (req, res) => {
  try {
    const AdminSession = require('../models/AdminSession');
    const id = String(req.params.id || '');
    if (!/^[a-f0-9]{24}$/.test(id)) return res.status(400).json({ error: 'الجهاز مش موجود.' });
    if (id === req.adminSessionId) return res.status(400).json({ error: 'ده الجهاز اللي معاك — استخدم "خروج" لو عايز تقفله.' });
    const r = await AdminSession.deleteOne({ _id: id });
    logAdminAction(req, 'security.device.close', { type: 'admin', label: 'قفل جهاز فاتح اللوحة' });
    return res.json({ ok: true, closed: r.deletedCount || 0 });
  } catch (err) {
    console.error('Admin device close failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.post('/admin/api/security/devices/close-others', requireAdminSession, async (req, res) => {
  try {
    const closed = await destroyOtherAdminSessions(req);
    logAdminAction(req, 'security.device.close_others', { type: 'admin', label: 'قفل كل الأجهزة التانية' }, { closed });
    return res.json({ ok: true, closed });
  } catch (err) {
    console.error('Admin close others failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// بداية التفعيل: سر جديد + رابط الـ QR. مش بيتفعّل غير بعد أول كود صح.
router.post('/admin/api/security/2fa/setup', requireAdminSession, async (req, res) => {
  try {
    if (await twoFactor.isEnabled()) return res.status(409).json({ error: 'التحقق بخطوتين مفعّل بالفعل.' });
    return res.json(await twoFactor.startSetup());
  } catch (err) {
    console.error('2FA setup failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.post('/admin/api/security/2fa/enable', requireAdminSession, async (req, res) => {
  try {
    if (await twoFactor.isEnabled()) return res.status(409).json({ error: 'التحقق بخطوتين مفعّل بالفعل.' });
    const r = await twoFactor.confirmSetup(req.body && req.body.code);
    if (!r.ok) return res.status(400).json({ error: r.error });
    // أي جلسة مفتوحة على جهاز تاني دخلت بكلمة السر بس — بنقفلها
    const killed = await destroyOtherAdminSessions(req);
    logAdminAction(req, 'security.2fa.enable', { type: 'admin', label: 'تفعيل التحقق بخطوتين' }, { killedSessions: killed });
    return res.json({ ok: true, backupCodes: r.backupCodes, killedSessions: killed });
  } catch (err) {
    console.error('2FA enable failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// القفل وتجديد الأكواد الاحتياطية محتاجين كود حالي — جلسة مفتوحة لوحدها مش كفاية
router.post('/admin/api/security/2fa/disable', requireAdminSession, async (req, res) => {
  try {
    if (!(await twoFactor.checkCode(req.body && req.body.code))) {
      return res.status(400).json({ error: 'الكود مش صح.' });
    }
    await twoFactor.disable();
    logAdminAction(req, 'security.2fa.disable', { type: 'admin', label: 'إيقاف التحقق بخطوتين' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('2FA disable failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

router.post('/admin/api/security/2fa/backup-codes', requireAdminSession, async (req, res) => {
  try {
    if (!(await twoFactor.checkCode(req.body && req.body.code))) {
      return res.status(400).json({ error: 'الكود مش صح.' });
    }
    const codes = await twoFactor.regenerateBackupCodes();
    logAdminAction(req, 'security.2fa.backup', { type: 'admin', label: 'أكواد احتياطية جديدة' });
    return res.json({ ok: true, backupCodes: codes });
  } catch (err) {
    console.error('2FA backup codes failed:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

// ==========================================================================
// سجل الإجراءات
// ==========================================================================
router.get('/admin/api/audit', requireAdminSession, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = 50;
    const [entries, total] = await Promise.all([
      AdminAudit.find({}).sort({ createdAt: -1 })
        .skip((page - 1) * perPage).limit(perPage).lean(),
      AdminAudit.countDocuments({}),
    ]);

    return res.json({
      page, perPage, total, pages: Math.max(1, Math.ceil(total / perPage)),
      entries: entries.map((e) => ({
        id: String(e._id),
        action: e.action,
        targetType: e.targetType,
        targetId: e.targetId,
        targetLabel: e.targetLabel,
        meta: e.meta || {},
        ip: e.ip,
        createdAt: e.createdAt,
      })),
    });
  } catch (err) {
    console.error('Error loading audit log:', err);
    return res.status(500).json({ error: 'حصل خطأ في السيرفر' });
  }
});

module.exports = router;
