const fs = require('fs');
const path = require('path');
const { asset } = require('./_asset');

const SHORT = 'E3iWqZ9';
const DIR = `/custom/${SHORT}/`;
const DEFAULT_SONG = '/templates/pearl-peony/song.mp3';
/** أغنية الدعوة زي ما هي (أغنية القالب، أو اللي العميل اختارها من المحرر) */
function songOf(templateHtml) {
  // أغنية اختارها العميل من المحرر (طبقة التخصيصات) بتغلب أغنية القالب
  const custom = /"audioUrl":"(https:\/\/res\.cloudinary\.com\/[^"\\]+)"/.exec(templateHtml || '');
  if (custom) return custom[1];
  const m = /id="invitation-audio"[^>]*\ssrc="([^"]+)"/.exec(templateHtml || '');
  const src = m ? m[1].replace(/&amp;/g, '&') : '';
  return /^\/templates\/[a-z0-9-]+\/[a-z0-9_-]+\.mp3$/.test(src) ? src : DEFAULT_SONG;
}

let PAGE = null;
function page() {
  return fs.readFileSync(path.join(__dirname, SHORT + '.html'), 'utf8')
    .replace(/assets\/([a-z-]+\.(?:jpg|png))/g, (_, file) => asset(DIR + file));
}

/** كارت المشاركة والعنوان من صفحة القالب (اتبنوا من بيانات الدعوة + share تحت) */
function shareTags(templateHtml) {
  const head = templateHtml.slice(0, Math.max(0, templateHtml.search(/<\/head>/i)));
  const tags = head.match(/<meta\s+(?:property="og:[^"]+"|name="twitter:[^"]+"|name="description")[^>]*>|<link\s+rel="canonical"[^>]*>|<link\s+rel="(?:icon|apple-touch-icon|shortcut icon)"[^>]*>|<title>[^<]*<\/title>/gi);
  return tags ? tags.join('\n') : '';
}

module.exports = {
  shortId: SHORT,

  // كارت لينك المشاركة: الظرف بالختم والخيط (من غير كلام على الصورة)
  share: {
    image: asset(DIR + 'envelope.jpg'),
    width: 1062,
    height: 1600,
    overrideImage: true,
    title: 'ندى & محمود — دعوة زفاف 🤍',
    description: 'السبت 26 ديسمبر 2026 · Dusit Thani LakeView Cairo',
  },

  render() {
    return {};
  },

  transform(templateHtml, { editMode } = {}) {
    if (!PAGE) PAGE = page();
    let out = PAGE.split('__SONG__').join(songOf(templateHtml));
    const tags = shareTags(templateHtml);
    if (tags) {
      out = out.replace(/<title>[^<]*<\/title>\s*/i, '');
      out = out.replace(/<head>/i, (m) => `${m}\n${tags}`);
    }
    out = out.replace(/<head>/i, (m) => `${m}\n<script>window.MQ_ID = '${SHORT}';${editMode ? 'window.MQ_EDIT = true;' : ''}</script>`);
    if (editMode) {
      out = out.replace(/<body[^>]*>/i, (m) => `${m}<div class="edit-bar">الدعوة دي معمولة مخصوص — لأي تعديل كلّمنا وهنعدّله لك</div>`);
    }
    return out;
  },
};
