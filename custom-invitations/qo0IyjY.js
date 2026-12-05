// دعوة ملك ووسيم — خطوبة (الأربع 23/12/2026 الساعة 6 مساءً، فيلا 82 · البنفسج 9 · التجمع الأول).
// مكان دعوة Finca فاضية (Groom & Bride) — نفس اللينك واللوحة والإحصائيات.
//
// الجولة الرابعة (2026-12-06، بطلب المالك): الشكل كله اتغيّر لصورة بعتها (كارت محفور بحواف مقصوصة على قماش
// ستان): "بس الالوان موڤ و مينت جرين غامق" — "عايزها نفس اللي انا بعتها لك في الصورة، اسحبها منها" — وهي
// خطوبة، والدعوة كلها إنجليزي.
// - القماش والكارت متاخدين من صورة المالك نفسها (مش مرسومين): زراير بنترست والكلام الروسي اتشالوا (LaMa)،
//   القماش اتكمّل فوق وتحت عشان يملا شاشة الموبايل، اتكبّرت ×4، واتلوّنت مينت جرين غامق (نفس الإضاءة والحفر).
//   satin.webp = القماش بالكارت اللي فيه، card.webp = الكارت لوحده بقصّته (فوقه بالظبط — أوضح، وهو الضلف).
// - الكتابة موڤ بخط Cormorant Garamond (زي حروف الصورة)، والفاصل اللي في النص نفس الفاصل اللي في الصورة.
// - الغلاف: نفس الكارت مقفول بضلفتين عليهم حروف M W بتاعة المالك (بالموڤ)؛ الضغطة بتفتحهم ناحية الضيف والكلام
//   بيبان سطر سطر، وبعدين الدعوة بتنزل لوحدها (_glide.js). الكروت التانية: الميعاد + العداد، المكان + زرار
//   الخريطة والتقويم، تأكيد الحضور، والشكر — كل كارت على نفس القماش وبيدخل مع السكرول.
// (اللي فات: الجولة 1–3 كانت كارت الورد M W بتاع المالك؛ الأغنية والخريطة كزرار من الجولة التالتة لسه زي ما هم.)
//
// لينك الخريطة من بيانات الدعوة (oneOffFix qo0IyjY-malak-waseem). الأغنية: لو العميل اختار أغنية من
// المحرر بعد كده بتاعته اللي تشتغل (زي باقي الدعوات)، وإلا أغنية المالك (song.mp3).
// تأكيد الحضور بيروح لـ /i/qo0IyjY/rsvp فبيظهر في لوحة العميل (وعدد الأفراد "Guests: N").
const fs = require('fs');
const path = require('path');
const { asset } = require('./_asset');
const { glideScript } = require('./_glide');
const { escapeHtml } = require('../utils/sanitize');

const SHORT = 'qo0IyjY';
const DIR = `/custom/${SHORT}/`;
// لينك الخريطة اللي المالك بعته (نقطة على الخريطة: 30.0456255, 31.4736266)
const OWNER_MAP = 'https://maps.app.goo.gl/GLPkSiLWWyNR5DRY8';
// أغنية القالب (Finca) — كانت شغالة على الدعوة قبل أغنية المالك؛ لو هي اللي في بيانات العميل يبقى مفيش اختيار منه
const TEMPLATE_SONG = '/templates/finca/song.mp3';

let PAGE = null;
function page() {
  const html = fs.readFileSync(path.join(__dirname, `${SHORT}.html`), 'utf8');
  return html
    .replace(/assets\/([a-z0-9-]+\.(?:webp|jpg|woff2))/g, (m, f) => asset(DIR + f));
}

/** كارت المشاركة والعنوان من صفحة القالب (بيانات الدعوة نفسها) */
function shareTags(templateHtml) {
  const head = templateHtml.slice(0, Math.max(0, templateHtml.search(/<\/head>/i)));
  const tags = head.match(/<meta\s+(?:property="og:[^"]+"|name="twitter:[^"]+"|name="description")[^>]*>|<link\s+rel="canonical"[^>]*>|<link\s+rel="(?:icon|apple-touch-icon|shortcut icon)"[^>]*>|<title>[^<]*<\/title>/gi);
  return tags ? tags.join('\n') : '';
}

/** قيمة نصية من JSON الإعدادات اللي جوه صفحة القالب ("key":"...") */
function configValue(html, key) {
  const m = html.match(new RegExp(`"${key}":("(?:[^"\\\\]|\\\\.)*")`));
  if (!m) return '';
  try { return JSON.parse(m[1]) || ''; } catch (e) { return ''; }
}

const okUrl = (u) => /^https:\/\//.test(u) || /^\/[a-z]/.test(u);

/** الأغنية: أغنية المالك — إلا لو العميل اختار أغنية تانية من المحرر (بتاعته هي اللي تشتغل) */
function songOf(data) {
  const chosen = data && data.customizations && data.customizations.audioUrl;
  if (chosen && okUrl(chosen) && chosen !== TEMPLATE_SONG) return chosen;
  return asset(`${DIR}song.mp3`);
}

module.exports = {
  shortId: SHORT,

  // زرار "Add to Calendar" بيفتح /i/qo0IyjY/calendar.ics — الميعاد والمكان من بيانات الدعوة
  calendar: { title: 'Malak & Waseem — Engagement', hours: 5 },

  share: {
    image: asset(`${DIR}share.jpg`),
    width: 1200,
    height: 630,
    overrideImage: true,
    title: 'Malak & Waseem — Engagement Invitation',
    description: 'Wednesday, 23 December 2026 · 6:00 PM · Villa 82, El Banafsg 9, New Cairo 1',
  },

  render() {
    return {};
  },

  transform(templateHtml, { editMode, data } = {}) {
    if (!PAGE) PAGE = page();
    let out = PAGE;
    const link = configValue(templateHtml, 'venueMapDirectLink');
    // الخريطة الافتراضية بتاعة القالب (Venue, City) مش مكان الفرح — نرجع للينك المالك
    const mapLink = okUrl(link) && !/query=Venue/.test(link) ? link : OWNER_MAP;
    out = out.split('__MAP_LINK__').join(escapeHtml(mapLink))
      .split('__SONG__').join(escapeHtml(songOf(data)));
    const tags = shareTags(templateHtml);
    if (tags) {
      out = out.replace(/<title>[^<]*<\/title>\s*/i, '').replace(/<meta name="description"[^>]*>\s*/i, '');
      out = out.replace(/<head>/i, (m) => `${m}\n${tags}`);
    }
    out = out.replace(/<head>/i, (m) => `${m}\n<script>window.MQ_ID = '${SHORT}';</script>`);
    // بتنزل لوحدها بعد ما الدعوة تتفتح وكلام أول كارت يخلص (أي لمسة بتوقفها، وبترجع تكمّل لوحدها)
    if (!editMode) {
      const glide = glideScript({ playSel: 'body', playClass: 'opened', after: 2600, speed: 90 });
      out = out.replace(/<\/body>/i, () => `${glide}\n</body>`);
    }
    if (editMode) {
      // المحرر: الدعوة مفتوحة على طول (من غير الغلاف)
      out = out.replace('<html lang="en" dir="ltr" class="lock">', '<html lang="en" dir="ltr" class="edit">');
      out = out.replace(/<body[^>]*>/i, (m) => `${m}<div style="position:fixed;top:0;left:0;right:0;z-index:100;padding:10px 14px;background:#123630;color:#f2e0ea;font:600 14px/1.5 Tajawal,Arial,sans-serif;text-align:center;direction:rtl">الدعوة دي معمولة مخصوص — لأي تعديل كلّمنا وهنعدّله لك</div>`);
    }
    return out;
  },
};
