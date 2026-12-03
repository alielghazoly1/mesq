// دعوة Kzn84si (قالب Golden Calla، إنجليزي) — Aymane & Lamiae. بطلب المالك (2026-12-03):
// جزء جديد قبل العدّ التنازلي: "بسم الله الرحمن الرحيم" (خط مخطوط بالدهبي) وتحتها آية الروم ٢١
// ﴿وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً﴾
// بخط Amiri بلون دهب القالب، واسم السورة، وترجمة إنجليزي صغيرة (الدعوة إنجليزي)، وزخرفة القالب تحت.
// (2026-12-04) البسملة أصغر، جزء العيلتين اتنقل فوق العدّ التنازلي، و"&" بين الأسامي بقت "و" عربي.
// (2026-12-04، الجولة 2 — رسالة العميل) البسملة أصغر من الآية، "و" مقاس 25، "تتشرف…" بدهبي الآية وجوه الإطار
// (بقت جزء ثابت kz5 بدل النص العايم اللي العميل ضافه — نسخته العايمة مستخبية)، والأسامي قريبة منها، و"بحضوركم تكتمل فرحتنا" kz6.
// كل سطر بيتعدّل أو يتشال من المحرر (kz1–kz6). لو القالب اتغيّر ومالقيناش مكان الجزء، الصفحة بترجع زي ما هي.
const { asset } = require('./_asset');
const SHORT = 'Kzn84si';
const ANCHOR = '<section class="sec rv" data-section="countdown">';

const SECTION = `<section class="sec rv kz-verse" lang="ar">
    <div class="kz-bsm" role="img" aria-label="بسم الله الرحمن الرحيم"></div>
    <p class="kz-ayah" dir="rtl" data-elem-id="kz1">﴿ وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً ﴾</p>
    <p class="kz-ref" dir="rtl" data-elem-id="kz2">سورة الروم · ٢١</p>
    <p class="kz-tr" lang="en" dir="ltr" data-elem-id="kz3">“And among His signs is that He created for you spouses from among yourselves, that you may find tranquility in them, and He placed between you affection and mercy.”</p>
    <p class="kz-ref kz-ref-en" lang="en" dir="ltr" data-elem-id="kz4">Surah Ar-Rum · 30:21</p>
    <img class="orn div" src="/templates/golden-calla/orn-divider.webp" alt="" loading="lazy" draggable="false">
  </section>
  `;

const LEAD = '<p class="kz-fam-lead" dir="rtl" lang="ar" data-elem-id="kz5">تتشرف السيدة عتيقة الزرهوني، حرم السيد عبد الحميد سنوسي، والسيدة كريمة البغدادي، حرم المرحوم السيد عبد إدريس الدرقاوي، بدعوتكم لحضور حفل زفاف نجليهما</p>';
const CLOSE = '<p class="kz-fam-close" dir="rtl" lang="ar" data-elem-id="kz6">بحضوركم تكتمل فرحتنا</p>';

const HEAD = () => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@700&display=swap">
<style id="kz-verse-css">
.kz-verse p{margin:0}
.kz-bsm{width:calc(var(--u)*118);max-width:42%;aspect-ratio:5056/1842;margin:0 auto;
  -webkit-mask:url(${asset(`/custom/${SHORT}/basmala.svg`)}) center/contain no-repeat;mask:url(${asset(`/custom/${SHORT}/basmala.svg`)}) center/contain no-repeat;
  background:linear-gradient(100deg,#8a6630 0%,#b48d4c 28%,#e2c88f 48%,#b38b49 66%,#7f5f2c 100%)}
.kz-ayah{margin-top:calc(var(--u)*22)!important;font:700 calc(var(--u)*21)/2 'Amiri','Times New Roman',serif;color:var(--gold-d);letter-spacing:0!important;text-wrap:balance;padding:0 calc(var(--u)*4)}
.kz-ref{margin-top:calc(var(--u)*8)!important;font:400 calc(var(--u)*13.5)/1.6 'Amiri',serif;color:var(--muted);letter-spacing:0!important}
.kz-tr{margin-top:calc(var(--u)*20)!important;font:italic 400 calc(var(--u)*16)/1.55 var(--serif);color:var(--ink);text-wrap:balance}
.kz-ref-en{margin-top:calc(var(--u)*6)!important;font:500 calc(var(--u)*9.5)/1.4 var(--cap);letter-spacing:.28em;padding-left:.28em;color:var(--gold-d)}
.kz-verse .orn.div{margin-top:calc(var(--u)*26)}
/* (2026-12-04، الجولة 2) كلام "تتشرف…" و"بحضوركم…" بقوا جزء ثابت من الصفحة (kz5/kz6) بدل نص عايم —
   دايمًا جوه الإطار، بدهبي الآية، والأسامي تحته على طول من غير فراغ */
.kz-verse + [data-section="families"]{padding-top:calc(var(--u)*4)}
[data-section="families"] .fam .who:empty,[data-section="families"] .fam .nm:not(.kid):empty{display:none}
[data-section="families"] .fam{margin-top:calc(var(--u)*22)}
[data-section="families"] .fam .kid-l{margin-top:0}
.kz-fam-lead{margin:0 auto!important;max-width:calc(var(--u)*318);font:400 calc(var(--u)*17)/1.95 'Amiri','Times New Roman',serif;color:var(--gold-d);letter-spacing:0!important;text-wrap:balance}
.kz-fam-close{margin:calc(var(--u)*16) auto 0!important;font:400 calc(var(--u)*15)/1.6 'Amiri',serif;color:var(--gold-d);letter-spacing:0!important}
/* أيمن و لمياء بالعربي — نفس دهبي "و" */
[data-section="families"] .fam .nm.kz-arn{font:700 calc(var(--u)*27)/1.5 'Amiri','Times New Roman',serif;letter-spacing:0!important;
  background:linear-gradient(100deg,#8a6630 0%,#b48d4c 28%,#e2c88f 48%,#b38b49 66%,#7f5f2c 100%);-webkit-background-clip:text;background-clip:text;color:transparent;padding:0 .1em}
/* بالعربي: أيمن يمين ولمياء شمال (تتقري "أيمن و لمياء") */
[data-section="families"] .fam{direction:rtl}
/* نسخ العميل العايمة من نفس الكلام (اتحطوا مكانهم الجزء الثابت فوق) */
[data-elem-id="add_nmx84svyho9ks"],[data-elem-id="add_nmx6s9egx60iz"]{display:none!important}
/* (المالك 2026-12-04) "و" عربي بدل & بين الأسامي في جزء العيلتين — بخط الرقعة بدهبي القالب */
.fam .amp{font-size:0!important;line-height:0;color:transparent}
.fam .amp::after{content:"و";display:inline-block;padding:.12em .1em .3em;font:700 calc(var(--u)*25)/1 'Aref Ruqaa','Amiri',serif;letter-spacing:0;
  background:linear-gradient(100deg,#8a6630 0%,#b48d4c 28%,#e2c88f 48%,#b38b49 66%,#7f5f2c 100%);-webkit-background-clip:text;background-clip:text;color:transparent;transform:translateY(-.06em)}
</style>`;

module.exports = {
  shortId: SHORT,
  render() {
    return { head: HEAD() };
  },
  transform(html) {
    if (html.split(ANCHOR).length !== 2 || html.includes('kz-verse"')) return html;
    let out = html;
    // (المالك 2026-12-04) جزء العيلتين ("تتشرف السيدة…" + الأسامي + "بحضوركم تكتمل فرحتنا") يطلع فوق العدّ التنازلي
    // (بعد الآية) — الجزء كله بيتنقل، فكلام العميل المضاف فيه بيفضل في مكانه جوّاه
    const fam = /<section class="sec rv" data-section="families">[\s\S]*?<\/section>\s*/.exec(out);
    if (fam) out = out.replace(fam[0], '');
    let famHtml = fam ? fam[0] : '';
    // (2026-12-04، الجولة 2) "تتشرف…" أول الجزء و"بحضوركم تكتمل فرحتنا" تحت الأسامي — جوه الصفحة نفسها
    // بعد العنوان الصغير gc15 (مش قبله — أول عنصر في القسم هو مفتاح ربط النصوص المضافة sel_gc15)
    famHtml = famHtml.replace('<p class="eyebrow" data-elem-id="gc15"></p>', (m) => `${m}
    ${LEAD}`);
    // (2026-12-04، الجولة 3) اسمين العروسين في جزء العيلتين بس بالعربي (أيمن و لمياء) — باقي الأسامي في الدعوة إنجليزي زي ما هي
    famHtml = famHtml.replace('<p class="nm kid" data-elem-id="gc19" data-f="groom" dir="auto"></p>', '<p class="nm kid kz-arn" data-elem-id="gc19" dir="rtl" lang="ar">أيمن</p>');
    famHtml = famHtml.replace('<p class="nm kid" data-elem-id="gc23" data-f="bride" dir="auto"></p>', '<p class="nm kid kz-arn" data-elem-id="gc23" dir="rtl" lang="ar">لمياء</p>');
    famHtml = famHtml.replace('<p class="fam-inv" data-elem-id="gc24"></p>', (m) => `${CLOSE}
    ${m}`);
    return out.replace(ANCHOR, () => SECTION + famHtml + ANCHOR);
  },
};
