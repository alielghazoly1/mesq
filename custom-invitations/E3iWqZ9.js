const fs = require('fs');
const path = require('path');
const { asset } = require('./_asset');

const SHORT = 'E3iWqZ9';
const DIR = `/custom/${SHORT}/`;
const weddingMusic = asset(DIR + 'wedding-music.mp3');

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

const share = {
  image: asset(DIR + 'wedding-share.jpg'),
  width: 1200,
  height: 630,
  overrideImage: true,
  title: 'دعوة زفاف ندى ومحمود',
  description: 'السبت 26 ديسمبر 2026 · Dusit Thani LakeView Cairo',
};

/** نسخة /n (بطلب المالك 2026-12-01): نفس الدعوة من غير صور العرسان — الصورة المقصوصة في إطار الدانتيل والتلات صور اللي تحت */
function withoutPhotos(html) {
  return html
    .replace(/<svg class="photo-inlay"[\s\S]*?<\/svg>/, '')
    .replace(/[ 	]*<section class="memories"[\s\S]*?<\/section>\s*/, '');
}

module.exports = {
  shortId: SHORT,

  share,

  // لينك /i/E3iWqZ9/n — routes/invitations.js
  variants: {
    n: {
      share: { ...share, image: asset(DIR + 'wedding-share-n.jpg') },
      transform: (templateHtml, opts) => withoutPhotos(module.exports.transform(templateHtml, opts)),
    },
  },

  render() {
    return {};
  },

  transform(templateHtml, { editMode } = {}) {
    if (!PAGE) PAGE = page();
    let out = PAGE.split('__SONG__').join(weddingMusic);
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
