// دعوة cvnX7ch (Champagne Lace إنجليزي) — Bashar & Sohaila. بطلب المالك (2026-12-02):
//  • الساعة في أول كارت بالأرقام بدل الكلام: "at 6:00 in the / evening" بدل "at six o’clock in the / evening".
//  • قسم "WITH THE BLESSING OF OUR FAMILIES" بعد كارت الآية وقبل العد التنازلي، بنفس ترتيب صورة المالك:
//    عمودين — الأبهات جنب بعض (DR. Taha Elfarra | MR. Elmokhtar Mohamed) والعرسان جنب بعض (ENG. Bashar | DR. Sohaila)،
//    & في النص، وتحت "request the pleasure of your company / at the wedding of their children".
//    لوح كريمي ساده بخطين دهبي على الجنبين وزخرفة دهبي فوق وتحت (orn-divider من Golden Calla) — المالك رفض النسخة
//    الأولى (الكارت المنقوش بالورد والعيلتين تحت بعض). خطوط القالب: Cinzel للعناوين الصغيرة، Cormorant للأسامي والـ & (مايل زي صورة المالك).
//    كل اسم في سطر واحد: الاسمين في نفس الصف بياخدوا نفس المقاس، ولو أطول من العمود المقاس بيصغر للاتنين مع بعض.
//    كل عنصر في خانته (grid-row/column ثابتين) فلو العميل شال حاجة من المحرر الباقي مابيتزحلقش. كله بيتعدّل من المحرر.
const SHORT = 'cvnX7ch';

const ORN = '/templates/golden-calla/orn-divider.webp';
const SECTION = `<!-- ================= FAMILIES (cvnX7ch) ================= -->
<style>
  .cvf { position: relative; background: #fffdfb; padding: 26px 8px 34px; text-align: center;
         -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
  .cvf *, .cvf *::before, .cvf *::after { box-sizing: border-box; margin: 0; padding: 0; }
  .cvf-panel { position: relative; max-width: 560px; margin: 0 auto; padding: 16px 16px 18px; border-radius: 20px; overflow: hidden;
    background: linear-gradient(180deg, #f4eee4 0%, #f0e8dc 100%);
    box-shadow: 0 0 0 1px rgba(164, 133, 88, .16), 0 14px 34px -22px rgba(74, 52, 26, .45); }
  /* خطين دهبي رفيعين على الجنبين (زي صورة المالك) */
  .cvf-panel::before, .cvf-panel::after { content: ""; position: absolute; top: 0; bottom: 0; pointer-events: none;
    border-left: 1px solid rgba(166, 131, 82, .75); border-right: 1px solid rgba(166, 131, 82, .75); }
  .cvf-panel::before { left: 7px; right: 7px; }
  .cvf-panel::after { left: 11px; right: 11px; }
  .cvf-orn { display: block; width: min(250px, 72%); height: auto; margin: 0 auto; pointer-events: none; }
  .cvf-orn--b { margin-top: 20px; }
  .cvf-eyebrow { margin-top: 20px; font: 500 9.4px/1.5 'Cinzel', 'Times New Roman', serif; letter-spacing: .2em; padding-left: .2em; color: #7d5f36; text-transform: uppercase; }
  .cvf-grid { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 10px; margin-top: 26px; }
  .cvf-grid > * { justify-self: center; max-width: 100%; }
  .cvf-c1 { grid-column: 1; } .cvf-c2 { grid-column: 2; }
  .cvf-r1 { grid-row: 1; } .cvf-r2 { grid-row: 2; } .cvf-r3 { grid-row: 3; } .cvf-r4 { grid-row: 4; } .cvf-r5 { grid-row: 5; }
  .cvf-lbl { align-self: end; font: 400 8.4px/1.4 'Cinzel', 'Times New Roman', serif; letter-spacing: .14em; padding-left: .14em; color: #8d7049; text-transform: uppercase; white-space: nowrap; }
  .cvf-father { margin-top: 7px; white-space: nowrap; color: #5a4022; font: 500 var(--ff, 22px)/1.2 'Cormorant Garamond', 'Times New Roman', serif; }
  .cvf-child { margin-top: 4px; white-space: nowrap; color: #a5814e; font: 500 var(--fc, 30px)/1.2 'Cormorant Garamond', 'Times New Roman', serif; }
  .cvf-pre { display: inline-block; vertical-align: .3em; margin-right: .38em; font: 500 max(8px, .38em)/1 'Cinzel', 'Times New Roman', serif; letter-spacing: .12em; text-transform: uppercase; color: #a5814e; }
  .cvf-child .cvf-pre { vertical-align: .5em; font-size: max(9px, .3em); }
  .cvf-nm { display: inline-block; }
  .cvf-rule { display: block; width: 44px; height: 1px; margin: 15px 0 14px; background: linear-gradient(to right, transparent, #b39567, transparent); }
  .cvf-amp { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font: italic 400 42px/1 'Cormorant Garamond', 'Times New Roman', serif; color: #b08c58; }
  .cvf-req { margin-top: 26px; font: italic 400 17px/1.4 'Cormorant Garamond', 'Times New Roman', serif; color: #8d7049; }
  .cvf-req > span { display: block; }
  @media (min-width: 600px) {
    .cvf { padding: 40px 16px 48px; }
    .cvf-panel { padding: 22px 34px 24px; }
    .cvf-panel::before { left: 10px; right: 10px; } .cvf-panel::after { left: 15px; right: 15px; }
    .cvf-eyebrow { margin-top: 28px; font-size: 11px; letter-spacing: .26em; padding-left: .26em; }
    .cvf-grid { column-gap: 40px; margin-top: 34px; }
    .cvf-lbl { font-size: 9.6px; letter-spacing: .22em; padding-left: .22em; }
    .cvf-father { --ff: 28px; } .cvf-child { --fc: 42px; }
    .cvf-amp { font-size: 54px; }
    .cvf-req { font-size: 21px; margin-top: 34px; }
    .cvf-orn--b { margin-top: 28px; }
  }
  /* دخول القسم وهو بيظهر */
  @keyframes cvf-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  .cvf--armed:not(.cvf--in) .cvf-panel { opacity: 0; }
  .cvf--in .cvf-panel { animation: cvf-rise 1.3s cubic-bezier(.16, .84, .3, 1) both; }
  @media (prefers-reduced-motion: reduce) { .cvf-panel { animation: none !important; opacity: 1 !important; } }
</style>
<section class="cvf" id="cvf-families" aria-label="Our families">
  <div class="cvf-panel">
    <img class="cvf-orn" src="${ORN}" alt="" width="344" height="52" decoding="async" loading="lazy">
    <p class="cvf-eyebrow" data-elem-id="cvf22">With the blessing of our families</p>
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
    <p class="cvf-req"><span data-elem-id="cvf14">request the pleasure of your company</span><span data-elem-id="cvf15">at the wedding of their children</span></p>
    <img class="cvf-orn cvf-orn--b" src="${ORN}" alt="" width="344" height="52" decoding="async" loading="lazy">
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
