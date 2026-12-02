// دعوة pQyoNwx (قالب Lily Garden) — Mina & Berla. بطلب المالك (2026-11-29):
//  • "الموعد والمكان": المالك كتب المواعيد والأماكن كنصوص مضافة من المحرر (مكانها ثابت فوق الصفحة)، فكانت داخلة في بعض
//    على الموبايلات الصغيرة. بقت كتلة واحدة منسّقة جوه الكارت — بنفس الكلام بالظبط ونفس الألوان والخطوط اللي المالك اختارها:
//    Time & Venue · Church Ceremony/إكليل · اسم الكنيسة · 6:00 PM · Venue/المكان · 91 North, EL Shorouk · 8:00 PM.
//    الكلام بيتقري من النصوص المضافة نفسها (لو المالك عدّلها من المحرر بتتعدّل هنا)، وفي المحرر النصوص زي ما هي.
//  • قسم الخريطة: خريطة الكنيسة (لينك المالك) فوق خريطة مكان الحفل اللي موجودة.
//  • تأكيد الحضور: لما الضيف يختار إنه حاضر بيظهر "عدد المرافقين" (0–10)، والرد بيتبعت ومعاه "عدد الحضور: N" (الضيف + المرافقين)
//    في أول الرسالة — لوحة صاحب الدعوة بتجمع العدد ده لوحدها (routes/dashboard.js → headcount).
//  • (2026-12-01) صفحة جديدة بعد الصفحة التانية: آية (متى ١٩: ٦) وأسماء والد العروس ووالد العريس، جوه قوس بنفس شكل قوس
//    العد التنازلي وزنابق الصفحة الأولى. كل الكلام بيتعدّل من المحرر (pq1–pq9) والزنبقتين pq10/pq11.
const SHORT = 'pQyoNwx';

const VERSE_ANCHOR = '<!-- ===== الصفحة 3 ===== -->';
const ORN = '<svg class="pq-vorn" viewBox="0 0 160 14" fill="none" aria-hidden="true"><path d="M2 7h58M100 7h58" stroke="#c9a46a" stroke-width="1"/><path d="M80 1.5c3 2.7 3 8.3 0 11-3-2.7-3-8.3 0-11Z" fill="#b9506a"/><circle cx="68" cy="7" r="1.6" fill="#c9a46a"/><circle cx="92" cy="7" r="1.6" fill="#c9a46a"/></svg>';
const VERSE_HTML = `<!-- ===== صفحة الآية وأسماء الآباء (pQyoNwx) ===== -->
                <section class="wg-sec" id="pq-verse">
                    <img class="pq-lily l" data-elem-id="pq10" src="/templates/lily-garden/lily-l.webp" alt="" decoding="async" loading="lazy" width="300" height="840"/>
                    <img class="pq-lily r" data-elem-id="pq11" src="/templates/lily-garden/lily-r.webp" alt="" decoding="async" loading="lazy" width="300" height="840"/>
                    <div class="pq-arch">
                        <div data-wg-reveal>${ORN}</div>
                        <div class="pq-ayah" dir="rtl" lang="ar" data-wg-reveal>
                            <p data-elem-id="pq1">إِذًا لَيْسَا بَعْدُ اثْنَيْنِ بَلْ جَسَدٌ وَاحِدٌ.</p>
                            <p data-elem-id="pq2">فَالَّذِي جَمَعَهُ اللهُ لَا يُفَرِّقُهُ إِنْسَانٌ.</p>
                        </div>
                        <p class="pq-ref" dir="rtl" lang="ar" data-elem-id="pq3" data-wg-reveal>متى ١٩ : ٦</p>
                        <div data-wg-reveal>${ORN}</div>
                        <p class="pq-bless" dir="rtl" lang="ar" data-elem-id="pq12" data-wg-reveal>@BLESS@</p>
                        <div class="pq-fathers" data-wg-reveal>
                            <div><p class="pq-flbl" data-elem-id="pq4">والد العريس</p><p class="pq-fen" data-elem-id="pq5">Father of the Groom</p><p class="pq-fname" dir="rtl" data-elem-id="pq6">شنودة بولس</p></div>
                            <i aria-hidden="true"></i>
                            <div><p class="pq-flbl" data-elem-id="pq7">والد العروس</p><p class="pq-fen" data-elem-id="pq8">Father of the Bride</p><p class="pq-fname" dir="rtl" data-elem-id="pq9">رافت فرج</p></div>
                        </div>
                        <p class="pq-honor" dir="rtl" lang="ar" data-elem-id="pq13" data-wg-reveal>@HONOR@</p>
                    </div>
                </section>

                `;

const CHURCH = {
  title: 'الكنيسة/Church',
  name: 'Church of Archangel Michael in Sheraton/كنيسة رئيس الملاك ميخائيل- بشيراتون',
  link: 'https://maps.app.goo.gl/LdWaYAjySfaND2bv5',
  embed: 'https://www.google.com/maps?q=' + encodeURIComponent('Church of Archangel Michael, Sheraton, Heliopolis, Cairo') + '&output=embed',
  btn: 'اعرف الطريق/ SEE DIRECTIONS',
};

// النصوص المضافة بتاعة "الموعد والمكان" بالترتيب اللي بتتعرض بيه (id, دور, خط)
const TV = [
  ['add_nmx1wo9vo3e1x', 'sub', "'Playfair Display', serif"],
  ['add_nmx1xedk5t6f9', 'lbl', "'Amiri', serif"],
  ['add_nmx1xbvkoaoju', 'name', ''],
  ['add_nmx1xi4bf9fy2', 'time', "'El Messiri', serif"],
  ['add_nmx1xk3pqafjt', 'lbl', "'Amiri', serif"],
  ['add_nmx1xncnm8dry', 'name', "'Amiri', serif"],
  ['add_nmx1xszlfqmsu', 'time', "'El Messiri', serif"],
];

function head(editMode) {
  const hide = TV.map((t) => `[data-elem-id="${t[0]}"]`).join(',');
  return `<style id="pq-css">
${editMode ? '' : `${hide}{display:none!important}`}
/* ===== الموعد والمكان: كتلة واحدة في نص الكارت ===== */
#wg-invite-3 [data-elem-id="lg15"]{top:29%!important}
#wg-invite-3 .pq-tv{position:absolute;top:35.2%;left:0;width:100%;padding:0 15%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;text-align:center;z-index:3}
#wg-invite-3 .pq-tv p{direction:ltr;unicode-bidi:plaintext}
#wg-invite-3 .pq-tv .pq-sub{font-size:4.6cqw;line-height:1.2;color:#232323;margin:0}
#wg-invite-3 .pq-tv .pq-orn{display:flex;align-items:center;gap:2.2cqw;margin:2cqw 0 2.4cqw;color:#b2926c;font-size:2.6cqw;line-height:1}
#wg-invite-3 .pq-tv .pq-orn i{display:block;width:9cqw;height:1px;background:linear-gradient(90deg,rgba(178,146,108,0),#b2926c)}
#wg-invite-3 .pq-tv .pq-orn i+b+i{background:linear-gradient(90deg,#b2926c,rgba(178,146,108,0))}
#wg-invite-3 .pq-tv .pq-orn b{font-weight:400}
#wg-invite-3 .pq-tv .pq-grp{display:flex;flex-direction:column;align-items:center;gap:.9cqw}
#wg-invite-3 .pq-tv .pq-lbl{font-size:5.3cqw;line-height:1.2;margin:0}
#wg-invite-3 .pq-tv .pq-name{font-size:4.1cqw;line-height:1.35;margin:0;max-width:100%}
#wg-invite-3 .pq-tv .pq-time{font-size:4cqw;line-height:1.2;margin:0;letter-spacing:.04em;direction:ltr}
#wg-invite-3 .pq-tv .pq-gap{width:1.4cqw;height:1.4cqw;margin:2.6cqw 0;border-radius:50%;background:#bda66d;opacity:.8}
/* ===== صفحة الآية وأسماء الآباء ===== */
#wg-invite #pq-verse{direction:ltr;background:#f6efdd;color:var(--rose);padding:0}
#pq-verse .pq-lily{position:absolute;top:3cqw;width:38cqw;height:auto;-webkit-mask-image:linear-gradient(180deg,#000 46%,transparent 62%);mask-image:linear-gradient(180deg,#000 46%,transparent 62%)}
#pq-verse .pq-lily.l{left:0;transform-origin:0 60%}
#pq-verse .pq-lily.r{right:0;transform-origin:100% 60%}
#wg-invite.wg-opened #pq-verse .pq-lily.l{animation:wgSwayL 6.5s ease-in-out infinite}
#wg-invite.wg-opened #pq-verse .pq-lily.r{animation:wgSwayR 7s ease-in-out infinite}
#pq-verse .pq-arch{position:relative;z-index:2;width:78cqw;margin:26cqw auto 16cqw;box-sizing:border-box;padding:18cqw 4.5cqw 11cqw;background:linear-gradient(180deg,#fffaf0,#f8efdc);border:1px solid rgba(201,164,106,.6);border-radius:39cqw 39cqw 4.5cqw 4.5cqw;box-shadow:0 0 0 1.8cqw rgba(255,250,240,.75),0 4cqw 9cqw -5cqw rgba(156,61,87,.4)}
#pq-verse p{margin:0}
#pq-verse .pq-vorn{display:block;width:30cqw;height:auto;margin:0 auto}
#pq-verse .pq-ayah{margin:6.5cqw 0 0;font-family:'Amiri','Aref Ruqaa',serif;font-size:6cqw;line-height:2;color:#1f2410;letter-spacing:0}
#pq-verse .pq-ayah p{text-wrap:balance}
#pq-verse .pq-ayah p+p{margin-top:1.4cqw}
#pq-verse .pq-ref{margin:4.2cqw 0 8cqw;font-family:'Amiri',serif;font-size:4.5cqw;line-height:1.4;color:#a2845a;letter-spacing:0}
#pq-verse .pq-fathers{display:grid;grid-template-columns:minmax(0,1fr) 1px minmax(0,1fr);align-items:stretch;gap:2cqw;margin-top:5cqw}
/* الجملتين اللي العميل ضافهم من المحرر (كانوا نص حر فوق الكلام) — بقوا جزء من الصفحة في مكانهم */
#pq-verse .pq-bless{margin-top:5cqw;font-family:'Amiri',serif;font-size:5.2cqw;line-height:1.5;color:#a28963;letter-spacing:0}
#pq-verse .pq-honor{margin-top:6cqw;font-family:'Amiri',serif;font-size:4.5cqw;line-height:1.7;color:#8f806b;letter-spacing:0;text-wrap:balance}
[data-elem-id="add_nmx3vj9520grq"],[data-elem-id="add_nmx3vpom7cuwm"]{display:none!important}
#pq-verse .pq-fathers>i{background:linear-gradient(180deg,rgba(201,164,106,0),rgba(201,164,106,.8) 25%,rgba(201,164,106,.8) 75%,rgba(201,164,106,0))}
#pq-verse .pq-flbl{font-family:'Amiri',serif;font-size:4.6cqw;line-height:1.4;color:#a2845a;letter-spacing:0}
#pq-verse .pq-fen{font-family:'Cormorant Garamond','Amiri',Georgia,serif;font-weight:600;font-size:3.1cqw;line-height:1.4;color:#7d7f4e;letter-spacing:.02em;white-space:nowrap}
#pq-verse .pq-fname{margin-top:2.2cqw;font-family:'Aref Ruqaa','Amiri',serif;font-size:7.4cqw;line-height:1.6;color:var(--rose);letter-spacing:0}
@media (prefers-reduced-motion:reduce){#wg-invite.wg-opened #pq-verse .pq-lily{animation:none!important}}
/* ===== خريطة الكنيسة فوق خريطة الحفل ===== */
#wg-map .pq-church{margin-bottom:44px;padding-bottom:40px;border-bottom:1px solid rgba(93,97,57,.22)}
#wg-map .pq-church .wg-map-venue{direction:ltr;unicode-bidi:plaintext;text-transform:none;letter-spacing:.02em;font-size:19px;line-height:1.45;margin:14px 0 20px}
/* ===== تأكيد الحضور: عدد المرافقين ===== */
#mithaq-rsvp .pq-party{display:none;margin-top:4px}
#mithaq-rsvp .pq-party.on{display:block}
#mithaq-rsvp .pq-step{display:flex;align-items:center;justify-content:center;gap:16px;margin-top:6px;direction:ltr}
#mithaq-rsvp .pq-step button{width:44px;height:44px;border-radius:50%;border:1px solid #5d6139;background:#fbf6e8;color:#5d6139;font-size:24px;line-height:1;cursor:pointer;-webkit-tap-highlight-color:transparent;display:flex;align-items:center;justify-content:center;padding:0}
#mithaq-rsvp .pq-step button:disabled{opacity:.35;cursor:default}
#mithaq-rsvp .pq-step output{min-width:44px;text-align:center;font-family:'Cormorant Garamond','Amiri',Georgia,serif;font-size:30px;font-weight:600;color:#4a4a2a}
#mithaq-rsvp .pq-hint{margin:8px 0 0;text-align:center;font-family:'Cormorant Garamond','Amiri',Georgia,serif;font-size:15px;color:#6b6a45}
</style>`;
}

function bodyEnd() {
  const cfg = JSON.stringify({ short: SHORT, church: CHURCH, tv: TV }).replace(/</g, '\\u003c');
  return `<script>(function(){
var K=${cfg};var C=window.WEDDING_CONFIG||{};var EDIT=!!C.autoOpen;
var $=function(s,r){return (r||document).querySelector(s)};
var txt=function(id){var e=document.querySelector('[data-elem-id="'+id+'"]');return e?(e.textContent||'').trim():''};
var col=function(id){var e=document.querySelector('[data-elem-id="'+id+'"]');if(!e)return '';var i=e.firstElementChild||e;return i.style.getPropertyValue('color')||''};

/* ----- الموعد والمكان ----- */
function tv(){if(EDIT)return;var sec=document.getElementById('wg-invite-3');if(!sec)return;
 var box=sec.querySelector('.pq-tv');if(!box){box=document.createElement('div');box.className='pq-tv';sec.appendChild(box)}
 var parts=K.tv.map(function(t){return {id:t[0],role:t[1],font:t[2],text:txt(t[0]),color:col(t[0])}});
 if(!parts.some(function(p){return p.text}))return;
 var sig=JSON.stringify(parts);if(box.getAttribute('data-sig')===sig)return;box.setAttribute('data-sig',sig);
 box.innerHTML='';
 var el=function(p,parent){if(!p.text)return;var n=document.createElement('p');n.className='pq-'+p.role;n.textContent=p.text;if(p.font)n.style.fontFamily=p.font;if(p.color)n.style.color=p.color;parent.appendChild(n)};
 el(parts[0],box);
 var o=document.createElement('div');o.className='pq-orn';o.innerHTML='<i></i><b>❦</b><i></i>';box.appendChild(o);
 var g1=document.createElement('div');g1.className='pq-grp';box.appendChild(g1);[1,2,3].forEach(function(i){el(parts[i],g1)});
 var d=document.createElement('span');d.className='pq-gap';box.appendChild(d);
 var g2=document.createElement('div');g2.className='pq-grp';box.appendChild(g2);[4,5,6].forEach(function(i){el(parts[i],g2)})}

/* ----- خريطة الكنيسة ----- */
function church(){var map=document.getElementById('wg-map');if(!map||map.querySelector('.pq-church'))return;var c=K.church;
 var w=document.createElement('div');w.className='pq-church';
 w.innerHTML='<h2 class="wg-map-script"></h2><p class="wg-map-venue"></p><div class="wg-map-frame"><iframe title="Map" width="600" height="450" style="border:0;" allowfullscreen="" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'
  +'<a class="wg-map-btn" target="_blank" rel="noopener"><span></span></a>';
 w.querySelector('h2').textContent=c.title;w.querySelector('.wg-map-venue').textContent=c.name;w.querySelector('iframe').src=c.embed;
 var a=w.querySelector('a');a.href=c.link;
 // نفس كلام زرار الخريطة التانية (لو المالك غيّره من المحرر)
 a.querySelector('span').textContent=txt('lg24')||c.btn;
 map.insertBefore(w,map.firstChild)}

/* ----- تأكيد الحضور: عدد المرافقين ----- */
var party=0;
function rsvp(){var form=document.getElementById('mrsvp-form');if(!form||form.querySelector('.pq-party'))return;
 var att=form.querySelector('.wg-choice');if(!att)return;
 var ar=(C.language||'ar')==='ar';
 var f=document.createElement('div');f.className='wg-field pq-party';
 f.innerHTML='<span class="wg-field-label">عدد المرافقين معك/ GUESTS WITH YOU</span>'
  +'<div class="pq-step"><button type="button" data-d="-1" aria-label="-">−</button><output>0</output><button type="button" data-d="1" aria-label="+">+</button></div>'
  +'<p class="pq-hint"></p>';
 att.parentNode.insertBefore(f,att.nextSibling);
 var out=f.querySelector('output'),minus=f.querySelector('[data-d="-1"]'),plus=f.querySelector('[data-d="1"]'),hint=f.querySelector('.pq-hint');
 var draw=function(){out.textContent=String(party);minus.disabled=party<=0;plus.disabled=party>=10;var t=party+1;
  hint.textContent='إجمالي الحضور معك: '+t};
 f.addEventListener('click',function(e){var b=e.target.closest('button[data-d]');if(!b)return;e.preventDefault();party=Math.max(0,Math.min(10,party+(+b.getAttribute('data-d'))));draw()});
 var sync=function(){var v=(form.querySelector('input[name=mrsvp-att]:checked')||{}).value;f.classList.toggle('on',v==='yes')};
 form.addEventListener('change',sync);sync();draw()}

// الرد بيتبعت ومعاه العدد في أول الرسالة ("عدد الحضور: N") — لوحة صاحب الدعوة بتجمعه
(function(){if(EDIT||!window.fetch)return;var of=window.fetch;
 window.fetch=function(u,o){try{if(typeof u==='string'&&u.indexOf('/i/'+K.short+'/rsvp')!==-1&&o&&o.method==='POST'&&typeof o.body==='string'){var b=JSON.parse(o.body);
  if(b&&(b.attending==='yes'||b.attending===true)){var n=party+1;b.note=('عدد الحضور: '+n+(party?' (الضيف + '+party+')':'')+(b.note?' · '+b.note:'')).slice(0,200);o=Object.assign({},o,{body:JSON.stringify(b)})}}}catch(e){}
  return of.apply(this,[u,o])}})();

function run(){try{tv();church();rsvp()}catch(e){}}
run();document.addEventListener('DOMContentLoaded',run);window.addEventListener('load',function(){run();setTimeout(run,800);setTimeout(run,2500)});
var k=0;var t=setInterval(function(){run();if(++k>=16)clearInterval(t)},500);
})();</script>`;
}

module.exports = {
  shortId: SHORT,
  // متثبّتة على نسخة Lily Garden زي ما كانت (views/lily-garden-classic.html) — القالب العام بيتطوّر من غير ما يلمسها
  templateFile: 'lily-garden-classic.html',
  // صفحة الآية قبل "الموعد والمكان". القالب اتغيّر ومالقيناش المكان؟ الصفحة ترجع زي ما هي
  transform(html, { data } = {}) {
    if (html.split(VERSE_ANCHOR).length !== 2 || html.includes('id="pq-verse"')) return html;
    // الجملتين بكلام العميل نفسه (من النص الحر اللي كان ضافه، لو لسه موجود)
    const added = (((data || {}).customizations || {}).added) || [];
    const txt = (id, def) => { const a = added.find((x) => x && x.id === id); const t = a && typeof a.text === 'string' && a.text.trim() ? a.text.trim() : def;
      return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    const page = VERSE_HTML.replace('@BLESS@', () => txt('nmx3vj9520grq', 'بمباركة عائلتينا'))
      .replace('@HONOR@', () => txt('nmx3vpom7cuwm', 'يتشرفان بدعوتكم لحضور حفل زفاف أبنائهما الأعزاء'));
    return html.replace(VERSE_ANCHOR, () => page + VERSE_ANCHOR);
  },
  render({ editMode } = {}) {
    return { head: head(!!editMode), bodyEnd: bodyEnd() };
  },
};
