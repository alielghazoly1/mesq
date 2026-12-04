// utils/geo.js — العميل منين؟ (الدولة + المحافظة) من الـ IP بتاعه، على السيرفر، من غير ما نسأله.
// طلب المالك 2026-12-04: "ما يقولوش يختار الدولة … يعرف الدولة بتاعته فين على طول … وكمان المحافظة".
//
// • الدولة: قاعدة DB-IP Country Lite (data/geo/dbip-country.mmdb) بتتقرا بمكتبة maxmind (القارئ الرسمي لصيغة
//   MMDB). البحث في الذاكرة — ميكروثواني، مفيش أي طلب برّه.
// • المحافظة/المنطقة: جدول صغير للدول العربية بس (data/geo/regions.json).
// • الاتنين بيتبنوا من نفس الشهر بسكربت واحد: node scripts/build-geo-regions.js (كل كام شهر) — لو كانوا من شهرين
//   مختلفين بيختلفوا على حوالي 1% من العناوين (اتقاس 2026-12-04: باكدج npm كانت من يونيو).
// • الـ IP الحقيقي: req.ip (server.js: trust proxy 1 = آخر عنوان في X-Forwarded-For، اللي الـ CDN
//   بتاع هوستنجر بيحطه — هو اللي اتصل بيها فعلًا، ومحدش يقدر يزوّره).
//
// تنبيه مهم (اتكتب للمالك): الدولة دقيقة جدًا (~99%). المحافظة تقريبية: شبكات الموبايل في مصر بتطلع
// أغلبها "القاهرة/الجيزة" مهما كان العميل فين، والـ VPN بيغيّر الاتنين. عشان كده المحافظة للعرض والتحليل
// بس — عمرها ما بتتحكم في سعر أو دفع. والدولة اللي بتتحكم في السعر بيقدر العميل يغيّرها بنفسه.
//
// الرخصة: DB-IP Lite = CC BY 4.0 → "IP geolocation by DB-IP" مكتوبة جنب أي مكان بيعرض النتيجة.
const net = require('net');
const path = require('path');

const ATTRIBUTION = { text: 'IP geolocation by DB-IP', url: 'https://db-ip.com' };

// أسماء المحافظات بالعربي (الأسماء في القاعدة إنجليزي)
const REGION_AR = {
  EG: {
    Cairo: 'القاهرة', Giza: 'الجيزة', Alexandria: 'الإسكندرية', Qalyubia: 'القليوبية', Sharqia: 'الشرقية',
    Dakahlia: 'الدقهلية', Beheira: 'البحيرة', Gharbia: 'الغربية', Monufia: 'المنوفية', 'Kafr el-Sheikh': 'كفر الشيخ',
    Damietta: 'دمياط', 'Port Said': 'بورسعيد', Ismailia: 'الإسماعيلية', Suez: 'السويس', Faiyum: 'الفيوم',
    'Beni Suweif': 'بني سويف', Minya: 'المنيا', Asyut: 'أسيوط', Sohag: 'سوهاج', Qena: 'قنا', Luxor: 'الأقصر',
    Aswan: 'أسوان', 'Red Sea': 'البحر الأحمر', 'New Valley': 'الوادي الجديد', Matruh: 'مطروح',
    'North Sinai': 'شمال سيناء', 'South Sinai': 'جنوب سيناء',
  },
  SA: {
    'Riyadh Region': 'منطقة الرياض', 'Ar Riyāḑ': 'منطقة الرياض', 'Mecca Region': 'منطقة مكة المكرمة', Makkah: 'منطقة مكة المكرمة',
    'Eastern Province': 'المنطقة الشرقية', 'Medina Region': 'منطقة المدينة المنورة', "'Asir Region": 'منطقة عسير',
    'Al-Qassim Region': 'منطقة القصيم', 'Tabuk Region': 'منطقة تبوك', 'Al Jouf': 'منطقة الجوف', 'Al Jawf Region': 'منطقة الجوف',
    'Jazan Region': 'منطقة جازان', "Ha'il Region": 'منطقة حائل', 'Najran Region': 'منطقة نجران',
    'Al Bahah Region': 'منطقة الباحة', 'Northern Borders Region': 'منطقة الحدود الشمالية',
  },
  AE: {
    Dubai: 'دبي', 'Abu Dhabi': 'أبوظبي', Sharjah: 'الشارقة', Ajman: 'عجمان', Fujairah: 'الفجيرة',
    'Ras Al Khaimah': 'رأس الخيمة', 'Raʼs al Khaymah': 'رأس الخيمة', 'Umm Al Quwain': 'أم القيوين',
  },
};

/** اسم المحافظة بالعربي لو معروف، وإلا الاسم زي ما هو */
function regionNameAr(country, region) {
  if (!region) return '';
  const m = REGION_AR[String(country || '').toUpperCase()];
  return (m && m[region]) || region;
}

// ── قاعدة الدول (maxmind) — بتتحمّل مرة واحدة أول ما الملف يتطلب، والطلبات قبلها بترجع "مش معروف"
let reader = null;
let loadError = null;
const readerReady = (async () => {
  try {
    const maxmind = require('maxmind');
    const file = path.join(__dirname, '..', 'data', 'geo', 'dbip-country.mmdb');
    reader = await maxmind.open(file, { cache: { max: 5000 } });
  } catch (err) {
    loadError = err;
    console.error('[geo] country database not loaded:', err.message);
  }
})();

// ── جدول المحافظات: نطاقات مترتبة، بحث ثنائي
let regions = null;
function regionTable() {
  if (regions) return regions;
  try {
    const raw = require(path.join(__dirname, '..', 'data', 'geo', 'regions.json'));
    regions = {
      names: raw.regions,
      v4: Float64Array.from(raw.v4), // [start, end, idx, ...]
      v6: raw.v6, // [hexStart, hexEnd, idx, ...] — أول 64 بت كنص hex (المقارنة النصية = المقارنة الرقمية لأن الطول ثابت)
    };
  } catch (err) {
    console.error('[geo] regions table not loaded:', err.message);
    regions = { names: [], v4: new Float64Array(0), v6: [] };
  }
  return regions;
}

function v4num(ip) { return ip.split('.').reduce((n, p) => n * 256 + Number(p), 0); }
function v6prefix(ip) {
  const clean = ip.split('%')[0];
  const [head, tail] = clean.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined ? (tail ? tail.split(':') : []) : null;
  const groups = t === null ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t];
  return groups.slice(0, 4).map((g) => g.padStart(4, '0').toLowerCase()).join('');
}

function search(arr, key, lt) {
  // arr مسطّحة بخطوة 3: آخر نطاق بدايته <= key
  let lo = 0; let hi = arr.length / 3 - 1; let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lt(arr[mid * 3], key) || arr[mid * 3] === key) { found = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (found < 0) return -1;
  const end = arr[found * 3 + 1];
  return (lt(key, end) || key === end) ? arr[found * 3 + 2] : -1;
}

function regionOf(ip) {
  const t = regionTable();
  let idx = -1;
  if (net.isIPv4(ip)) idx = search(t.v4, v4num(ip), (a, b) => a < b);
  else if (net.isIPv6(ip)) idx = search(t.v6, v6prefix(ip), (a, b) => a < b);
  return idx >= 0 ? t.names[idx] : null; // [country, region]
}

/** عنوان IP عادي (من غير ::ffff: ومن غير المحلي/الخاص) أو '' */
function cleanIp(ip) {
  const s = String(ip || '').trim().replace(/^::ffff:/i, '');
  if (!net.isIP(s)) return '';
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(s) || /^172\.(1[6-9]|2\d|3[01])\./.test(s)) return '';
  if (/^(::1$|fe80:|fc|fd)/i.test(s)) return '';
  return s;
}

/**
 * @param {string} ip
 * @returns {{country: string, region: string, regionAr: string}} كلها '' لو مش معروفة
 */
function lookupIp(ip) {
  const out = { country: '', region: '', regionAr: '' };
  const s = cleanIp(ip);
  if (!s) return out;
  try {
    const hit = reader && reader.get(s);
    // صيغة DB-IP الرسمية (زي GeoIP2): country.iso_code — والصيغة المختصرة: country_code
    const cc = hit && ((hit.country && hit.country.iso_code) || hit.country_code);
    if (/^[A-Z]{2}$/.test(cc || '')) out.country = cc;
  } catch { /* عنوان غريب — مش معروف */ }
  const r = regionOf(s);
  // المحافظة بس لو دولتها هي نفس الدولة (القاعدتين من نفس المصدر، بس نتأكد)
  if (r && (!out.country || r[0] === out.country)) {
    out.country = out.country || r[0];
    out.region = r[1];
    out.regionAr = regionNameAr(r[0], r[1]);
  }
  return out;
}

/** مكان صاحب الطلب (من req.ip) */
function geoFromReq(req) {
  return lookupIp(req && req.ip);
}

module.exports = {
  lookupIp, geoFromReq, regionNameAr, cleanIp, readerReady, ATTRIBUTION,
  _state: () => ({ loaded: !!reader, error: loadError && loadError.message }),
};
