// دعوة 7jtry4o (قالب Royal Maroon) — د/ كريم ود/ شذى. بطلب المالك (2026-11-28):
//  • مربع الميعاد في قسم الاستقبال كان "6 | January 2027" (لغة الدعوة متسجّلة إنجليزي فالقالب بيكتب اسم الشهر
//    بالإنجليزي) — بقى بالعربي: "6 يناير 2027"، والرقم على اليمين عشان يتقري زي ما بيتقال. الشهر من ميعاد الدعوة نفسه.
//  • جملة "نعتذر عن استقبال الأطفال، ونقدّر تفهّمكم." (نص مضاف من المحرر بيتحط بمكان ثابت فوق الصفحة، فكان بيدخل في
//    زرار الخريطة) بقت جوه قسم المكان تحت "Open in Google Maps" على طول — بتمشي مع الخريطة والخط على أي موبايل.
//    الكلام والمقاس واللون بيتقروا من النص المضاف نفسه، فلو المالك عدّله من المحرر بيتعدّل هنا كمان.
//    في المحرر النص المضاف زي ما هو (يتسحب ويتعدّل عادي).
//  • نتيجة الشهر للضيوف معلّمة دايمًا على يوم الفرح (6) — العلامة المحفوظة من المحرر بتتجاهل (transform تحت).
// البيانات: oneOffFix 7jtry4o-date-full-names (علامة النتيجة على 6 + الاسمين بالكامل تحت "بداية أجمل حكاية").
const SHORT = '7jtry4o';
const NOTE_ID = 'add_nmx0vv5hp3nzl';

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function head(editMode) {
  return `<style id="k7-css">
/* مربع الميعاد: الرقم على اليمين (6 | يناير 2027) */
.date-row.k7-ar{direction:ltr}
/* جملة الأطفال تحت زرار الخريطة */
.k7-note{margin:20px auto 0;max-width:min(340px,calc(100vw - 20px));text-align:center;line-height:1.5;white-space:pre-wrap;
  font-family:var(--serif-ar),'Aref Ruqaa',serif;opacity:0;transform:translateY(10px);transition:opacity .9s ease,transform .9s ease}
.k7-note.on{opacity:1;transform:none}
${editMode ? '' : `[data-elem-id="${NOTE_ID}"]{display:none!important}`}
</style>`;
}

function bodyEnd() {
  const cfg = JSON.stringify({ months: MONTHS_AR, note: NOTE_ID }).replace(/</g, '\\u003c');
  return `<script>(function(){
var K=${cfg};var C=window.__INVITATION_CONFIG__||{};var cd=C.countdown||{};var EDIT=!!C.autoOpen;
function month(){var mi=cd.monthIndex;if(typeof mi!=='number'||!K.months[mi])return;
 document.querySelectorAll('.date-row').forEach(function(row){var st=row.querySelector('.my-stack');if(!st)return;var s=st.querySelectorAll('span');
  if(s[0]&&s[0].textContent!==K.months[mi])s[0].textContent=K.months[mi];if(!row.classList.contains('k7-ar'))row.classList.add('k7-ar')})}
function note(){if(EDIT)return;var link=document.querySelector('.venue-map-link');var src=document.querySelector('[data-elem-id="'+K.note+'"]');
 var txt=src?(src.textContent||'').trim():'';var n=document.getElementById('k7Note');
 if(!link||!txt){if(n&&!txt&&src)n.parentNode.removeChild(n);return}
 if(!n){n=document.createElement('p');n.id='k7Note';n.className='k7-note';n.dir='rtl';link.parentNode.insertBefore(n,link.nextSibling);
  if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){n.classList.add('on');io.disconnect()}})},{threshold:.15});io.observe(n)}else n.classList.add('on')}
 if(n.textContent!==txt)n.textContent=txt;
 var inner=src.firstElementChild||src;var fs=inner.style.getPropertyValue('font-size'),co=inner.style.getPropertyValue('color');
 if(fs&&n.style.fontSize!==fs)n.style.fontSize=fs;if(co&&n.style.color!==co)n.style.color=co}
function run(){try{month();note()}catch(e){}}
run();document.addEventListener('DOMContentLoaded',run);window.addEventListener('load',function(){run();setTimeout(run,800)});
var k=0;var t=setInterval(function(){run();if(++k>=20)clearInterval(t)},500);
})();</script>`;
}

module.exports = {
  shortId: SHORT,
  render({ editMode } = {}) {
    return { head: head(!!editMode), bodyEnd: bodyEnd() };
  },
  // نتيجة الشهر للضيوف معلّمة دايمًا على يوم الفرح نفسه (6 يناير — من ميعاد الدعوة، views/royal-maroon.html → CAL.day):
  // المالك (نفس اليوم، بعد ما اترفع التعديل) لقاها رجعت على 20 — المحرر كان مفتوح بنسخة قديمة وحفظ العلامة القديمة
  // (customizations.calDay) تاني. فبنتجاهل اليوم المحفوظ في صفحة الضيوف بس؛ في المحرر زي ما هو.
  transform(html, { editMode } = {}) {
    return editMode ? html : html.replace(/"calDay":\d+/, '"calDay":0');
  },
};
