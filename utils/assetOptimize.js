// utils/assetOptimize.js
// ملفات تقيلة في قوالب Tilda → نسخ خفيفة عندنا (client/public/templates/<قالب>/opt/).
//
// ليه: Blossom & Oud كانت بتحمّل للضيف حوالي 7 ميجا قبل ما يعمل أي حاجة — 5 صور PNG
// بمقاسها الأصلي من سيرفرات Tilda (1.3 + 1.3 + 0.96 + 0.4 + 0.2 ميجا) وفيديو خلفية
// 1080×1920 بـ 60 فريم (2 ميجا، ظاهر بشفافية 40% بس). النسخ الخفيفة:
//   - الصور: WebP بنفس الأبعاد والشفافية، جودة 92 (اتقارنت بالعين مكبّرة 3 مرات: مفيش فرق ظاهر)
//   - الفيديو: 720×1280، 30 فريم، H.264 High@4.1 ref=4 (آمن للآيفون)، 366 ك.ب
//   الإجمالي 6.25 ← 1.46 ميجا.
//
// بيتعمل على الـ HTML النهائي — بعد تعديلات الدعوات الكاستم (اللي بعضها بيبدّل نفس
// الروابط دي بصورها الخاصة، زي r1X0Neh) — وللضيوف بس: المحرر بيفضل بالروابط الأصلية.
// ملفات القالب نفسها (views/*.html) مااتغيّرتش.
//
// مفتاح طوارئ: ASSET_OPT=off في متغيرات البيئة بيرجّع الروابط الأصلية من غير أي رفع جديد.
const MAP = {
  'https://static.tildacdn.net/tild6666-3763-4439-a131-303039386132/Group_222.png': '/templates/blossom-oud/opt/Group_222.webp',
  'https://static.tildacdn.net/tild3736-6638-4539-b133-393334313761/People_in_elegant_at.png': '/templates/blossom-oud/opt/People_in_elegant_at.webp',
  'https://static.tildacdn.net/tild3661-6433-4036-a330-323937363764/Create_PNG_image_cha.png': '/templates/blossom-oud/opt/Create_PNG_image_cha.webp',
  'https://static.tildacdn.net/tild6363-6164-4231-a362-383563623535/flower-decor.png': '/templates/blossom-oud/opt/flower-decor.webp',
  'https://static.tildacdn.net/tild6233-6433-4662-a437-316665346637/Gemini_Generated_Ima.png': '/templates/blossom-oud/opt/Gemini_Generated_Ima.webp',
  'https://pub-4dc8201144ca418fb604349c73e8c724.r2.dev/Untitled%20Project.mp4': '/templates/blossom-oud/opt/bg.mp4',
  // الدفعة التانية (كل صورة Tilda في القالب فوق 30 ك.ب) — 4.46 ← 0.6 ميجا، أقل جودة PSNR فيهم 43.7 dB.
  // نفس اسم الملف 623915249_2629494717.png لصورتين مختلفتين: ختم البسملة الدهبي (b) والتانية (a)
  'https://static.tildacdn.net/tild3366-6538-4432-b138-323436663963/623915249_2629494717.png': '/templates/blossom-oud/opt/portrait-b.webp',
  'https://static.tildacdn.net/tild6364-3438-4161-b964-613234643831/623915249_2629494717.png': '/templates/blossom-oud/opt/portrait-a.webp',
  'https://static.tildacdn.net/tild6634-6438-4366-b831-343330323762/frsame_1.png': '/templates/blossom-oud/opt/frsame_1.webp',
  'https://static.tildacdn.net/tild3263-3561-4339-a533-643564366236/ic_baseline-place_1.png': '/templates/blossom-oud/opt/ic_baseline-place_1.webp',
  'https://static.tildacdn.net/tild3766-3833-4138-b137-393561366461/decor-line_1.png': '/templates/blossom-oud/opt/decor-line_1.webp',
  'https://static.tildacdn.net/tild6131-6532-4465-a338-653839313434/Group_204_2.png': '/templates/blossom-oud/opt/Group_204_2.webp',
  'https://static.tildacdn.net/tild6566-6361-4436-a235-323435366264/line_flower_1.png': '/templates/blossom-oud/opt/line_flower_1.webp',
  // فيديو الفتح (fadeVideo): نفس الصورة بالظبط (MD5 الفريمات متطابق) من غير تراك الصوت — هو muted أصلًا (-131 ك.ب)
  'https://pub-4dc8201144ca418fb604349c73e8c724.r2.dev/Luxury_illustration_with_atmosph%E2%80%A6_202605232035%20(1).mp4': '/templates/blossom-oud/opt/fade.mp4',

  // ===== Viktor & Paula (2026-12-05) =====
  // كانت أتقل صفحة عندنا: الضيف بينزّل 12 ميجا قبل ما يدوس (صور PNG من Tilda بمقاسها الكامل، منها 1.8 + 1.7 + 1.5 + 1.3 ميجا)،
  // ~10 ثواني على نت 10 ميجابت. كل صورة Tilda فوق 30 ك.ب → WebP بنفس الأبعاد والشفافية، بأقل جودة فرقها مع
  // الأصل مش ظاهر: PSNR ≥ 42 dB فوق خلفية بيضا وسودا (q92 / q95 / q98 / near-lossless). قبل أول لمسة 12 ← 4.6 ميجا
  // (اتقاس على زائر موبايل حقيقي، كروم ومحرك الآيفون — scratch perf/real-bytes.js و per-image.js).
  // 300592484d1f31590325.png بلينكين لنفس البايتات بالظبط (MD5 متطابق) → ملف واحد للاتنين.
  'https://static.tildacdn.net/tild6666-3562-4163-a264-306534393138/1.png': '/templates/viktor-paula/opt/1.webp',
  'https://static.tildacdn.net/tild6637-6363-4432-b364-633830313533/noroot.png': '/templates/viktor-paula/opt/noroot.webp',
  'https://static.tildacdn.net/tild6431-3231-4264-b831-356433313265/9.png': '/templates/viktor-paula/opt/9.webp',
  'https://static.tildacdn.net/tild6338-3733-4431-a363-306634383864/Polygon_4.png': '/templates/viktor-paula/opt/Polygon_4.webp',
  'https://static.tildacdn.net/tild6333-3634-4663-b934-383437663463/3.png': '/templates/viktor-paula/opt/3.webp',
  'https://static.tildacdn.net/tild6262-6339-4933-b833-343039643037/Polygon_2_1.png': '/templates/viktor-paula/opt/Polygon_2_1.webp',
  'https://static.tildacdn.net/tild6161-3933-4132-b732-303939666537/image-gen_1-Photoroo.png': '/templates/viktor-paula/opt/image-gen_1-Photoroo.webp',
  'https://static.tildacdn.net/tild3864-3337-4739-a531-386461373465/11.png': '/templates/viktor-paula/opt/11.webp',
  'https://static.tildacdn.net/tild3762-3738-4361-b134-333538333135/Polygon_1_3.png': '/templates/viktor-paula/opt/Polygon_1_3.webp',
  'https://static.tildacdn.net/tild3732-6333-4264-b465-666237366336/Group_169.png': '/templates/viktor-paula/opt/Group_169.webp',
  'https://static.tildacdn.net/tild3663-3132-4432-a235-646532383935/4.png': '/templates/viktor-paula/opt/4.webp',
  'https://static.tildacdn.net/tild3636-6566-4132-b665-343766326335/Polygon_3.png': '/templates/viktor-paula/opt/Polygon_3.webp',
  'https://static.tildacdn.net/tild3565-3335-4966-b062-366237626361/8ruby.png': '/templates/viktor-paula/opt/8ruby.webp',
  'https://static.tildacdn.net/tild3532-3561-4666-a237-313238636665/12.png': '/templates/viktor-paula/opt/12.webp',
  'https://static.tildacdn.net/tild3530-3262-4233-b530-616132323935/Rectangle_230.png': '/templates/viktor-paula/opt/Rectangle_230.webp',
  'https://static.tildacdn.net/tild3435-3731-4464-a537-636664626563/ChatGPT_Image_Aug_3_.png': '/templates/viktor-paula/opt/ChatGPT_Image_Aug_3_.webp',
  'https://static.tildacdn.net/tild3433-6663-4330-a137-613561336134/10.png': '/templates/viktor-paula/opt/10.webp',
  'https://static.tildacdn.net/tild3433-3734-4762-a164-666138626132/Group_170.png': '/templates/viktor-paula/opt/Group_170.webp',
  'https://static.tildacdn.net/tild3166-6235-4730-b332-636366333436/1ruby.png': '/templates/viktor-paula/opt/1ruby.webp',
  'https://static.tildacdn.net/tild3138-3862-4931-a264-313932393437/4ruby.png': '/templates/viktor-paula/opt/4ruby.webp',
  'https://static.tildacdn.net/tild3137-3335-4936-b237-373239373463/6.png': '/templates/viktor-paula/opt/6.webp',
  'https://static.tildacdn.net/tild3132-6432-4634-b430-363237393231/300592484d1f31590325.png': '/templates/viktor-paula/opt/300592484d1f31590325.webp',
  'https://static.tildacdn.net/tild3064-6534-4135-b730-353630663233/6druby.png': '/templates/viktor-paula/opt/6druby.webp',
  'https://static.tildacdn.net/tild3063-6162-4734-b966-356139343638/2ruby.png': '/templates/viktor-paula/opt/2ruby.webp',
  'https://static.tildacdn.net/tild3036-6339-4661-b266-303136653461/ChatGPT_Image_Nov_17.png': '/templates/viktor-paula/opt/ChatGPT_Image_Nov_17.webp',
  'https://static.tildacdn.net/tild3338-6332-4463-b639-623665353237/300592484d1f31590325.png': '/templates/viktor-paula/opt/300592484d1f31590325.webp',

  // ===== Dolce Vita (2026-12-05) =====
  // هنا الوضع غير Viktor & Paula: برنامج Tilda للصور (optim.tildacdn) بيبعت لزوار الموبايل أغلب صور القالب ده
  // مصغّرة على مقاس الشاشة — أصغر من نسخة WebP بالمقاس الكامل. اتقاست صورة صورة على زائر موبايل حقيقي
  // (scratch perf/per-image.js): صورتين بس بيوصلوا بالمقاس الكامل من static.tildacdn، ونسختهم هنا أخف
  // (154 ← 37 ك.ب و 214 ← 167 ك.ب، PSNR ≥ 42 dB). باقي الصور فضلت على Tilda لأن نسختها هناك أخف.
  'https://static.tildacdn.net/tild3538-6563-4264-b363-393261666238/noroot.png': '/templates/dolce-vita/opt/3538-656_noroot.webp',
  'https://static.tildacdn.net/tild3965-6266-4165-b837-303236623330/elegant-couple-love-.jpg': '/templates/dolce-vita/opt/3965-626_elegant-couple-love-.webp',
};

// ===== الأغنية ماتتحمّلش قبل ضغطة الفتح (فحص السرعة 2026-11-26) =====
// Blossom & Oud (والقديمة) و Dolce Vita و Viktor & Paula (من غير preload) و Velvet Voice (preload="auto")
// وأغنية Royal Maroon (بتتعمل من utils/templateFixes.js) كانوا بيحمّلوا ميجات من الأغنية والضيف لسه قاعد
// على الغلاف — على نت بطيء ده بيزاحم صورة الغلاف وفيديو الفتح. وكمان applyAudio (utils/customizations.js)
// كانت بتنادي load() على الأغنية اللي العميل اختارها، وكروم بيحمّلها ساعتها حتى مع preload="none" — يعني
// حتى قوالب زي Lace كانت بتحمّلها بدري.
// الحل للضيوف بس: preload="none" + علامة data-wda-tap-song على عنصر الأغنية (#invitation-audio)، و applyAudio
// مابتناديش load() على العنصر المعلّم. الأغنية بتبدأ تتحمّل مع play() في ضغطة الفتح نفسها.
// الأغنية نفسها (الملف واللينك والقص) ماتغيّرتش. المحرر من غير العلامة فبيفضل زي ما هو.
// ===== نسخ متقاسة على قالبها بس (2026-12-05) =====
// نفس صورة Tilda (نفس الرابط بالظبط) ممكن تبقى في أكتر من قالب — 4 صور من Viktor & Paula موجودة جوه Dolce Vita —
// بس Tilda بتبعتها لكل قالب بشكل مختلف: في Viktor بمقاسها الكامل PNG (نسختنا أخف بكتير)، وفي Dolce Vita
// مصغّرة WebP (أخف من نسختنا). فنسخ القوالب دي بتتحط في القالب اللي اتقاست عليه بس. نسخ Blossom & Oud زي ما كانت.
const ONLY_ON_OWN_TEMPLATE = new Set(['viktor-paula', 'dolce-vita']);
const ownTemplateOf = (to) => (/^\/templates\/([^/]+)\/opt\//.exec(to) || [])[1] || '';
const SONG_TAG_RE = /<audio\b[^>]*\sid="invitation-audio"[^>]*>/g;
const PRELOAD_ATTR_RE = /\spreload(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?(?=[\s/>])/i;
const META_TAG_RE = /<meta\b[^>]*>/gi;
// عنصر Royal Maroon اللي بيتعمل بالجافاسكربت (fixMissingAudio في utils/templateFixes.js)
const ROYAL_SONG_RE = /(audio\.id = 'invitation-audio';\s*audio\.loop = true;\s*)audio\.preload = 'auto';/g;

function songWaitsForTap(html) {
  let out = html.replace(SONG_TAG_RE, (tag) => {
    let t = PRELOAD_ATTR_RE.test(tag) ? tag.replace(PRELOAD_ATTR_RE, ' preload="none"') : tag.replace(/\s*(\/?)>$/, ' preload="none"$1>');
    if (!/\sdata-wda-tap-song[\s=/>]/.test(t)) t = t.replace(/\s*(\/?)>$/, ' data-wda-tap-song="1"$1>');
    return t;
  });
  out = out.replace(ROYAL_SONG_RE, "$1audio.preload = 'none'; audio.setAttribute('data-wda-tap-song', '1');");
  return out;
}

/**
 * @param {string} html الصفحة النهائية
 * @param {string} [templateId] قالب الصفحة (invitation.templateId) — من غيره نسخ ONLY_ON_OWN_TEMPLATE ماتتحطش
 * @returns {string}
 */
function optimizeTemplateAssets(html, templateId) {
  if (!html || process.env.ASSET_OPT === 'off') return html;
  // وسوم <meta> (كارت واتساب/فيسبوك: og:image وغيره) بتفضل بروابطها الأصلية الكاملة: الكارت محتاج رابط
  // مطلق، والنسخة الخفيفة مسارها عندنا نسبي. صورة الكارت مابتبقاش صورة قالب أصلًا (صورة العميل على
  // Cloudinary أو من موقعنا) — ده بس بيقفل الاحتمال، زي لو حد حط ختم جاهز كصورة الكارت.
  const metas = [];
  let out = html.replace(META_TAG_RE, (tag) => { metas.push(tag); return `\u0000wda-meta-${metas.length - 1}\u0000`; });
  for (const [from, to] of Object.entries(MAP)) {
    const own = ownTemplateOf(to);
    if (ONLY_ON_OWN_TEMPLATE.has(own) && own !== templateId) continue;
    if (out.includes(from)) out = out.split(from).join(to);
  }
  if (metas.length) out = out.replace(/\u0000wda-meta-(\d+)\u0000/g, (m, i) => metas[Number(i)]);
  return songWaitsForTap(out);
}

module.exports = { optimizeTemplateAssets, ASSET_MAP: MAP };
