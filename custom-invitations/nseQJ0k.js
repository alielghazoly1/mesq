// دعوة nseQJ0k (قالب Ivory Swans) — محمد ويارا. بطلب المالك (2026-11-28):
//  • عربي (الافتراضي) وإنجليزي بزرار ع | EN فوق على اليمين — بيقلب الكلام في مكانه (الاختيار بيتفتكر، و?lang=en).
//  • الأسامي بالعربي بخط المالك (صور محمد / يارا بلون القالب)، وبالإنجليزي Mohamed & Yara.
//  • أول صورتين من التلات صور المتعلّقة = صور المالك (الرسم المائي)، والتالتة زي ما هي لحد ما يبعت صورتها.
//  • على الغلاف: فراشات صغيرة بترفرف وورق شجر بيتهز في مكانه (مقصوصين من صورة الظرف اللي المالك بعتها)؛
//    أول ما الضيف يدوس الختم الفراشات بتطير لفوق والورق بيتساقط على الدعوة ويفضل ينزل بالراحة شوية.
//  • الأرقام إنجليزي حتى في العربي. الأهل مستخبيين لحد ما المالك يبعت الأسامي (كانوا أسامي القالب).
// الصور في client/public/custom/nseQJ0k/. البيانات: oneOffFix nseQJ0k-mohamed-yara.
const { asset } = require('./_asset');

const SHORT = 'nseQJ0k';
const A = (f) => asset(`/custom/${SHORT}/${f}`);

const MONTHS = {
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const DAYS = {
  ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

const TEXTS = {
  ar: {
    title: 'محمد ويارا | دعوة زفاف',
    names: ['محمد', 'يارا'], amp: 'و',
    cdTitle: 'بدأ العدّ لليلتنا', cdLabels: ['يوم', 'ساعة', 'دقيقة', 'ثانية'],
    iv12: 'احفظ الموعد', iv14: 'هنا', iv15: 'تبدأ', iv16: 'الحكاية',
    iv17: 'حفل زفافنا', iv18: 'بداية أجمل<br>حكاية',
    iv19: 'وهذه ليلتنا التي تملؤها السعادة والدفء، نتمنى أن تزيّنها وجوهكم وتكتمل فرحتنا بحضوركم،',
    iv20: 'لنلتقي على الفرح، ونشهد بداية عمرٍ جديد، تحيطه المحبة وتباركه الدعوات. 🤍',
    iv28: 'مكان الحفل', iv41: 'الموقع على الخريطة', pm: 'مساءً', am: 'صباحًا',
    rEyebrow: 'تأكيد الحضور', rTitle: 'يسعدنا تأكيد حضوركم', rIntro: 'نرجو كتابة الاسم وتأكيد الحضور',
    rName: 'الاسم الكامل', rYes: 'سأحضر بكل سرور', rNo: 'أعتذر عن الحضور', rNote: 'رسالة للعروسين (اختياري)',
    rSubmit: 'تأكيد الحضور', rDoneTitle: 'تم تأكيد حضوركم', rDoneMsg: 'وصلنا ردّكم، شكراً لمشاركتنا فرحتنا 🤍',
  },
  en: {
    title: 'Mohamed & Yara | Wedding Invitation',
    names: ['Mohamed', 'Yara'], amp: '&',
    cdTitle: 'The celebration begins.', cdLabels: ['Days', 'Hours', 'Minutes', 'Seconds'],
    iv12: 'SAVE THE DATE', iv14: 'Here', iv15: 'Starts', iv16: 'Forever',
    iv17: 'OUR WEDDING', iv18: 'The beginning of<br>our story',
    iv19: 'This is our night, full of joy and warmth — we hope your faces will grace it and complete our happiness,',
    iv20: 'as we gather in joy and witness the start of a new life, surrounded by love and blessed by your prayers. 🤍',
    iv28: 'THE VENUE', iv41: 'View on map', pm: 'PM', am: 'AM',
    rEyebrow: 'RSVP', rTitle: 'Kindly confirm your attendance', rIntro: 'Please write your name and let us know if you can join us',
    rName: 'Full name', rYes: 'Joyfully accept', rNo: 'Regretfully decline', rNote: 'A message for the couple (optional)',
    rSubmit: 'Confirm attendance', rDoneTitle: 'Your attendance is confirmed', rDoneMsg: 'Thank you — we received your reply and can’t wait to celebrate with you 🤍',
  },
};

const SPRITES = {
  b: ['b-pink', 'b-green', 'b-orange', 'b-peach', 'b-mint'],
  l: ['l-brown', 'l-rust', 'l-amber', 'l-bronze', 'l-red'],
};

const HEAD = `<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap" rel="stylesheet">
<script>
(function(){var q=/[?&]lang=(ar|en)/.exec(location.search);var L=q?q[1]:'';try{if(!L)L=localStorage.getItem('ns-lang')||''}catch(e){}
if(L!=='en')L='ar';window.NS_LANG=L;document.documentElement.classList.add('ns-'+L);})();
</script>
<style id="ns-css">
/* ===== زرار اللغة ===== */
#nsLang{position:fixed;top:14px;right:14px;z-index:2147483100;display:flex;gap:3px;padding:3px;border-radius:999px;background:rgba(255,250,243,.88);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border:1px solid rgba(180,150,110,.35);box-shadow:0 6px 18px -8px rgba(74,54,36,.35);direction:ltr}
#nsLang button{border:0;background:transparent;cursor:pointer;padding:5px 12px;border-radius:999px;font:600 12.5px/1.2 'EB Garamond','Ovo',serif;letter-spacing:.06em;color:#8a6e4e}
#nsLang button.ar{font-family:'Amiri',serif;font-size:14px}
#nsLang button.on{background:#7c6248;color:#fff8ef;box-shadow:0 1px 3px rgba(0,0,0,.15)}
/* ===== الأسامي: عمود واحد في نص القوس ===== */
[data-elem-id="1779566247730000004"]{display:none!important}
[data-elem-id="1779566247730000001"],[data-elem-id="1779566247730000001"] .tn-atom{overflow:visible!important}
[data-elem-id="1779566247730000001"] .tn-atom.ns-names{display:flex!important;flex-direction:column;align-items:center;justify-content:flex-end;position:absolute;left:0;right:0;bottom:calc(100% - 106px);height:auto!important;line-height:1!important;white-space:nowrap}
.ns-names .ns-nm{display:block;line-height:1.08}
.ns-names img.ns-nm{width:auto;max-width:none;filter:drop-shadow(0 2px 6px rgba(122,92,56,.18))}
.ns-names img.m{height:92px}.ns-names img.y{height:104px}
.ns-names .ns-amp{display:block;width:100%;text-align:center;line-height:1;margin:.04em 0 .1em;font-size:.5em}
html.ns-ar .ns-names{font-family:'Amiri',serif!important;font-weight:700!important;font-size:60px!important}
html.ns-ar .ns-names .ns-amp{font-size:.6em;margin:0 0 .05em}
html.ns-en .ns-names{font-size:60px!important}
/* القوس في رسمة البجعتين مايل ناحية الشمال — في نص الشاشة تحت الأسامي */
[data-elem-id="1776948113983"]{translate:2.4% 0}
/* خط عربي واحد */
html.ns-ar body :is(p,span,div,h1,h2,h3,h4,label,button,a,input,textarea,li):not(svg *){font-family:'Amiri','Times New Roman',serif!important}
html.ns-ar #nsLang button:not(.ar){font-family:'EB Garamond','Ovo',serif!important}
html.ns-en #fb-section,html.ns-en #loc-section{direction:ltr}
/* الأهل: لحد ما المالك يبعت الأسامي */
#fb-section{display:none!important}
/* ===== الفراشات والورق على الغلاف ===== */
#nsFx{position:fixed;inset:0;z-index:99990;pointer-events:none;overflow:hidden}
#nsFx .ns-s{position:absolute;left:0;top:0;will-change:transform}
#nsFx .ns-s img{display:block;width:100%;height:auto;user-select:none;-webkit-user-drag:none}
#nsFx .ns-b .w{animation:nsFlap var(--f,.22s) ease-in-out infinite alternate;transform-origin:50% 50%}
@keyframes nsFlap{from{transform:scaleX(1)}to{transform:scaleX(.42)}}
#nsFx .ns-b{animation:nsHover var(--h,3.6s) ease-in-out infinite alternate}
@keyframes nsHover{from{translate:0 0}to{translate:var(--hx,10px) var(--hy,-8px)}}
#nsFx .ns-l{animation:nsSway var(--h,4.2s) ease-in-out infinite alternate}
@keyframes nsSway{from{rotate:calc(var(--r,0deg) - 10deg);translate:0 0}to{rotate:calc(var(--r,0deg) + 10deg);translate:var(--hx,6px) 4px}}
@media (prefers-reduced-motion:reduce){#nsFx{display:none}}
</style>`;

function bodyEnd() {
  const cfg = JSON.stringify({
    T: TEXTS, MON: MONTHS, DAY: DAYS,
    nm: { m: A('name-mohamed.webp'), y: A('name-yara.webp') },
    photos: [A('photo-1.webp'), A('photo-2.webp')],
    b: SPRITES.b.map((n) => A(n + '.webp')), l: SPRITES.l.map((n) => A(n + '.webp')),
  }).replace(/</g, '\\u003c');
  return `<script>(function(){
var K=${cfg};var C=window.WEDDING_CONFIG||{};var L=window.NS_LANG||'ar';var EDIT=!!C.autoOpen;
var $=function(s,r){return (r||document).querySelector(s)};var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var by=function(id){return document.querySelector('[data-elem-id="'+id+'"]')};
var atom=function(id){var e=by(id);return e?(e.querySelector('.tn-atom')||e):null};
var put=function(el,v,html){if(!el||v==null)return;if(html){if(el.innerHTML!==v)el.innerHTML=v}else if(el.textContent!==v)el.textContent=v};
var cd=C.countdown||{};var Y=cd.year,M=cd.monthIndex,D=cd.day,H=cd.hour,MI=cd.minute;var ok=typeof Y==='number';
var pad=function(n){return (n<10?'0':'')+n};

/* صور المالك مكان أول صورتين من التلات المتعلّقين */
['iv2','iv3'].forEach(function(id,i){var im=by(id);if(im&&im.tagName==='IMG'){im.setAttribute('data-original',K.photos[i]);im.src=K.photos[i];im.loading='eager'}});

function apply(){var T=K.T[L];document.title=T.title;
 var nm=atom('1779566247730000001');if(nm){nm.classList.add('ns-names');
  put(nm,L==='ar'?'<img class="ns-nm m" src="'+K.nm.m+'" alt="محمد"><span class="ns-amp">'+T.amp+'</span><img class="ns-nm y" src="'+K.nm.y+'" alt="يارا">'
   :'<span class="ns-nm">'+T.names[0]+'</span><span class="ns-amp">'+T.amp+'</span><span class="ns-nm">'+T.names[1]+'</span>',true)}
 if(ok){put(atom('1779566247730000003'),L==='ar'?pad(D)+' . '+pad(M+1)+' . '+Y:pad(D)+'.'+pad(M+1)+'.'+Y);
  var h12=(H%12)||12,ap=H<12?T.am:T.pm,wd=K.DAY[L][new Date(Y,M,D).getDay()];
  put(by('iv40'),L==='ar'?wd+' '+D+' '+K.MON.ar[M]+' '+Y+' — '+h12+':'+pad(MI)+' '+ap:wd+', '+D+' '+K.MON.en[M]+' '+Y+' — '+h12+':'+pad(MI)+'\\u00a0'+ap);
  put(document.getElementById('stdcal-month'),L==='ar'?K.MON.ar[M]+' '+Y:K.MON.en[M].toUpperCase()+' '+Y)}
 put(atom('1771277026942000001'),T.cdTitle);$$('#countdownContainer .label').forEach(function(e,i){put(e,T.cdLabels[i])});
 ['iv12','iv14','iv15','iv16','iv17','iv19','iv20','iv28','iv41'].forEach(function(k){put(by(k),T[k])});put(by('iv18'),T.iv18,true);
 put(document.getElementById('mrsvp-eyebrow'),T.rEyebrow);put(document.getElementById('mrsvp-title'),T.rTitle);put(document.getElementById('mrsvp-intro'),T.rIntro);
 var n=document.getElementById('mrsvp-name');if(n)n.placeholder=T.rName;var no=document.getElementById('mrsvp-note');if(no)no.placeholder=T.rNote;
 var y=document.getElementById('mrsvp-yes-lbl'),x=document.getElementById('mrsvp-no-lbl');if(y&&y.lastChild)y.lastChild.textContent=' '+T.rYes;if(x&&x.lastChild)x.lastChild.textContent=' '+T.rNo;
 put(document.getElementById('mrsvp-submit'),T.rSubmit);put(document.getElementById('mrsvp-done-title'),T.rDoneTitle);put(document.getElementById('mrsvp-done-msg'),T.rDoneMsg);
 document.documentElement.classList.toggle('ns-ar',L==='ar');document.documentElement.classList.toggle('ns-en',L==='en');
 $$('#nsLang button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-l')===L)})}
apply();document.addEventListener('DOMContentLoaded',apply);window.addEventListener('load',function(){apply();setTimeout(apply,600);setTimeout(apply,2500)});
['iv40'].forEach(function(id){var e=by(id);if(e)new MutationObserver(function(){apply()}).observe(e,{childList:true,characterData:true,subtree:true})});
(function(){var e=document.getElementById('stdcal-month');if(e)new MutationObserver(function(){apply()}).observe(e,{childList:true,characterData:true,subtree:true})})();

if(EDIT)return;
/* زرار اللغة */
var bar=document.createElement('div');bar.id='nsLang';bar.setAttribute('role','group');bar.setAttribute('aria-label','Language');
[['ar','ع'],['en','EN']].forEach(function(o){var b=document.createElement('button');b.type='button';b.className=o[0]+(o[0]===L?' on':'');b.setAttribute('data-l',o[0]);b.textContent=o[1];
 b.addEventListener('click',function(e){e.stopPropagation();if(L===o[0])return;L=o[0];try{localStorage.setItem('ns-lang',L)}catch(err){}apply()});bar.appendChild(b)});
document.body.appendChild(bar);
var place=function(){var vv=window.visualViewport;if(!vv)return;bar.style.right='auto';bar.style.left=Math.round(vv.offsetLeft+vv.width-bar.offsetWidth-14)+'px';bar.style.top=Math.round(vv.offsetTop+14)+'px'};
place();window.addEventListener('load',place);if(window.visualViewport){visualViewport.addEventListener('resize',place);visualViewport.addEventListener('scroll',place)}

/* ===== الفراشات والورق على الغلاف — ولما الختم يتداس بيطيروا ويتساقطوا ===== */
var fx=document.createElement('div');fx.id='nsFx';fx.setAttribute('aria-hidden','true');document.body.appendChild(fx);
var vw=function(){return (window.visualViewport&&visualViewport.width)||innerWidth},vh=function(){return (window.visualViewport&&visualViewport.height)||innerHeight};
var mk=function(src,cls,w){var d=document.createElement('div');d.className='ns-s '+cls;d.style.width=w+'px';var im=document.createElement('img');im.src=src;im.alt='';im.draggable=false;
 if(cls==='ns-b'){im.className='w'}d.appendChild(im);fx.appendChild(d);return d};
// [x%, y%, عرض px, دوران]
var BS=[[24,11,40,-12],[39,16,30,8],[18,21,34,-20],[73,5,36,14],[66,20,30,-6]];
var LS=[[17,47,36,-30],[86,40,32,24],[71,66,34,-10],[33,77,38,18],[60,93,32,-24]];
var flies=BS.map(function(p,i){var d=mk(K.b[i%K.b.length],'ns-b',p[2]);d.style.left=p[0]+'%';d.style.top=p[1]+'%';d.style.rotate=p[3]+'deg';
 d.style.setProperty('--f',(0.18+i*0.03).toFixed(2)+'s');d.style.setProperty('--h',(3+i*0.5)+'s');d.style.setProperty('--hx',(i%2?-12:12)+'px');d.style.setProperty('--hy',(-6-i*2)+'px');return d});
var leaves=LS.map(function(p,i){var d=mk(K.l[i%K.l.length],'ns-l',p[2]);d.style.left=p[0]+'%';d.style.top=p[1]+'%';d.style.setProperty('--r',p[3]+'deg');d.style.setProperty('--h',(3.6+i*0.4)+'s');return d});
var opened=false;
function fall(d,delay,dur){var r=d.getBoundingClientRect();var dx=(Math.random()*2-1)*90,rot=(Math.random()<.5?-1:1)*(220+Math.random()*320);
 d.style.animation='none';d.style.left=r.left+'px';d.style.top=r.top+'px';d.style.rotate='0deg';
 var a=d.animate([{transform:'translate(0,0) rotate(0deg)',opacity:1},{transform:'translate('+(dx*.45)+'px,'+((vh()-r.top)*.45)+'px) rotate('+(rot*.45)+'deg)',opacity:1,offset:.45},
  {transform:'translate('+dx+'px,'+(vh()-r.top+60)+'px) rotate('+rot+'deg)',opacity:.9}],{duration:dur,delay:delay,easing:'cubic-bezier(.35,.1,.55,1)',fill:'forwards'});
 a.onfinish=function(){d.remove()}}
function flyAway(d,i){var r=d.getBoundingClientRect();var dx=(i%2?-1:1)*(80+Math.random()*120);
 var a=d.animate([{transform:'translate(0,0)',opacity:1},{transform:'translate('+dx+'px,'+(-r.top-80)+'px)',opacity:0}],{duration:2600+i*300,delay:i*120,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
 a.onfinish=function(){d.remove()}}
function rain(n,every){var k=0;var t=setInterval(function(){if(k++>=n){clearInterval(t);return}
 var w=26+Math.random()*16;var d=mk(K.l[Math.floor(Math.random()*K.l.length)],'ns-l',w);d.style.animation='none';d.style.left=(5+Math.random()*90)+'%';d.style.top=(-60)+'px';
 var dx=(Math.random()*2-1)*110,rot=(Math.random()<.5?-1:1)*(240+Math.random()*360),dur=6500+Math.random()*3500;
 var a=d.animate([{transform:'translate(0,0) rotate(0deg)'},{transform:'translate('+(dx*.5)+'px,'+(vh()*.5)+'px) rotate('+(rot*.5)+'deg)',offset:.5},{transform:'translate('+dx+'px,'+(vh()+120)+'px) rotate('+rot+'deg)'}],
  {duration:dur,easing:'linear',fill:'forwards'});a.onfinish=function(){d.remove()}},every)}
function open(){if(opened)return;opened=true;
 flies.forEach(flyAway);leaves.forEach(function(d,i){fall(d,i*160,4200+i*500)});
 // الورق بيفضل ينزل بالراحة شوية بعد الفتح
 rain(16,850);setTimeout(function(){if(fx.parentNode&&!fx.children.length)fx.remove()},26000)}
document.addEventListener('click',function(e){if(e.target&&e.target.closest&&e.target.closest('.popup-enter'))open()},true);
})();</script>`;
}

module.exports = {
  shortId: SHORT,
  share: {
    title: 'دعوة زفاف محمد ويارا 🤍',
    description: 'يسعدنا حضوركم ومشاركتنا فرحتنا',
  },
  render({ editMode } = {}) {
    return { head: HEAD, bodyEnd: bodyEnd() };
  },
};
