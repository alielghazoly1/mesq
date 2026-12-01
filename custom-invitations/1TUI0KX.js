// دعوة 1TUI0KX (Dolce Vita) — محمد وسلوى، الثلاثاء 15/12/2026، فيلا الوزير – قاعة هايسيندا. بطلب المالك (2026-12-01):
//  • من غير الزي المقترح وتأكيد الحضور خالص (hiddenSections في البيانات + شريط صور الزي اللي القالب كان بيسيبه ظاهر).
//  • قسم جديد فوق الظرف (بين كشف التاريخ و"أعزاءنا الأهل والأصدقاء"): آية الروم ٢١ كاملة.
//  • المكان: خريطة جوجل مدمجة (iframe + صورة فورية لحد ما تجهز — _fastMap.js) مكان صورة القالب، وتحتها زرار "اعرف الطريق / Get Directions".
//  • البرنامج ٥ فقرات: 3:30 الاستقبال · 4:00 عقد القران · 6:00 البوفيه · 7:00 الحفل · 8:00 انتهاء الحفل.
//  • صورة محمد وسلوى (اللي المالك بعتها) آخر حاجة تحت خالص، كاملة من غير قص — الحيطة اللي فوقها ممدودة وبتدوب في لون الصفحة.
//  • الدعوة عربي: خطوط واتجاه ومحاذاة لكل الأقسام (القالب لاتيني أصلًا)، والاسمين "محمد و سلوى" بدل "&".
//  • رسالة بعد خدش التاريخ: القالب فيه id متكرر فكانت عمرها ما بتظهر هي والكونفيتي — متصلّحة هنا، ومعاها "يوم الثلاثاء".
// البيانات والنصوص في utils/oneOffFixes.js (1TUI0KX-mohamed-salwa). الصور في client/public/custom/1TUI0KX/.
const fs = require('fs');
const path = require('path');
const { asset } = require('./_asset');
const fastMap = require('./_fastMap');

const SHORT = '1TUI0KX';
const A = (f) => asset(`/custom/${SHORT}/${f}`);
const PHOTO = A('photo.jpg');

// لينك المالك (بيفتح "فيلا الوزير، كورنيش النيل، سقيل") — الزرار بيفتح الاتجاهات لنفس المكان بالظبط على طول.
// لو العميل غيّر المكان من المحرر، الزرار بيمشي على اللينك الجديد.
const OWNER_LINK = 'https://maps.app.goo.gl/1AogxZs5gUGCt4LfA';
const DIRECTIONS = 'https://www.google.com/maps/dir/?api=1&destination=30.1314817%2C31.1769569&destination_place_id=ChIJrw2UUVpBWBQR8daVZhtahhM';

const E = (id) => `[data-elem-id="${id}"]`;
// نص عنصر في القالب — أقوى من قاعدة القالب من غير !important، فتغيير الخط من المحرر بيشتغل عادي
const T = (id) => `#allrecords .t-rec .tn-elem[data-elem-id="${id}"] .tn-atom`;
const G = (id) => `.tn-group[data-group-id="${id}"]`;
const TL = '#rec2442651033';
const VN = '#rec2442651083';
const CL = '#rec2442651163';
// صفوف البرنامج: [المجموعة، الوقت، الاسم، النقطة، يمين؟]
const ROWS = [
  ['1776878416456000001', '1772803062504', '1763405268776', '1776878234333', true],
  ['1776878418324000002', '1772803288793000003', '1772803288793000002', '1776878466155000006', false],
  ['1776878420537000003', '1772803465944000006', '1772803465944000005', '1776878470968000007', true],
  ['1776878452345000005', '1776687683335000002', '1776687683335000001', '1776878475262000008', false],
  ['1776878422466000004', '1772803619332000009', '1772803619332000008', '1776878478762000009', true],
];
const ROW6 = ['1776878815963000011', '1776878752933000010'];
// مركز أول نقطة والمسافة بين الصفوف: متحسوبين مع مكان السحاب بحيث يغطي الصفوف كلها قبل ما يفتح (كان رقم واحد بيبان لوحده)
const TL_TOP = 200;
const TL_STEP = 82;

function timelineCss() {
  const rows = ROWS.map(([g, time, label, dot, right], i) => {
    const y = TL_TOP + i * TL_STEP;
    return `${TL} ${G(g)}{top:${y - 37}px!important;width:150px!important;height:74px!important;left:${right ? 'calc(50% + 12px)' : 'calc(50% - 162px)'}!important}
${TL} ${E(time)},${TL} ${E(label)}{left:0!important;width:150px!important;text-align:center!important;direction:rtl}
${TL} ${E(time)}{top:0!important}${TL} ${E(label)}{top:40px!important}
${TL} ${E(dot)}{top:${y - 5}px!important}`;
  }).join('\n');
  return `${rows}
${TL} ${G(ROW6[0])},${TL} ${E(ROW6[1])},${TL} ${E('1772803124037')}{display:none!important}
${TL} .t396__artboard,${TL} .t396__carrier,${TL} .t396__filter{height:${TL_TOP + 4 * TL_STEP + 92}px!important}
${TL} .t396__artboard::before{content:"";position:absolute;z-index:2;left:calc(50% - 1px);top:${TL_TOP}px;width:2px;height:${4 * TL_STEP}px;background:#64a0bd;opacity:.6}
${TL} ${E('1776876503947')}{top:94px!important}${TL} ${E('1776876608318000001')}{top:200px!important}
${ROWS.map(([, time]) => T(time)).join(',')}{font-family:'NewFonts','Amiri',serif;font-weight:600;font-size:28px;line-height:1.4;white-space:nowrap!important;color:#3f4a52}
${ROWS.map(([, , label]) => T(label)).join(',')}{font-family:'Amiri',serif;font-weight:700;font-size:21px;line-height:1.4;color:#4f86a3;white-space:nowrap!important}
${TL} .tu-date{position:absolute;z-index:2;left:0;width:100%;top:78px;text-align:center;direction:rtl;font:700 21px/1.4 'Amiri',serif;color:#64a0bd}`;
}

const CSS = `<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Amiri+Quran&family=Aref+Ruqaa:wght@400;700&display=swap" rel="stylesheet">
<style id="tu-css">
/* ===== الخطوط العربي والاتجاه ===== */
#allrecords .tn-atom{letter-spacing:0!important}
${['1777183175514000001', '1730310670432', '1776859758252000001', '1705235414678', '1776866271348000003', '1776866271348000004'].map(T).join(',')}{font-family:'Amiri','Times New Roman',serif;font-weight:700;direction:rtl}
${['1776948176126', '1776947474965000001', '1705235414679', '1763405219328', '1776866271348000001', '1710522265387', '1710522265391'].map(T).join(',')}{font-family:'Aref Ruqaa','Amiri',serif;font-weight:700;direction:rtl;line-height:1.5}
${T('1777183175514000001')}{font-size:22px}
/* أول شاشة */
${T('1776948176126')}{font-size:58px;line-height:1.25;color:#3d3a36}
${E('1776948176126')}{top:236px!important}
${T('1730310670432')}{font-size:27px;color:#3d3a36}
${E('1730310670432')}{top:320px!important}
/* كشف التاريخ */
#rec2442651003 .t396__artboard,#rec2442651003 .t396__carrier,#rec2442651003 .t396__filter{height:396px!important}
${E('1776947474965000001')}{top:-2px!important}${E('1776859758252000001')}{top:74px!important}${E('1776856626015')}{top:94px!important}
${T('1776947474965000001')}{font-size:42px}
${T('1776859758252000001')}{font-size:18px;white-space:nowrap}
#allrecords .tdr-panels{direction:rtl}
#allrecords .tdr-num{font-family:'NewFonts','Amiri',serif;font-weight:600}
#allrecords .tdr-num.tdr-month{font-family:'Amiri',serif;font-weight:700;font-size:clamp(21px,6vw,27px)}
#allrecords .tdr-label{font-family:'Amiri',serif;font-weight:700;font-size:15px;letter-spacing:0;color:#64a0bd}
#allrecords .tdr-married{font-family:'Aref Ruqaa','Amiri',serif;font-weight:700;font-size:31px;letter-spacing:0;line-height:1.25;direction:rtl}
#allrecords .tdr-married .tu-wd{display:block;font:700 21px/1.25 'Amiri',serif;color:#64a0bd}
/* الجواب اللي في الظرف */
${T('1705235414679')}{font-size:29px}
${E('1705235414678')}{left:calc(50% - 141px)!important;width:282px!important}
${T('1705235414678')}{font-size:18.5px;line-height:1.7;color:#474747}
/* البرنامج */
${TL} ${E('1763405219328')}{top:4px!important}
${T('1763405219328')}{font-size:42px}
${timelineCss()}
/* ===== المكان: الخريطة مكان الصورة ===== */
${VN} ${E('1730388904759')},${VN} ${E('1773836400824')},${VN} ${E('1776866271348000004')} a,${VN} ${E('1776866271348000004')} br{display:none!important}
${VN} .t396__artboard,${VN} .t396__carrier,${VN} .t396__filter{height:244px!important;min-height:0!important}
${VN} ${E('1776866271348000001')},${VN} ${E('1776866271348000003')},${VN} ${E('1776866271348000004')}{left:0!important;width:100%!important;text-align:center!important}
${VN} ${E('1776866271348000001')}{top:26px!important}${T('1776866271348000001')}{font-size:42px}
${VN} ${E('1776866271348000002')}{left:calc(50% - 23px)!important;top:104px!important;width:46px!important;height:46px!important}
${VN} ${E('1776866271348000003')}{top:160px!important}${T('1776866271348000003')}{font-size:27px;line-height:1.35}
${VN} ${E('1776866271348000004')}{top:198px!important}${T('1776866271348000004')}{font-size:22px;line-height:1.35;color:#64a0bd}
.tu-map{box-sizing:border-box;width:100%;max-width:440px;margin:0 auto;padding:10px 22px 64px;background:#fffdfb;text-align:center}
.tu-mapframe{position:relative;box-sizing:border-box;width:100%;height:350px;overflow:hidden;border-radius:30px;background:linear-gradient(180deg,#dcebf3,#eef5f9);border:7px solid #fff;box-shadow:0 0 0 1.5px #c9ad77,0 22px 44px -22px rgba(64,110,138,.55)}
.tu-mapframe iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}${fastMap.CSS}
.tu-dir{display:inline-flex;align-items:center;justify-content:center;gap:11px;margin-top:28px;min-height:54px;box-sizing:border-box;padding:8px 30px;border-radius:999px;background:linear-gradient(180deg,#78aecb,#5893b3);color:#fff!important;text-decoration:none!important;direction:rtl;white-space:nowrap;font:700 22px/1.2 'Amiri',serif;box-shadow:0 12px 24px -12px rgba(64,120,152,.75),inset 0 1px 0 rgba(255,255,255,.55);-webkit-tap-highlight-color:transparent;transition:transform .15s ease,filter .25s ease}
.tu-dir:hover{filter:brightness(1.05)}.tu-dir:active{transform:scale(.97)}.tu-dir:focus-visible{outline:2px solid #c9ad77;outline-offset:3px}
.tu-dir svg{width:20px;height:20px;flex:none}
.tu-dir i{width:1px;height:22px;background:rgba(255,255,255,.65)}
#allrecords .tu-dir small{font:600 15px/1.2 'NewFonts','Rufina','Times New Roman',serif;direction:ltr;letter-spacing:.02em}
@media(max-width:379px){.tu-dir{padding:8px 20px;gap:8px;font-size:20px}#allrecords .tu-dir small{font-size:13.5px}}
/* ===== الختام: صورة العروسين آخر حاجة ===== */
${CL} ${E('1776926930895000002')},${CL} ${E('1776926930895000003')}{display:none!important}
${CL}{background:#fffdfb}
${CL} .t396__artboard,${CL} .t396__carrier,${CL} .t396__filter{height:222px!important;min-height:0!important}
${CL} ${E('1710522265387')}{left:0!important;width:100%!important}${T('1710522265387')}{font-size:34px}
${CL} ${E('1710522265391')}{left:0!important;width:100%!important;top:98px!important}${T('1710522265391')}{font-size:38px}
${CL} ${E('1710522265394')}{top:172px!important}
.tu-photo{width:100%;max-width:440px;margin:0 auto;background:#fffdfb;line-height:0;font-size:0}
.tu-photo img{display:block;width:100%;height:auto;aspect-ratio:auto 940/1695}
</style>`;

// WEDDING_CONFIG في القالب ده بيتعرّف في الـ body — فالدالة دي بتتنادى من أول سكريبت القالب نفسه (transform تحت)
const HEAD = `${CSS}
<script>window.tuBoot=function(C){
if(C.weekdayName&&C.scratchRevealMessage)C.scratchRevealMessage='<span class="tu-wd">يوم '+C.weekdayName+'</span>'+C.scratchRevealMessage;
};</script>`;

// صورة الخريطة بتظهر فورًا لحد ما خريطة جوجل الحية تجهز (_fastMap.js) — للضيوف بس
const MAP_PIC = fastMap.picture({ src: A('map.webp'), href: OWNER_LINK, label: 'افتح المكان على الخريطة', alt: 'خريطة فيلا الوزير – قاعة هايسيندا' });
const mapHtml = (editMode) => `<div class="tu-map">
                    <div class="tu-mapframe" data-elem-id="tu20">${editMode ? '' : MAP_PIC}<iframe id="tu-mapif" title="خريطة المكان" data-wda-map-deferred="1" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
                    <a class="tu-dir" id="tu-dir" href="${OWNER_LINK}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.2A7 7 0 0 1 19 9.8C19 14.800 12 21 12 21Z"/><circle cx="12" cy="9.800" r="2.500"/></svg><span data-elem-id="tu21">اعرف الطريق</span><i aria-hidden="true"></i><small data-elem-id="tu22">Get Directions</small></a>
                </div>`;

const PHOTO_HTML = `<div class="tu-photo"><img data-elem-id="tu30" src="${PHOTO}" alt="محمد وسلوى" width="940" height="1695" loading="lazy" decoding="async"></div>`;

// قسم الآية (1TUI0KX-verse.html) — الصور بنسختها (?v=) زي باقي صور الدعوة
const VERSE_HTML = fs.readFileSync(path.join(__dirname, `${SHORT}-verse.html`), 'utf8')
  .replace(/\/custom\/1TUI0KX\/(v-[a-z0-9]+\.webp)/g, (_, f) => A(f));

const BODY_END = `<script>(function(){
var C=window.WEDDING_CONFIG||{},EDIT=!!C.autoOpen;
/* الخريطة: صورتها ظاهرة على طول، والحية بتتحمّل بدري في الخلفية وتظهر فوقها لما تجهز */
${fastMap.SCRIPT}
(function(){var f=document.getElementById('tu-mapif'),l=C.venueMapDirectLink||'';if(f)mqFastMap({frame:f,box:f.parentNode,src:C.venueMapEmbedSrc,edit:EDIT,picFor:'cid=1406911007331571441',href:!l||l===${JSON.stringify(OWNER_LINK)}?${JSON.stringify(DIRECTIONS)}:l})})();
/* زرار الاتجاهات */
(function(){var a=document.getElementById('tu-dir');if(!a)return;var l=C.venueMapDirectLink||'';a.href=!l||l===${JSON.stringify(OWNER_LINK)}?${JSON.stringify(DIRECTIONS)}:l})();
/* تاريخ اليوم تحت عنوان البرنامج */
(function(){var d=document.querySelector('.tu-date');if(d)d.textContent=[C.weekdayName,C.heroDateDisplay].filter(Boolean).join(' ')})();
/* حركات القالب (الظرف المثبّت والسحاب) بتحسب أماكنها مرة واحدة — بنخليها تعيد الحساب بعد ما الخطوط والصفحة يخلصوا */
function again(){var t=document.querySelector('#rec2442651013 .t396');if(t)try{t.dispatchEvent(new Event('displayChanged'))}catch(e){}}
window.addEventListener('load',function(){again();setTimeout(again,900);setTimeout(again,2600)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){setTimeout(again,60)});
})();</script>`;

// بنقسم أي قسم من أقسام القالب بمعرّفه: بنلاقي بدايته، ونحط حاجة قبله أو جواه بعد لوحة Tilda
function beforeRec(html, recId, extra) {
  const at = html.indexOf(`<div id="${recId}"`);
  return at === -1 ? null : html.slice(0, at) + extra + html.slice(at);
}
function afterArtboard(html, recId, extra) {
  const at = html.indexOf(`<div id="${recId}"`);
  if (at === -1) return null;
  const mark = '<!-- /T396 -->';
  const end = html.indexOf(mark, at);
  return end === -1 ? null : html.slice(0, end + mark.length) + extra + html.slice(end + mark.length);
}
function inArtboard(html, recId, extra) {
  const at = html.indexOf(`<div id="${recId}"`);
  if (at === -1) return null;
  const mark = `<div class="t396__filter" data-artboard-recid="${recId.slice(3)}"></div>`;
  const end = html.indexOf(mark, at);
  return end === -1 ? null : html.slice(0, end + mark.length) + extra + html.slice(end + mark.length);
}

// القسم المتشال بيتشال من صفحة الضيف خالص (صوره مابتتحمّلش) — من أول rec لحد بداية rec تاني
function cut(html, fromRec, toRec) {
  const a = html.indexOf(`<div id="${fromRec}"`);
  const b = a === -1 ? -1 : html.indexOf(`<div id="${toRec}"`, a + 1);
  return b === -1 ? html : html.slice(0, a) + html.slice(b);
}

module.exports = {
  shortId: SHORT,

  // كارت اللينك (واتساب/فيسبوك): ظرف الدعوة الأزرق والختم الدهبي قدام مشهد أول الدعوة
  share: {
    image: A('share.jpg'),
    width: 1200,
    height: 630,
    overrideImage: true,
    title: 'دعوة زفاف محمد وسلوى 🤍',
    description: 'الثلاثاء 15 ديسمبر 2026 · فيلا الوزير – قاعة هايسيندا',
  },

  render() {
    return { head: HEAD, bodyEnd: BODY_END };
  },

  // القالب اتغيّر ومالقيناش أماكن الأقسام؟ الصفحة ترجع زي ما هي بالظبط
  transform(html, { editMode } = {}) {
    let out = beforeRec(html, 'rec2442651013', VERSE_HTML);
    out = out && inArtboard(out, 'rec2442651033', '<div class="tu-date" data-elem-id="tu15" data-wda-live></div>');
    out = out && afterArtboard(out, 'rec2442651083', mapHtml(editMode));
    out = out && afterArtboard(out, 'rec2442651163', PHOTO_HTML);
    if (!out) return html;
    // الاسمين بحرف الواو (القالب كاتب & ثابتة في أي لغة) وعنوان التبويب
    out = out.split("C.groomName + ' &amp; ' + C.brideName").join('C.groomName + C.nameConnector + C.brideName');
    out = out.replace("document.title = C.groomName + ' & ' + C.brideName;", "document.title = 'دعوة زفاف ' + C.groomName + ' و' + C.brideName;");
    // رسالة "أنتم مدعوون" بعد الخدش (id متكرر في القالب → السكريبت كان بيقع عندها)
    out = out.replace('id="tdr-married-text" id="tdr-married"', 'id="tdr-married-text"')
      .replace("document.getElementById('tdr-married').classList", "document.getElementById('tdr-married-text').classList");
    out = out.replace('var C = window.WEDDING_CONFIG;', 'var C = window.WEDDING_CONFIG; if (window.tuBoot) window.tuBoot(C);');
    // الزي المقترح لما يتشال: القالب كان بيسيب شريط الصور (rec2442651103) ظاهر
    out = out.replace("hideRec('rec2442651093');", "hideRec('rec2442651093'); hideRec('rec2442651103');");
    // الضيوف: الزي وتأكيد الحضور مش موجودين في الصفحة أصلًا. في المحرر بيفضلوا مخفيين بس — لو صاحب الدعوة رجّعهم من
    // "الأقسام" بيرجعوا.
    if (!editMode) {
      const hidden = (/"hiddenSections":\[([^\]]*)\]/.exec(out) || [])[1] || '';
      if (hidden.includes('"dressCode"')) out = cut(out, 'rec2442651093', 'rec2442651143');
      if (hidden.includes('"rsvp"')) out = cut(out, 'rec2442651143', 'rec2442651163');
    }
    return out;
  },
};
