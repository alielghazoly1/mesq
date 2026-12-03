// دعوة Kzn84si (قالب Golden Calla، إنجليزي) — Aymane & Lamiae. بطلب المالك (2026-12-03):
// جزء جديد قبل العدّ التنازلي: "بسم الله الرحمن الرحيم" (خط مخطوط بالدهبي) وتحتها آية الروم ٢١
// ﴿وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً﴾
// بخط Amiri بلون دهب القالب، واسم السورة، وترجمة إنجليزي صغيرة (الدعوة إنجليزي)، وزخرفة القالب تحت.
// كل سطر بيتعدّل أو يتشال من المحرر (kz1–kz4). لو القالب اتغيّر ومالقيناش مكان الجزء، الصفحة بترجع زي ما هي.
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

const HEAD = () => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap">
<style id="kz-verse-css">
.kz-verse{padding-bottom:calc(var(--u)*6)}
.kz-verse p{margin:0}
.kz-bsm{width:calc(var(--u)*232);max-width:78%;aspect-ratio:5056/1842;margin:0 auto;
  -webkit-mask:url(${asset(`/custom/${SHORT}/basmala.svg`)}) center/contain no-repeat;mask:url(${asset(`/custom/${SHORT}/basmala.svg`)}) center/contain no-repeat;
  background:linear-gradient(100deg,#8a6630 0%,#b48d4c 28%,#e2c88f 48%,#b38b49 66%,#7f5f2c 100%)}
.kz-ayah{margin-top:calc(var(--u)*22)!important;font:700 calc(var(--u)*21)/2 'Amiri','Times New Roman',serif;color:var(--gold-d);letter-spacing:0!important;text-wrap:balance;padding:0 calc(var(--u)*4)}
.kz-ref{margin-top:calc(var(--u)*8)!important;font:400 calc(var(--u)*13.5)/1.6 'Amiri',serif;color:var(--muted);letter-spacing:0!important}
.kz-tr{margin-top:calc(var(--u)*20)!important;font:italic 400 calc(var(--u)*16)/1.55 var(--serif);color:var(--ink);text-wrap:balance}
.kz-ref-en{margin-top:calc(var(--u)*6)!important;font:500 calc(var(--u)*9.5)/1.4 var(--cap);letter-spacing:.28em;padding-left:.28em;color:var(--gold-d)}
.kz-verse .orn.div{margin-top:calc(var(--u)*26)}
.kz-verse + .sec{padding-top:calc(var(--u)*24)}
</style>`;

module.exports = {
  shortId: SHORT,
  render() {
    return { head: HEAD() };
  },
  transform(html) {
    if (html.split(ANCHOR).length !== 2 || html.includes('kz-verse"')) return html;
    return html.replace(ANCHOR, () => SECTION + ANCHOR);
  },
};
