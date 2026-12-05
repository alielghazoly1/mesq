// دعوة ملك ووسيم (زفاف — الأربع 23/12/2026 الساعة 6 مساءً، فيلا 82 · البنفسج 9 · التجمع الأول) —
// بطلب المالك (2026-12-05): نفس ثيم الصورة اللي بعتها بالظبط (كارت "شرفتونا / Thank You" وكارت
// M W)، بنفس الألوان، من غير العصفورة، وبانيميشن شيك. مكان دعوة Finca فاضية (Groom & Bride) — نفس
// اللينك واللوحة والإحصائيات.
//
// الرسمة مش موجودة على النت بنفس الشكل (اتدوّر على بنترست وغيره)، فاتاخدت من صورة المالك نفسها:
// اتكبّرت ×4، والإطار والورد والحروف كل واحد طبقة لوحده (شفافة) عشان تتحرك — العصفورة اتشالت
// والغصن اللي كانت واقفة عليه اتكمّل. الألوان زي الصورة (الأخضر #919f88 والنبيتي #72374d).
//
// الصفحة في qo0IyjY.html: كارت M W هو الغلاف — الضغطة بتفتح الكارت نفسه بجناحين ناحية الضيف (زي كارت
// حقيقي بيتفتح من النص)، والورد اللي جوه بيطلع ويفتّح، والدعوة بتبان جوه نفس الإطار. بعدها: النتيجة
// والعداد، المكان (نفس الكارت بلوحة خضرا) والخريطة، تأكيد الحضور، وكارت الشكر بتاع المالك (بالأسامي
// ملك ووسيم). ورق ورد وورد صغير بيقع، وورد طالع من على الجناب، وكل حتة بتدخل وتخرج مع السكرول.
// (2026-12-05، الجولة التانية بطلب المالك): الدعوة كلها إنجليزي ("شرفتونا" مكانها حروف M W بتاعته)،
// وبتنزل لوحدها بعد الفتح (_glide.js)، وأنيميشن أكتر، وفتحة جديدة بدل الضلفتين الصغيرين.
//
// الخريطة واللينك من بيانات الدعوة (oneOffFix qo0IyjY-malak-waseem)، والأغنية هي اللي متختارة في
// المحرر (تبويب الموسيقى) — ولو مفيش، أغنية القالب نفسها اللي كانت شغالة (من غير تغيير).
// تأكيد الحضور بيروح لـ /i/qo0IyjY/rsvp فبيظهر في لوحة العميل (وعدد الأفراد "Guests: N").
const fs = require('fs');
const path = require('path');
const { asset } = require('./_asset');
const fastMap = require('./_fastMap');
const { glideScript } = require('./_glide');
const { escapeHtml } = require('../utils/sanitize');

const SHORT = 'qo0IyjY';
const DIR = `/custom/${SHORT}/`;
// لينك الخريطة اللي المالك بعته (نقطة على الخريطة: 30.0456255, 31.4736266)
const OWNER_MAP = 'https://maps.app.goo.gl/GLPkSiLWWyNR5DRY8';
const FALLBACK_EMBED = 'https://www.google.com/maps?q=30.0456255,31.4736266&z=17&output=embed';
// أغنية القالب (Finca) — اللي كانت شغالة على الدعوة قبل كده
const TEMPLATE_SONG = '/templates/finca/song.mp3';

let PAGE = null;
function page() {
  const html = fs.readFileSync(path.join(__dirname, `${SHORT}.html`), 'utf8');
  return html
    .replace(/assets\/([a-z0-9-]+\.(?:webp|jpg|woff2))/g, (m, f) => asset(DIR + f))
    .split('__FASTMAP_CSS__').join(fastMap.CSS)
    .split('__FASTMAP_JS__').join(fastMap.SCRIPT);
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

/** الأغنية: اللي في المحرر لو اتختارت، وإلا أغنية القالب (زي ما كانت) */
function songOf(templateHtml, data) {
  const chosen = data && data.customizations && data.customizations.audioUrl;
  if (chosen && okUrl(chosen)) return chosen;
  const m = templateHtml.match(/<audio[^>]*\bid="invitation-audio"[^>]*\bsrc="([^"]+)"/i);
  const src = m ? m[1] : '';
  return okUrl(src) ? src : TEMPLATE_SONG;
}

module.exports = {
  shortId: SHORT,

  // زرار "Add to Calendar" بيفتح /i/qo0IyjY/calendar.ics — الميعاد والمكان من بيانات الدعوة
  calendar: { title: 'Malak & Waseem — Wedding', hours: 5 },

  share: {
    image: asset(`${DIR}share.jpg`),
    width: 1200,
    height: 630,
    overrideImage: true,
    title: 'Malak & Waseem — Wedding Invitation',
    description: 'Wednesday, 23 December 2026 · 6:00 PM · Villa 82, El Banafsg 9, New Cairo 1',
  },

  render() {
    return {};
  },

  transform(templateHtml, { editMode, data } = {}) {
    if (!PAGE) PAGE = page();
    let out = PAGE;
    const link = configValue(templateHtml, 'venueMapDirectLink');
    const embed = configValue(templateHtml, 'venueMapEmbedSrc');
    // الخريطة الافتراضية بتاعة القالب (Venue, City) مش مكان الفرح — نرجع للينك المالك
    const mapLink = okUrl(link) && !/query=Venue/.test(link) ? link : OWNER_MAP;
    const mapEmbed = okUrl(embed) && !/q=Venue/.test(embed) ? embed : FALLBACK_EMBED;
    const pic = fastMap.picture({
      src: asset(`${DIR}map.webp`),
      href: escapeHtml(mapLink),
      label: 'Open the location in Google Maps',
      alt: 'Map — Villa 82, El Banafsg 9, New Cairo 1',
    });
    out = out.split('__MAP_PIC__').join(pic)
      .split('__MAP_LINK__').join(escapeHtml(mapLink))
      .split('__MAP_EMBED_JS__').join(JSON.stringify(mapEmbed).replace(/</g, '\\u003c'))
      .split('__SONG__').join(escapeHtml(songOf(templateHtml, data)));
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
      out = out.replace(/<body[^>]*>/i, (m) => `${m}<div style="position:fixed;top:0;left:0;right:0;z-index:100;padding:10px 14px;background:#72374d;color:#fff;font:600 14px/1.5 Tajawal,Arial,sans-serif;text-align:center;direction:rtl">الدعوة دي معمولة مخصوص — لأي تعديل كلّمنا وهنعدّله لك</div>`);
    }
    return out;
  },
};
