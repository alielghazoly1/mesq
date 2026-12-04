import { guessCountry } from './guessCountry.js';

// بيكسل ميتا (فيسبوك/إنستجرام) — بيبلّغ ميتا بخطوات الزائر عشان الإعلانات
// توصل لناس شبه اللي بيدفعوا فعلًا:
//   PageView              كل صفحة في الموقع (ومن السيرفر كمان بنفس الرقم — routes/metaPx.js)
//   CompleteRegistration  عمل حساب جديد            event_id: reg_<user>
//   InitiateCheckout      فتح صفحة الدفع            event_id: ic_<order>
//   AddPaymentInfo        رفع الإيصال / كتب رقمه     event_id: pay_<order>
//   Purchase              شاف "باقتك اتفعّلت"        event_id: purchase_<order>
// ViewContent (فتح ديمو تصميم) بيتبعت من صفحة المعاينة نفسها (utils/metaPixel.js).
//
// السيرفر بيبعت نفس الأحداث دي بنفس الـ event_id (utils/metaCapi.js) — ميتا بتعدّ
// كل حدث مرة واحدة، واللي البيكسل بتاعه اتمنع (آيفون/مانع إعلانات) بيوصل من السيرفر.
// العميل المسجّل: إيميله ورقم حسابه ودولته بيتبعتوا للبيكسل (البيكسل بيشفّرهم
// بنفسه قبل ما يبعت) عشان ميتا تعرفه وتنسب الشراء للإعلان الصح.
// مابيشتغلش أبدًا في لوحة التحكم، ولا في التطوير المحلي (npm run dev).
// لازم يطابق utils/metaPixel.js (البكسل اللي جوه حساب الإعلانات 382732043449217)
const PIXEL_ID = '1657786149035318';

let loaded = false;
let lastPath = '';
let matchedUser = '';
const sentOnce = new Set();

function enabled() {
  return import.meta.env.PROD && typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin');
}

function load() {
  if (loaded) return true;
  if (!enabled()) return false;
  loaded = true;
  // fbq شغّال من أول لحظة (الأحداث بتتحفظ في طابور)، بس كود فيسبوك نفسه (~265KB مع الإعدادات)
  // مابيتحمّلش غير بعد ما الصفحة تخلص وتهدى — كان بيزاحم صور التصاميم والخطوط على نت الموبايل
  // (2026-11-17، الرئيسية أسرع). أول ما يتحمّل بيبعت كل اللي في الطابور بالترتيب، فمفيش حدث بيضيع.
  /* eslint-disable */
  !function (f) {
    if (f.fbq) return; var n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
  }(window);
  /* eslint-enable */
  rememberCountry();
  window.fbq('init', PIXEL_ID, visitorMatch());
  const inject = () => {
    const t = document.createElement('script');
    t.async = true;
    t.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(t);
  };
  const later = () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(inject, { timeout: 3000 });
    else window.setTimeout(inject, 1500);
  };
  // جاي من ضغطة إعلان (fbclid في اللينك): كود فيسبوك بيتحمّل على طول (2026-11-20). ميتا بتحسب "زيارة
  // صفحة الهبوط" للإعلان من PageView ده — ولو الزائر قفل أو دخل صفحة تانية قبل ما الكود يتحمّل كانت
  // بتضيع. باقي الزوار زي ما هم (بعد ما الصفحة تخلص — الرئيسية أسرع).
  if (/[?&]fbclid=/.test(window.location.search)) inject();
  else if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
  return true;
}

/**
 * الزائر اللي لسه مسجّلش (ميتا 2026-11-20: "Increase coverage" لـ External ID والدولة — كانوا 42% بس):
 * رقمه الثابت من كوكي _mq_xid (السيرفر بيعمله — utils/metaParams.js، ونفس الرقم بيتبعت من السيرفر)
 * ودولته المتوقعة من جهازه. العميل المسجّل بياناته بتتبعت بعدين في pixelUser.
 */
function visitorMatch() {
  const d = {};
  try {
    const x = /(?:^|;\s*)_mq_xid=([a-f0-9]{64})(?:;|$)/.exec(document.cookie);
    if (x) d.external_id = x[1];
    const c = /(?:^|;\s*)mithaq_cc=([A-Z]{2})(?:;|$)/.exec(document.cookie);
    if (c) d.country = c[1].toLowerCase();
  } catch { /* */ }
  return d;
}

/**
 * دولة الزائر المتوقعة من جهازه (نفس اللي بتتختار له جاهزة وهو بيسجّل) — السيرفر بيستخدمها في قيمة
 * "فتح ديمو تصميم" (ViewContent) لميتا بعملة الزائر بدل الجنيه للكل. العميل المسجّل: دولة حسابه.
 */
function rememberCountry() {
  try {
    if (/(?:^|;\s*)mithaq_cc=/.test(document.cookie)) return;
    const cc = guessCountry();
    if (!/^[A-Z]{2}$/.test(cc)) return;
    document.cookie = `mithaq_cc=${cc}; Max-Age=31536000; Path=/; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch { /* */ }
}

/** رقم عشوائي للحدث (نفس الرقم من المتصفح والسيرفر = ميتا بتعدّه مرة واحدة) */
function newEventId(prefix) {
  try {
    const a = new Uint8Array(8);
    window.crypto.getRandomValues(a);
    return prefix + '_' + Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    let s = '';
    for (let i = 0; i < 16; i++) s += Math.floor(Math.random() * 16).toString(16);
    return prefix + '_' + s;
  }
}

/** صفحة اتفتحت (components/JourneyTracker.jsx بينادي عليها مع كل تغيير مسار) */
export function pixelPageView(path) {
  if (path.startsWith('/admin') || path === lastPath) return;
  if (!load()) return;
  lastPath = path;
  // نفس الصفحة بتتبعت من السيرفر كمان بنفس الرقم (routes/metaPx.js) — "جودة المطابقة" في ميتا بتتحسب
  // من أحداث السيرفر، والـ PageView كان 0 من 10 لأنه مكانش بيتبعت من سيرفرنا خالص
  const eventID = newEventId('pv');
  window.fbq('track', 'PageView', {}, { eventID });
  const body = JSON.stringify({ id: eventID, p: window.location.pathname + window.location.search });
  const send = () => {
    try {
      fetch('/api/px/pv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        keepalive: true,
        body,
      }).catch(() => {});
    } catch { /* */ }
  };
  if (!needsClickId()) { send(); return; }
  // زائر جاي من إعلان أو جوه تطبيق فيسبوك/إنستجرام ولسه مفيش كوكي _fbc: نستنى (لحد ثانيتين ونص)
  // مكتبة ميتا تكتبه — من اللينك أو من التطبيق نفسه — وبعدين نبعت. لو قفل الصفحة قبلها بيتبعت على طول.
  let sent = false;
  const once = (leaving) => {
    if (sent) return;
    sent = true;
    window.removeEventListener('pagehide', onLeave);
    // وهو بيقفل الصفحة: sendBeacon — المتصفح بيضمن إنه يتبعت حتى بعد ما الصفحة تتقفل (زي PresencePing)
    if (leaving === true) {
      try {
        if (navigator.sendBeacon && navigator.sendBeacon('/api/px/pv', new Blob([body], { type: 'application/json' }))) return;
      } catch { /* */ }
    }
    send();
  };
  const onLeave = () => once(true);
  window.addEventListener('pagehide', onLeave);
  window.setTimeout(once, 2500);
  collectClickId().then(() => once(), () => once());
}

const IN_APP_RE = /FBAN|FBAV|FB_IAB|Instagram/;
const hasFbc = () => /(?:^|;\s*)_fbc=/.test(document.cookie);
/**
 * ميتا Events Manager (2026-12-05): "البيكسل عنده fbc والسيرفر بيبعت PageView من غيره".
 * السبب: رقم الضغطة على الإعلان كان بيتعرف بس من كود فيسبوك اللي بيتحمّل متأخر (عشان سرعة الموقع)،
 * وجوه تطبيق فيسبوك/إنستجرام الرقم ساعات بييجي من التطبيق نفسه مش من اللينك. الحالة دي بس (لينك
 * فيه fbclid، أو جوه التطبيق) — باقي الزوار مفيش أي تغيير.
 */
function needsClickId() {
  try {
    if (hasFbc()) return false;
    if (/[?&]fbclid=/.test(window.location.search)) return true;
    if (IN_APP_RE.test(window.navigator.userAgent || '')) return true;
    return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.browserProperties);
  } catch { return false; }
}

/**
 * مكتبة ميتا الرسمية (Conversions API parameter builder للمتصفح) — بتكتب كوكي _fbc من اللينك أو من
 * التطبيق. بتتحمّل بس للزوار دول (ملف منفصل، بعد ما الصفحة تتعرض)، ومن غير ما تبعت أي حاجة لأي حد.
 */
async function collectClickId() {
  const mod = await import('meta-capi-param-builder-clientjs');
  const b = mod.processAndCollectAllParams ? mod : (mod.default || mod);
  await b.processAndCollectAllParams(window.location.href);
}

/** العميل المسجّل (Advanced Matching) — مرة واحدة لكل حساب */
export function pixelUser(user) {
  if (!user || !user.id || matchedUser === user.id) return;
  if (!load()) return;
  matchedUser = user.id;
  // نفس القيم المتشفّرة اللي السيرفر بيبعتها (/api/auth/me ← user.pixel): إيميل وتليفون
  // ودولة ورقم الحساب والاسم — ميتا بتلاقي نفس الشخص في أحداث المتصفح والسيرفر
  const p = user.pixel || {};
  const data = {};
  ['em', 'ph', 'fn', 'ln', 'country', 'external_id'].forEach((k) => { if (p[k]) data[k] = p[k]; });
  if (!data.external_id) data.external_id = String(user.id);
  if (!data.em && user.email) data.em = String(user.email).trim().toLowerCase();
  if (!data.country && user.country) data.country = String(user.country).trim().toLowerCase();
  window.fbq('init', PIXEL_ID, data);
}

/**
 * حدث قياسي. once: مفتاح بيمنع التكرار في نفس الزيارة. eventId: نفس اللي السيرفر
 * بيبعته (ميتا بتعدّهم مرة واحدة).
 */
export function pixelTrack(event, params, once, eventId) {
  if (once) {
    if (sentOnce.has(once)) return;
    sentOnce.add(once);
  }
  if (!load()) return;
  if (eventId) window.fbq('track', event, params || {}, { eventID: eventId });
  else window.fbq('track', event, params || {});
}

/** { value, currency } لو المبلغ أكبر من صفر، وإلا ولا حاجة */
export function pixelValue(price, currency) {
  const value = Math.round((Number(price) || 0) * 100) / 100;
  return value > 0 ? { value, currency: currency || 'USD' } : {};
}

/** بيانات الباقة بالشكل اللي ميتا مستنياه */
export function pixelPackage(pkg) {
  return {
    content_ids: [pkg.id],
    content_name: pkg.name,
    content_type: 'product',
    // ميتا بترفض value = 0 — المبلغ بيتبعت بس لو أكبر من صفر
    ...pixelValue(pkg.price, pkg.currency),
  };
}
