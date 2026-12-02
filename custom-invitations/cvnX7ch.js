// دعوة cvnX7ch (Champagne Lace إنجليزي) — Bashar & Sohaila. بطلب المالك (2026-12-02):
//  • الساعة في أول كارت بالأرقام بدل الكلام: "at 6:00 in the / evening" بدل "at six o’clock in the / evening".
//  • قسم أسامي الأبهات بعد كارت الآية وقبل العد التنازلي، بترتيب صورة المالك: الأبهات جنب بعض
//    (DR. Taha Elfarra | MR. Elmokhtar Mohamed) والعرسان جنب بعض (ENG. Bashar | DR. Sohaila)، & في النص،
//    وتحت "request the pleasure of your company / at the wedding of their children".
//    النسخة 3 (المالك: "متناسق مع الانفيتيشن في الفونت واللون والجزئيات") — كل حاجة من نظام القالب نفسه:
//    عنوان القسم زي باقي الأقسام (Cinzel صغير "WITH THE BLESSING OF" + Pinyon "Our Families")، كارت عاجي بإطار
//    دهبي رفيع زي كارت تأكيد الحضور (#fbf8f2 + inset 6px)، أسامي العرسان Pinyon بلون الحبر زي الغلاف، & Cormorant
//    مايل بلون & الغلاف، أسامي الأبهات Cormorant زي اسم القاعة، الزخرفة خط-معيّن-خط زي العد التنازلي، وردة بتبص
//    من ورا الكارت زي كارت الحضور. ألوان القالب: حبر #2b1c13، #6f5d4c، دهبي #a48c69.
//    (رفض قبل كده: الكارت المنقوش والعيلتين تحت بعض، وبعدين اللوح الكريمي بزخرفة Golden Calla — "مش متناسق".)
//    كل اسم في سطر واحد: الاسمين في نفس الصف بياخدوا نفس المقاس، ولو واحد أطول من عموده الاتنين بيصغروا مع بعض.
//    كل عنصر في خانته (grid-row/column ثابتين) فلو العميل شال حاجة من المحرر الباقي مابيتزحلقش. كله بيتعدّل من المحرر.
const SHORT = 'cvnX7ch';

const T = '/templates/champagne-lace/';
const SECTION = `<!-- ================= FAMILIES (cvnX7ch) ================= -->
<style>
  .cvf { --ink: #2b1c13; --soft: #6f5d4c; --gold: #a48c69; --amp: #5a4734;
         position: relative; overflow: hidden; background: #fffdfb; color: var(--ink); text-align: center;
         padding: 40px 6px 64px; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
  .cvf *, .cvf *::before, .cvf *::after { box-sizing: border-box; margin: 0; padding: 0; }
  .cvf-eyebrow { font: 500 11px/1 'Cinzel', 'Times New Roman', serif; letter-spacing: .3em; padding-left: .3em; color: var(--soft); }
  .cvf-title { margin-top: 12px; font: 400 46px/1.15 'Pinyon Script', cursive; -webkit-text-stroke: .3px currentColor; }
  .cvf-wrap { position: relative; max-width: 380px; margin: 26px auto 0; }
  .cvf-card { position: relative; z-index: 1; padding: 32px 14px 30px; background: #fbf8f2;
    box-shadow: 0 1px 1px rgba(60, 44, 28, .14), 0 3px 8px rgba(60, 44, 28, .07), 6px 18px 34px -16px rgba(60, 44, 28, .5); }
  .cvf-card::before { content: ""; position: absolute; inset: 6px; border: 1px solid rgba(164, 140, 105, .55); pointer-events: none; }
  /* زخرفة العد التنازلي: خط — معيّن — خط */
  .cvf-orn { position: relative; width: 128px; height: 9px; margin: 0 auto; color: var(--gold); }
  .cvf-orn::before, .cvf-orn::after { content: ""; position: absolute; top: 4px; width: 54px; height: 1px; background: linear-gradient(to right, transparent, currentColor); }
  .cvf-orn::before { left: 0; } .cvf-orn::after { right: 0; transform: scaleX(-1); }
  .cvf-orn i { position: absolute; left: 50%; top: 0; width: 7px; height: 7px; margin-left: -3.5px; border: 1px solid currentColor; transform: rotate(45deg) translate(1px, 1px); }
  .cvf-grid { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 8px; margin-top: 24px; }
  .cvf-grid > * { justify-self: center; max-width: 100%; }
  .cvf-c1 { grid-column: 1; } .cvf-c2 { grid-column: 2; }
  .cvf-r1 { grid-row: 1; } .cvf-r2 { grid-row: 2; } .cvf-r3 { grid-row: 3; } .cvf-r4 { grid-row: 4; } .cvf-r5 { grid-row: 5; }
  .cvf-lbl { align-self: end; font: 400 9.6px/1.4 'Cinzel', 'Times New Roman', serif; letter-spacing: .12em; padding-left: .12em; color: var(--soft); text-transform: uppercase; white-space: nowrap; }
  .cvf-father { margin-top: 7px; white-space: nowrap; color: var(--ink); font: 500 var(--ff, 24px)/1.2 'Cormorant Garamond', 'Times New Roman', serif; }
  .cvf-child { margin-top: 2px; white-space: nowrap; color: var(--ink); font: 400 var(--fc, 48px)/1.3 'Pinyon Script', cursive; -webkit-text-stroke: .3px currentColor; }
  .cvf-pre { display: inline-block; vertical-align: .32em; margin-right: .3em; font: 500 max(9px, .37em)/1 'Cinzel', 'Times New Roman', serif; letter-spacing: .12em; text-transform: uppercase; color: var(--soft); -webkit-text-stroke: 0; }
  .cvf-child .cvf-pre { vertical-align: .62em; margin-right: .28em; font-size: max(10.5px, .23em); }
  .cvf-nm { display: inline-block; }
  .cvf-rule { display: block; width: 40px; height: 1px; margin: 14px 0 12px; background: linear-gradient(to right, transparent, var(--gold), transparent); }
  .cvf-amp { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font: italic 400 36px/1 'Cormorant Garamond', 'Times New Roman', serif; color: var(--amp); }
  .cvf-note { margin-top: 22px; font: italic 400 19.5px/1.35 'Cormorant Garamond', 'Times New Roman', serif; color: var(--soft); }
  .cvf-note > span { display: block; }
  .cvf-note + .cvf-orn { margin-top: 18px; }
  /* وردة بتبص من ورا الكارت تحت على اليمين (زي كارت تأكيد الحضور) — العد التنازلي اللي بعده ورده على الشمال */
  .cvf-fl { position: absolute; right: -34px; bottom: -60px; width: 118px; z-index: 0; pointer-events: none; transform: scaleX(-1) rotate(-8deg); }
  .cvf-fl img { display: block; width: 100%; height: auto; filter: drop-shadow(0 5px 7px rgba(62, 48, 32, .2)); }
  .cvf-fl__s { transform-origin: 50% 100%; animation: cvf-sway 8.4s ease-in-out -3s infinite alternate; }
  @keyframes cvf-sway { from { transform: rotate(-1.5deg); } to { transform: rotate(1.4deg); } }
  @media (min-width: 600px) {
    .cvf { padding: 56px 16px 80px; }
    .cvf-wrap { max-width: 620px; }
    .cvf-card { padding: 40px 34px 36px; }
    .cvf-grid { column-gap: 36px; margin-top: 28px; }
    .cvf-lbl { font-size: 10.6px; letter-spacing: .24em; padding-left: .24em; }
    .cvf-father { --ff: 29px; } .cvf-child { --fc: 60px; }
    .cvf-amp { font-size: 46px; }
    .cvf-note { margin-top: 26px; font-size: 22px; }
  }
  /* موبايل صغير (320): العناوين الصغيرة ماتلزقش في بعض */
  @media (max-width: 370px) {
    .cvf-lbl { font-size: 8.2px; letter-spacing: .1em; padding-left: .1em; }
    .cvf-father .cvf-pre { font-size: 7.5px; }
  }
  /* دخول القسم وهو بيظهر (زي باقي الأقسام) */
  @keyframes cvf-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  @keyframes cvf-fade { from { opacity: 0; } to { opacity: 1; } }
  .cvf--armed:not(.cvf--in) .cvf-head, .cvf--armed:not(.cvf--in) .cvf-wrap { opacity: 0; }
  .cvf--in .cvf-head { animation: cvf-fade 1s ease both; }
  .cvf--in .cvf-wrap { animation: cvf-rise 1.3s cubic-bezier(.16, .84, .3, 1) .2s both; }
  @media (prefers-reduced-motion: reduce) { .cvf *, .cvf-head, .cvf-wrap { animation: none !important; opacity: 1 !important; } }
</style>
<section class="cvf" id="cvf-families" aria-label="With the blessing of our families">
  <div class="cvf-head">
    <p class="cvf-eyebrow" data-elem-id="cvf1">WITH THE BLESSING OF</p>
    <h2 class="cvf-title" data-elem-id="cvf2">Our Families</h2>
  </div>
  <div class="cvf-wrap">
    <div class="cvf-fl" aria-hidden="true"><div class="cvf-fl__s"><img data-elem-id="cvf16" src="${T}flower-roses.webp" alt="" width="390" height="755" decoding="async" loading="lazy"></div></div>
    <div class="cvf-card">
      <div class="cvf-orn" aria-hidden="true"><i></i></div>
      <div class="cvf-grid">
        <p class="cvf-lbl cvf-c1 cvf-r1" data-elem-id="cvf3">Father of the Groom</p>
        <p class="cvf-father cvf-c1 cvf-r2"><span class="cvf-pre" data-elem-id="cvf18">Dr.</span><span class="cvf-nm" data-elem-id="cvf20">Taha Elfarra</span></p>
        <i class="cvf-rule cvf-c1 cvf-r3" aria-hidden="true"></i>
        <p class="cvf-lbl cvf-c1 cvf-r4" data-elem-id="cvf5">The Groom</p>
        <p class="cvf-child cvf-c1 cvf-r5"><span class="cvf-pre" data-elem-id="cvf6">Eng.</span><span class="cvf-nm" data-elem-id="cvf7">Bashar</span></p>
        <p class="cvf-lbl cvf-c2 cvf-r1" data-elem-id="cvf9">Father of the Bride</p>
        <p class="cvf-father cvf-c2 cvf-r2"><span class="cvf-pre" data-elem-id="cvf19">Mr.</span><span class="cvf-nm" data-elem-id="cvf21">Elmokhtar Mohamed</span></p>
        <i class="cvf-rule cvf-c2 cvf-r3" aria-hidden="true"></i>
        <p class="cvf-lbl cvf-c2 cvf-r4" data-elem-id="cvf11">The Bride</p>
        <p class="cvf-child cvf-c2 cvf-r5"><span class="cvf-pre" data-elem-id="cvf12">Dr.</span><span class="cvf-nm" data-elem-id="cvf13">Sohaila</span></p>
        <p class="cvf-amp" data-elem-id="cvf8">&amp;</p>
      </div>
      <p class="cvf-note"><span data-elem-id="cvf14">request the pleasure of your company</span><span data-elem-id="cvf15">at the wedding of their children</span></p>
      <div class="cvf-orn" aria-hidden="true"><i></i></div>
    </div>
  </div>
</section>
<script>
(function () {
  var root = document.getElementById('cvf-families'); if (!root) return;
  var C = window.WEDDING_CONFIG || {};
  // كل صف (الأبهات / العرسان): الاسمين بنفس المقاس وفي سطر واحد — لو واحد أطول من عموده الاتنين بيصغروا مع بعض (لحد 55%)
  var busy = false;
  function row(sel, v) {
    var L = root.querySelectorAll(sel); if (!L.length) return;
    for (var i = 0; i < L.length; i++) L[i].style.removeProperty(v);
    var base = parseFloat(getComputedStyle(L[0]).fontSize) || 0, f = base;
    // بنقيس تاني بعد كل تصغير (البادئة DR./MR. ليها حد أدنى فالتصغير مش متناسب بالظبط)
    for (var t = 0; t < 5 && base; t++) {
      var k = 1;
      for (var j = 0; j < L.length; j++) {
        var e = L[j], g = e.parentNode, gap = parseFloat(getComputedStyle(g).columnGap) || 0, col = (g.clientWidth - gap) / 2, w = e.scrollWidth;
        if (col > 0 && w > col - 2) k = Math.min(k, (col - 3) / w);
      }
      if (k >= 1) break;
      f = Math.max(base * .55, f * k);
      for (var m = 0; m < L.length; m++) L[m].style.setProperty(v, f.toFixed(2) + 'px');
      if (f <= base * .55) break;
    }
  }
  function fit() {
    if (busy) return; busy = true;
    try { row('.cvf-father', '--ff'); row('.cvf-child', '--fc'); } catch (e) { /* */ }
    setTimeout(function () { busy = false; }, 0);
  }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);
  if (window.MutationObserver) new MutationObserver(function () { if (!busy) fit(); }).observe(root, { childList: true, subtree: true, characterData: true });
  if (!C.autoOpen && 'IntersectionObserver' in window && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    root.classList.add('cvf--armed');
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { root.classList.add('cvf--in'); io.disconnect(); } }); }, { rootMargin: '0px 0px -12% 0px' });
    io.observe(root);
  }
})();
</script>

`;

const ANCHOR = '<div id="cl-sections" class="cd-rec" style="background:#fffdfb;">\n';
const WORDS_TIME = "                if (mi === 0) return ['at ' + WORDS[h % 12] + ' o’clock in the', period];\n                if (mi === 30) return ['at half past ' + WORDS[h % 12] + ' in the', period];\n";

module.exports = {
  shortId: SHORT,

  // من غير render() الـ transform مابيشتغلش (utils/customInvitations.js → injectCustomInvitation)
  render() {
    return {};
  },

  transform(html) {
    let out = html;
    // الساعة بالأرقام: بنشيل سطرين الكلام فالدالة بتكمّل على الصيغة الرقمية "at 6:00 in the" / "evening"
    if (out.includes(WORDS_TIME)) out = out.replace(WORDS_TIME, '');
    if (out.includes(ANCHOR) && !out.includes('id="cvf-families"')) out = out.replace(ANCHOR, ANCHOR + SECTION);
    return out;
  },
};
