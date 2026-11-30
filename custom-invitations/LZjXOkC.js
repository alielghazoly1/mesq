// دعوة LZjXOkC (Velvet Voice عربي) — عرس ماهر ونعيمة، الأربعاء 9/12/2026 الساعة 6:30 مساءً،
// Simge Düğün Salonu — زيتون بورنو، إسطنبول. بطلب المالك (2026-12-01):
//  • صفحة قبل تأكيد الحضور: اعتذار لطيف عن اصطحاب الأطفال + الالتزام بقوانين الصالة تجنبًا للغرامة.
//    كلامها بيتعدّل من المحرر (lz1–lz4). صورة الطفل على القمر نفسها بتاعة 1KKXOzW.
//  • العدّاد وزرار التقويم بتوقيت تركيا (UTC+3) — الساعة المكتوبة هي ساعة إسطنبول.
//  • العنوان التركي من الشمال لليمين. ومفيش أسامي عائلات (المالك بعت أسامي الآباء بس) → سطر العائلتين مخفي.
// البيانات في utils/oneOffFixes.js (LZjXOkC-maher-naima).
const { asset } = require('./_asset');

const SHORT = 'LZjXOkC';
const TURKEY_OFFSET_H = 3;
const DIR = `/custom/${SHORT}/`;
// صوت المالك (مقصوص منه نغمة ختام تيك توك والصمت اللي في الآخر)
const SONG = asset(`${DIR}song.mp3`);
const MOON = asset('/custom/1KKXOzW/kids-moon.webp');

const CSS = `<style id="lz-style">
.p-kids .kz-img{width:236px;height:236px;margin:2px 0 0;display:block;pointer-events:none;user-select:none}
.p-kids .kick{color:var(--gold);letter-spacing:0;font-weight:700}
.p-kids .ttl{font-size:36px;line-height:1.4}
.p-kids .para{max-width:410px}
.p-kids .lz-rule{margin-top:12px;padding:12px 20px 14px;border-radius:16px;background:rgba(255,252,248,.5);box-shadow:0 0 0 1px rgba(176,138,78,.4)}
#vv-story .fam{display:none}
/* Aref Ruqaa بيشيل نقطة الظاء بعد الواو ("بوظ" كانت بتتقري "بوط") → أسامي الآباء بـ Amiri */
#vv-story .fathers{margin-top:8px}
#vv-story .fathers b{font-family:'Amiri',serif;font-weight:700}
#vv-location .hall,#vv-location .addr{direction:ltr;unicode-bidi:plaintext;text-align:center}
#vv-location .addr{max-width:400px;line-height:1.5;text-wrap:balance}
</style>`;

const KIDS_PAGE = `
    <section class="sec" id="vv-kids" data-wda-page="kids" data-wda-added-host>
      <div class="pg p-kids"><div class="pgi">
        <p class="kick rv" data-elem-id="lz1">رجاءٌ من القلب</p>
        <img class="kz-img rv z" style="--d:.8" src="${MOON}" alt="" draggable="false">
        <h2 class="ttl rv" style="--d:1.6" data-elem-id="lz2">نعتذر عن اصطحاب الأطفال</h2>
        <i class="orn rv dv" style="--d:2.2"><b></b></i>
        <p class="para sm rv" style="--d:2.7" data-elem-id="lz3">أطفالكم أحبابنا وغالون على قلوبنا، ونتمنّى لهم ليلةً هادئة ونومًا هنيئًا في منازلهم، لتستمتعوا معنا بكل لحظة من فرحتنا.</p>
        <p class="para sm rv lz-rule" style="--d:3.4" data-elem-id="lz4">كما نرجو منكم التكرّم بالالتزام بقوانين الصالة، تجنّبًا لأي غرامة مالية، شاكرين لكم محبّتكم وحُسن تفهّمكم 🤍</p>
      </div></div>
    </section>
`;

module.exports = {
  shortId: SHORT,

  share: {
    image: asset(`${DIR}share.jpg`),
    width: 1200,
    height: 630,
    overrideImage: true,
    title: 'دعوة زفاف ماهر ونعيمة',
    description: 'الأربعاء ٩ ديسمبر ٢٠٢٦ · الساعة ٦:٣٠ مساءً · Simge Düğün Salonu، إسطنبول',
  },

  render() {
    return { head: CSS };
  },

  transform(html) {
    let out = html;
    // لو العميل حط أغنية من المحرر، بتاعته هي اللي بتشتغل
    out = out.replace('src="/templates/velvet-voice/music.mp3"', `src="${SONG}"`);
    // العدّاد بتوقيت تركيا: الساعة المكتوبة (countdown) هي ساعة إسطنبول
    const m = out.match(/"countdown":\{"year":(\d{4}),"monthIndex":(\d{1,2}),"day":(\d{1,2}),"hour":(\d{1,2}),"minute":(\d{1,2})/);
    if (m) {
      const iso = new Date(Date.UTC(+m[1], +m[2], +m[3], +m[4] - TURKEY_OFFSET_H, +m[5])).toISOString();
      out = out.replace(/"weddingDateTimeISO":"[^"]*"/, `"weddingDateTimeISO":"${iso}"`);
    }
    // صفحة الأطفال وقوانين الصالة قبل تأكيد الحضور
    out = out.replace(/(\s*<!-- =+ 6 · تأكيد الحضور)/, `${KIDS_PAGE}$1`);
    if (!out.includes('id="vv-kids"')) out = out.replace(/(<section class="sec" id="vv-rsvp")/, `${KIDS_PAGE.trim()}\n    $1`);
    return out;
  },
};
