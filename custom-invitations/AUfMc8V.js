// دعوة AUfMc8V (قالب Rosewater) — خطوبة حسن وداليا. بطلب المالك (2026-12-03): نفس تصميم الدعوة بالظبط،
// بس كل الألوان درجات البني (من الشوكولاتة للعاجي) زي الصور اللي العميل بعتها — مش تصميمهم، ألوانهم بس.
//  • الألوان: كل لون في كود القالب (CSS/SVG) بيتبدّل بنظيره البني من AUfMc8V-colors.json — الخريطة
//    متولّدة بنفس الدالة اللي لوّنت الصور (new/_auf/brown.py: لون → درجة بني بنفس الإضاءة)، فكله متناسق.
//  • الورد والزخارف والخلفيات وصورة الظرف وفيديو الفتح: نسخ بني في /custom/AUfMc8V/ (ورد شوكولاتة وعاجي، ظرف موكا وختم شوكولاتة).
//  • كلام الغلاف عاجي عشان يتقري على الظرف الغامق.
// البيانات والكلام والمحرر زي ما هما — ولو القالب اتغيّر الألوان اللي مش في الخريطة بتفضل زي ما هي.
const { asset } = require('./_asset');
const COLORS = require('./AUfMc8V-colors.json');

const SHORT = 'AUfMc8V';
const FILES = ['fl-1.webp', 'fl-2.webp', 'fl-3.webp', 'fl-4.webp', 'fl-5.webp', 'bloom.webp', 'sprig.webp', 'wash-a.webp', 'wash-b.webp', 'wash-c.webp', 'cover.webp', 'open.mp4'];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// الأطول الأول عشان "#fff" ماتاكلش من "#ffffff"
const KEYS = Object.keys(COLORS).sort((a, b) => b.length - a.length);
const RE = new RegExp(KEYS.map((k) => (/^#/.test(k) ? `${esc(k)}(?![0-9a-fA-F])` : /^\d/.test(k) ? `(?<![\\d.])${esc(k)}` : esc(k))).join('|'), 'g');

const CSS = `<style id="auf-brown">
#fcCover{background:#5a3a28}
#fcCover .pt-cvt .fc-line,#fcCover .pt-cvt .fc-line.en,#fcCover .pt-tap,#fcCover .pt-tap .en{color:#f6ecdf!important;text-shadow:0 1px 3px rgba(20,10,5,.5)!important}
</style>`;

// جوه السكريبتات: ألوان 6/8 خانات و rgba بس — "#cdD" مثلًا id العدّاد مش لون
const RE_JS = new RegExp(KEYS.filter((k) => /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$|^rgba?\(/.test(k)).map((k) => (/^#/.test(k) ? `${esc(k)}(?![0-9a-fA-F])` : esc(k))).join('|'), 'g');

function recolor(html) {
  // الألوان جوه الـ CSS والـ style والـ SVG والسكريبتات بس — مش في بيانات الدعوة (WEDDING_CONFIG) ولا الكلام.
  // ألوان الكلام اللي العميل ضافه (عنابي القالب) بتتبدّل في العرض بس — بياناته زي ما هي.
  const swap = (m) => COLORS[m] || m;
  return html.replace(/(<style[\s\S]*?<\/style>|style="[^"]*"|<svg[\s\S]*?<\/svg>|<script[^>]*>[\s\S]*?<\/script>)/gi, (block) => {
    if (!/^<script/i.test(block)) return block.replace(RE, swap);
    if (/^<script[^>]*>\s*window\.WEDDING_CONFIG\s*=/.test(block)) return block;
    return block.replace(RE_JS, swap);
  });
}

module.exports = {
  shortId: SHORT,

  render() {
    return { head: CSS };
  },

  transform(html) {
    if (!html.includes('/templates/rosewater/')) return html;
    let out = html;
    for (const f of FILES) out = out.split(`/templates/rosewater/${f}`).join(asset(`/custom/${SHORT}/${f}`));
    return recolor(out);
  },
};
