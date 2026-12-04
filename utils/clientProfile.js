// utils/clientProfile.js — "العميل ده منين، داخل بإيه، وبيدخل إمتى" لصفحة العميل في لوحة التحكم
// (طلب المالك 2026-12-04). بيجمع:
//   • المكان: وقت التسجيل وآخر دخول (User.signupGeo / lastGeo — utils/geo.js)
//   • الأجهزة: وقت التسجيل وآخر دخول + كل الأجهزة اللي دخل منها آخر 30 يوم (JourneySession)
//   • مواعيد دخوله: عدد الزيارات في كل ساعة بتوقيت القاهرة (Visit — آخر سنة)
// الحسابات القديمة (قبل الميزة) مالهاش مكان/جهاز تسجيل — بيرجع null والصفحة بتقول كده بوضوح.
const mongoose = require('mongoose');
const JourneySession = require('../models/JourneySession');
const Visit = require('../models/Visit');
const { regionNameAr } = require('./geo');

function geoOut(g) {
  if (!g || !g.country) return null;
  return { country: g.country, region: g.region || '', regionAr: regionNameAr(g.country, g.region), at: g.at || null };
}

function deviceOut(d) {
  if (!d || (!d.os && !d.brand && !d.browser)) return null;
  return {
    type: d.type || '', brand: d.brand || '', model: d.model || '', os: d.os || '', osVersion: d.osVersion || '',
    browser: d.browser || '', browserVersion: d.browserVersion || '', at: d.at || null,
  };
}

/** كل الأجهزة اللي دخل منها (آخر 30 يوم — عمر سجل الزيارات) — جهاز = نفس الموديل/النظام/المتصفح */
async function devicesOf(userId) {
  const rows = await JourneySession.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(String(userId)) } },
    { $sort: { startedAt: -1 } },
    {
      $group: {
        _id: { kind: '$kind', brand: '$brand', model: '$model', os: '$os', browser: '$browser' },
        visits: { $sum: 1 },
        firstAt: { $min: '$startedAt' },
        lastAt: { $max: '$lastAt' },
        osVersion: { $first: '$osVersion' },
        region: { $first: '$region' },
        geoCountry: { $first: '$geoCountry' },
      },
    },
    { $sort: { lastAt: -1 } },
    { $limit: 12 },
  ]);
  return rows.map((r) => ({
    type: r._id.kind || 'desktop', brand: r._id.brand || '', model: r._id.model || '', os: r._id.os || '',
    osVersion: r.osVersion || '', browser: r._id.browser || '', visits: r.visits, firstAt: r.firstAt, lastAt: r.lastAt,
    country: r.geoCountry || '', region: r.region || '', regionAr: regionNameAr(r.geoCountry, r.region),
  }));
}

/** بيدخل الساعة كام؟ عدد الزيارات في كل ساعة من 0 لـ 23 بتوقيت القاهرة */
async function visitHours(userId) {
  const rows = await Visit.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: { $hour: { date: '$startedAt', timezone: 'Africa/Cairo' } }, n: { $sum: 1 } } },
  ]);
  const hours = Array(24).fill(0);
  rows.forEach((r) => { if (r._id >= 0 && r._id < 24) hours[r._id] = r.n; });
  return hours;
}

/** كل اللي صفحة العميل محتاجاه عن مكانه وأجهزته ومواعيده */
async function clientWhereAndDevices(user) {
  const [devices, hours] = await Promise.all([
    devicesOf(user._id).catch(() => []),
    visitHours(user._id).catch(() => Array(24).fill(0)),
  ]);
  return {
    where: { signup: geoOut(user.signupGeo), last: geoOut(user.lastGeo) },
    device: { signup: deviceOut(user.signupDevice), last: deviceOut(user.lastDevice), list: devices },
    hours,
  };
}

module.exports = { clientWhereAndDevices, geoOut, deviceOut };
