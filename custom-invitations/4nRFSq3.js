// دعوة 4nRFSq3 (Ivory Swans) — بطلب المالك (2026-12-06):
//  الصور التلاتة اللي فوق = الرسومات اللي بعتها (مقصوصة نضيفة 3:4 من غير شريط الموبايل):
//  اللي في النص (iv3) = العروسين من ضهرهم، والطرفين = الرقصة (iv2) والحضن (iv4).
// ليه هنا مش في customizations.images: الصفحة بتقبل لينكات Cloudinary بس هناك (isAllowedMediaUrl)،
// فاللينكات المحلية بتترمي وقت الرسم. لو العميل رفع صورة من المحرر بعد كده، صورته هي اللي تظهر.
// الخريطة والإطار التالت اللي رجع = oneOffFix 4nRFSq3-photos-map.
const { asset } = require('./_asset');

const SHORT = '4nRFSq3';
const DIR = `/custom/${SHORT}/`;
const PHOTOS = { iv2: 'dance', iv3: 'walk', iv4: 'embrace' };

module.exports = {
  shortId: SHORT,

  render() {
    return {};
  },

  transform(html) {
    let out = html;
    Object.keys(PHOTOS).forEach((id) => {
      const src = asset(`${DIR}${PHOTOS[id]}.webp`);
      out = out.replace(
        new RegExp(`<img src="[^"]*"([^>]*data-elem-id="${id}")`),
        `<img src="${src}"$1`
      );
    });
    return out;
  },
};
