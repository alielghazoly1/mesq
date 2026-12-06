// دعوة ملك ووسيم — خطوبة (الأربع 23/12/2026 الساعة 6 مساءً، فيلا 82 · البنفسج 9 · التجمع الأول).
// مكان دعوة Finca فاضية (Groom & Bride) — نفس اللينك واللوحة والإحصائيات.
//
// الجولة الخامسة (2026-12-06، بطلب المالك — "عايزين نغير الثيم خالص"): 3 صور بعتها:
// - الغلاف: الظرف الأخضر بالورق الدهبي (envelope.webp) والختم الدهبي M W (seal.webp) في النص. الضغطة على الختم:
//   الختم بيعمل زوم بسيط (1.13) وشرارة دهب، والظرف بيختفي في نور دهبي (بيكبر ويتغبّش ويبهت) والمشهد بيبان.
// - جوه: صورة واحدة ثابتة بس (scene.webp — الورد البنفسجي والشموع)، والصفحة نفسها مفيهاش سكرول. الكلام كله
//   بنفسجي في "شباك" في الحتة الفاضية من الحيطة (فوق الورد)، وهو اللي بيتعمل جواه سكرول لوحده (بيقف لو الضيف
//   لمس، ويكمّل بعد 3.5 ثانية، ومابيتحركش وهو بيكتب). نور هادي ورا الكلام عشان يتقري على الأخضر، ولهب الشموع
//   بيرعش، وذرات دهب خفيفة في النور.
// - الجولة السابعة (نفس الليلة): أول شاشة = الصورة والأسامي بتتكتب، وتحتها صفحة طويلة بخلفية بيضا: كروت بقوس وإطار
//   دهبي (الميعاد + العداد، المكان + الأزرار، تأكيد الحضور، الشكر) والكلام بيتكتب أول ما الكارت يبان، والصفحة بتنزل
//   لوحدها (_glide.js)، وفي الآخر شموع وورد من تحت الصورة. الخط Pinyon Script (أنعم) + Cormorant.
// - الجولة السادسة (نفس اليوم): الكلام بقى أجزاء — كل جزء لوحده بيتكتب (الحروف بتطلع ورا بعض، والخط اليدوي
//   بيتكتب بقلم)، وبعدين بيختفي لفوق والجزء اللي تحته بيظهر. لوحدها، أو بالسكرول/السحب لفوق (جزء جزء).
//   ورق ورد وورد صغير جدًا بيقع في الصورة (من غير ورد زيادة على الجناب، ومن غير نقط). خط Great Vibes أوضح وأكبر.
// - الترتيب: Together with their families → Waseem & Malak (العريس الأول، طلب العرسان) → الخطوبة → Save the date (الأربع 23 ديسمبر 2026،
//   6 مساءً) + العداد → المكان + زرار الخريطة والتقويم → تأكيد الحضور → الشكر + الختم.
// (اللي فات: الجولات 1–4 كانت كارت الورد M W بتاع المالك؛ الأغنية — لحد الثانية 33 — والخريطة كزرار زي ما هم.)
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
  calendar: { title: 'Waseem & Malak — Engagement', hours: 5 },

  share: {
    image: asset(`${DIR}share-seal.jpg`),
    width: 1200,
    height: 630,
    overrideImage: true,
    title: 'Waseem & Malak — Engagement Invitation',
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
    // بتنزل لوحدها بالراحة بعد ما الأسامي تتكتب (أي لمسة بتوقفها وبترجع تكمّل لوحدها؛ مابتتحركش وهو بيكتب)
    if (!editMode) {
      const glide = glideScript({ playSel: 'body', playClass: 'ready', after: 1800, speed: 60 });
      out = out.replace(/<\/body>/i, () => `${glide}
</body>`);
    }
    if (editMode) {
      // المحرر: الدعوة مفتوحة على طول (من غير الغلاف)
      out = out.replace('<html lang="en" dir="ltr" class="lock">', '<html lang="en" dir="ltr" class="edit">');
      out = out.replace(/<body[^>]*>/i, (m) => `${m}<div style="position:fixed;top:0;left:0;right:0;z-index:100;padding:10px 14px;background:#123630;color:#f2e0ea;font:600 14px/1.5 Tajawal,Arial,sans-serif;text-align:center;direction:rtl">الدعوة دي معمولة مخصوص — لأي تعديل كلّمنا وهنعدّله لك</div>`);
    }
    return out;
  },
};
