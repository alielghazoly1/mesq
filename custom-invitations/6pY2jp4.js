// دعوة 6pY2jp4 (قالب Lace عربي) — زفاف محمد وسهيلة، ٢٦/١٢/٢٠٢٦، Tolip Olympic Hotel. بطلب المالك (2026-12-03):
// جزء جديد لوالد العريس ووالد العروس بعد أول صفحة (الأسامي والتاريخ) وقبل البجعتين — بنفس خطوط القالب وألوانه
// وزخرفته (ميدالية الدانتيل بتاعة القالب فوق، خطوط عنابي رفيعة، والأسامي بخط الرقعة زي أسامي العرسان):
//   يتشرف — [والد العريس: الأستاذ محمود بدوي عبدالخالق | والد العروس: المهندس محمد أحمد عبدالجواد]
//   بدعوتكم لحضور حفل زفاف — محمد و سهيلة (من بيانات الدعوة) — وبحضوركم تكتمل فرحتنا.
// كل سطر بيتعدّل أو يتشال من المحرر (pf1–pf10). الدعوة نفسها على القالب العام (views/lace.html) زي ما كانت،
// ولو القالب اتغيّر ومالقيناش مكان الجزء، الصفحة بترجع زي ما هي.
const { glideScript } = require('./_glide');
const SHORT = '6pY2jp4';

// الجزء بيتحط قبل قسم الترحيب (البجعتين) على طول — يعني بعد أول صفحة
const ANCHOR = '<div class="rv" data-section="welcome">';

const SECTION = `<div id="pfSec"><section class="pf-sec" dir="rtl" lang="ar">
<img class="pf-crest rv" src="/templates/lace/hotel-ornament.webp" alt="" aria-hidden="true" width="902" height="267" loading="lazy" decoding="async" draggable="false" data-elem-id="pf10">
<p class="pf-lead rv" data-elem-id="pf1">يتشرف</p>
<div class="pf-dads rv">
<div class="pf-dad"><p class="pf-role" data-elem-id="pf2">والد العريس</p><p class="pf-title" data-elem-id="pf3">الأستاذ</p><p class="pf-name" data-elem-id="pf4">محمود بدوي عبدالخالق</p></div>
<div class="pf-rule" aria-hidden="true"><i></i><b></b><i></i></div>
<div class="pf-dad"><p class="pf-role" data-elem-id="pf5">والد العروس</p><p class="pf-title" data-elem-id="pf6">المهندس</p><p class="pf-name" data-elem-id="pf7">محمد أحمد عبدالجواد</p></div>
</div>
<p class="pf-invite rv" data-elem-id="pf8">بدعوتكم لحضور حفل زفاف</p>
<p class="pf-couple rv"><span class="pf-n" data-f="name1" data-elem-id="pf11">محمد</span><span class="pf-and">و</span><span class="pf-n" data-f="name2" data-elem-id="pf12">سهيلة</span></p>
<div class="pf-orn rv" aria-hidden="true"><i></i><b></b><i></i></div>
<p class="pf-close rv" data-elem-id="pf9">وبحضوركم تكتمل فرحتنا</p>
</section></div>`;

const CSS = `<style id="pf-css">
#pfSec{background:hsl(var(--background))}
#pfSec .pf-sec{max-width:560px;margin:0 auto;padding:76px 20px 8px;text-align:center;color:hsl(var(--foreground))}
#pfSec p{margin:0;letter-spacing:0!important;-webkit-text-stroke:0}
#pfSec .pf-crest{display:block;width:216px;max-width:62%;height:auto;margin:0 auto 6px;pointer-events:none;user-select:none}
#pfSec .pf-lead{font-family:'Amiri','Times New Roman',serif;font-weight:400;font-size:26px;line-height:1.4}
#pfSec .pf-dads{display:grid;grid-template-columns:minmax(0,1fr) 22px minmax(0,1fr);align-items:stretch;margin:20px auto 0;max-width:430px}
#pfSec .pf-dad{display:flex;flex-direction:column;align-items:center;min-width:0;padding:4px 0}
#pfSec .pf-role{font-family:'Noto Naskh Arabic','Amiri',serif;font-size:13px;line-height:1.5;color:hsl(var(--foreground) / .6)}
#pfSec .pf-title{margin-top:10px;font-family:'Amiri',serif;font-size:16px;line-height:1.4;color:hsl(var(--foreground) / .78)}
#pfSec .pf-name{margin-top:4px;font-family:'Amiri',serif;font-weight:700;font-size:21px;line-height:1.6;text-wrap:balance;overflow-wrap:break-word}
#pfSec .pf-rule{display:flex;flex-direction:column;align-items:center;justify-content:center}
#pfSec .pf-rule i{flex:1;width:1px;background:linear-gradient(180deg,hsl(var(--foreground) / 0),hsl(var(--foreground) / .32))}
#pfSec .pf-rule i+b+i{background:linear-gradient(180deg,hsl(var(--foreground) / .32),hsl(var(--foreground) / 0))}
#pfSec .pf-rule b,#pfSec .pf-orn b{display:block;width:6px;height:6px;margin:7px 0;transform:rotate(45deg);border:1px solid hsl(var(--foreground) / .5);background:hsl(var(--background))}
#pfSec .pf-invite{margin-top:26px;font-family:'Noto Naskh Arabic','Amiri',serif;font-size:16px;line-height:1.8;color:hsl(var(--foreground) / .8)}
#pfSec .pf-couple{margin-top:4px;display:flex;align-items:baseline;justify-content:center;gap:12px;font-family:'Aref Ruqaa','Amiri',serif;font-size:40px;line-height:1.45}
#pfSec .pf-and{font-family:'Amiri',serif;font-size:19px;color:hsl(var(--foreground) / .55)}
#pfSec .pf-orn{display:flex;align-items:center;justify-content:center;gap:10px;margin:14px auto 0}
#pfSec .pf-orn i{display:block;width:54px;height:1px;background:linear-gradient(90deg,hsl(var(--foreground) / 0),hsl(var(--foreground) / .32))}
#pfSec .pf-orn i+b+i{background:linear-gradient(90deg,hsl(var(--foreground) / .32),hsl(var(--foreground) / 0))}
#pfSec .pf-orn b{margin:0}
#pfSec .pf-close{margin-top:14px;font-family:'Amiri',serif;font-size:20px;line-height:1.6;color:hsl(var(--foreground) / .85)}
@media (max-width:359px){#pfSec .pf-name{font-size:18.5px}#pfSec .pf-couple{font-size:35px}#pfSec .pf-dads{grid-template-columns:minmax(0,1fr) 16px minmax(0,1fr)}}
@media (min-width:768px){#pfSec .pf-sec{padding-top:110px}#pfSec .pf-crest{width:260px}#pfSec .pf-lead{font-size:30px}#pfSec .pf-name{font-size:25px}#pfSec .pf-title{font-size:18px}#pfSec .pf-role{font-size:14px}#pfSec .pf-invite{font-size:18px}#pfSec .pf-couple{font-size:48px}#pfSec .pf-close{font-size:23px}}
</style>`;

module.exports = {
  shortId: SHORT,

  // (2026-12-03 المالك) الدعوة بتنزل لوحدها بعد ما الضيف يفتحها: الغلاف بياخد fade لما الفيديو يخلص →
  // بعد 3.5 ثانية (الأسامي تظهر ويتقروا) تبدأ تنزل بالراحة. أي لمسة توقّفها وترجع تكمّل بعد 3.5 ثانية. مش في المحرر.
  render({ editMode } = {}) {
    if (editMode) return { head: CSS };
    return { head: CSS, bodyEnd: glideScript({ playSel: '#lcCover', playClass: 'fade', after: 3500, clickSel: '#lcCover', afterClick: 6000, speed: 85 }) };
  },

  transform(html) {
    if (html.split(ANCHOR).length !== 2 || html.includes('id="pfSec"')) return html;
    return html.replace(ANCHOR, () => SECTION + ANCHOR);
  },
};
