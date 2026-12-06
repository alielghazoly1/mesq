// دعوة dqPugBJ (قالب Pearl Peony) — أحمد ومنة، خطوبة. بطلب المالك (2026-12-06):
//  • بعد ما الضيف يفتح الظرف، الصفحة بتنزل لوحدها بالراحة (_glide.js) — أي لمسة بتوقفها وبترجع تكمّل.
//  • النصوص اللي العميل ضافها على الغلاف ("اسحب لتحت ↓" / "باقي التفاصيل تحت") كانت بتفضل ظاهرة فوق تاريخ
//    الصفحة التانية بعد الفتح — بقت بتختفي أول ما الدعوة تتفتح (للضيوف بس؛ في المحرر زي ما هي).
//  • برنامج الخطوبة: بند خامس "انتهاء الحفل — ٨:٠٠ مساءً" بأيقونة قمر ونجوم بنفس رسم الأيقونات التانية.
//    الكلام بيتعدّل من المحرر زي باقي البنود (dq1 = الميعاد، dq2 = الكلام)، والورد اللي تحت البرنامج نزل شوية.
const { asset } = require('./_asset');
const { glideScript } = require('./_glide');

const SHORT = 'dqPugBJ';
const COVER_TEXTS = ['add_nmx82use2g1im', 'add_nmx83oon6ywbu', 'add_nmx83t4wjgozv'];

const DINNER_ROW = /(<div class="ti r"><div class="ic"><img src="[^"]*ic-dinner[^"]*" alt=""><\/div><div class="tx">[\s\S]*?<i class="pearl"><\/i><\/div>)/;
const PROG_FLOWER = /(<div class="fl fade-b" data-fl style=")bottom:-22cqw;(right:-3cqw;width:62cqw;[^"]*"><div class="rv"><img src="[^"]*fl-f\.webp")/;

function endRow() {
  return `\n      <div class="ti r"><div class="ic"><img src="${asset(`/custom/${SHORT}/ic-end.svg`)}" alt="" class="dq-ic"></div><div class="tx"><b data-elem-id="dq1">٨:٠٠ مساءً</b><span data-elem-id="dq2">انتهاء الحفل</span></div><i class="pearl"></i></div>`;
}

module.exports = {
  shortId: SHORT,

  render() {
    return {};
  },

  transform(html, { editMode } = {}) {
    let out = html;
    out = out.replace(DINNER_ROW, (m) => m + endRow());
    out = out.replace(PROG_FLOWER, '$1bottom:-36cqw;$2');
    const css = `<style id="dq-css">
.s-prog{padding-bottom:26cqw!important}
.ti .ic img.dq-ic{width:17cqw}
${editMode ? '' : `body:not(.locked) ${COVER_TEXTS.map((id) => `[data-elem-id="${id}"]`).join(',body:not(.locked) ')}{opacity:0!important;visibility:hidden!important;transition:opacity .4s}`}
</style>`;
    out = out.replace(/<\/head>/i, () => `${css}\n</head>`);
    if (!editMode) {
      const glide = glideScript({ playSel: '#coverScreen', playClass: 'opening', after: 3200, speed: 55 });
      out = out.replace(/<\/body>/i, () => `${glide}\n</body>`);
    }
    return out;
  },
};
