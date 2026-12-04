// utils/deviceInfo.js — العميل داخل بأنهي جهاز؟ (نوعه، ماركته وموديله، النظام، المتصفح)
// طلب المالك 2026-12-04: "داخل بأنهي تليفون، نوع التليفون إيه".
//
// • المكتبة: node-device-detector (MIT) — نسخة جافاسكريبت من Matomo Device Detector، أكبر قاعدة
//   مفتوحة لموديلات الموبايلات (سامسونج/شاومي/أوبو/ريلمي…). بتتحمّل أول مرة نحتاجها بس (~60MB ذاكرة)،
//   وكل جهاز بيتحلّل مرة واحدة (كاش)، ومش بتشتغل على كل طلب — بس وقت التسجيل/الدخول/أول خطوة في الزيارة.
// • كروم على أندرويد بقى بيخبي الموديل في الـ User-Agent ("Android 10; K"). عشان كده بنطلب من المتصفح
//   "Client Hints" (هيدر Accept-CH — acceptClientHints تحت) وهو بيبعت Sec-CH-UA-Model في الطلبات
//   اللي بعدها، والمكتبة بتقرا الاتنين مع بعض. الآيفون مبيقولش الموديل بالظبط لأي موقع (آبل مانعة ده) — بيبان "iPhone".
// • مفيش أي حاجة هنا بتحدد هوية الشخص — نوع جهاز بس.
const MAX_CACHE = 3000;
const cache = new Map();
let detector = null;
let hintsParser = null;

function engines() {
  if (!detector) {
    const DeviceDetector = require('node-device-detector');
    const ClientHints = require('node-device-detector/client-hints');
    detector = new DeviceDetector({ deviceAliasCode: false, deviceInfo: false, deviceTrusted: false, maxUserAgentSize: 500 });
    hintsParser = new ClientHints();
  }
  return { detector, hintsParser };
}

const TYPE = {
  smartphone: 'mobile', phablet: 'mobile', 'feature phone': 'mobile',
  tablet: 'tablet', desktop: 'desktop', tv: 'tv', console: 'desktop', 'smart display': 'tablet',
};

const unq = (v) => String(v || '').replace(/^"|"$/g, '').trim();

/** الهيدرز اللي بتحدد الجهاز (UA + Client Hints) من الطلب */
function hintHeaders(req) {
  const h = (n) => (req && req.get ? req.get(n) : '') || '';
  return {
    'sec-ch-ua': h('sec-ch-ua'),
    'sec-ch-ua-mobile': h('sec-ch-ua-mobile'),
    'sec-ch-ua-platform': h('sec-ch-ua-platform'),
    'sec-ch-ua-platform-version': h('sec-ch-ua-platform-version'),
    'sec-ch-ua-model': h('sec-ch-ua-model'),
    'sec-ch-ua-full-version-list': h('sec-ch-ua-full-version-list'),
  };
}

/**
 * @param {string} ua
 * @param {object} [hints] هيدرز Client Hints (hintHeaders)
 * @returns {{type: string, brand: string, model: string, os: string, osVersion: string, browser: string, browserVersion: string, bot: boolean}}
 */
function parseDevice(ua, hints) {
  const u = String(ua || '').slice(0, 500);
  const h = hints || {};
  const key = `${u}\n${unq(h['sec-ch-ua-model'])}\n${unq(h['sec-ch-ua-platform-version'])}`;
  if (cache.has(key)) return cache.get(key);
  const out = { type: 'desktop', brand: '', model: '', os: '', osVersion: '', browser: '', browserVersion: '', bot: false };
  try {
    const { detector: d, hintsParser: p } = engines();
    const ch = Object.values(h).some(Boolean) ? p.parse(h) : {};
    const r = d.detect(u, ch);
    out.type = TYPE[r.device && r.device.type] || (/Mobi|Android|iPhone/i.test(u) ? 'mobile' : 'desktop');
    out.brand = (r.device && r.device.brand) || '';
    out.model = (r.device && r.device.model) || '';
    out.os = (r.os && r.os.name) || '';
    out.osVersion = String((r.os && r.os.version) || '').replace(/(\.0)+$/, '');
    out.browser = (r.client && r.client.name) || '';
    out.browserVersion = String((r.client && r.client.version) || '').split('.')[0];
    const bot = d.parseBot ? d.parseBot(u) : null;
    out.bot = !!(bot && bot.name);
  } catch (err) {
    console.error('[device] parse failed:', err.message);
  }
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(key, out);
  return out;
}

/** جهاز صاحب الطلب */
function deviceFromReq(req) {
  return parseDevice(req && req.get ? req.get('user-agent') : '', hintHeaders(req));
}

/** النسخة اللي بتتحفظ في قاعدة البيانات (من غير bot) */
function storedDevice(d) {
  if (!d) return null;
  return {
    type: d.type, brand: d.brand.slice(0, 40), model: d.model.slice(0, 60), os: d.os.slice(0, 30),
    osVersion: d.osVersion.slice(0, 15), browser: d.browser.slice(0, 40), browserVersion: d.browserVersion.slice(0, 10),
  };
}

// Middleware: بنطلب من كروم/إيدج يبعتوا موديل الجهاز ونسخة النظام في الطلبات الجاية.
// (لازم HTTPS — على الموقع الحقيقي تمام. سفاري وفايرفوكس بيتجاهلوه من غير أي ضرر.)
const ACCEPT_CH = 'Sec-CH-UA-Model, Sec-CH-UA-Platform-Version, Sec-CH-UA-Full-Version-List';
function acceptClientHints(req, res, next) {
  res.setHeader('Accept-CH', ACCEPT_CH);
  next();
}

module.exports = { parseDevice, deviceFromReq, storedDevice, hintHeaders, acceptClientHints, ACCEPT_CH };
