// utils/imageOptimize.js
// تصغير أي صورة بيرفعها عميل أو ضيف **على السيرفر** قبل ما توصل Cloudinary.
//
// ليه (طلب المالك 2026-12-04 — مساحة Cloudinary اتملت): قبل كده الصورة كانت
// بتتبعت لـ Cloudinary زي ما هي وهو اللي يصغّرها، فاللي بيتخزن كان كبير:
//   • صور الدعوة لحد 2000 بكسل، والـ PNG بيتخزن PNG (صورة موبايل PNG = 3–5 ميجا).
//   • صور الضيوف لحد 3000 بكسل بأعلى جودة (auto:best) = 1.5–3 ميجا للصورة.
// دلوقتي كل صورة بتتظبط هنا: بتتلف حسب اتجاه الموبايل (EXIF)، تتصغّر لأقصى
// ضلع مناسب لاستخدامها، وتتحفظ JPEG بـ mozjpeg (أصغر بكتير بنفس الشكل) —
// أو WebP لو فيها شفافية فعلًا (لوجو/رسمة من غير خلفية). الميتاداتا (مكان
// التصوير، بيانات الموبايل) بتتشال. الصورة اللي بتطلع ~150–500 كيلو بدل ميجات.
//
// إعادة الترميز هنا هي نفسها الحماية اللي كانت Cloudinary بتعملها (الصورة
// بتتفك لبكسلات وتتبني من جديد، فأي حاجة مدسوسة جواها بتموت).
//
// لو sharp مش متاحة على السيرفر لأي سبب، أو الصورة فشلت تتفك، بنرجّع null
// والرفع بيكمّل بالطريقة القديمة بالظبط (Cloudinary بيصغّر) — عمر الرفع ما يقع بسببنا.
const ClientError = require('../models/ClientError');

let sharp = null;
let loadErr = null;
try {
  // eslint-disable-next-line global-require
  sharp = require('sharp');
  // سيرفر مشترك: ذاكرة أقل وشغل أقل في نفس الوقت (الرفع مش كتير في الثانية)
  sharp.cache(false);
  sharp.concurrency(2);
} catch (e) {
  sharp = null;
  loadErr = e;
}

let reportedLoad = false;
function reportOnce(message, err) {
  console.error('[imageOptimize]', message, err && err.message);
  if (reportedLoad) return;
  reportedLoad = true;
  ClientError.create({
    message: `تصغير الصور على السيرفر مش شغال — الرفع شغال بالطريقة القديمة: ${message} ${(err && err.message) || ''}`.slice(0, 500),
    where: 'image-optimize',
    context: 'server',
  }).catch(() => {});
}

// كل استخدام بأقصى ضلع وجودة مناسبين له
const PRESETS = {
  // صور الدعوة: الصفحة بتعرضها لحد 1080 بكسل عرض (optimizeImg في utils/customizations.js)
  // — 1600 فيها هامش لشاشات الكمبيوتر وكارت المشاركة (1200×630)
  invitation: { maxSide: 1600, quality: 82 },
  // إيصال التحويل: لازم الأرقام تتقري — سكرين شوت طويل بيفضل واضح
  receipt: { maxSide: 2000, quality: 80 },
  // صور الضيوف: الناس بتحتفظ بيها وممكن تطبعها (4×6 بوصة = 1800 بكسل)
  guest: { maxSide: 2048, quality: 84 },
};

// صورة 4 ميجا ممكن تفك لصورة عملاقة (PNG مضغوط) — نرفض أي حاجة فوق 60 ميجابكسل
const MAX_INPUT_PIXELS = 60 * 1000 * 1000;

/**
 * @param {Buffer} buffer الصورة الأصلية (اتفحصت قبل كده بـ validateImage)
 * @param {'invitation'|'receipt'|'guest'} kind
 * @returns {Promise<null | {buffer: Buffer, format: 'jpg'|'webp', width: number, height: number, before: number, after: number}>}
 */
async function optimizeImage(buffer, kind = 'invitation') {
  if (!sharp) {
    if (loadErr) reportOnce('sharp مش متحمّلة', loadErr);
    return null;
  }
  const preset = PRESETS[kind] || PRESETS.invitation;
  try {
    const input = () => sharp(buffer, { failOn: 'none', limitInputPixels: MAX_INPUT_PIXELS, animated: false });
    const meta = await input().metadata();
    // فيها شفافية فعلًا؟ (PNG كتير بيبقى فيه قناة شفافية بس كله معتم — ده يبقى JPEG عادي)
    let alpha = false;
    if (meta.hasAlpha) {
      const stats = await input().stats();
      alpha = !stats.isOpaque;
    }

    let pipe = input()
      .rotate() // اتجاه الموبايل (EXIF) — بعدها الميتاداتا بتتشال
      .resize({ width: preset.maxSide, height: preset.maxSide, fit: 'inside', withoutEnlargement: true });

    let format;
    if (alpha) {
      format = 'webp';
      pipe = pipe.webp({ quality: preset.quality, alphaQuality: 90, effort: 4, smartSubsample: true });
    } else {
      format = 'jpg';
      // خلفية بيضا لو كان فيه قناة شفافية معتمة (عشان مايبقاش أسود)
      if (meta.hasAlpha) pipe = pipe.flatten({ background: '#ffffff' });
      pipe = pipe.jpeg({ quality: preset.quality, mozjpeg: true, progressive: true, chromaSubsampling: '4:2:0' });
    }

    const { data, info } = await pipe.toBuffer({ resolveWithObject: true });
    if (!data || !data.length || !info.width || !info.height) return null;
    return { buffer: data, format, width: info.width, height: info.height, before: buffer.length, after: data.length };
  } catch (err) {
    // صورة غريبة sharp مافكتهاش — Cloudinary يتصرف زي الأول
    console.warn('[imageOptimize] fallback to Cloudinary:', err && err.message);
    return null;
  }
}

module.exports = { optimizeImage, PRESETS, isAvailable: () => !!sharp };
