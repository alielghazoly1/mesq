// دعوة PTJ5Bex (Finca) — عبدالرحمن وشروق، الخميس ٧/١/٢٠٢٧ الساعة ٣ عصرًا، Casa Lake – فاميلي بارك – بوابة ٣. بطلب المالك (2026-12-01):
//  soft & romantic بالبرجندي والبيبي بينك والبيبي بلو والزيتي، بالعربي والإنجليزي (العربي وتحته ترجمته)، البداية بالبسملة
//  والآية، لوجو ع ش اللي العميلة بعتته، ٩ فقرات للبرنامج، علامة "من غير موسيقى"، والدعاء في الآخر. من غير دريس كود خالص.
// الصفحة كلها في views/finca-ptj5bex.html (نسخة خاصة متجمّدة من قالب Finca). البيانات في utils/oneOffFixes.js
// (PTJ5Bex-abdelrahman-shorouk). الصور في client/public/custom/PTJ5Bex/.
const { asset } = require('./_asset');
const fastMap = require('./_fastMap');

const SHORT = 'PTJ5Bex';
const A = (f) => asset(`/custom/${SHORT}/${f}`);
const MAP_LINK = 'https://maps.app.goo.gl/PCfDb7GaqqaZYAkv7';

module.exports = {
  shortId: SHORT,
  templateFile: 'finca-ptj5bex.html',
  // الصفحة بلغتين دايمًا (الأسامي العربي من هنا والإنجليزي من الأسامي اللاتيني) — حتى لو اللغة اتغيّرت من المحرر
  fields: { language: 'ar' },

  share: {
    image: A('share.jpg'),
    width: 1200,
    height: 630,
    overrideImage: true,
    title: 'دعوة زفاف عبدالرحمن وشروق 🤍 Abdelrahman & Sherouk',
    description: 'الخميس 7 يناير 2027 · كازا ليك – فاميلي بارك – بوابة 3',
  },

  render() {
    return { head: `<style>${fastMap.CSS}</style><script>${fastMap.SCRIPT}</script>` };
  },

  transform(html, { editMode } = {}) {
    // صورة الخريطة الفورية للضيوف (المحرر بيشوف الخريطة الحية لوحدها)
    const pic = editMode ? '' : fastMap.picture({ src: A('map.webp'), href: MAP_LINK, label: 'افتح المكان على الخريطة', alt: 'خريطة كازا ليك – فاميلي بارك' });
    let out = html.replace('<!--PT-MAP-PIC-->', () => pic);
    // ملفات الدعوة بنسختها (?v=) — أي تعديل في صورة بيوصل على طول
    out = out.replace(/\/custom\/PTJ5Bex\/([a-z0-9-]+\.(?:webp|mp4))(?!\?)/g, (m, f) => A(f));
    return out;
  },
};
