// utils/mediaCache.js
// أغاني الدعوات من سيرفرنا بدل Cloudinary.
//
// ليه (تقارير Cloudinary اللي بعتها المالك 2026-12-04): في 30 يوم الـ Bandwidth كان 131.8 جيجا،
// منهم 122 جيجا "Video" — وده الصوت (Cloudinary بيحسب الأغاني تحت video)، والفيديو الحقيقي
// ثواني. يعني كل ضيف بيفتح دعوة بيحمّل الأغنية كلها (1–3.5 ميجا) من Cloudinary، ~40 ألف مرة في الشهر،
// وده اللي مخلّص الرصيد — مش مساحة التخزين (1.7 جيجا بس).
//
// دلوقتي: لينك الأغنية في صفحة الضيف بيتحوّل لـ /media/a/<نفس المسار على Cloudinary>.
//  • أول طلب للأغنية: بنحوّل الضيف لـ Cloudinary زي الأول بالظبط (من غير ما يستنى)، وفي نفس الوقت
//    السيرفر بينزّل الأغنية مرة واحدة ويحفظها على القرص.
//  • أي طلب بعد كده: من القرص عندنا (بيدعم Range — لازم للآيفون)، والـ CDN بتاع الاستضافة بيكاشها كمان.
//  → Cloudinary بيتحسب عليه كل أغنية مرة واحدة بس، مش مع كل ضيف.
// نفس الملف بالظبط (بايت ببايت) — جودة الأغنية ماتتغيّرش.
//
// أمان: مش proxy مفتوح — بنقبل بس مسارات صوت على حساب Cloudinary بتاعنا (حروف وأرقام و / _ - .)،
// وأي حاجة تانية 404. أي مشكلة (القرص، النت، ملف غريب) → تحويل لـ Cloudinary زي الأول.
// مفتاح طوارئ: MEDIA_CACHE=off بيرجّع اللينكات الأصلية من غير أي تغيير.
const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

const CLOUD = process.env.CLOUDINARY_CLOUD_NAME || 'dxtkmyscw';
const BASE = `https://res.cloudinary.com/${CLOUD}/video/upload/`;
// المسار بعد /video/upload/: نسخة اختيارية + مسار عادي + امتداد صوت. من غير تحويلات (مفيش , ولا :)
// أغاني بس: مكتبة الموسيقى + أغاني العملاء. (تهاني الضيوف الصوتية لأ — لو اتمسحت لازم تختفي فعلًا)
const PATH_RE = /^(?:v\d{1,12}\/)?mithaq\/(?:library\/music|users\/[a-f0-9]{24}\/audio)\/[A-Za-z0-9_-]{1,120}\.(?:mp3|m4a|ogg|aac|wav)$/;
const TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', aac: 'audio/aac', wav: 'audio/wav' };
const MAX_FILE = 40 * 1024 * 1024;              // أغنية أكبر من كده → Cloudinary زي الأول
const MAX_TOTAL = 4 * 1024 * 1024 * 1024;       // القرص: 4 جيجا كحد أقصى (الأقدم استخدامًا بيتشال)
const DIR = process.env.MEDIA_CACHE_DIR || path.join(os.homedir(), 'mithaq-media-cache');

let dirOk = null;
function ensureDir() {
  if (dirOk !== null) return dirOk;
  try { fs.mkdirSync(DIR, { recursive: true }); fs.accessSync(DIR, fs.constants.W_OK); dirOk = true; } catch (e) {
    dirOk = false;
    console.error('[mediaCache] no cache dir:', e.message);
    // يبان في لوحة التحكم ← أعطال الواجهة (الأغاني شغالة من Cloudinary زي الأول)
    try {
      // eslint-disable-next-line global-require
      require('../models/ClientError').create({
        message: `كاش الأغاني مش شغال (الأغاني بتتحمّل من Cloudinary زي الأول): ${e.message}`.slice(0, 500),
        where: 'media-cache', context: 'server',
      }).catch(() => {});
    } catch { /* */ }
  }
  return dirOk;
}

const enabled = () => process.env.MEDIA_CACHE !== 'off';

function fileFor(rel) {
  const ext = rel.slice(rel.lastIndexOf('.') + 1).toLowerCase();
  return path.join(DIR, crypto.createHash('sha1').update(rel).digest('hex') + '.' + ext);
}

// ===== تحويل اللينكات في صفحة الضيف =====
const URL_RE = new RegExp(`${BASE.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}((?:v\\d{1,12}/)?[A-Za-z0-9_\\-/]{1,300}\\.(?:mp3|m4a|ogg|aac|wav))(?![A-Za-z0-9_\\-/.?#%])`, 'g');

/**
 * @param {string} html صفحة الضيف النهائية
 * @param {string} origin زي https://mithaq-invitation.com — لينك كامل (مش نسبي) عشان audio.src يطابقه
 *   بالظبط (utils/customizations.js بيقارن audio.src باللينك — نسبي كان هيعيد تحميل الأغنية كل شوية)
 */
function rewriteSongUrls(html, origin) {
  if (!html || !enabled() || !origin || !/^https?:\/\/[A-Za-z0-9.\-:]+$/.test(origin)) return html;
  if (html.indexOf(BASE) === -1) return html;
  return html.replace(URL_RE, (m, rel) => (PATH_RE.test(rel) ? `${origin}/media/a/${rel}` : m));
}

// ===== التحميل في الخلفية =====
const inflight = new Set();
let lastSweep = 0;

function sweep() {
  const now = Date.now();
  if (now - lastSweep < 10 * 60 * 1000) return;
  lastSweep = now;
  fs.readdir(DIR, (err, names) => {
    if (err) return;
    const files = [];
    let total = 0;
    for (const n of names) {
      if (n.endsWith('.part')) continue;
      try { const st = fs.statSync(path.join(DIR, n)); files.push([n, st.size, st.atimeMs || st.mtimeMs]); total += st.size; } catch { /* اتشال */ }
    }
    if (total <= MAX_TOTAL) return;
    files.sort((a, b) => a[2] - b[2]);
    for (const [n, size] of files) {
      if (total <= MAX_TOTAL * 0.85) break;
      try { fs.unlinkSync(path.join(DIR, n)); total -= size; } catch { /* */ }
    }
  });
}

function fetchToCache(rel, dest) {
  if (inflight.has(rel) || inflight.size > 6) return;
  inflight.add(rel);
  const tmp = `${dest}.${process.pid}.${Date.now()}.part`;
  const done = (ok) => {
    inflight.delete(rel);
    if (!ok) fs.unlink(tmp, () => {});
  };
  const req = https.get(BASE + rel, { timeout: 30000, headers: { 'User-Agent': 'mithaq-media-cache' } }, (res) => {
    const len = Number(res.headers['content-length'] || 0);
    const type = String(res.headers['content-type'] || '');
    if (res.statusCode !== 200 || !/^audio\/|^video\/|^application\/octet-stream/.test(type) || len > MAX_FILE) {
      res.resume(); done(false); return;
    }
    let got = 0;
    const out = fs.createWriteStream(tmp);
    res.on('data', (c) => { got += c.length; if (got > MAX_FILE) { req.destroy(); out.destroy(); done(false); } });
    res.pipe(out);
    out.on('finish', () => {
      if (!got || (len && got !== len)) { done(false); return; }
      fs.rename(tmp, dest, (err) => { done(!err); if (!err) sweep(); });
    });
    out.on('error', () => done(false));
    res.on('error', () => done(false));
  });
  req.on('timeout', () => req.destroy());
  req.on('error', () => done(false));
}

// ===== الراوت =====
function mediaRoute(req, res) {
  const rel = String(req.params[0] || '');
  if (!PATH_RE.test(rel) || rel.includes('..') || rel.includes('//')) return res.status(404).end();
  const origin = BASE + rel;
  // أي مشكلة → Cloudinary زي الأول (التحويل نفسه مايتكاشش)
  const fallback = () => { res.set('Cache-Control', 'no-store'); return res.redirect(302, origin); };
  if (!enabled() || !ensureDir()) return fallback();
  const file = fileFor(rel);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile() || !st.size) {
      fetchToCache(rel, file);
      return fallback();
    }
    const ext = rel.slice(rel.lastIndexOf('.') + 1).toLowerCase();
    // نفس اللينك = نفس الملف دايمًا (Cloudinary بيغيّر رقم النسخة v123 لو الملف اتغيّر) → كاش طويل
    res.sendFile(file, {
      maxAge: '30d',
      immutable: true,
      headers: { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' },
    }, (e) => {
      if (e && !res.headersSent) fallback();
    });
    return undefined;
  });
  return undefined;
}

module.exports = { rewriteSongUrls, mediaRoute, _internal: { PATH_RE, URL_RE, fileFor, DIR } };
