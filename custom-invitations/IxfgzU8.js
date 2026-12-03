// دعوة IxfgzU8 (Lace) — عقد قران داود وسارة، السبت ٢/١/٢٠٢٧ الساعة ١٤:٠٠، المركز الإسلامي في فيينا. بطلب المالك (2026-12-01):
//  • بالعربي والإنجليزي: الافتراضي عربي وزرار فوق على اليمين بيقلب للإنجليزي، ولينك آخره /EN بيفتح إنجليزي (وكارت اللينك بلغته).
//  • حرفين د س (رسم المالك — الرسمة الجديدة من 2026-12-03): بالعربي فوق الاسمين، وبالإنجليزي صغيرين بين Dawud و Sarah
//    مكان الـ "&" (والاسمين بخط Instrument Serif الواضح). قسم الوزتين اتشال ومكانه البسملة وآية الروم ٢١.
//  • صورتهم جوه إطار الدانتيل بتاع القالب. المكان: العنوان واسم المكان والخريطة على طول. تأكيد الحضور: الاسم + هل ستحضر + رسالة.
//  • برنامج اليوم/الزي/المواصلات/الإقامة/الهدية اتشالوا خالص.
//  • أغنية لكل لغة (song-ar / song-en) بتتبدّل مع زرار اللغة.
// الصفحة كلها في views/lace-ixfgzu8.html (نسخة خاصة متجمّدة من قالب Lace). البيانات في utils/oneOffFixes.js (IxfgzU8-dawood-sara).
const { asset } = require('./_asset');
const fastMap = require('./_fastMap');

const SHORT = 'IxfgzU8';
const A = (f) => asset(`/custom/${SHORT}/${f}`);
const MAP_LINK = 'https://maps.app.goo.gl/ZMYy2pPMt453LVVV9';
const CARD = { width: 1200, height: 630, overrideImage: true };
const SHARE = {
  ar: { ...CARD, image: A('share.jpg'), title: 'دعوة عقد قران داود وسارة 🤍', description: 'السبت 2 يناير 2027 · الساعة 14:00 · المركز الإسلامي في فيينا' },
  en: { ...CARD, image: A('share-en.jpg'), title: 'The Nikkah of Dawud & Sarah 🤍', description: 'Saturday, 2 January 2027 · 14:00 · Islamic Centre of Vienna' },
};

module.exports = {
  shortId: SHORT,
  templateFile: 'lace-ixfgzu8.html',
  // لينك /ar و /en (routes/invitations.js بيحوّلهم لـ ?lang=) — من غير لغة: عربي (لغة البيانات)
  langs: ['ar', 'en'],
  share: SHARE.ar,
  shareByLang: SHARE,

  render() {
    return { head: `<style>${fastMap.CSS}</style><script>${fastMap.SCRIPT}</script>` };
  },

  transform(html, { editMode, data } = {}) {
    // الأسامي باللغتين من بيانات الدعوة (الصفحة بتعرضهم الاتنين مهما كانت لغة اللينك)
    const d = data || {};
    const names = JSON.stringify({ groom: d.groomName || '', groomAr: d.groomNameAr || '', bride: d.brideName || '', brideAr: d.brideNameAr || '' }).replace(/</g, '\\u003c');
    let out = html.replace('/*IX-DATA*/', () => `window.IXD=${names};`);
    // صورة الخريطة الفورية للضيوف (المحرر بيشوف الخريطة الحية لوحدها)
    const pic = editMode ? '' : fastMap.picture({ src: A('map.webp'), href: MAP_LINK, label: 'افتح المكان على الخريطة — Open in Google Maps', alt: 'المركز الإسلامي في فيينا — Islamic Centre of Vienna' });
    out = out.replace('<!--IX-MAP-PIC-->', () => pic);
    // ملفات الدعوة بنسختها (?v=)
    return out.replace(/\/custom\/IxfgzU8\/([a-z0-9-]+\.(?:webp|mp3))(?!\?)/g, (m, f) => A(f));
  },
};
