// utils/visitorInfo.js — نقطة واحدة لكل الكود اللي محتاج "الزائر ده منين وداخل بإيه".
// بتجمع utils/geo.js (المكان من الـ IP) و utils/deviceInfo.js (الجهاز من الـ User-Agent + Client Hints).
const User = require('../models/User');
const { geoFromReq } = require('./geo');
const { deviceFromReq, storedDevice } = require('./deviceInfo');
const { isValidCountryCode } = require('./validators');

/** { geo: {country, region}, device: {...} } — اللي بيتحفظ في قاعدة البيانات */
function visitorSnapshot(req) {
  const g = geoFromReq(req);
  const now = new Date();
  const d = storedDevice(deviceFromReq(req));
  return {
    geo: g.country ? { country: g.country, region: g.region, at: now } : null,
    device: d ? { ...d, at: now } : null,
  };
}

/**
 * دولة الحساب الجديد: اللي العميل بعتها (لو غيّرها بنفسه أو الواجهة عرفتها)، وإلا دولة الـ IP.
 * '' = مش عارفين خالص (نادر جدًا — الواجهة وقتها بتطلب منه يختار).
 */
function signupCountry(req, bodyCountry) {
  const c = String(bodyCountry || '').trim().toUpperCase();
  if (isValidCountryCode(c)) return c;
  const g = geoFromReq(req).country;
  return isValidCountryCode(g) ? g : '';
}

/** الحقول اللي بتتحط على الحساب الجديد وقت التسجيل */
function signupFields(req) {
  const s = visitorSnapshot(req);
  const out = {};
  if (s.geo) { out.signupGeo = s.geo; out.lastGeo = s.geo; }
  if (s.device) { out.signupDevice = s.device; out.lastDevice = s.device; }
  return out;
}

/** آخر مكان/جهاز للعميل (دخول، أو أول خطوة في زيارة جديدة). مابيوقّفش أي حاجة لو فشل. */
function recordUserSeen(userId, req) {
  if (!userId) return Promise.resolve();
  const s = visitorSnapshot(req);
  const set = {};
  if (s.geo) set.lastGeo = s.geo;
  if (s.device) set.lastDevice = s.device;
  if (!Object.keys(set).length) return Promise.resolve();
  return User.updateOne({ _id: userId }, { $set: set }).catch((err) => {
    console.error('recordUserSeen failed:', err.message);
  });
}

module.exports = { visitorSnapshot, signupCountry, signupFields, recordUserSeen };
