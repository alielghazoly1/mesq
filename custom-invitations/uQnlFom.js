// دعوة uQnlFom (Royal Maroon) — AlyElden & Omnya. بطلب المالك (2026-12-03): لما الضيف يفتح الدعوة تنزل لوحدها
// لآخرها (custom-invitations/_glide.js) — بتبدأ بعد ما الغلاف يقفل وأول صفحة تخلص حركتها. أي لمسة بتوقّفها
// وبترجع تكمّل بعد شوية. غير كده الدعوة زي ما صاحبها عاملها في المحرر بالظبط.
const { glideScript } = require('./_glide');

module.exports = {
  shortId: 'uQnlFom',

  render({ editMode } = {}) {
    if (editMode) return {};
    // Royal Maroon: زرار "فتح" بيدّي #mainContent كلاس show، والغلاف بيقفل في 0.7 ثانية وبعده حركة الصورة والأسامي (~1.5 ثانية)
    return { bodyEnd: glideScript({ playSel: '#mainContent', playClass: 'show', after: 3000, clickSel: '#openBtn', afterClick: 3000, speed: 90 }) };
  },
};
