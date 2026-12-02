// دعوة cvnX7ch (Champagne Lace إنجليزي) — Bashar & Sohaila. بطلب المالك (2026-12-02):
//  • الساعة في أول كارت بالأرقام بدل الكلام: "at 6:00 in the / evening" بدل "at six o’clock in the / evening".
//  • كارت جديد "With the blessing of / Our Families" بعد كارت الآية وقبل العد التنازلي: والد العريس + العريس،
//    & في النص، والد العروس + العروسة، وتحت "request the pleasure of your company / at the wedding of their children".
//    نفس كارت العد التنازلي المنقوش (countdown-card.webp كـ 9-slice عشان الورد في الأركان مايتمطّش) ونفس خطوط
//    القالب (Cinzel للعناوين الصغيرة، Pinyon Script للعنوان وأسامي العرسان، Cormorant لأسامي الآباء).
//    "Eng." قبل بشار و"Dr." قبل سهيلة، وكل اسم أب في سطر واحد (لو الاسم أطول من المساحة الخط بيصغر لوحده).
//    على الموبايل العيلتين تحت بعض، ومن 600px وأوسع جنب بعض زي صورة المالك. كل الكلام بيتعدّل من المحرر (cvf1–cvf15).
const SHORT = 'cvnX7ch';

const T = '/templates/champagne-lace/';
const SECTION = `<!-- ================= FAMILIES (cvnX7ch) ================= -->
<style>
  .cvf { --ink: #2b1c13; --soft: #6f5d4c; --gold: #a48c69; --name: #9a7a4c; position: relative; overflow: hidden; background: #fffdfb;
         padding: 34px 0 40px; text-align: center; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
  .cvf *, .cvf *::before, .cvf *::after { box-sizing: border-box; margin: 0; padding: 0; }
  .cvf-wrap { position: relative; width: min(352px, calc(100vw - 34px)); margin: 0 auto; --cw: min(352px, calc(100vw - 34px)); }
  .cvf-card { position: relative; z-index: 1; color: var(--ink);
    border: 0 solid transparent; border-image: url("${T}countdown-card.webp") 380 360 fill / calc(var(--cw) * .439) calc(var(--cw) * .416) stretch;
    padding: 58px 22px 56px;
    box-shadow: 0 1px 1px rgba(60, 44, 28, .14), 0 3px 6px rgba(60, 44, 28, .08), 8px 16px 30px -10px rgba(60, 44, 28, .42); }
  .cvf-eyebrow { font: 400 9.6px/1 'Cinzel', 'Times New Roman', serif; letter-spacing: .16em; padding-left: .16em; }
  .cvf-title { margin-top: 8px; font: 400 35px/1.2 'Pinyon Script', cursive; -webkit-text-stroke: .3px currentColor; }
  .cvf-orn { position: relative; width: 128px; height: 9px; margin: 12px auto 0; color: var(--gold); }
  .cvf-orn::before, .cvf-orn::after { content: ""; position: absolute; top: 4px; width: 54px; height: 1px; background: linear-gradient(to right, transparent, currentColor); }
  .cvf-orn::before { left: 0; } .cvf-orn::after { right: 0; transform: scaleX(-1); }
  .cvf-orn i { position: absolute; left: 50%; top: 0; width: 7px; height: 7px; margin-left: -3.5px; border: 1px solid currentColor; transform: rotate(45deg) translate(1px, 1px); }
  .cvf-fam { margin-top: 26px; }
  .cvf-side { display: flex; flex-direction: column; align-items: center; }
  .cvf-lbl { font: 400 8.6px/1 'Cinzel', 'Times New Roman', serif; letter-spacing: .3em; padding-left: .3em; color: var(--soft); text-transform: uppercase; }
  .cvf-father { margin-top: 9px; font: 500 24px/1.15 'Cormorant Garamond', 'Times New Roman', serif; white-space: nowrap; }
  .cvf-rule { display: block; width: 46px; height: 1px; margin: 15px auto 14px; background: linear-gradient(to right, transparent, var(--gold), transparent); }
  .cvf-child { margin-top: 4px; white-space: nowrap; color: var(--name); font-size: 40px; line-height: 1.25; }
  .cvf-pre { display: inline-block; vertical-align: .55em; margin-right: .3em; font: 500 11px/1 'Cinzel', 'Times New Roman', serif; letter-spacing: .18em; text-transform: uppercase; color: var(--gold); }
  .cvf-nm { display: inline-block; font: 400 1em/1.25 'Pinyon Script', cursive; -webkit-text-stroke: .3px currentColor; }
  .cvf-amp { margin: 14px 0 12px; font: 400 38px/1 'Pinyon Script', cursive; color: var(--gold); }
  .cvf-req { margin-top: 26px; font: italic 400 17px/1.35 'Cormorant Garamond', 'Times New Roman', serif; color: var(--soft); }
  .cvf-req > span { display: block; }
  .cvf-req + .cvf-orn { margin-top: 18px; }
  @media (min-width: 600px) {
    .cvf-wrap { width: 600px; --cw: 560px; }
    .cvf-card { padding: 64px 26px 60px; }
    .cvf-fam { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; column-gap: 10px; }
    .cvf-amp { margin: 0; }
  }
  /* ورد بيبص من ورا الكارت زي باقي الأقسام */
  .cvf-fl { position: absolute; z-index: 2; pointer-events: none; }
  .cvf-fl img { display: block; width: 100%; height: auto; filter: drop-shadow(0 5px 7px rgba(62, 48, 32, .2)) drop-shadow(0 1px 1px rgba(62, 48, 32, .12)); }
  .cvf-fl--a { left: -30px; top: -34px; width: 92px; transform: scaleX(-1) rotate(-8deg); }
  .cvf-fl--b { right: -34px; bottom: -40px; width: 104px; }
  .cvf-fl__s { transform-origin: 50% 100%; animation: cvf-sway 8.4s ease-in-out -2s infinite alternate; }
  .cvf-fl--b .cvf-fl__s { animation-duration: 9.2s; animation-delay: -5s; }
  @keyframes cvf-sway { from { transform: rotate(-1.5deg); } to { transform: rotate(1.5deg); } }
  /* دخول القسم وهو بيظهر */
  @keyframes cvf-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  .cvf--armed:not(.cvf--in) .cvf-wrap { opacity: 0; }
  .cvf--in .cvf-wrap { animation: cvf-rise 1.3s cubic-bezier(.16, .84, .3, 1) both; }
  @media (prefers-reduced-motion: reduce) { .cvf *, .cvf-wrap { animation: none !important; opacity: 1 !important; } }
</style>
<section class="cvf" id="cvf-families" aria-label="Our families">
  <div class="cvf-wrap">
    <div class="cvf-fl cvf-fl--a" aria-hidden="true"><div class="cvf-fl__s"><img data-elem-id="cvf16" src="${T}flower-roses.webp" alt="" width="390" height="755" decoding="async" loading="lazy"></div></div>
    <div class="cvf-card">
      <p class="cvf-eyebrow" data-elem-id="cvf1">WITH THE BLESSING OF</p>
      <h2 class="cvf-title" data-elem-id="cvf2">Our Families</h2>
      <div class="cvf-orn" aria-hidden="true"><i></i></div>
      <div class="cvf-fam">
        <div class="cvf-side">
          <p class="cvf-lbl" data-elem-id="cvf3">Father of the Groom</p>
          <p class="cvf-father cvf-fit" data-elem-id="cvf4">Dr. Taha Elfarra</p>
          <i class="cvf-rule" aria-hidden="true"></i>
          <p class="cvf-lbl" data-elem-id="cvf5">The Groom</p>
          <p class="cvf-child cvf-fit"><span class="cvf-pre" data-elem-id="cvf6">Eng.</span><span class="cvf-nm" data-elem-id="cvf7">Bashar</span></p>
        </div>
        <p class="cvf-amp" data-elem-id="cvf8">&amp;</p>
        <div class="cvf-side">
          <p class="cvf-lbl" data-elem-id="cvf9">Father of the Bride</p>
          <p class="cvf-father cvf-fit" data-elem-id="cvf10">Mr. Elmokhtar Mohamed</p>
          <i class="cvf-rule" aria-hidden="true"></i>
          <p class="cvf-lbl" data-elem-id="cvf11">The Bride</p>
          <p class="cvf-child cvf-fit"><span class="cvf-pre" data-elem-id="cvf12">Dr.</span><span class="cvf-nm" data-elem-id="cvf13">Sohaila</span></p>
        </div>
      </div>
      <p class="cvf-req"><span data-elem-id="cvf14">request the pleasure of your company</span><span data-elem-id="cvf15">at the wedding of their children</span></p>
      <div class="cvf-orn" aria-hidden="true"><i></i></div>
    </div>
    <div class="cvf-fl cvf-fl--b" aria-hidden="true"><div class="cvf-fl__s"><img data-elem-id="cvf17" src="${T}flower-lilies.webp" alt="" width="450" height="624" decoding="async" loading="lazy"></div></div>
  </div>
</section>
<script>
(function () {
  var root = document.getElementById('cvf-families'); if (!root) return;
  var C = window.WEDDING_CONFIG || {};
  // كل اسم في سطر واحد: لو أطول من المساحة الخط بيصغر (لحد 60%)
  var busy = false;
  function fit() {
    if (busy) return; busy = true;
    var L = root.querySelectorAll('.cvf-fit');
    for (var i = 0; i < L.length; i++) {
      var e = L[i]; e.style.fontSize = '';
      var box = e.parentNode.clientWidth, w = e.scrollWidth;
      if (box && w > box) e.style.fontSize = (parseFloat(getComputedStyle(e).fontSize) * Math.max(.6, (box - 2) / w)) + 'px';
    }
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
