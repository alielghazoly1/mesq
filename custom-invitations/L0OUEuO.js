// دعوة L0OUEuO (Ivory Swans) — عمر ونعيمة (العريس كان ماهر لحد 2026-12-01)، نفس معلومات LZjXOkC بالظبط على التصميم ده. بطلب المالك (2026-12-01):
//  • عربي بالكامل، الأربعاء 9/12/2026 الساعة 6:30 مساءً بتوقيت إسطنبول (العدّاد UTC+3)، Simge Düğün Salonu بالعنوان والخريطة.
//  • قبل تأكيد الحضور: اعتذار لطيف عن اصطحاب الأطفال + الالتزام بقوانين الصالة (بيتعدّل من المحرر lz1–lz4) بنفس الكلام والرسمة.
//  • أغنية المالك، ومن غير التلات صور اللي جنب بعض، والآية عربي وإنجليزي. وتأكيد الحضور بنفس كلام LZjXOkC، وكارت مشاركة بشكل الدعوة دي.
// البيانات والنصوص في utils/oneOffFixes.js (L0OUEuO-maher-naima).
const { asset } = require('./_asset');

const SHORT = 'L0OUEuO';
const DIR = `/custom/${SHORT}/`;
const TURKEY_OFFSET_H = 3;
const SONG = asset(`${DIR}song.mp3`);
const MOON = asset('/custom/1KKXOzW/kids-moon.webp');

// كلام تأكيد الحضور — لو صاحب الدعوة غيّر حاجة من المحرر، كلامه هو اللي بيظهر
const RSVP = {
  rsvpTitle: ['title', 'يسعدنا تأكيد حضوركم'],
  rsvpIntro: ['intro', 'يسعدنا أن نعرف إن كنتم ستشاركوننا الفرحة'],
  yourNameLabel: ['nameLabel', 'الاسم الكريم'],
  yesOption: ['yesLabel', 'سأحضر بإذن الله'],
  noOption: ['noLabel', 'أعتذر عن الحضور'],
  foodIntoleranceLabel: ['foodLabel', 'اكتب تهنئتك أو رسالتك للعروسين (اختياري)'],
  submitButtonText: ['submit', 'إرسال'],
  rsvpSuccessText: ['success', 'وصلنا ردّكم، شكرًا لمشاركتنا فرحتنا 🤍'],
};

const HEAD = `<script>(function(){var C=window.WEDDING_CONFIG;if(!C)return;var O=C.rsvpOverrides||{},R=${JSON.stringify(RSVP)};for(var k in R)if(!O[R[k][0]])C[k]=R[k][1]})();</script>
<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Aref+Ruqaa:wght@400;700&display=swap" rel="stylesheet">
<style id="l0-css">
/* الأسماء في أول شاشة */
[data-elem-id="1779566247730000001"] .tn-atom,[data-elem-id="1779566247730000001"] .tn-atom *{font-family:'Aref Ruqaa','Amiri',serif!important;letter-spacing:0!important}
[data-elem-id="1779566247730000001"],[data-elem-id="1779566247730000001"] .tn-atom{overflow:visible!important}
/* الاسمين عمود متوسّط (الاسم / و / الاسم) — السطور الفاضية بتاعة القالب ارتفاعها بيختلف على الآيفون وبتركّب الأسماء */
[data-elem-id="1779566247730000004"]{display:none!important}
[data-elem-id="1779566247730000001"] .tn-atom{display:flex!important;flex-direction:column;align-items:center;justify-content:flex-end;position:absolute;left:0;right:0;bottom:calc(100% - 106px);height:auto!important;white-space:nowrap}
[data-elem-id="1779566247730000001"] .tn-atom br{display:none}
[data-elem-id="1779566247730000001"] .tn-atom>span{display:block!important;font-size:60px!important;line-height:1.35!important}
[data-elem-id="1779566247730000001__1"]::after{content:'و';display:block;font-size:.52em;line-height:1;margin:.1em 0 -.1em;color:#b08d5a;text-align:center}
/* العناوين عربي من غير مسافات بين الحروف */
[data-elem-id="1771277026942000001"] .tn-atom{font-family:'Aref Ruqaa','Amiri',serif!important;letter-spacing:0!important;direction:rtl}
#countdownContainer .label{font-family:'Amiri',serif!important;letter-spacing:0!important}
.std-eyebrow-row .word,.hf-eyebrow-row .word,.loc-eyebrow-row .word{font-family:'Amiri',serif!important;font-style:normal!important;letter-spacing:0!important;font-size:19px!important}
#stdcal-month{font-family:'Amiri',serif!important;font-style:normal!important;letter-spacing:0!important}
.stdcal-wd{font-family:'Amiri',serif!important;font-style:normal!important;letter-spacing:0!important}
.fb-card .label,.fb-note{font-family:'Amiri',serif!important;letter-spacing:0!important}
#mithaq-rsvp .mrsvp-eyebrow{letter-spacing:0;font-size:14px}
#stdcal-grid,#countdownContainer{direction:rtl}
#wg-scroll-hint .wg-scroll-word{font-family:'Amiri',serif!important;font-style:normal!important;letter-spacing:0!important}
@media (max-height:600px){#wg-scroll-hint{bottom:6px!important}#wg-scroll-hint .wg-scroll-word{display:none}}
[data-elem-id="1771277026942000001"] .tn-atom{font-size:30px!important;line-height:1.3!important}
@media (max-width:350px){.wg-frame-verse-en{font-size:11px!important;line-height:1.45!important;margin:4px 0!important}.wg-frame-verse-arabic{font-size:14px!important;line-height:1.6!important}.wg-frame-verse-bismillah{font-size:18px!important}}
/* من غير التلات صور وكلامهم */
#hf-section .hf-frames{display:none!important}
/* صورة القاعة الافتراضية مش صالتهم */
#loc-section .loc-photo-wrap:has(img[style*="none"]),#loc-section .loc-photo-wrap:not(:has(img[src*="cloudinary"])){display:none}
/* اسم الصالة والعنوان التركي من الشمال لليمين */
#loc-section .loc-hall-name,#loc-section .loc-map-labels .name,#loc-section .loc-map-labels .sub{direction:ltr;unicode-bidi:plaintext;text-align:center;text-wrap:balance}
#loc-section .loc-map-labels .sub{line-height:1.5}
/* صفحة الأطفال وقوانين الصالة */
#l0-kids{background:linear-gradient(180deg,#f9e6d4,#f6efe2);padding:20px 22px 34px;text-align:center;direction:rtl}
#l0-kids .kick{display:flex;align-items:center;justify-content:center;gap:16px;margin:0 0 14px;font-family:'Amiri',serif;font-size:19px;color:#af9b6a}
#l0-kids .kick i{width:50px;height:1px;background:#c9ad7a}
#l0-kids img{display:block;width:190px;height:190px;margin:0 auto 8px}
#l0-kids h2{margin:0 0 6px;font-family:'Amiri',serif;font-weight:700;font-size:28px;line-height:1.5;color:#4a3624}
#l0-kids .orn{color:#c9ad7a;font-size:20px;margin:2px 0 10px}
#l0-kids p{margin:0 auto;max-width:400px;font-family:'Amiri',serif;font-size:17.5px;line-height:1.95;color:#5c4632;text-wrap:pretty}
#l0-kids .rule{margin-top:18px;padding:16px 20px;border:1px solid rgba(201,173,122,.55);border-radius:16px;background:rgba(255,250,243,.75)}
</style>`;

const KIDS = `<section id="l0-kids">
  <div class="kick"><i></i><span data-elem-id="lz1">رجاءٌ من القلب</span><i></i></div>
  <img src="${MOON}" alt="" loading="lazy" decoding="async" width="190" height="190">
  <h2 data-elem-id="lz2">نعتذر عن اصطحاب الأطفال</h2>
  <div class="orn" aria-hidden="true">❦</div>
  <p data-elem-id="lz3">أطفالكم أحبابنا وغالون على قلوبنا، ونتمنّى لهم ليلةً هادئة ونومًا هنيئًا في منازلهم، لتستمتعوا معنا بكل لحظة من فرحتنا.</p>
  <p class="rule" data-elem-id="lz4">كما نرجو منكم التكرّم بالالتزام بقوانين الصالة، تجنّبًا لأي غرامة مالية، شاكرين لكم محبّتكم وحُسن تفهّمكم 🤍</p>
</section>
`;

const BODY_END = `<script>(function(){
var C=window.WEDDING_CONFIG||{},cd=C.countdown||{};
var M=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'],W=['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'],L=['يوم','ساعة','دقيقة','ثانية'];
function put(e,v){if(e&&e.textContent!==v)e.textContent=v}
function run(){
 put(document.querySelector('.wg-scroll-word'),'مرّر للأسفل');
 if(M[cd.monthIndex])put(document.getElementById('stdcal-month'),M[cd.monthIndex]+' '+cd.year);
 document.querySelectorAll('.stdcal-wd').forEach(function(e,i){put(e,W[i%7])});
 document.querySelectorAll('#countdownContainer .label').forEach(function(e,i){put(e,L[i])});
}
run();document.addEventListener('DOMContentLoaded',run);window.addEventListener('load',function(){run();setTimeout(run,800);setTimeout(run,2500)});
})();</script>`;

module.exports = {
  shortId: SHORT,

  share: {
    image: asset(`${DIR}share.jpg`),
    width: 1200,
    height: 630,
    overrideImage: true,
    title: 'دعوة زفاف عمر ونعيمة',
    description: 'الأربعاء ٩ ديسمبر ٢٠٢٦ · الساعة ٦:٣٠ مساءً · Simge Düğün Salonu، إسطنبول',
  },

  render() {
    return { head: HEAD, bodyEnd: BODY_END };
  },

  transform(html) {
    let out = html;
    // أغنية المالك (لو العميل حط أغنية من المحرر، بتاعته هي اللي بتشتغل)
    out = out.replace(/<source src="https:\/\/asmaa-mohamed\.vercel\.app\/images\/hessenelgassme\.mp3"/, `<source src="${SONG}"`);
    // العدّاد بتوقيت تركيا: الساعة المكتوبة (countdown) هي ساعة إسطنبول
    const m = out.match(/"countdown":\{"year":(\d{4}),"monthIndex":(\d{1,2}),"day":(\d{1,2}),"hour":(\d{1,2}),"minute":(\d{1,2})/);
    if (m) {
      const iso = new Date(Date.UTC(+m[1], +m[2], +m[3], +m[4] - TURKEY_OFFSET_H, +m[5])).toISOString();
      out = out.replace(/"weddingDateTimeISO":"[^"]*"/, `"weddingDateTimeISO":"${iso}"`);
    }
    const anchor = '<section id="mithaq-rsvp">';
    if (out.split(anchor).length === 2) out = out.replace(anchor, () => KIDS + anchor);
    // رسالتين الخطأ في الفورم بنفس لغة الدعوة
    return out.replace('من فضلك حدد هتحضر ولا لأ.', 'من فضلك اختر: ستحضر أم تعتذر؟').replace('حصل خطأ، حاول تاني.', 'حدث خطأ، حاول مرة أخرى.');
  },
};
