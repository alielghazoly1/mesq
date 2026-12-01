// خريطة جوجل اللي بتظهر فورًا (2026-12-01 — المالك على 1TUI0KX: "الآي فريم بتاع جوجل ماب مش بيحمل في متصفحات، وبيحمل ببطء جدًا").
//
// السبب (متقاس): رابط الخريطة القديم (maps?…&output=embed) بيعمل تحويلة 301 عند جوجل قبل ما الخريطة تفتح، ومع التحويلة
// X-Frame-Options (وفي أوروبا ممكن صفحة موافقة) — متصفحات بتقف عندها والإطار بيفضل فاضي. وبعدها الخريطة نفسها جافاسكريبت
// تقيل: من ٤ لحد ١٩ ثانية على حسب النت.
//
// الحل:
//  1) صورة خريطة عندنا (نفس المقياس والمكان، مرسومة من بيانات OpenStreetMap) ظاهرة من أول لحظة، والضغط عليها بيفتح الاتجاهات.
//  2) الخريطة الحية بالرابط المباشر (من غير تحويلة) بتتحمّل بدري في الخلفية، وبتظهر فوق الصورة بعد ما تجهز.
//  3) متصفح قديم أو مانع جوجل → الصورة بتفضل مكانها (مفيش إطار فاضي ولا صفحة خطأ أبدًا).
// صاحب الدعوة غيّر المكان من المحرر؟ الصورة القديمة مابتظهرش، والخريطة الجديدة بتتحمّل لوحدها (picFor).

const CSS = `
.fm-tap{position:absolute;top:0;right:0;bottom:0;left:0;display:block;overflow:hidden;-webkit-tap-highlight-color:transparent}
.fm-tap img{position:absolute;left:50%;top:50%;width:400px;height:400px;max-width:none;transform:translate(-50%,-50%);display:block;pointer-events:none}
.fm-pic iframe{opacity:0;pointer-events:none;transition:opacity 1s ease}
.fm-pic.fm-live iframe{opacity:1;pointer-events:auto}
.fm-plain .fm-tap{display:none}`;

/** صورة الخريطة (بتتحط قبل الـ iframe جوه نفس الإطار — للضيوف بس، المحرر بيشوف الـ iframe لوحده) */
function picture({ src, href, label, alt }) {
  return `<a class="fm-tap" href="${href}" target="_blank" rel="noopener" aria-label="${label}"><img src="${src}" alt="${alt}" width="400" height="400" loading="lazy" decoding="async"></a>`;
}

// window.mqFastMap({ frame, box, src, edit, picFor, href })
//  picFor = جزء من رابط الخريطة اللي الصورة مرسومة ليه (لو مش موجود في الرابط الحالي الصورة مابتظهرش)
const SCRIPT = `window.mqFastMap=function(o){
 var f=o.frame,box=o.box,src=o.src||'',done=false;if(!f||!box||!src)return;
 function arg(k){var m=new RegExp('[?&]'+k+'=([^&]*)').exec(src);return m?m[1]:''}
 var url=src,cid=arg('cid'),q=arg('q'),z=arg('z'),hl=arg('hl')||'ar';
 // الرابط المباشر = نفس اللي جوجل بيحوّل عليه بالظبط
 if(/^https:\\/\\/www\\.google\\.com\\/maps\\?/.test(src)&&/[?&]output=embed/.test(src)){
  var tail=(z?'!6i'+z:'')+'!3m1!1s'+hl+'!5m1!1s'+hl,n=z?1:0;
  if(/^\\d+$/.test(cid))url='https://www.google.com/maps/embed?origin=mfe&pb=!1m'+(3+n)+'!3m2!1m1!4s'+cid+tail;
  else if(/^[\\x20-\\x7e]+$/.test(q)&&!/[!*]/.test(q)&&!/%[89A-F]/i.test(q))url='https://www.google.com/maps/embed?origin=mfe&pb=!1m'+(2+n)+'!2m1!1s'+q.replace(/\\+/g,'%20')+tail;
 }
 var tap=box.querySelector('.fm-tap'),pic=!o.edit&&!!tap&&!!o.picFor&&src.indexOf(o.picFor)>=0;
 if(tap&&o.href)tap.href=o.href;
 box.classList.add(pic?'fm-pic':'fm-plain');
 // خرائط جوجل مابتشتغلش على المتصفحات القديمة: الصورة أضمن
 var modern=!!(window.CSS&&CSS.supports&&CSS.supports('aspect-ratio','1/1'));
 // إشارة أكيدة إن الخريطة اتبنت: صفحة جوجل بتعمل إطار صغير جواها (length) — صفحة المنع/الخطأ مابتعملوش، فالصورة بتفضل
 function set(){if(done)return;done=true;if(pic&&!modern)return;f.src=url;if(!pic)return;
  var t0=Date.now(),iv=setInterval(function(){var n=0;try{n=f.contentWindow.length}catch(e){}var t=Date.now()-t0;
   if(n>0){clearInterval(iv);setTimeout(function(){box.classList.add('fm-live')},Math.min(7000,Math.max(3200,t*.7)))}
   else if(t>90000)clearInterval(iv)},300)}
 if(o.edit||!('IntersectionObserver' in window)){set();return}
 // بدري في الخلفية: بعد أول لمسة (فتح الدعوة) بـ ٤ ثواني، أو لما الضيف يقرّب
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){io.disconnect();set()}})},{rootMargin:'1400px 0px'});io.observe(f);
 var first=false;['pointerdown','touchstart','click'].forEach(function(ev){document.addEventListener(ev,function(){if(first)return;first=true;
  // صورة الخريطة بتتحمّل في الخلفية بعد الفتح — الضيف اللي بينزل بسرعة يلاقيها جاهزة
  var im=pic&&tap.querySelector('img');if(im)setTimeout(function(){im.loading='eager'},1500);
  ['https://www.google.com','https://maps.googleapis.com','https://maps.gstatic.com'].forEach(function(h){var l=document.createElement('link');l.rel='preconnect';l.href=h;document.head.appendChild(l)});
  setTimeout(set,4000)},{capture:true,passive:true})});
};`;

module.exports = { CSS, SCRIPT, picture };
