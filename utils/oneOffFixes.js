// utils/oneOffFixes.js
// تعديلات بيانات لمرة واحدة على دعوة معيّنة بطلب المالك.
//
// مفيش وصول مباشر لقاعدة البيانات من برا السيرفر، فالتعديل بيتعمل هنا بعد
// الاتصال. كل تعديل:
//   - محصور في دعوة واحدة بالـ shortId
//   - بيتعمل بس لو الدعوة لسه بالحالة اللي اتشافت وقت الطلب (when)، فلو
//     صاحبها عدّل بعدها أو التعديل اتعمل قبل كده، مبيتعملش تاني ومبيدوسش
//     على شغله
//   - بيطبع القيم القديمة في اللوج قبل ما يغيّرها (للرجوع لو احتجنا)
// فشل أي تعديل مايأثرش على تشغيل السيرفر.
const Invitation = require('../models/Invitation');

/**
 * "ألف الصلاة وألف السلام" لحسين الجسمي من مكتبة الموسيقى (المالك رافعها من لوحة التحكم) — كأن العميل
 * اختارها من تبويب الموسيقى في المحرر. لو مش لاقيها في المكتبة مابنغيّرش حاجة في الأغنية.
 */
async function alfSalatSong(tag) {
  const Track = require('../models/Track');
  const norm = (t) => String(t || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
  const isSong = (t) => /الف\s*(ال)?صلا|صلاه\s*و\s*(ال)?سلام|alf\W*(a|e)?l?\W*sala/.test(norm(t.title));
  const isJasmi = (t) => /جسمي|jas+mi/.test(norm(`${t.artist} ${t.title}`));
  const tracks = await Track.find({ active: true }).sort({ createdAt: -1 }).select('title artist url').lean();
  const pick = tracks.filter(isSong).sort((a, b) => Number(isJasmi(b)) - Number(isJasmi(a)))[0];
  if (!pick || !/^https:\/\/res\.cloudinary\.com\//.test(pick.url)) {
    console.log(`[oneOffFix] ${tag}: track not found in the library`);
    return { 'customizations.audioUrl': '' };
  }
  console.log(`[oneOffFix] ${tag}: ${pick.title} — ${pick.artist} (${pick.url})`);
  return { 'customizations.audioUrl': pick.url, 'customizations.audioStart': 0, 'customizations.audioEnd': 0 };
}

const FIXES = [
  {
    // 4nRFSq3 (Ivory Swans) — بطلب المالك (2026-12-06): الصور التلاتة اللي فوق = الرسومات اللي بعتها
    // (مقصوصة نضيفة من غير شريط الموبايل): اللي في النص = العروسين من ضهرهم، والطرفين = الرقصة والحضن.
    // العميل كان رافع سكرين شوت بينترست بشريطه في النص (iv3) — الرنر بيسجّل القيمة القديمة.
    // والخريطة = لينك المالك (نفس المكان VHPG+R69 Luxury Palace، Hammam Sousse). مابيلمسش أي حاجة تانية.
    name: '4nRFSq3-photos-map',
    shortId: '4nRFSq3',
    select: 'customizations venueMapQuery venueMapEmbedSrc venueMapDirectLink',
    when: (c) => /meszoxyfcbwary40l4rw/.test(((c && c.images) || {}).iv3 || ''),
    apply(c, inv) {
      const { asset } = require('../custom-invitations/_asset');
      const P = (f) => asset(`/custom/4nRFSq3/${f}.webp`);
      const set = {
        'customizations.images': { ...(c.images || {}), iv2: P('dance'), iv3: P('walk'), iv4: P('embrace') },
      };
      // العميل كان مسح الإطار التالت (iv4) من المحرر — المالك عايز الطرفين الاتنين، فبيرجع هو بس
      if (Array.isArray(c.hidden) && c.hidden.includes('iv4')) {
        set['customizations.hidden'] = c.hidden.filter((id) => id !== 'iv4');
      }
      if (inv.venueMapQuery === 'VHPG+R69, P1, Hammam Sousse, Tunisia') {
        const MAP = 'https://maps.app.goo.gl/DQMxyHX3U8nyLjmm8?g_st=ic';
        set.venueMapQuery = MAP;
        set.venueMapDirectLink = MAP;
        set.venueMapEmbedSrc = `https://www.google.com/maps?q=${encodeURIComponent('VHPG+R69 Luxury Palace, P1, Hammam Sousse, Tunisia')}&z=16&output=embed`;
      }
      return set;
    },
  },
  {
    // qo0IyjY (Finca → صفحة كاستم custom-invitations/qo0IyjY.js) — ملك ووسيم بطلب المالك (2026-12-05):
    // الأربع 23/12/2026 الساعة 6 مساءً، Villa 82 · El Banafsg 9 · New Cairo 1، واللينك اللي بعته للخريطة.
    // بيتعمل بس لو الدعوة لسه بالأسامي الافتراضية (Groom & Bride) — مابيدوسش على أي تعديل من صاحبها.
    name: 'qo0IyjY-malak-waseem',
    shortId: 'qo0IyjY',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: (inv.hiddenSections || []).filter((k) => k !== 'map'), timeline: inv.timeline, name: inv.name,
        groomName: 'Waseem', groomNameAr: 'وسيم',
        brideName: 'Malak', brideNameAr: 'ملك',
        venueName: 'Villa 82, El Banafsg 9', venueCity: 'New Cairo 1',
        venueAddress: 'El Banafsg 9, New Cairo 1, Villa 82',
        venueMapQuery: 'https://maps.app.goo.gl/GLPkSiLWWyNR5DRY8?g_st=ic',
        weddingDate: '2026-12-23', weddingTime: '18:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      return set;
    },
  },
  {
    // Wr6kvJy — بطلب المالك (2026-12-05): الدعوة مسودة والضيوف بيشوفوا "مش موجودة". نشرها زي زرار
    // "انشر" في المحرر بالظبط (status + publishedAt) — من غير خصم من رصيد العميل (المالك هو اللي ناشرها)،
    // ومن غير ما نلمس أي حاجة تانية في الدعوة. بيتعمل مرة واحدة: لو اتنشرت خلاص (أو صاحبها نشرها) مابيعملش حاجة.
    name: 'Wr6kvJy-publish-20261205',
    shortId: 'Wr6kvJy',
    select: 'status publishedAt',
    when: (c, inv) => inv.status === 'draft',
    apply: () => ({ status: 'published', publishedAt: new Date() }),
  },
  {
    // FcVHj3j (Royal Maroon) — برنامج اليوم: ٣ نقط بس (الاستقبال، كتب الكتاب،
    // الحفلة)، والحفلة بنفس شكل اللي فوقها. صاحبها كان مسح السطر الأصلي وكتب
    // "party" و"08:30 pm" كنصوص مضافة متحركة بالإيد، وسطرين فاضيين بنقطهم
    // فضلوا في النص. التعديل بيرجّع سطر الحفلة الأصلي (نفس الخط والمقاس
    // والمحاذاة) بوقت 08:30 pm، ويشيل النصين المضافين، ويخفي الصفين الفاضيين.
    name: 'FcVHj3j-program-3-rows',
    shortId: 'FcVHj3j',
    when: (c) => (c.added || []).some((a) => a && (a.id === 'nmuzktg0oopby' || a.id === 'nmuzkwc4t7v2r')),
    apply(c) {
      const drop = ['nmuzktg0oopby', 'nmuzkwc4t7v2r'];
      const set = {};
      set['customizations.added'] = (c.added || []).filter((a) => !(a && drop.includes(a.id)));
      const offsets = { ...(c.offsets || {}) };
      drop.forEach((id) => delete offsets['add_' + id]);
      set['customizations.offsets'] = offsets;
      // سطر الحفلة يرجع (٢٠٨ الاسم، ٢٠٩ الوقت) — والصفين ٣ و٤ يتشالوا بنقطهم
      const hidden = (c.hidden || []).filter((id) => id !== '7000000000208' && id !== '7000000000209');
      ['7000000000402', '7000000000403'].forEach((id) => { if (!hidden.includes(id)) hidden.push(id); });
      set['customizations.hidden'] = hidden;
      set['customizations.texts'] = { ...(c.texts || {}), '7000000000209': '08:30 pm' };
      // نفس مقاس اسم السطرين اللي فوق (8) ومن غير محاذاة يمين
      const sizes = { ...(c.sizes || {}) };
      sizes['7000000000208'] = sizes['7000000000200'] || 8;
      set['customizations.sizes'] = sizes;
      const aligns = { ...(c.aligns || {}) };
      delete aligns['7000000000208'];
      drop.forEach((id) => delete aligns['add_' + id]);
      set['customizations.aligns'] = aligns;
      return set;
    },
  },
  {
    // bTS793h — صاحبتها صممت النصوص المضافة (31 نص) وهي فاتحة معاينة الكمبيوتر،
    // اللي كانت مابتكسرش السطور؛ وعلى الموبايل السطور كانت بتتكسر عند نص
    // الشاشة والجمل تدخل في بعض ("عائلة التكريتي عائلة / شحاده" فوق "والد
    // العروس"). بنثبّت عرض السطر (ww=340) لكل نصوصها — فتتعرض بالظبط زي ما
    // صممتها، سطر واحد لكل جملة، على أي موبايل أو كمبيوتر. بيتعمل بس لو ولا
    // نص من نصوصها اتثبّت عرضه قبل كده.
    name: 'bTS793h-added-fixed-wrap',
    shortId: 'bTS793h',
    when: (c) => {
      const list = c.added || [];
      return list.some((a) => a && a.id === 'nmv76wrr67vbs') && list.every((a) => !a || !a.ww);
    },
    apply(c) {
      return { 'customizations.added': (c.added || []).map((a) => (a ? { ...a, ww: 340 } : a)) };
    },
  },
  {
    // PnyV95W (Lily Garden عربي) — سطر ميعاد الحفل تحت التاريخ على طول في
    // الكارت، بنفس خط سطوره (عنصر lg81 في القالب). العميل كان ضافه كنص حر
    // متحرك بالإيد وشاله؛ ده بقى سطر حقيقي جوه الكارت. بيتعمل بس لو السطر
    // لسه فاضي — فلو العميل عدّله بعد كده مابنلمسوش.
    name: 'PnyV95W-time-line',
    shortId: 'PnyV95W',
    when: (c) => !((c.texts || {}).lg81),
    apply(c) {
      return { 'customizations.texts': { ...(c.texts || {}), lg81: 'سيبدأ الحفل الساعة 18:00' } };
    },
  },
  {
    // FjpDW02 (Champagne Lace عربي) — دعوة سمير الكيال وأيه الصاوي بطلب المالك:
    // الأسامي والميعاد (الجمعة 30/10/2026 الساعة 7 مساءً) والمكان بنفس دالة
    // حفظ التفاصيل اللي المحرر بيستخدمها، وكلام الـ Dress code في سطرين
    // الكارت الأول (cl13/cl14)، وجملة الختام فوق "في انتظاركم" (cl83).
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة الافتراضية ومحدش كتب فيها.
    name: 'FjpDW02-samir-aya',
    shortId: 'FjpDW02',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'champagne-lace' && inv.groomNameAr === 'العريس'
      && inv.brideNameAr === 'العروسة' && !((c.texts || {}).cl13),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'سمير الكيال', groomNameAr: 'سمير الكيال',
        brideName: 'أيه الصاوي', brideNameAr: 'أيه الصاوي',
        venueName: 'نادي الري بالمظلات', venueCity: 'شبرا مصر', venueAddress: 'قاعة هيلتون',
        venueMapQuery: 'نادي الري بالمظلات، شبرا مصر',
        weddingDate: '2026-10-30', weddingTime: '19:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set['customizations.texts'] = {
        ...(c.texts || {}),
        cl13: 'لا يوجد زيّ محدد لحفل الزفاف ولكن نرجو من حضراتكم التكرّم بعدم ارتداء اللون الأبيض أو أي من مشتقاته بما في ذلك الأوف وايت والبيج',
        cl14: 'احترامًا ليوم العروس المميز ولكم جزيل الشكر والتقدير على تفهّمكم🤍',
        cl83: 'بكل الحب ندعوكم لمشاركتنا فرحتنا في يومنا المميز فبحضوركم ودعواتكم سوف تكتمل سعادتنا وتزداد فرحتنا🤍',
      };
      return set;
    },
  },
  {
    // GrpUVQq (Champagne Lace إنجليزي) — دعوة Yara & Shrief بطلب المالك:
    // الأسامي والميعاد (الاتنين 9/11/2026 الساعة 5 مساءً) والمكان (Casa Maria —
    // فيلات عرابي، العبور) بلينك الخريطة اللي بعته، والـ Dress code في سطرين
    // الكارت الأول (cl13/cl14). الباب اللي بيتفتح في custom-invitations/GrpUVQq.js.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة ومحدش كتب فيها.
    name: 'GrpUVQq-yara-shrief',
    shortId: 'GrpUVQq',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'champagne-lace' && inv.brideName === 'Bride'
      && inv.groomName === 'Groom' && !((c.texts || {}).cl13),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Shrief', groomNameAr: 'Shrief',
        brideName: 'Yara', brideNameAr: 'Yara',
        venueName: 'Casa Maria Venue', venueCity: 'Orabi Villas, Obour City',
        venueMapQuery: 'https://maps.app.goo.gl/HLdcbw6VA3KBBizw7',
        weddingDate: '2026-11-09', weddingTime: '17:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set['customizations.texts'] = {
        ...(c.texts || {}),
        cl13: 'Dress code · Men: formal suits only',
        cl14: 'Ladies: soirée dresses only · No casual',
      };
      return set;
    },
  },
  {
    // GrpUVQq — المالك صحّح اسم العريس: Sherif (بالظبط كده). بيتعمل بس لو الاسم
    // لسه واحد من اللي احنا حطيناهم قبل كده، فلو العميل غيّره من المحرر مابنلمسوش.
    name: 'GrpUVQq-name-sherif',
    shortId: 'GrpUVQq',
    select: 'customizations groomName groomNameAr',
    when: (c, inv) => inv.groomName === 'Shrief' || inv.groomName === 'Shirif',
    apply: (c, inv) => ({ groomName: 'Sherif', ...(['Shrief', 'Shirif'].includes(inv.groomNameAr) ? { groomNameAr: 'Sherif' } : {}) }),
  },
  {
    // e20H7Oq (Champagne Lace إنجليزي — Ahmed & Eman) — بطلب المالك: الضيوف
    // يقدروا يسجّلوا تهنئة صوتية ويرفعوا صور الفرح، تحت فورم تأكيد الحضور
    // (utils/guestExtras.js). بيتعمل مرة واحدة بس لو الإضافات لسه مش مفعّلة.
    name: 'e20H7Oq-guest-extras',
    shortId: 'e20H7Oq',
    select: 'customizations guestExtras templateId',
    when: (c, inv) => !(inv.guestExtras && (inv.guestExtras.voice || inv.guestExtras.photos)),
    apply() {
      return { 'guestExtras.voice': true, 'guestExtras.photos': true };
    },
  },
  {
    // osj3Yje (احمد & شهد — Royal Maroon) — بطلب المالك: تهنئة صوتية جوه سجل
    // التهاني مع "هتحضر ولا لأ" (المكان والألوان في custom-invitations/osj3Yje.js).
    // صوت بس، من غير رفع صور. مرة واحدة بس لو لسه مش متفعّلة.
    name: 'osj3Yje-guest-voice',
    shortId: 'osj3Yje',
    select: 'customizations guestExtras templateId',
    when: (c, inv) => !(inv.guestExtras && inv.guestExtras.voice),
    apply() {
      return { 'guestExtras.voice': true };
    },
  },
  {
    // vYsx7Gn (الغزالى ومها — قصر ليالي نمار) — بطلب المالك: "الموقع يظهر عند
    // ناس صح وعند ناس غلط". الخريطة المضمّنة كانت على مكان "الكاميرا" في لينك
    // جوجل (46.5907552) مش الدبوس نفسه (46.591414). بنحطها على الدبوس، واللينك
    // اللي المالك بيشاركه زي ما هو. بس لو لسه نفس اللينك ونفس الخريطة القديمة.
    name: 'vYsx7Gn-map-pin',
    shortId: 'vYsx7Gn',
    select: 'customizations venueMapEmbedSrc venueMapDirectLink',
    when: (c, inv) => /TZMx3AJSQJfe3YK7A/.test(inv.venueMapDirectLink || '')
      && inv.venueMapEmbedSrc === 'https://www.google.com/maps?q=24.5669705,46.5907552&output=embed',
    apply: () => ({ venueMapEmbedSrc: 'https://www.google.com/maps?q=24.5669705,46.591414&z=17&output=embed' }),
  },
  {
    // 1yJIK9C (Ivory Swans) — دعوة م. عمرو أبوبكر التيجاني الصديق وم. نور محمد
    // حسن أحمد أبو علامة، بطلب المالك:
    //  • الدعوة بالعربي، والزفاف السبت 28/11/2026 الساعة 8 مساءً — قاعة أوسيل
    //    (Ociel Hall) بمنتجع عين الحياة، الفسطاط — بلينك الخريطة اللي بعته.
    //  • "اشيل الصور": صور قسم الحكاية (iv2–iv4 وكلامها iv14–iv16) اتشالت،
    //    وكلام القسم نفسه بقى لعقد القران (الجمعة 27/11 الساعة 2 ظهرًا —
    //    مسجد الحامدية الشاذلية).
    //  • الأسامي على الغلاف، والآباء في قسم العائلات.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة ومحدش كتب في قسم العائلات.
    name: '1yJIK9C-amr-nour',
    shortId: '1yJIK9C',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'ivory-swans' && inv.groomName === 'Groom'
      && inv.brideName === 'Bride' && !((c.texts || {}).iv24),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'عمرو', groomNameAr: 'عمرو',
        brideName: 'نور', brideNameAr: 'نور',
        venueName: 'قاعة أوسيل', venueCity: 'منتجع عين الحياة — الفسطاط',
        venueMapQuery: 'https://maps.app.goo.gl/mG5zojKnT9UvrsXq7',
        weddingDate: '2026-11-28', weddingTime: '20:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set['customizations.texts'] = {
        ...(c.texts || {}),
        // الغلاف
        '1779566247730000001__1': 'عمرو',
        '1779566247730000001__2': 'نور',
        '1779566247730000003': '28.11.2026',
        // احفظ الموعد — التاريخ ومعاه الساعة
        iv40: 'السبت ٢٨ / ١١ / ٢٠٢٦ — الساعة ٨ مساءً',
        // قسم الحكاية من غير صور → عقد القران
        iv17: 'عقد القران',
        iv18: 'الجمعة ٢٧ / ١١ / ٢٠٢٦',
        iv19: 'يتشرف الأهل بدعوتكم لحضور عقد القران الساعة ٢ ظهرًا',
        iv20: 'بمسجد الحامدية الشاذلية',
        // العائلات
        iv21: 'بمباركة أهلهما الكرام',
        iv22: 'عائلة التيجاني الصديق وعائلة أبو علامة',
        iv23: 'العريس',
        iv24: 'المهندس عمرو أبوبكر التيجاني الصديق',
        iv25: 'العروسة',
        iv26: 'المهندسة نور محمد حسن أحمد أبو علامة',
        iv27: 'بقلوب مفعمة بالفرح، يتشرف الأهل بدعوتكم لحضور حفل الزفاف يوم السبت ٢٨ / ١١ الساعة ٨ مساءً',
        // المكان
        iv30: 'منتجع عين الحياة — الفسطاط',
      };
      const hidden = new Set(c.hidden || []);
      ['iv2', 'iv3', 'iv4', 'iv14', 'iv15', 'iv16', 'iv5'].forEach((id) => hidden.add(id));
      set['customizations.hidden'] = [...hidden];
      return set;
    },
  },
  {
    // ooW5EFI (Velvet Voice — دعوة كاستم: custom-invitations/ooW5EFI.js) — بطلب
    // المالك: العريس ابراهيم والعروسة فرح، والفرح يوم 22/11/2026 (نفس الساعة).
    // الصفحة نفسها مكتوب فيها الأسامي؛ ده عشان عنوان الدعوة وكارت المشاركة
    // واللوحة. بيتعمل بس لو الدعوة لسه بأسامي المسودة "العريس" و"العروسة".
    name: 'ooW5EFI-ibrahim-farah',
    shortId: 'ooW5EFI',
    select: 'customizations templateId groomName brideName groomNameAr brideNameAr weddingDateTime',
    // الدعوة العربي بتعرض groomNameAr/brideNameAr — أي واحد فيهم لسه أسامي المسودة
    when: (c, inv) => inv.templateId === 'velvet-voice'
      && [inv.groomNameAr, inv.groomName].includes('العريس') && [inv.brideNameAr, inv.brideName].includes('العروسة'),
    apply(c, inv) {
      const old = new Date(inv.weddingDateTime);
      return {
        groomName: 'ابراهيم', groomNameAr: 'ابراهيم',
        brideName: 'فرح', brideNameAr: 'فرح',
        // نفس طريقة utils/invitationData.js (ساعة مصر مكتوبة كساعة السيرفر)
        weddingDateTime: new Date(2026, 10, 22, old.getHours(), old.getMinutes(), 0),
      };
    },
  },
  {
    // ooW5EFI (ابراهيم وفرح) — بطلب المالك: الفرح في قصر الأمير محمد علي (المنيل)
    // بلينك الخريطة اللي بعته، ويبدأ الساعة 3:30 العصر يوم 22/11/2026.
    // بيتعمل بس لو الدعوة لسه بمكان المسودة ("Venue").
    name: 'ooW5EFI-manial-palace',
    shortId: 'ooW5EFI',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'velvet-voice' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: inv.groomName, groomNameAr: inv.groomNameAr,
        brideName: inv.brideName, brideNameAr: inv.brideNameAr,
        venueName: 'قصر الأمير محمد علي', venueCity: 'المنيل — القاهرة',
        venueMapQuery: 'https://goo.gl/maps/KCMpenYcVXjCKwgHA',
        weddingDate: '2026-11-22', weddingTime: '15:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      return set;
    },
  },
  {
    // ooW5EFI — بطلب المالك (28/10): لينك مكان جديد (Prince Mohamed Ali Palace).
    // بيتعمل بس لو الدعوة لسه على اللينك القديم اللي اتحط في 27/10.
    name: 'ooW5EFI-palace-link-v2',
    shortId: 'ooW5EFI',
    select: 'templateId venueMapDirectLink venueMapEmbedSrc venueMapQuery venueName',
    when: (c, inv) => inv.templateId === 'velvet-voice' && /KCMpenYcVXjCKwgHA/.test(inv.venueMapDirectLink || ''),
    apply: () => ({
      venueName: 'Prince Mohamed Ali Palace',
      venueMapQuery: 'https://goo.gl/maps/cZnwZp9SU5csH7yz8',
      venueMapDirectLink: 'https://goo.gl/maps/cZnwZp9SU5csH7yz8',
      venueMapEmbedSrc: 'https://www.google.com/maps?q=' + encodeURIComponent('26CG+GPX Prince Mohamed Ali Palace, 11 Al Saraya, Al Manyal Ash Sharqi, Old Cairo, Cairo') + '&z=16&output=embed',
    }),
  },
  {
    // NERy7o2 (Royal Maroon — خالد وسميه) — بطلب المالك: العائلات والأبهات
    // والأمهات كل واحد في خانته (اسم الأب كان متكتب في خانة الأم)، وبداية
    // الحفل الساعة 9 (استقبال الضيوف 8 زي ما هو). كارت الباركود في
    // custom-invitations/NERy7o2.js. بيتعمل بس لو خانة الأم لسه فيها اسم الأب.
    name: 'NERy7o2-families',
    shortId: 'NERy7o2',
    select: 'customizations templateId',
    when: (c, inv) => inv.templateId === 'royal-maroon' && (c.texts || {})['7000000000020'] === 'جمال الدين العربي',
    apply: (c) => ({
      'customizations.texts': {
        ...(c.texts || {}),
        7000000000017: 'عائلة العربي',
        7000000000019: 'جمال الدين العربي',
        7000000000020: 'سكينه حسن الضوي',
        7000000000018: 'عائلة خالد',
        7000000000021: 'سليمان خالد علي',
        7000000000022: 'امال مختار الأمين',
        '7000000000025__5': 'Starting at 9:00 PM',
        '7000000000032__time': 'Starting at 9:00 PM',
        '7000000000033__time': 'Starting at 9:00 PM',
        '7000000000036__time': '20:00',
        '7000000000037__time': '21:00',
      },
    }),
  },
  {
    // sXSBxjs (Sage Garden كاستم — custom-invitations/sXSBxjs.js) — بطلب المالك:
    // Maged & Rana، الفرح 19 نوفمبر 2026 الساعة 5 مساءً (الكنيسة)، والمكان The
    // Guard Hotel. بيتعمل بس لو الدعوة لسه بأسامي المسودة Groom / Bride.
    name: 'sXSBxjs-maged-rana',
    shortId: 'sXSBxjs',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'sage-garden' && inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Maged', groomNameAr: 'Maged', brideName: 'Rana', brideNameAr: 'Rana',
        venueName: 'The Guard Hotel — La Luna', venueCity: 'Cairo',
        venueMapQuery: 'https://maps.app.goo.gl/sNG2VyrC5vFGNMnt8?g_st=ic',
        weddingDate: '2026-11-19', weddingTime: '17:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      return set;
    },
  },
  {
    // lcqdxr6 (Sage Garden كاستم — custom-invitations/lcqdxr6.js) — بطلب المالك (2026-11-05):
    // نسخة طبق الأصل من sXSBxjs عشان نعدّل عليها لوحدها — نفس القالب والأسامي والتاريخ
    // والمكان والخريطة والأغنية وكل تعديلات المحرر (نصوص/صور/أحجام/ألوان/مخفي/تأكيد
    // الحضور/كارت المشاركة). اللي بيفضل بتاع lcqdxr6: صاحبها وباقتها ونشرها وإحصائياتها
    // واسمها في اللوحة وردود ضيوفها. بيتعمل بس لو lcqdxr6 لسه مسودة (Groom / Bride).
    name: 'lcqdxr6-copy-of-sXSBxjs',
    shortId: 'lcqdxr6',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'sage-garden' && inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply() {
      const src = await Invitation.findOne({ shortId: 'sXSBxjs' }).lean();
      if (!src || src.templateId !== 'sage-garden') throw new Error('sXSBxjs not found');
      const set = {};
      ['templateId', 'language', 'occasionType', 'hiddenSections', 'timeline', 'coverStyle', 'guestExtras',
        'customizations', 'groomName', 'groomNameAr', 'brideName', 'brideNameAr', 'venueName', 'venueCity',
        'venueMapQuery', 'venueMapEmbedSrc', 'venueMapDirectLink', 'venueAddress', 'contactName', 'contactPhone',
        'weddingDateTime',
      ].forEach((k) => { if (src[k] !== undefined) set[k] = src[k]; });
      return set;
    },
  },
  {
    // lcqdxr6 — بطلب المالك (2026-11-06): دعوة Imène & Hassan (إيمان وحسن) بالفرنساوي بدل نسخة
    // ماجد ورنا — السبت 10 أبريل 2027 الساعة 16:30 (استقبال الضيوف)، Dar El Bahri — Tonnara في
    // كاب زبيب بتونس بلينك الخريطة اللي بعته، والخريطة المضمّنة على القاعة نفسها (بالفرنساوي).
    // الأسامي بالترتيب اللي العرسان كاتبينه (Imène الأول — زي MeqC70l)، ورفع صور الضيوف مقفول
    // (الحفل ممنوع فيه التصوير)، وصورة كارت المشاركة القديمة (صورة ماجد ورنا) اتشالت.
    // الشكل والكلام الفرنساوي في custom-invitations/lcqdxr6.js. بيتعمل بس لو لسه نسخة ماجد ورنا.
    name: 'lcqdxr6-imene-hassan',
    shortId: 'lcqdxr6',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'sage-garden' && inv.groomName === 'Maged' && inv.brideName === 'Rana',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const MAP = 'https://maps.google.com/maps/place//data=!4m2!3m1!1s0x12e2e70071433fd7:0x5cfa2322653db54d?entry=s&sa=X&ved=2ahUKEwigl73t3NyXAxVcKvsDHR_qDwEQ4kB6BAgcEAA&hl=fr';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: [...new Set([...(inv.hiddenSections || []), 'guestPhotos'])], timeline: inv.timeline, name: inv.name,
        groomName: 'Imène', groomNameAr: 'إيمان', brideName: 'Hassan', brideNameAr: 'حسن',
        venueName: 'Dar El Bahri — Tonnara', venueCity: 'Cap Zebib, Tunisie',
        venueMapQuery: MAP,
        weddingDate: '2027-04-10', weddingTime: '16:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapDirectLink = MAP;
      set.venueMapEmbedSrc = `https://www.google.com/maps?q=${encodeURIComponent('Dar El Bahri - Tonnara, Cap Zebib')}&ll=37.2641994,10.0669822&z=15&hl=fr&output=embed`;
      set['customizations.share'] = { title: '', description: '', image: '' };
      return set;
    },
  },
  {
    // xVSjgue (Blossom & Oud) — بطلب المالك (2026-11-07): وطية إيمان (حنّة Imène — نفس عيلة
    // lcqdxr6)، الجمعة 9 أفريل 2027 الساعة 18:00، Hacienda Events في أريانة بلينك المالك،
    // والخريطة المضمّنة على الـ plus code بتاع القاعة (W4HP+43J). الكلام بالعربي والفرنساوي في
    // custom-invitations/xVSjgue.js. بيتعمل بس لو الدعوة لسه مسودة (Groom / Bride).
    name: 'xVSjgue-outya-imene',
    shortId: 'xVSjgue',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'blossom-oud' && inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const MAP = 'https://maps.app.goo.gl/aioMKkkMzo141y6m7?g_st=ic';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Outya', groomNameAr: 'وطيّة', brideName: 'Imène', brideNameAr: 'إيمان',
        venueName: 'Hacienda Events', venueCity: 'Ariana, Tunisie',
        venueMapQuery: MAP,
        weddingDate: '2027-04-09', weddingTime: '18:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapDirectLink = MAP;
      set.venueMapEmbedSrc = `https://www.google.com/maps?q=${encodeURIComponent('W4HP+43J Ariana, Tunisie')}&z=15&hl=fr&output=embed`;
      return set;
    },
  },
  {
    // xVSjgue — المالك (2026-11-08): الاسم بالفرنساوي Iman مش Imène (الصفحة نفسها في
    // custom-invitations/xVSjgue.js؛ ده الاسم في البيانات — اللوحة والإحصائيات). بيتعمل بس لو
    // الاسم لسه Imène.
    name: 'xVSjgue-iman',
    shortId: 'xVSjgue',
    select: 'customizations brideName',
    when: (c, inv) => inv.brideName === 'Imène',
    apply() {
      return { brideName: 'Iman' };
    },
  },
  {
    // lcqdxr6 — بطلب المالك (2026-11-06): أغنية الدعوة "A Whole New World" من مكتبة الموسيقى
    // (المالك رافعها من لوحة التحكم) — كأن العميل اختارها من تبويب الموسيقى في المحرر.
    // بيتعمل بس لو مفيش أغنية متختارة، فلو العميل غيّرها بعد كده مابنرجّعهاش.
    name: 'lcqdxr6-song-whole-new-world',
    shortId: 'lcqdxr6',
    when: (c) => !c.audioUrl,
    async apply() {
      const Track = require('../models/Track');
      const { isAllowedMediaUrl } = require('./customizations');
      const tracks = await Track.find({ active: true }).sort({ createdAt: -1 }).select('title artist url').lean();
      const pick = tracks.find((t) => /whole\s*new\s*world/i.test(`${t.title} ${t.artist}`));
      if (!pick || !isAllowedMediaUrl(pick.url)) {
        console.log('[oneOffFix] lcqdxr6-song-whole-new-world: track not found in the library');
        return { 'customizations.audioUrl': '' };
      }
      console.log(`[oneOffFix] lcqdxr6-song-whole-new-world: ${pick.title} — ${pick.artist} (${pick.url})`);
      return { 'customizations.audioUrl': pick.url, 'customizations.audioStart': 0, 'customizations.audioEnd': 0 };
    },
  },
  {
    // MeqC70l (Lily Garden عربي) — بطلب المالك: نسخة عربي من eJCypdA بكل تفاصيلها:
    // داليا و عمر، 21/11/2026 الساعة 5، بسم الله فوق، يوم الخطوبة، صورة الغلاف
    // والأغنية، جملة "قَدَّرَ اللهُ لَنَا لِقَاءً"، والمكان Pipe & Vibe Lounge في كراون
    // بلازا ميراج بنفس لينك الخريطة. الختم (ع و د) في custom-invitations/MeqC70l.js.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة.
    name: 'MeqC70l-arabic-copy',
    shortId: 'MeqC70l',
    select: '-__v',
    // الاسم المعروض في الدعوة العربي من groomNameAr — والإنجليزي ممكن يكون Groom
    when: (c, inv) => inv.templateId === 'lily-garden'
      && [inv.groomNameAr, inv.groomName].includes('العريس') && [inv.brideNameAr, inv.brideName].includes('العروسة'),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'داليا', groomNameAr: 'داليا', brideName: 'عمر', brideNameAr: 'عمر',
        venueName: 'Pipe & Vibe Lounge', venueCity: 'كراون بلازا ميراج — الإسكندرية',
        venueMapQuery: 'https://maps.app.goo.gl/Z3BoDiG85DhTNHzA6',
        weddingDate: '2026-11-21', weddingTime: '17:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapDirectLink = 'https://maps.app.goo.gl/Z3BoDiG85DhTNHzA6';
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=31.2150728,29.9467928&output=embed';
      set['customizations.texts'] = {
        ...(c.texts || {}),
        lg1: 'بِسْمِ اللَّـهِ الرَّحْمَـٰنِ الرَّحِيمِ',
        lg4: 'يوم الخطوبة',
        lg42: 'حفل خطوبتنا',
      };
      set['customizations.images'] = {
        ...(c.images || {}),
        lg5: 'https://res.cloudinary.com/dxtkmyscw/image/upload/v1793223278/mithaq/users/6ac259d576f8e4b7f5938280/images/e8xttnlo1ckn8w43hnuo.jpg',
      };
      set['customizations.audioUrl'] = 'https://res.cloudinary.com/dxtkmyscw/video/upload/v1793223832/mithaq/users/6ac259d576f8e4b7f5938280/audio/gqbafhbnadbwzluw3x4t.mp3';
      set['customizations.added'] = [
        ...((c.added || []).filter((a) => a.id !== 'nmvsmyt3obu5r')),
        { id: 'nmvsmyt3obu5r', text: 'قَدَّرَ اللهُ لَنَا لِقَاءً، فَكَانَ أَجْمَلَ قَدَر', xPct: 50, y: 0, size: 21, color: '#726434', align: 'center', anchor: 'sid_wg-invite-2', ay: 37, ww: 340 },
      ];
      return set;
    },
  },
  {
    // jUckAdv (Champagne Lace — عمر ولچين) — بطلب المالك: الفرح الجمعة 1/1/2027
    // الساعة 7:30 مساءً في فندق توليب أوليمبيك (طريق العين السخنة) بلينك الخريطة
    // اللي بعته، والخريطة المضمّنة على الدبوس نفسه. الوقت (cl9/cl10) بيرجع يظهر
    // تحت التاريخ في أول كارت لأنه مش مكتوب في أي حتة تانية.
    // بيتعمل بس لو الدعوة لسه بمكان المسودة ("Venue").
    name: 'jUckAdv-tolip-2027',
    shortId: 'jUckAdv',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'champagne-lace' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: inv.groomName, groomNameAr: inv.groomNameAr,
        brideName: inv.brideName, brideNameAr: inv.brideNameAr,
        venueName: 'Tolip Hotel Olympic', venueCity: 'International City, Ain El Sokhna Road',
        venueMapQuery: 'https://maps.app.goo.gl/5WUVz85yhBDZYFua8?g_st=iw',
        weddingDate: '2027-01-01', weddingTime: '19:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=29.9005582,31.6820039&z=16&output=embed';
      set['customizations.hidden'] = (c.hidden || []).filter((id) => id !== 'cl9' && id !== 'cl10');
      return set;
    },
  },  {
    // MeqC70l (Lily Garden عربي — عمر وداليا) — بطلب المالك (31 أكتوبر):
    // - "يوم الخطوبة" اتشال، والسطر نفسه (lg4) بقى "حفل خطوبة" وطالع تحت البسملة
    //   فوق الأسامي (المكان في custom-invitations/MeqC70l.js)
    // - الأسامي "عمر و داليا": حقل العريس كان فيه داليا وحقل العروسة فيه عمر
    //   (عشان كده داليا كانت الأول) — اتصلّحوا في مكانهم الصح فعمر بقى الأول
    // - "أحبابنا الأهل والأصدقاء — بكل حب ندعوكم لتشاركونا أجمل بداية في حياتنا: حفل خطوبتنا"
    // بيتعمل بس لو الدعوة لسه على الحالة اللي اتشافت وقت الطلب.
    name: 'MeqC70l-omar-dalia-engagement',
    shortId: 'MeqC70l',
    select: 'customizations groomName groomNameAr brideName brideNameAr',
    when: (c, inv) => inv.groomNameAr === 'داليا' && inv.brideNameAr === 'عمر'
      && (c.texts || {}).lg4 === 'يوم الخطوبة',
    apply(c) {
      return {
        groomName: 'عمر', groomNameAr: 'عمر', brideName: 'داليا', brideNameAr: 'داليا',
        'customizations.texts': {
          ...(c.texts || {}),
          lg4: 'حفل خطوبة',
          lg40: 'بكل حب ندعوكم لتشاركونا',
          lg41: 'أجمل بداية في حياتنا',
          lg42: 'حفل خطوبتنا',
        },
      };
    },
  },  {
    // MeqC70l — تكملة للي فوق: صاحب الدعوة كان ساحب بإيده "يوم الخطوبة" 16px لفوق
    // و"عمر"/"داليا" شوية عشان يظبطهم في الترتيب القديم. في الترتيب الجديد (حفل خطوبة
    // تحت البسملة) السحبات دي بتخلّي "حفل خطوبة" يركب على البسملة — بتتشال هي بس،
    // ولو لسه بنفس القيم بالظبط (لو اتحرّكت تاني من المحرر مابنلمسهاش).
    name: 'MeqC70l-drop-old-cover-drags',
    shortId: 'MeqC70l',
    when: (c) => {
      const o = c.offsets || {};
      return o.lg4 && o.lg4.dy === -16.25 && o.lg79 && o.lg79.dy === 11.25 && o.lg3 && o.lg3.dy === -6.25
        && (c.texts || {}).lg4 === 'حفل خطوبة';
    },
    apply(c) {
      const offsets = { ...(c.offsets || {}) };
      ['lg4', 'lg79', 'lg3'].forEach((k) => delete offsets[k]);
      return { 'customizations.offsets': offsets };
    },
  },
  {
    // 1yJIK9C (عمرو ونور) — بطلب المالك: "بجوار نادي الزمالك…" وأسامي العائلات
    // كانوا كلام مضاف متثبّت بمكانه على الشاشة، فعلى موبايلات تانية بيركبوا على
    // "بمسجد الحامدية" والقلب. بقوا جوه عناصر القالب نفسها فبينزلوا تحتها على
    // طول على أي شاشة: السطر التاني من iv20، والعائلات في iv22 (كان مخفي).
    // والحروف الفارسي (ی ک) اتصلّحت لعربي.
    name: '1yJIK9C-flow-venue-families',
    shortId: '1yJIK9C',
    when: (c) => (c.texts || {}).iv20 === 'بمسجد الحامدية الشاذلية'
      && (c.added || []).some((a) => a.id === 'nmvwu5uk1kyoq'),
    apply(c) {
      const gone = ['nmvwttt9vqgdx', 'nmvwtupglsjo7', 'nmvwtvgtrycr3', 'nmvwtwizyahaf', 'nmvwu17wrds3y', 'nmvwu1oaaliio', 'nmvwu5uk1kyoq'];
      const offsets = { ...(c.offsets || {}) };
      delete offsets.iv21;
      gone.forEach((id) => delete offsets['add_' + id]);
      const sizes = { ...(c.sizes || {}) };
      delete sizes.iv20;
      delete sizes.iv22;
      return {
        'customizations.texts': {
          ...(c.texts || {}),
          iv20: 'بمسجد الحامدية الشاذلية\nبجوار نادي الزمالك ومحطة وادي النيل للمترو',
          iv22: 'آل التيجاني الصديق وآل بكري محمد مدني\nوآل أبو علامة وآل عبدالله علي نصر',
        },
        'customizations.added': (c.added || []).filter((a) => !gone.includes(a.id)),
        'customizations.offsets': offsets,
        'customizations.sizes': sizes,
        'customizations.hidden': (c.hidden || []).filter((id) => id !== 'iv22'),
      };
    },
  },
  {
    // 1yJIK9C — المالك عايز العائلات زي ما كان مرتّبهم: عمودين (العريس يمين،
    // العروسة شمال) و"&" بينهم. السطر الفاضي بيفصل العمودين
    // (custom-invitations/1yJIK9C.js بيرسمهم).
    name: '1yJIK9C-families-two-columns',
    shortId: '1yJIK9C',
    when: (c) => (c.texts || {}).iv22 === 'آل التيجاني الصديق وآل بكري محمد مدني\nوآل أبو علامة وآل عبدالله علي نصر',
    apply: (c) => ({
      'customizations.texts': {
        ...(c.texts || {}),
        iv22: 'آل التيجاني الصديق\n&\nآل بكري محمد مدني\n\nآل أبو علامة\n&\nآل عبدالله علي نصر',
      },
    }),
  },
  {
    // uw64dfD — دعوة زهير وغزل (custom-invitations/uw64dfD.js بيعرض الصفحة
    // المعمولة بإيدينا). هنا بيانات الدعوة نفسها عشان لوحة العميل وعنوان الدعوة
    // يبقوا صح: الأسامي، الفرح السبت 28/11/2026 الساعة 5 مساءً، والمكان.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة.
    name: 'uw64dfD-zohir-kazel',
    shortId: 'uw64dfD',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Zohir', groomNameAr: 'زهير',
        brideName: 'Kazel', brideNameAr: 'غزل',
        venueName: 'Forsälla bygdegård', venueCity: 'Uddevalla',
        venueMapQuery: 'https://maps.app.goo.gl/JuoR8tX9ThAntn4K9',
        weddingDate: '2026-11-28', weddingTime: '17:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      return set;
    },
  },
  {
    // C7ZgURf — دعوة مي وعبد الرحمن (custom-invitations/C7ZgURf.js بيعرض الصفحة
    // المعمولة بإيدينا). هنا بيانات الدعوة نفسها عشان لوحة العميل وعنوان الدعوة
    // يبقوا صح: الأسامي، الفرح الخميس 26/11/2026 الساعة 7:30 مساءً، وقاعة سي ستار.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة.
    name: 'C7ZgURf-mai-abdelrahman',
    shortId: 'C7ZgURf',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Abdelrahman', groomNameAr: 'عبد الرحمن',
        brideName: 'Mai', brideNameAr: 'مي',
        venueName: 'Sea Star', venueCity: 'Alexandria',
        venueMapQuery: 'https://maps.app.goo.gl/PqRU6BXrYPoHW2b18',
        weddingDate: '2026-11-26', weddingTime: '19:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      return set;
    },
  },
  {
    // 5eO9JH5 (Lily Garden بغلاف الظرف والختم — custom-invitations/5eO9JH5.js) — دعوة
    // أرجوان ود. محمد بطلب المالك: كله عربي ما عدا الأسامي والتاريخ (إنجليزي)،
    // والترتيب زي كلامهم: دعوة خاصة / بقلوب تملؤها المودة والحب / تتشرف عائلة
    // الدكتور زيدان عبدالدائم / بدعوتكم لحضور حفل زفاف ابنتهم أرجوان / وذلك بمشيئة
    // الله تعالى يوم الخميس الموافق / 12.11.2026 / عند الساعة 7:00 مساءً / في قاعة قلوريا.
    // المكان: صالة قلوريا للمناسبات الاجتماعية — طرابلس (لوكيشن المالك، ليبيا نفس توقيت مصر).
    // بيتعمل بس لو الدعوة لسه مسودة (Groom & Bride).
    name: '5eO9JH5-orjwan-mohammed',
    shortId: '5eO9JH5',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const hidden = (inv.hiddenSections || []).filter((k) => k !== 'map');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: hidden, timeline: inv.timeline, name: inv.name,
        groomName: 'Dr. Mohammed', groomNameAr: 'Dr. Mohammed',
        brideName: 'Orjwan', brideNameAr: 'Orjwan',
        venueName: 'قاعة قلوريا', venueCity: 'طرابلس',
        venueAddress: 'صالة قلوريا للمناسبات الاجتماعية — طرابلس',
        venueMapQuery: 'https://maps.app.goo.gl/idd5HWmx4VUuAaBv7',
        weddingDate: '2026-11-12', weddingTime: '19:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.hiddenSections = hidden;
      set['customizations.texts'] = {
        ...(c.texts || {}),
        // البداية: التاريخ والأسامي بالإنجليزي (أرجوان الأول)
        lg79: 'Orjwan', lg80: '&', lg3: 'Dr. Mohammed', lg4: 'Wedding Day',
        lg26: 'Orjwan & Dr. Mohammed',
        // الكارت
        lg9: 'دعوة خاصة',
        lg10: 'بقلوب تملؤها المودة والحب',
        lg40: 'تتشرف عائلة الدكتور زيدان عبدالدائم',
        lg41: 'بدعوتكم لحضور حفل زفاف ابنتهم أرجوان',
        lg42: 'وذلك بمشيئة الله تعالىٰ يوم الخميس الموافق',
        lg81: 'عند الساعة 7:00 مساءً',
        lg45: 'في قاعة قلوريا',
        lg46: 'حضوركم يزيدنا فرحًا وسرورًا',
        // الموعد والمكان: اليوم والتاريخ مكان العنوان
        lg17: 'الخميس 12.11.2026',
      };
      return set;
    },
  },
  {
    // 5eO9JH5 — عنوان قسم الخريطة "مكان الحفل" (زي "Wedding Venue" في الصورة اللي المالك
    // بعتها) بدل "الموقع". بيتعمل بس لو العنوان لسه ماتعدّلش.
    name: '5eO9JH5-venue-title',
    shortId: '5eO9JH5',
    when: (c) => !((c.texts || {}).lg20),
    apply: (c) => ({ 'customizations.texts': { ...(c.texts || {}), lg20: 'مكان الحفل' } }),
  },
  {
    // KycrQqs — دعوة محمد وإسراء (custom-invitations/KycrQqs.js بيعرض الصفحة كلها بطلب
    // المالك). هنا بيانات الدعوة عشان لوحة العميل والعداد والخريطة: الجمعة 13/11/2026
    // الساعة 7 مساءً، قاعة ريلز بطلخا (الموقف الجديد، أمام معهد الدلتا). بيتعمل بس لو لسه مسودة.
    name: 'KycrQqs-mohamed-esraa',
    shortId: 'KycrQqs',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: (inv.hiddenSections || []).filter((k) => k !== 'map'), timeline: inv.timeline, name: inv.name,
        groomName: 'Mohamed', groomNameAr: 'محمد',
        brideName: 'Esraa', brideNameAr: 'إسراء',
        venueName: 'قاعة ريلز بطلخا', venueCity: 'طلخا',
        venueAddress: 'الموقف الجديد — أمام معهد الدلتا',
        venueMapQuery: 'https://maps.app.goo.gl/DzExN2zKyepmvVoH6',
        weddingDate: '2026-11-13', weddingTime: '19:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      return set;
    },
  },
  {
    // G1L8BxQ (Lily Garden بشكله — custom-invitations/G1L8BxQ.js) — أرجوان ود. محمد بطلب
    // المالك: الأسامي والتاريخ فوق إنجليزي وباقي الدعوة عربي. الكارت: دعوة خاصة / بقلوب
    // تملؤها المودة والحب / تتشرف عائلة الدكتور زيدان عبدالدائم بدعوتكم لحضور حفل زفاف
    // ابنتهم أرجوان. الموعد والمكان: وذلك بمشيئة الله تعالى يوم الخميس الموافق 12/11/2026
    // عند الساعة 7:30 في قاعة قلوريا. المكان: قاعة قلوريا للمناسبات الاجتماعية — طرابلس.
    // من غير تأكيد حضور وصور ضيوف. بيتعمل بس لو الدعوة لسه مسودة (Groom & Bride).
    name: 'G1L8BxQ-orjwan-mohammed',
    shortId: 'G1L8BxQ',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const hidden = [...new Set([...(inv.hiddenSections || []).filter((k) => k !== 'map' && k !== 'countdown'), 'rsvp', 'guestPhotos'])];
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: hidden, timeline: inv.timeline, name: inv.name,
        groomName: 'Dr. Mohammed', groomNameAr: 'Dr. Mohammed',
        brideName: 'Orjwan', brideNameAr: 'Orjwan',
        venueName: 'قاعة قلوريا للمناسبات الاجتماعية', venueCity: 'طرابلس',
        venueAddress: 'طرابلس',
        venueMapQuery: 'https://maps.app.goo.gl/mx3Gfuy2yGDNfJz46',
        weddingDate: '2026-11-12', weddingTime: '19:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.hiddenSections = hidden;
      set['customizations.texts'] = {
        ...(c.texts || {}),
        lg79: 'Orjwan', lg80: '&', lg3: 'Dr. Mohammed', lg4: 'Wedding Day',
        lg26: 'Orjwan & Dr. Mohammed',
        lg9: 'دعوة خاصة',
        lg10: 'بقلوب تملؤها المودة والحب',
        lg40: 'تتشرف عائلة الدكتور زيدان عبدالدائم',
        lg41: 'بدعوتكم لحضور حفل زفاف ابنتهم أرجوان',
        lg15: 'وذلك بمشيئة الله تعالىٰ',
        lg16: 'يوم الخميس الموافق 12/11/2026',
        lg17: 'عند الساعة 7:30 مساءً',
        lg18: 'في قاعة قلوريا',
        lg20: 'مكان الحفل',
      };
      return set;
    },
  },
  {
    // Dcx7Jny — أفراح عائلات السنور وأبو المجد وآل عبد اللطيف (فرحين في ليلة واحدة؛
    // custom-invitations/Dcx7Jny.js بيعرض الصفحة). هنا بيانات الدعوة عشان لوحة العميل
    // والعنوان: الخميس 19/11/2026 بعد العشاء (7 مساءً)، كفر الشيخ. بيتعمل بس لو لسه مسودة.
    name: 'Dcx7Jny-double-wedding',
    shortId: 'Dcx7Jny',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Mahmoud & Tarek', groomNameAr: 'محمود وطارق',
        brideName: 'Zeinab & Azza', brideNameAr: 'زينب وعزة',
        venueName: 'مكان الحفل', venueCity: 'كفر الشيخ',
        venueMapQuery: 'https://maps.app.goo.gl/2BAnL5vjDAa4hhcW9',
        weddingDate: '2026-11-19', weddingTime: '19:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      return set;
    },
  },
  {
    // vma4JMh (Ivory Swans بشكله الإنجليزي — custom-invitations/vma4JMh.js) — إسلام وبسنت
    // بطلب المالك (2026-11-03): الأسامي على الغلاف Islam & Basant، والفرح الأحد 20/12/2026
    // (الاستقبال 4:30 العصر — العدّاد لحد الساعة دي)، في Bait Yazd — شبرامنت، أبو النمرس
    // بلينك الخريطة اللي بعته. الخريطة نفسها على إحداثيات الـ plus code بتاع اللينك
    // (W5HX+26F → 29.9275625,31.1980469): اسم المكان لوحده كان بيطلّع خريطة القاهرة كلها.
    // والد العريس هشام عبيد ووالد العروسة محمد حسين؛ سطر "عائلات العدوي وعائلات حسانين"
    // (كلام القالب) مستخبي لحد ما المالك يبعت أسامي العائلتين. فورم تأكيد الحضور بالعربي،
    // وخانة "حساسية الأكل" بقت "اترك لنا رسالة". بيتعمل بس لو الدعوة لسه مسودة (Groom & Bride).
    name: 'vma4JMh-islam-basant',
    shortId: 'vma4JMh',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'ivory-swans' && inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/qEbLamzXHEeLJQ3GA';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Islam', groomNameAr: 'إسلام',
        brideName: 'Basant', brideNameAr: 'بسنت',
        venueName: 'Bait Yazd', venueCity: 'Shubra Ment, Abu El Numrus',
        venueMapQuery: link,
        weddingDate: '2026-12-20', weddingTime: '16:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=29.9275625,31.1980469&z=16&output=embed';
      set.venueMapDirectLink = link;
      set['customizations.texts'] = {
        ...(c.texts || {}),
        // الغلاف
        '1779566247730000001__1': 'Islam',
        '1779566247730000001__2': 'Basant',
        '1779566247730000003': '20.12.2026',
        // تحت نتيجة "احفظ الموعد"
        iv40: 'الأحد ٢٠ / ١٢ / ٢٠٢٦',
        // الآباء
        iv24: 'هشام عبيد',
        iv26: 'محمد حسين',
        // تحت اسم المكان في كارت الخريطة (كان "دار الحرس الجهوري" بتاع القالب)
        iv30: 'Shubra Ment, Abu El Numrus, Egypt',
      };
      set['customizations.hidden'] = [...new Set([...(c.hidden || []), 'iv22'])];
      set['customizations.rsvp'] = {
        ...(c.rsvp || {}),
        title: 'شرّفنا بتأكيد حضورك',
        intro: 'وجودك معنا يكمّل فرحتنا',
        nameLabel: 'اسمك',
        yesLabel: 'سأحضر بإذن الله',
        noLabel: 'أعتذر عن الحضور',
        foodLabel: 'اترك لنا رسالة',
        submit: 'تأكيد الحضور',
      };
      return set;
    },
  },
  {
    // vma4JMh — المالك بعت تهجية الأسامي بالإنجليزي (2026-11-04): Eslam & Bassant مش
    // Islam & Basant، "من بره الكارت ومن جوه ومن كل حتة": أسامي الدعوة (عنوان كارت
    // المشاركة وتاب المتصفح)، والغلاف، وأي نص في الدعوة فيه التهجية القديمة. الأسامي
    // بالعربي (إسلام وبسنت) زي ما هي. بيغيّر بس اللي لسه بالتهجية القديمة بالظبط.
    name: 'vma4JMh-eslam-bassant',
    shortId: 'vma4JMh',
    select: 'customizations groomName brideName name',
    when: (c, inv) => inv.groomName === 'Islam' || inv.brideName === 'Basant'
      || /\b(?:Islam|Basant)\b/.test(JSON.stringify([inv.name, c.texts, c.added, c.share])),
    apply(c, inv) {
      const OLD = /\b(?:Islam|Basant)\b/;
      const fix = (s) => String(s).replace(/\bIslam\b/g, 'Eslam').replace(/\bBasant\b/g, 'Bassant');
      const set = {};
      if (inv.groomName === 'Islam') set.groomName = 'Eslam';
      if (inv.brideName === 'Basant') set.brideName = 'Bassant';
      if (OLD.test(inv.name || '')) set.name = fix(inv.name);
      const texts = c.texts || {};
      if (Object.values(texts).some((t) => typeof t === 'string' && OLD.test(t))) {
        set['customizations.texts'] = Object.fromEntries(Object.entries(texts)
          .map(([k, v]) => [k, typeof v === 'string' ? fix(v) : v]));
      }
      const added = Array.isArray(c.added) ? c.added : [];
      if (added.some((a) => a && typeof a.text === 'string' && OLD.test(a.text))) {
        set['customizations.added'] = added.map((a) => (a && typeof a.text === 'string' ? { ...a, text: fix(a.text) } : a));
      }
      const share = c.share || {};
      if (OLD.test(share.title || '') || OLD.test(share.description || '')) {
        set['customizations.share'] = { ...share, title: fix(share.title || ''), description: fix(share.description || '') };
      }
      return set;
    },
  },
  {
    // qosQhk1 (Champagne Lace عربي) — المالك (2026-11-04): عنوان كارت لينك المشاركة
    // "دعوة حفل زفاف عبدالشافي الغامدي" بدل "دعوة فرح عبدالشافي الغامدي و فتون الشامخي"
    // (الاسم لازق زي ما العميل كاتبه في الدعوة). الوصف (التاريخ والمكان) زي ما هو، والعنوان
    // بيتعدّل من "كارت المشاركة" في المحرر. بيتعمل بس لو مفيش عنوان مكتوب والدعوة
    // ماتعدّلتش بعد الطلب — فلو العميل غيّره أو مسحه بعد كده مابنرجّعوش.
    name: 'qosQhk1-share-title',
    shortId: 'qosQhk1',
    select: 'customizations updatedAt',
    when: (c, inv) => !((c.share || {}).title) && new Date(inv.updatedAt || 0) < new Date('2026-11-04T03:00:00Z'),
    apply: (c) => ({ 'customizations.share': { ...(c.share || {}), title: 'دعوة حفل زفاف عبدالشافي الغامدي' } }),
  },
  {
    // G1L8BxQ — المالك (2026-11-04): "أرجوان" في سطر لوحده وبخط أكبر تحت "بدعوتكم لحضور حفل
    // زفاف ابنتهم" — السطر نفسه (g1b) بيتحط في custom-invitations/G1L8BxQ.js، وهنا بنشيل الاسم
    // من آخر السطر اللي فوقه. بيتعمل بس لو السطر لسه زي ما احنا كاتبينه بالظبط.
    name: 'G1L8BxQ-bride-own-line',
    shortId: 'G1L8BxQ',
    when: (c) => (c.texts || {}).lg41 === 'بدعوتكم لحضور حفل زفاف ابنتهم أرجوان',
    apply: (c) => ({ 'customizations.texts': { ...(c.texts || {}), lg41: 'بدعوتكم لحضور حفل زفاف ابنتهم' } }),
  },
  {
    // DBywdm2 (custom-invitations/DBywdm2.js بيعرض الصفحة كلها) — دعوة "صدف" بطلب المالك
    // (2026-11-05). هنا بيانات الدعوة عشان لوحة العميل وملف التقويم يبقوا زي الصفحة: نفس كلام
    // التصميم (Cornelia & James) لحد ما المالك يبعت التعديلات. بيتعمل بس لو الدعوة لسه فاضية.
    name: 'DBywdm2-mother-of-pearl',
    shortId: 'DBywdm2',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'James', groomNameAr: 'James',
        brideName: 'Cornelia', brideNameAr: 'Cornelia',
        venueName: 'Villa Aurelia', venueCity: 'Rome, Italy',
        venueMapQuery: 'https://www.google.com/maps/search/?api=1&query=Villa+Aurelia+Rome+Italy',
        weddingDate: '2027-05-20', weddingTime: '16:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      return set;
    },
  },
  {
    // DBywdm2 — المالك بعت كلام الكارت الأساسي (2026-11-06): Ahmed & Faten، الخميس 3/12/2026،
    // Royal Garden · 6th October city. هنا نفس الأسامي والتاريخ والمكان عشان لوحة العميل وصفحة
    // الإحصائيات وملف التقويم يبقوا زي الصفحة. الساعة لسه 4:30 مساءً (أول برنامج اليوم اللي في
    // الصفحة) لحد ما المالك يبعت ميعاد الفرح. بيغيّر الحقول دي بس، ومش بيتعمل غير لو البيانات لسه
    // بتاعة التصميم (James & Cornelia).
    name: 'DBywdm2-ahmed-faten',
    shortId: 'DBywdm2',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'James' && inv.brideName === 'Cornelia',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Ahmed', groomNameAr: 'أحمد',
        brideName: 'Faten', brideNameAr: 'فاتن',
        venueName: 'Royal Garden', venueCity: '6th October city',
        weddingDate: '2026-12-03', weddingTime: '16:30',
      }, { ownsTemplate: true });
      const set = {};
      ['groomName', 'groomNameAr', 'brideName', 'brideNameAr', 'venueName', 'venueCity',
        'venueMapQuery', 'venueMapEmbedSrc', 'venueMapDirectLink', 'weddingDateTime']
        .forEach((k) => { set[k] = data[k]; });
      return set;
    },
  },
  {
    // DBywdm2 — المالك بعت لوكيشن القاعة على جوجل ماب (2026-11-06): Royal Garden، أكتوبر. نفس
    // اللينك اللي على زرار Get Directions في الصفحة، وهنا عشان ملف التقويم ولوحة العميل. بيتعمل بس
    // لو الخريطة لسه على البحث بالاسم اللي حطّه التعديل اللي فوق، فلو العميل غيّرها مابنلمسهاش.
    name: 'DBywdm2-map-link',
    shortId: 'DBywdm2',
    select: 'venueName venueCity venueMapQuery venueMapEmbedSrc venueMapDirectLink',
    when: (c, inv) => inv.venueMapQuery === 'Royal Garden, 6th October city',
    async apply(c, inv) {
      const { resolveMapInput } = require('./mapsLink');
      const LINK = 'https://maps.app.goo.gl/9i2n8wZs99jj6ZMU8';
      const { embedSrc, directLink } = await resolveMapInput({ raw: LINK, venueName: inv.venueName, venueCity: inv.venueCity });
      return { venueMapQuery: LINK, venueMapEmbedSrc: embedSrc, venueMapDirectLink: directLink };
    },
  },
  {
    // DBywdm2 — المالك (2026-11-06) بعت الأغنية بنفسه (ملف) بدل "ميكس رهيب" اللي كانت من مكتبة
    // الموسيقى (التعديل اللي كان حاططها اتشال). الأغنية دلوقتي ملف الدعوة نفسها
    // (client/public/custom/DBywdm2/song.mp3، custom-invitations/DBywdm2.js)، فهنا بنشيل اختيار المكتبة
    // بس لو لسه هو نفس الأغنية اللي احنا حاطينها — لو العميل اختار أغنية تانية بعد كده مابنلمسهاش.
    name: 'DBywdm2-song-owner-file',
    shortId: 'DBywdm2',
    when: (c) => c.audioUrl === 'https://res.cloudinary.com/dxtkmyscw/video/upload/v1790882611/mithaq/library/music/yioeqw9kekdxie32eu2a.mp3',
    apply: () => ({ 'customizations.audioUrl': '' }),
  },
  {
    // DBywdm2 — المالك كتب ميعاد الفرح في الختام (2026-11-07): الساعة 6:00 مساءً. البيانات كانت على 4:30
    // (أول برنامج اليوم اللي كان في التصميم)؛ هنا عشان لوحة العميل والإحصائيات يبقوا زي الدعوة. التاريخ
    // بيتبني بتوقيت السيرفر زي buildInvitationDataFromRequest بالظبط. بيتعمل بس لو لسه 4:30.
    name: 'DBywdm2-time-6pm',
    shortId: 'DBywdm2',
    select: 'groomName weddingDateTime',
    when: (c, inv) => {
      if (inv.groomName !== 'Ahmed' || !inv.weddingDateTime) return false;
      const d = new Date(inv.weddingDateTime);
      return d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() === 3 && d.getHours() === 16 && d.getMinutes() === 30;
    },
    apply: () => ({ weddingDateTime: new Date(2026, 11, 3, 18, 0, 0) }),
  },
  {
    // G1L8BxQ — المالك بعت لوكيشن صالة قلوريا للمناسبات الاجتماعية (2026-11-04). الدبوس القديم كان
    // على نفس الإحداثيات بس من غير اسم الصالة، والاسم الوحيد اللي باين جنبه "قاعة فيدا". دلوقتي
    // الخريطة هي تضمين المالك نفسه (المكان باسمه، الخريطة العادية مش القمر الصناعي، وبالعربي)،
    // و"اعرف الطريق" بيفتح لينكه. بيتعمل بس لو الخريطة لسه على اللينك القديم.
    name: 'G1L8BxQ-exact-map',
    shortId: 'G1L8BxQ',
    select: 'venueMapQuery venueMapEmbedSrc venueMapDirectLink',
    when: (c, inv) => inv.venueMapDirectLink === 'https://maps.app.goo.gl/mx3Gfuy2yGDNfJz46',
    apply: () => ({
      venueMapQuery: 'https://maps.app.goo.gl/f5UXnL5iVY1Rf7xj9',
      venueMapDirectLink: 'https://maps.app.goo.gl/f5UXnL5iVY1Rf7xj9',
      venueMapEmbedSrc: 'https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d2062.5418673648164!2d13.2370507!3d32.8333614!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x13a893001038270b%3A0x153337343bc6a4ee!2z2LXYp9mE2Kkg2YLZhNmI2LHZitinINmE2YTZhdmG2KfYs9io2KfYqiDYp9mE2KfYrNiq2YXYp9i52YrYqQ!5e0!3m2!1sar!2sly!4v1793754680147!5m2!1sar!2sly',
    }),
  },
  {
    // j4jpczb (custom-invitations/j4jpczb.js بيعرض الصفحة كلها) — دعوة ساري وسونا بطلب المالك
    // (2026-11-05). هنا بيانات الدعوة عشان لوحة العميل والإحصائيات وتأكيد الحضور وملف التقويم:
    // السبت 5/12/2026 الساعة 7:30 مساءً (وصول المعازيم)، مطعم درج الياسمين — عود ميثا، دبي،
    // ورفع صور الضيوف شغال. بيتعمل بس لو الدعوة لسه فاضية (Groom & Bride).
    name: 'j4jpczb-sari-sona',
    shortId: 'j4jpczb',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/Rnd2ugLWjWuqQxheA';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Sari', groomNameAr: 'ساري',
        brideName: 'Sona', brideNameAr: 'سونا',
        venueName: 'Daraj Al Yasmine Restaurant', venueCity: 'Dubai',
        venueAddress: 'Metha Plaza, Oud Metha, Dubai',
        venueMapQuery: link,
        weddingDate: '2026-12-05', weddingTime: '19:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      // لينك الآيفون (g_st=iw) مالوش إحداثيات — الخريطة على اسم المطعم نفسه (بتطلع كارته واسمه)
      set.venueMapEmbedSrc = 'https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1sDaraj+Al+Yasmine+Restaurant,+Oud+Metha,+Dubai!6i17';
      set.venueMapDirectLink = link;
      set['guestExtras.photos'] = true;
      return set;
    },
  },
  {
    // J3dUWhh — المالك (2026-11-28): الجدول الجديد بيبدأ 1:30 الضهر (استقبال الضيوف) لحد 5:00 — العدّاد والتقويم
    // من 1:30 بدل 11:30. مرة واحدة (لو الميعاد لسه 11:30).
    name: 'J3dUWhh-start-1330',
    shortId: 'J3dUWhh',
    select: 'weddingDateTime',
    when: (c, inv) => { const d = new Date(inv.weddingDateTime); return d.getHours() === 11 && d.getMinutes() === 30; },
    apply: () => ({ weddingDateTime: new Date(2026, 11, 12, 13, 30, 0) }),
  },
  {
    // j4jpczb — المالك (2026-11-05): الأغنية "ألف الصلاة وألف السلام" لحسين الجسمي من مكتبة
    // الموسيقى (المالك رافعها من لوحة التحكم) — كأن العميل اختارها من تبويب الموسيقى في المحرر.
    // بيتعمل بس لو مفيش أغنية متختارة، فلو العميل غيّرها بعد كده مابنرجّعهاش.
    name: 'j4jpczb-song-aljasmi',
    shortId: 'j4jpczb',
    when: (c) => !c.audioUrl,
    apply: () => alfSalatSong('j4jpczb-song-aljasmi'),
  },
  {
    // j4jpczb — العريس بيتكتب Sary مش Sari (بطلب المالك 2026-11-07). الصفحة نفسها في
    // custom-invitations/j4jpczb.html؛ ده الاسم في اللوحة والإحصائيات وعنوان اللينك.
    name: 'j4jpczb-sary',
    shortId: 'j4jpczb',
    select: 'customizations groomName',
    when: (c, inv) => inv.groomName === 'Sari',
    async apply() {
      return { groomName: 'Sary' };
    },
  },
  {
    // mHdbDd1 (Champagne Lace، غلاف الباب في custom-invitations/mHdbDd1.js) — بطلب المالك
    // (2026-11-08) كلام كارت العيلة: عربي، سامح وسارة، الجمعة 25/12/2026 الساعة 8 مساءً،
    // قاعة التوليب — دار الدفاع الجوي، مصر الجديدة (الخريطة على دار الدفاع الجوي، شارع
    // النزهة). "السعدوني" مش "السعدوفي" زي ما المالك قال. الأسامي بالألقاب في الكارت بس
    // (cl3/cl5) — اسم الدعوة وعنوان اللينك "سامح و سارة".
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة ومحدش كتب في الكارت.
    name: 'mHdbDd1-sameh-sara',
    shortId: 'mHdbDd1',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'champagne-lace' && inv.groomName === 'Groom'
      && inv.brideName === 'Bride' && !((c.texts || {}).cl1),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'سامح', groomNameAr: 'سامح',
        brideName: 'سارة', brideNameAr: 'سارة',
        venueName: 'قاعة التوليب', venueCity: 'دار الدفاع الجوي - مصر الجديدة',
        venueMapQuery: '30.0759354,31.3379696',
        weddingDate: '2026-12-25', weddingTime: '20:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set['customizations.texts'] = {
        ...(c.texts || {}),
        cl1: 'يتشرف عقيد مهندس عبد الله عزازي وعقيد ياسر السعدوني',
        cl2: 'بدعوتكم لمشاركتهم فرحة زفاف نجليهما',
        cl3: 'دكتور مهندس سامح',
        cl5: 'دكتورة سارة',
        cl9: 'يوم الجمعة',
        cl10: 'في تمام الساعة الثامنة مساءً',
        cl13: 'بمشاركتكم لنا فرحتنا، تكتمل سعادتنا',
        cl14: 'وتزداد حياتنا بهجةً وسرورًا',
      };
      return set;
    },
  },
  {
    // mHdbDd1 — المالك (2026-11-08) رجّع آية سورة الروم في كارت الآية بدل دعاء "بارك الله
    // لكما..." اللي كان التعديل اللي فوق حاطه (cl91–cl93). بيتشالوا بس لو لسه هما نفس الدعاء.
    name: 'mHdbDd1-verse-back',
    shortId: 'mHdbDd1',
    select: 'customizations',
    when: (c) => (c.texts || {}).cl91 === 'بَارَكَ اللَّهُ لَكُمَا'
      && (c.texts || {}).cl92 === 'وَبَارَكَ عَلَيْكُمَا' && (c.texts || {}).cl93 === 'وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ',
    apply(c) {
      const texts = { ...(c.texts || {}) };
      delete texts.cl91; delete texts.cl92; delete texts.cl93;
      return { 'customizations.texts': texts };
    },
  },
  {
    // mHdbDd1 — المالك (2026-11-08) شال قسم ألبوم الصور ("ذكرياتنا" — صور القالب الافتراضية،
    // تلات صور ظاهرين). نفس مفتاح "إخفاء قسم" بتاع المحرر (hiddenSections: 'album')، فصاحبها
    // يقدر يرجّعه. بيتعمل بس لو الألبوم لسه ظاهر وبصور القالب (محدش رفع صور cl62–cl65) —
    // لو رجّعه بصوره هو مابنلمسوش.
    name: 'mHdbDd1-no-album',
    shortId: 'mHdbDd1',
    select: 'customizations hiddenSections templateId',
    when: (c, inv) => inv.templateId === 'champagne-lace' && !(inv.hiddenSections || []).includes('album')
      && !['cl62', 'cl63', 'cl64', 'cl65'].some((id) => (c.images || {})[id]),
    apply(c, inv) {
      return { hiddenSections: [...(inv.hiddenSections || []), 'album'] };
    },
  },
  {
    // mHdbDd1 — المالك (2026-11-08): الأسامي في أول كارت بالإنجليزي زي الدعوة الإنجليزي
    // (Dr. Eng. Sameh & Dr. Sara — الشكل في custom-invitations/mHdbDd1.js)، والعدّاد بقى
    // كارت التاريخ بخط كبير (cl30 فوق "يوم زفافنا"، cl41 الساعة تحت التاريخ)، وقسم
    // "أكّد حضورك" اتشال بمفتاح إخفاء القسم بتاع المحرر (hiddenSections: 'rsvp').
    // بيتعمل بس لو الأسامي لسه بالعربي اللي حطّه التعديل الأول ومحدش غيّرها.
    name: 'mHdbDd1-english-names-datecard',
    shortId: 'mHdbDd1',
    select: 'customizations hiddenSections',
    when: (c) => (c.texts || {}).cl3 === 'دكتور مهندس سامح' && (c.texts || {}).cl5 === 'دكتورة سارة',
    apply(c, inv) {
      const hidden = inv.hiddenSections || [];
      return {
        'customizations.texts': {
          ...(c.texts || {}),
          cl3: 'Dr. Eng. Sameh',
          cl4: '&',
          cl5: 'Dr. Sara',
          cl30: 'نتشرف بحضوركم',
          cl41: 'في تمام الساعة الثامنة مساءً',
        },
        hiddenSections: hidden.includes('rsvp') ? hidden : [...hidden, 'rsvp'],
      };
    },
  },
  {
    // mHdbDd1 — المالك (2026-11-08) بعت الأغنية بنفسه (ملف) مكان الأغنية اللي كانت مرفوعة من المحرر.
    // الأغنية دلوقتي ملف الدعوة نفسها (client/public/custom/mHdbDd1/song.mp3، custom-invitations/mHdbDd1.js)،
    // فهنا بنشيل الأغنية المرفوعة بس لو لسه هي نفسها — لو العميل اختار أغنية تانية بعد كده مابنلمسهاش.
    name: 'mHdbDd1-song-owner-file',
    shortId: 'mHdbDd1',
    when: (c) => c.audioUrl === 'https://res.cloudinary.com/dxtkmyscw/video/upload/v1794101504/mithaq/users/6ac259d576f8e4b7f5938280/audio/ylm93quecw8riucddzau.mp3',
    apply: () => ({ 'customizations.audioUrl': '', 'customizations.audioStart': 0, 'customizations.audioEnd': 0 }),
  },
  {
    // lqxsipV (custom-invitations/lqxsipV.js بيعرض الصفحة كلها) — دعوة هاجر ونور بطلب المالك
    // (2026-11-08). هنا بيانات الدعوة عشان لوحة العميل والإحصائيات وتأكيد الحضور وعنوان اللينك:
    // الفرح السبت 12/12/2026 الساعة 5 مساءً في هيلتون بيراميدز جولف (كتب الكتاب 4/12 في الصفحة نفسها).
    // بيتعمل بس لو الدعوة لسه فاضية (Groom & Bride).
    name: 'lqxsipV-hagar-nour',
    shortId: 'lqxsipV',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/x86DDYn19JRmv48b9';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Nour', groomNameAr: 'نور',
        brideName: 'Hagar', brideNameAr: 'هاجر',
        venueName: 'Hilton Pyramids Golf', venueCity: '6th of October',
        venueAddress: 'El Wahat Road, 6th of October City, Giza',
        venueMapQuery: link,
        weddingDate: '2026-12-12', weddingTime: '17:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      set.venueMapEmbedSrc = 'https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1sHilton+Pyramids+Golf,+6th+of+October!6i16';
      set.venueMapDirectLink = link;
      return set;
    },
  },
  {
    // G55weuy — بطلب المالك (2026-11-09): تحت الاسم الكبير "خلود و بلال" تتكتب أسامي العيلتين بدل الأسامي كاملة.
    // بس لو السطر لسه زي ما اتحط أول مرة (لو العميلة غيّرته من المحرر مابنلمسوش).
    name: 'G55weuy-family-names',
    shortId: 'G55weuy',
    when: (c) => !!(c.texts && c.texts.pp8 === 'خلود البغدادي  ·  بلال صبري'),
    apply: () => ({ 'customizations.texts.pp8': 'عائلة البغدادي  ·  عائلة صبري' }),
  },
  {
    // MslhLFz (Pearl Peony EN) — بطلب المالك (2026-11-09): "Kindly let us know at your earliest convenience."
    // كانت سطر وتحته كلمة واحدة لوحدها ("convenience.") — بقت سطرين: "Kindly let us know" / "at your earliest
    // convenience." (السطر الجديد \n بيتعرض pre-wrap — utils/customizations.js setTextOn). بس لو النص لسه زي ما العميل كتبه.
    name: 'MslhLFz-rsvp-intro-two-lines',
    shortId: 'MslhLFz',
    when: (c) => !!(c.texts && c.texts.pp52 === 'Kindly let us know at your earliest convenience.'),
    apply: () => ({ 'customizations.texts.pp52': 'Kindly let us know\nat your earliest convenience.' }),
  },
  ...[['ErcJsBi', null], ['wImbSsn', null], ['MslhLFz', 30]].map(([sid, fetched]) => ({
    // فحوصات النشر بتاعتنا (2026-11-25) فتحت /i/<id> كذا مرة بـ curl وزوّدت viewCount (العدّاد ده بيعدّ أي فتحة حتى
    // البوتات). ErcJsBi و wImbSsn: العدّاد = مجموع InvitationDay.views (الضيوف الحقيقيين بس — زي 7j2tOWl).
    // MslhLFz (دعوة شغالة من بدري): بنشيل بس عدد فتحاتنا (~30) ومن غير ما ينزل عن مجموع الضيوف الحقيقيين.
    // مرة واحدة (fixes.viewResync20261125).
    name: `${sid}-views-resync-20261125`,
    shortId: sid,
    select: 'customizations viewCount fixes',
    when: (c, inv) => !(inv.fixes && inv.fixes.viewResync20261125),
    async apply(c, inv) {
      const InvitationDay = require('../models/InvitationDay');
      const days = await InvitationDay.find({ shortId: sid }).select('views').lean();
      const real = days.reduce((a, d) => a + (d.views || 0), 0);
      const next = fetched == null ? real : Math.max(real, (inv.viewCount || 0) - fetched);
      await Invitation.collection.updateOne({ shortId: sid }, { $set: { 'fixes.viewResync20261125': new Date() } });
      console.log(`[oneOffFix] ${sid} viewCount ${inv.viewCount} → ${next} (real guests ${real})`);
      return { viewCount: next };
    },
  })),
  {
    // eHbQM45 (Pearl Peony) — بطلب المالك (2026-11-26): "يسعدنا أن ندعوكم لمشاركتنا فرحتنا" كانت لازقة جنب الآية في نفس
    // السطر — بقت في سطر لوحدها تحت الآية (الجملة كاملة). بس لو النص لسه زي ما العميل كتبه.
    name: 'eHbQM45-phrase-under-verse',
    shortId: 'eHbQM45',
    // (الآية نفسها بتفضل بحروفها زي ما العميل كتبها — بنضيف سطر جديد بس قبل "يسعدنا")
    when: (c) => !!(c.texts && typeof c.texts.pp6 === 'string' && c.texts.pp6.startsWith('﴿')
      && /﴾ يسعدنا أن ندعوكم لمشاركتنا فرحتنا$/.test(c.texts.pp6) && c.texts.pp6.indexOf('\n') === -1),
    apply: (c) => ({ 'customizations.texts.pp6': c.texts.pp6.replace('﴾ يسعدنا', '﴾\nيسعدنا') }),
  },
  {
    // 0xhVkwb (Velvet Voice — د/خالد و ريان) — بطلب المالك (2026-11-30): الساعة (vv7 — "الساعة الثامنة مساءً")
    // اتمسحت بالغلط من المحرر — بترجع. باقي الأجزاء المحذوفة زي ما هي.
    name: '0xhVkwb-restore-time',
    shortId: '0xhVkwb',
    when: (c) => Array.isArray(c.hidden) && c.hidden.includes('vv7'),
    apply: (c) => ({ 'customizations.hidden': c.hidden.filter((id) => id !== 'vv7') }),
  },
  {
    // 9BWH1rw (Ivory Swans، إنجليزي) — بطلب المالك (2026-11-30): السطر اللي تحت نتيجة الشهر بالظبط زي ما كتبه
    // (الساعة من 4 لـ 8). بس لو لسه مفيش نص مكتوب بإيده على السطر ده.
    name: '9BWH1rw-date-line-4-to-8',
    shortId: '9BWH1rw',
    when: (c) => !(c.texts && typeof c.texts.iv40 === 'string'),
    apply: () => ({ 'customizations.texts.iv40': '18 December 2026 - Starting at 4 PM : 8 PM' }),
  },
  {
    // MslhLFz — بطلب المالك (2026-11-25): الجملة اللي على الغلاف قبل فتح الدعوة كانت "With all our love," بس —
    // كمّلناها: "With all our love," / "we invite you to share our joy" (سطرين). بس لو النص لسه زي ما العميل كتبه.
    name: 'MslhLFz-cover-share-our-joy',
    shortId: 'MslhLFz',
    when: (c) => !!(c.texts && c.texts.pp1 === 'With all our love,'),
    apply: () => ({ 'customizations.texts.pp1': 'With all our love,\nwe invite you to share our joy' }),
  },
  {
    // G55weuy (Pearl Peony + custom-invitations/G55weuy.js) — خطوبة خلود البغدادي وبلال صبري بطلب المالك
    // (2026-11-09، عميلة من السعودية): عربي، خطوبة، السبت 12/12/2026، منتجع أوراق 2 — ديراب، الرياض،
    // وتأكيد الحضور + التهنئة الصوتية + رفع صور الضيوف. الساعة لسه مش متبعتة (20:00 مؤقتًا ومستخبية في الدعوة).
    // الأسامي الكبيرة "خلود و بلال" بترتيب المالك (خلود الأول)، وتحتها الأسامي كاملة.
    // البرنامج ولوحة ألوان اللبس مستخبيين (مفيش تفاصيل). بيتعمل بس لو الدعوة لسه فاضية (Groom & Bride).
    name: 'G55weuy-kholoud-bilal',
    shortId: 'G55weuy',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/wQsYe26vbVgvdrTY6';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'engagement',
        hiddenSections: ['timeline', 'dressCode'], timeline: inv.timeline, name: inv.name,
        groomName: 'Bilal', groomNameAr: 'بلال صبري',
        brideName: 'Kholoud', brideNameAr: 'خلود البغدادي',
        venueName: 'منتجع أوراق ٢', venueCity: 'ديراب، الرياض',
        venueAddress: 'ديراب، الرياض',
        venueMapQuery: link,
        weddingDate: '2026-12-12', weddingTime: '20:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.occasionType = 'engagement';
      set.hiddenSections = ['timeline', 'dressCode'];
      set.venueMapEmbedSrc = 'https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s%D9%85%D9%86%D8%AA%D8%AC%D8%B9+%D8%A3%D9%88%D8%B1%D8%A7%D9%82%D8%8C+%D8%AF%D9%8A%D8%B1%D8%A7%D8%A8,+Riyadh!6i16';
      set.venueMapDirectLink = link;
      set['guestExtras.voice'] = true;
      set['guestExtras.photos'] = true;
      // الأسامي على الظرف وجوه الدعوة: خلود الأول (زي ما المالك كتبها)، والأسامي كاملة تحتها
      set['customizations.texts.pp2'] = 'خلود';
      set['customizations.texts.pp62'] = 'بلال';
      set['customizations.texts.pp7'] = 'خلود';
      set['customizations.texts.pp63'] = 'بلال';
      set['customizations.texts.pp8'] = 'خلود البغدادي  ·  بلال صبري';
      set['customizations.texts.pp56'] = 'كلمة للخطيبين — اختياري';
      return set;
    },
  },
  {
    // r1X0Neh (Blossom & Oud + custom-invitations/r1X0Neh.js) — بطلب المالك (2026-11-09): الفرح الاتنين
    // 23/11/2026 الساعة 7 مساءً (العدّاد والتقويم عليها)، Pyramids Palace Venue — كفر الجبل، الهرم، الجيزة،
    // بلينك الخريطة اللي بعته. العريس محمد والعروسة ميادة. جدول المواعيد مستخبي (مفيش تفاصيل لسه).
    // بيتعمل بس لو الدعوة لسه فاضية (Groom & Bride في قاعة Venue).
    name: 'r1X0Neh-pyramids-palace',
    shortId: 'r1X0Neh',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'blossom-oud' && inv.groomName === 'Groom' && inv.brideName === 'Bride' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/FgC7U2m9YBkvynqR6';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: ['timeline'], timeline: inv.timeline, name: inv.name,
        groomName: 'Mohamed', groomNameAr: 'محمد', brideName: 'Mayada', brideNameAr: 'ميادة',
        venueName: 'Pyramids Palace Venue', venueCity: 'Kafr El Gabal, Haram, Giza',
        venueMapQuery: link,
        weddingDate: '2026-11-23', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.hiddenSections = ['timeline'];
      set.venueMapDirectLink = link;
      // الدبوس على القاعة نفسها (Plus Code 7GXHX42V+QMX من لينك المالك)
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=29.9519875,31.1442344&z=16&hl=ar&output=embed';
      return set;
    },
  },
  {
    // qWn9kOE (custom-invitations/qWn9kOE.js بيعرض الصفحة كلها — نسخة من دعوة "صدف" DBywdm2) — بطلب المالك
    // (2026-11-10): Abdallah & Hoda، الأربعاء 25/11/2026 الساعة 7 المسا (لحد 12)، The Palace — العجوزة،
    // بلينك الخريطة اللي بعته. هنا البيانات عشان لوحة العميل والإحصائيات. بس لو الدعوة لسه فاضية.
    name: 'qWn9kOE-abdallah-hoda',
    shortId: 'qWn9kOE',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/nGBXegvuafb3CZD57';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Abdallah', groomNameAr: 'عبدالله', brideName: 'Hoda', brideNameAr: 'هدى',
        venueName: 'The Palace', venueCity: 'Agouza, Giza',
        venueMapQuery: link,
        weddingDate: '2026-11-25', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      set.venueMapDirectLink = link;
      // الدبوس على القاعة نفسها (Plus Code 8G2H3632+WXG من لينك المالك)
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=30.0548125,31.2024531&z=16&output=embed';
      return set;
    },
  },
  {
    // qWn9kOE — المالك (2026-11-10): مكان القاعة "The Palace — 6 أكتوبر" (مش العجوزة) بلينكه الجديد. بس لو لسه العجوزة.
    name: 'qWn9kOE-palace-october',
    shortId: 'qWn9kOE',
    select: 'customizations venueCity',
    when: (c, inv) => inv.venueCity === 'Agouza, Giza',
    apply: () => ({ venueCity: '6th of October City', venueMapDirectLink: 'https://maps.app.goo.gl/aXFeeiKDkyhHy9jp8' }),
  },
  {
    // gqwYc45 (custom-invitations/gqwYc45.js بيعرض الصفحة كلها — نسخة من فيديو المالك AR.mp4) — بطلب المالك (2026-11-11):
    // Abdelrahman & Rawan، الجمعة 4/12/2026 الساعة 7 مساءً، Dusit Thani Cairo — Palms Ballroom. هنا البيانات عشان لوحة العميل
    // والعدّاد. بس لو الدعوة لسه فاضية (Groom & Bride).
    name: 'gqwYc45-abdelrahman-rawan',
    shortId: 'gqwYc45',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://www.google.com/maps/search/?api=1&query=Dusit+Thani+LakeView+Cairo';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'Abdelrahman', groomNameAr: 'عبدالرحمن', brideName: 'Rawan', brideNameAr: 'روان',
        venueName: 'Dusit Thani Cairo', venueCity: 'Palms Ballroom',
        venueMapQuery: link,
        weddingDate: '2026-12-04', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      set.venueMapDirectLink = link;
      return set;
    },
  },
  {
    // lcqdxr6 — المالك (2026-11-11): العريس حسان (Hassan — مش حسن) والعروسة إيمان (Iman — مش Imène)، والعريس الأول
    // (كانت إيمان في خانة العريس عشان تطلع الأول). بيتعمل بس لو لسه Imène / Hassan.
    name: 'lcqdxr6-hassan-iman',
    shortId: 'lcqdxr6',
    select: 'customizations groomName brideName',
    when: (c, inv) => inv.groomName === 'Imène' && inv.brideName === 'Hassan',
    apply: () => ({ groomName: 'Hassan', groomNameAr: 'حسان', brideName: 'Iman', brideNameAr: 'إيمان' }),
  },
  {
    // lqxsipV — المالك (2026-11-12): الفرح الساعة 4 مساءً مش 5 (العدّاد والبيانات ولوحة العميل) — نفس اليوم 12/12/2026. مرة واحدة.
    name: 'lqxsipV-time-4pm',
    shortId: 'lqxsipV',
    select: 'customizations weddingDateTime',
    when: (c, inv) => {
      if (!inv.weddingDateTime) return false;
      const iso = new Date(inv.weddingDateTime).toISOString();
      return iso.slice(0, 10) === '2026-12-12' && iso !== '2026-12-12T16:00:00.000Z';
    },
    apply: () => ({ weddingDateTime: new Date('2026-12-12T16:00:00.000Z') }),
  },
  {
    // gqwYc45 — المالك (2026-11-12): الفرح الساعة 6:30 مساءً (قبلها 5 ثم 5:30 يوم 11/11 — الاسم اتغيّر عشان يتعمل مرة تانية
    // ومايتخانقش مع القديم). العدّاد والبيانات. نفس اليوم 4/12/2026. مرة واحدة.
    name: 'gqwYc45-time-630pm',
    shortId: 'gqwYc45',
    select: 'customizations weddingDateTime',
    when: (c, inv) => {
      if (!inv.weddingDateTime) return false;
      const iso = new Date(inv.weddingDateTime).toISOString();
      return iso.slice(0, 10) === '2026-12-04' && iso !== '2026-12-04T18:30:00.000Z';
    },
    apply: () => ({ weddingDateTime: new Date('2026-12-04T18:30:00.000Z') }),
  },
  {
    // gqwYc45 — المالك (2026-11-11): لينك القاعة على جوجل ماب (Dusit Thani LakeView Cairo — شارع التسعين) بدل البحث. مرة واحدة.
    name: 'gqwYc45-map-link',
    shortId: 'gqwYc45',
    select: 'customizations venueMapDirectLink venueName',
    when: (c, inv) => inv.venueMapDirectLink !== 'https://maps.app.goo.gl/PnhJKZBKsvtcNgWJA',
    apply: () => ({ venueMapDirectLink: 'https://maps.app.goo.gl/PnhJKZBKsvtcNgWJA', venueName: 'Dusit Thani LakeView Cairo', venueMapEmbedSrc: 'https://www.google.com/maps?q=Dusit+Thani+LakeView+Cairo,+El-Tessen+street,+Cairo&output=embed' }),
  },
  {
    // r1X0Neh — المالك (2026-11-10، مستعجل): الفرح الساعة 5 مساءً مش 7 (العدّاد والتقويم عليها) — نفس اليوم 23/11/2026.
    // أي ساعة تانية في نفس اليوم (اللايف كان 6 مش 7) → 5. بعد ما تتظبط الشرط مابيتحققش تاني.
    name: 'r1X0Neh-time-5pm',
    shortId: 'r1X0Neh',
    select: 'customizations weddingDateTime',
    when: (c, inv) => {
      if (!inv.weddingDateTime) return false;
      const iso = new Date(inv.weddingDateTime).toISOString();
      return iso.slice(0, 10) === '2026-11-23' && iso !== '2026-11-23T17:00:00.000Z';
    },
    apply: () => ({ weddingDateTime: new Date('2026-11-23T17:00:00.000Z') }),
  },
  {
    // cPcTTdw (قالب Mother of Pearl عربي + custom-invitations/cPcTTdw.js) — بطلب المالك (2026-11-10): النسخة العربي
    // من دعوة عبدالله وهدى (qWn9kOE الأصل): نفس الأسامي والميعاد (الأربعاء 25/11/2026 من 7 لـ 12) والمكان
    // (The Palace — مدينة ٦ أكتوبر) ولينك الخريطة، وسطور الوقت "من ٧ مساءً حتى ١٢ منتصف الليل" زي الأصل.
    // بيتعمل بس لو الدعوة لسه فاضية (العريس/العروسة في Venue).
    name: 'cPcTTdw-abdallah-hoda-ar',
    shortId: 'cPcTTdw',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'mother-of-pearl' && inv.groomNameAr === 'العريس' && inv.brideNameAr === 'العروسة' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/aXFeeiKDkyhHy9jp8';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'Abdallah', groomNameAr: 'عبدالله', brideName: 'Hoda', brideNameAr: 'هدى',
        venueName: 'The Palace', venueCity: 'مدينة ٦ أكتوبر',
        venueMapQuery: link,
        weddingDate: '2026-11-25', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.venueMapDirectLink = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=30.0548125,31.2024531&z=16&output=embed';
      // الوقت زي الأصل: من 7 لحد 12
      set['customizations.texts.mp25'] = 'الأربعاء ٢٥ نوفمبر  |  من ٧ مساءً حتى ١٢ منتصف الليل';
      set['customizations.texts.mp53'] = 'من ٧ مساءً حتى ١٢ منتصف الليل';
      return set;
    },
  },
  {
    // MjTf28R (Pearl Peony) — المالك (2026-11-10): صورة خلفية الظرف "اتمسحت" — الحقيقة إنها اتبدّلت من المحرر بصورة
    // الآية (gxk79tq = خلفية الظرف). بنرجّع الخلفية الأصلية (القيمة الفاضية بتتشال وقت العرض). الآية نفسها بقت
    // فوق الظرف في custom-invitations/MjTf28R.js. بس لو لسه نفس الصورة دي.
    name: 'MjTf28R-cover-bg-back',
    shortId: 'MjTf28R',
    when: (c) => !!(c.images && /p820gdobz2pugjbagpqd/.test(c.images.gxk79tq || '')),
    apply: () => ({ 'customizations.images.gxk79tq': '' }),
  },
  {
    // AxAg1X0 (قالب Mother of Pearl إنجليزي + custom-invitations/AxAg1X0.js) — بطلب المالك (2026-11-12): نسخة من
    // cPcTTdw لإيمان وأحمد (cPcTTdw ماتلمستش). الجمعة 4/12/2026 الساعة 7 مساءً، Jumeirah Hall (رأس البر، دمياط)
    // بلينك المالك. "Our Moments" مخفية (مكانها كارت الخدش في الملف الكاستم). الكلام إنجليزي بكلام المالك.
    // بيتعمل بس لو الدعوة لسه بأسامي البداية (أي قالب) — لو حد كتب أسامي بنفسه مابنلمسهاش.
    name: 'AxAg1X0-eman-ahmed',
    shortId: 'AxAg1X0',
    select: '-__v',
    when: (c, inv) => ['Groom', 'العريس', 'Yusuf', 'يوسف'].includes(inv.groomName || inv.groomNameAr)
      && ['Bride', 'العروسة', 'Amira', 'أميرة'].includes(inv.brideName || inv.brideNameAr),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/qB3FKvyegAiJRceB8';
      const data = await buildInvitationDataFromRequest({
        templateId: 'mother-of-pearl', language: 'en', occasionType: 'wedding',
        hiddenSections: ['gallery'], timeline: [], name: inv.name,
        groomName: 'Ahmed', groomNameAr: 'أحمد', brideName: 'Eman', brideNameAr: 'إيمان',
        venueName: 'Jumeirah Hall', venueCity: 'Ras El Bar, Damietta',
        venueMapQuery: link,
        weddingDate: '2026-12-04', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.templateId = 'mother-of-pearl';
      set.language = 'en';
      set.hiddenSections = ['gallery'];
      set.venueMapDirectLink = link;
      // "شيل كل اللي في قلبها": أي تعديلات قديمة من المحرر (نصوص، صور، مقاسات، تحريك، موسيقى) بتتشال،
      // وبيفضل كلام إيمان وأحمد بس.
      // الكارت: THE WEDDING CELEBRATION / الأسامي / الجمعة 4 ديسمبر 2026 + 7 PM / القاعة / جملة الترحيب
      set.customizations = {
        texts: {
          mp1: 'The Wedding Celebration',
          mp5: 'Friday, December 4th, 2026\n7 PM',
          mp7: '',
          mp4: 'We look forward to celebrating this beautiful evening with you. 🤍',
          mp25: 'Friday, December 4th, 2026  |  7 PM',
          mp53: 'At 7 PM',
        },
      };
      return set;
    },
  },
  {
    // gqwYc45 — المالك (2026-11-12): الأغنية "فرحة" لمحمود العسيلي (ملف المالك → client/public/custom/gqwYc45/song.mp3).
    // الدعوة كان عليها أغنية من مكتبة المحرر (بتغلب على ملف الصفحة) — بتتشال مرة واحدة، بس لو لسه نفس الأغنية دي.
    name: 'gqwYc45-song-farha',
    shortId: 'gqwYc45',
    when: (c) => /jeinzrma9uhcznhatcsi/.test(c.audioUrl || ''),
    apply: () => ({ 'customizations.audioUrl': '', 'customizations.audioStart': 0, 'customizations.audioEnd': 0 }),
  },
  {
    // DBywdm2 — المالك (2026-11-12): الفرح اتنقل — السبت 28/11/2026 الساعة 7 مساءً، LA VIOLA (جاردينيا بلازا – طريق
    // السويس) بلينك جوجل ماب الجديد. عشان لوحة العميل والإحصائيات يبقوا زي الصفحة (الصفحة نفسها في
    // custom-invitations/DBywdm2.html). التاريخ بتوقيت السيرفر زي باقي تعديلات الدعوة دي. مرة واحدة: بس لو لسه
    // على يوم 3 ديسمبر.
    name: 'DBywdm2-la-vola-28nov',
    shortId: 'DBywdm2',
    select: 'groomName weddingDateTime venueName venueCity venueMapQuery venueMapEmbedSrc venueMapDirectLink',
    when: (c, inv) => {
      if (inv.groomName !== 'Ahmed' || !inv.weddingDateTime) return false;
      const d = new Date(inv.weddingDateTime);
      return d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() === 3;
    },
    async apply(c, inv) {
      const { resolveMapInput } = require('./mapsLink');
      const LINK = 'https://maps.app.goo.gl/gr6hoGZo26Ss4e229';
      const venueName = 'LA VIOLA';
      const venueCity = 'Gardenia Plaza, Suez Road';
      let embedSrc = 'https://www.google.com/maps?q=30.0791305,31.3992996&z=16&output=embed';
      let directLink = LINK;
      try { const r = await resolveMapInput({ raw: LINK, venueName, venueCity }); embedSrc = r.embedSrc || embedSrc; directLink = r.directLink || directLink; } catch (e) { /* اللينك نفسه كفاية */ }
      return {
        weddingDateTime: new Date(2026, 10, 28, 19, 0, 0),
        venueName, venueCity, venueMapQuery: LINK, venueMapEmbedSrc: embedSrc, venueMapDirectLink: directLink,
      };
    },
  },
  {
    // DBywdm2 — المالك (2026-11-13): اسم القاعة "LA VIOLA" مش "La Vola". اللوحة زي الصفحة. مرة واحدة: بس لو لسه La Vola.
    name: 'DBywdm2-la-viola-name',
    shortId: 'DBywdm2',
    select: 'venueName',
    when: (c, inv) => inv.venueName === 'La Vola',
    apply: () => ({ venueName: 'LA VIOLA' }),
  },
  {
    // G55weuy — المالك (2026-11-18): الجملة اللي فوق على الظرف من بره (pp1، كانت "بكل الحب، ندعوكم لمشاركتنا فرحتنا")
    // بقت جملته هو. مرة واحدة: بس لو العميل ماكتبش جملة بنفسه في المكان ده.
    name: 'G55weuy-cover-line-nov18',
    shortId: 'G55weuy',
    when: (c) => !((c.texts || {}).pp1),
    apply: () => ({ 'customizations.texts.pp1': 'يطيب لنا أن نجمع أحبابنا\nلنحتفل ببداية حكايتنا' }),
  },
  {
    // Ye053hU (Lace عربي) — المالك (2026-11-18): زفاف فارس وصفاء من كارت التفاصيل اللي بعته — الأسامي والميعاد
    // (الخميس 17/12/2026، استقبال الضيوف 9 مساءً بتوقيت المدينة) والمكان (قاعة أضواء 2 — لينك الخريطة بتاعه)
    // بنفس دالة حفظ التفاصيل، وكلام الكارت كله، والإقامة والهدية مستخبيين. الباقي في custom-invitations/Ye053hU.js.
    // بس لو الدعوة لسه بأسامي المسودة ومحدش كتب فيها.
    name: 'Ye053hU-fares-safaa',
    shortId: 'Ye053hU',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'lace' && (inv.groomNameAr || inv.groomName) === 'العريس'
      && (inv.brideNameAr || inv.brideName) === 'العروسة' && !((c.texts || {}).lc1),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: [...new Set([...(inv.hiddenSections || []), 'stay', 'gift'])], timeline: inv.timeline, name: inv.name,
        groomName: 'فارس', groomNameAr: 'فارس',
        brideName: 'صفاء', brideNameAr: 'صفاء',
        venueName: 'قاعة أضواء (2)', venueCity: 'المدينة المنورة', venueAddress: 'قاعات أضواء للاحتفالات',
        venueMapQuery: 'https://maps.app.goo.gl/qu5hxuuxZQ3iWCnH8',
        weddingDate: '2026-12-17', weddingTime: '21:00',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set['customizations.texts'] = {
        ...(c.texts || {}),
        lc1: 'بارك الله لهما',
        lc2: 'وبارك عليهما وجمع بينهما في الخير',
        lc9: 'تشرف السيدة',
        lc10: 'رقية عصر',
        lc11: 'بدعوتكم بكل الحب والفرح\nلمشاركة فرحة زفاف فارس وصفاء',
        lc8: 'قاعات أضواء للاحتفالات — المدينة المنورة',
        lc19: 'قاعات أضواء للاحتفالات — المدينة المنورة',
        lc23: 'فقرات الحفل',
        lc25: '٩:٠٠ م', lc26: 'استقبال الضيوف',
        lc28: '١٠:٣٠ م', lc29: 'الزفة المدينية', lc30: 'بدون حضور العريس',
        lc31: '١٢:٣٠ ص', lc32: 'زفة العروسين', lc33: 'بعد منتصف الليل',
        lc34: '١:١٥ ص', lc35: 'تناول العشاء',
        lc43: 'تنويه مهم',
        lc44: 'نرجو من ضيوفنا الكرام الاستمتاع بتصوير فقرات الحفل واللقطات التذكارية الخاصة، مع الالتزام بعدم تصوير العروسين وأهل العروسين، حفاظًا على خصوصيتهم وتقديرًا لهم.',
        lc46: 'جنة الأطفال منازلهم',
      };
      set['customizations.hidden'] = [...new Set([...(c.hidden || []), 'lc20', 'lc21', 'lc24', 'lc27', 'lc36', 'lc45', 'lc100'])];
      return set;
    },
  },
  {
    // G55weuy — المالك (2026-11-18): "عائلة صبري" تحت الأسامي بقت "عائلة سعد". بس لو السطر لسه زي ما هو.
    name: 'G55weuy-family-saad-nov18',
    shortId: 'G55weuy',
    when: (c) => !!(c.texts && c.texts.pp8 === 'عائلة البغدادي  ·  عائلة صبري'),
    apply: () => ({ 'customizations.texts.pp8': 'عائلة البغدادي  ·  عائلة سعد' }),
  },
  {
    // G55weuy — المالك (2026-11-20): العيلتين عكس بعض — عائلة سعد (أهل بلال) على اليمين زي ما بلال الأول.
    name: 'G55weuy-family-swap-nov20',
    shortId: 'G55weuy',
    when: (c) => !!(c.texts && c.texts.pp8 === 'عائلة البغدادي  ·  عائلة سعد'),
    apply: () => ({ 'customizations.texts.pp8': 'عائلة سعد  ·  عائلة البغدادي' }),
  },
  {
    // G55weuy — المالك (2026-11-13): كلام جديد (من العميلة) — بالظبط زي ما اتبعت:
    //  • البسملة و"بقلوبٍ يملؤها الحبّ..." (pp5+pp6) → فقرة "ومن بين أقدار الله الجميلة..." فوق الأسامي، و"نبدأ معًا حكاية
    //    عمر..." (pp9) → فقرة "على وعدٍ بالحب..." تحت الأسامي. الأسامي "خلود و بلال" وسطر العيلتين زي ما هم.
    //  • "نلتقي هنا" → "حيث يجمعنا الفرح / وِجهة ليلتنا المميزة".
    //  • قسم الضيوف (pp45–pp50) → رسالة الترحيب (+ تنويه المسبح في custom-invitations/G55weuy.js).
    //  • عنوان تأكيد الحضور "نتمنى تكونوا جزء من فرحتنا" + "شاركونا تأكيد حضوركم".
    // البسملة مستخبية (hidden — تترجع من المحرر). مرة واحدة: بس لو العناوين دي لسه ماتغيّرتش.
    name: 'G55weuy-texts-nov13',
    shortId: 'G55weuy',
    when: (c) => !((c.texts || {}).pp31) && !((c.texts || {}).pp45) && !((c.texts || {}).pp6),
    apply(c) {
      const T = {
        pp6: 'ومن بين أقدار الله الجميلة، بدأت حكايتنا،\nوبكل الحب نتمنى أن تكونوا شهودًا على أول فصولها،\nوتشاركونا فرحة بداية العمر معًا.',
        pp9: 'على وعدٍ بالحب، وأملٍ في عمرٍ جميل،\nنبدأ معًا أولى صفحات حكايتنا.\nيسعدنا أن تجمعنا بكم هذه الليلة،\nلتظل فرحتنا محفورة في ذاكرة الأيام.',
        pp31: 'حيث يجمعنا الفرح\nوِجهة ليلتنا المميزة',
        pp45: 'فرحتنا بيكم\nليها طعم تاني 🤍',
        pp46: 'في أيام بتفضل محفورة في الذاكرة،\nوأجمل ما فيها إننا بنشاركها\nمع الناس اللي بنحبهم.',
        pp47: 'مستنيينكم تشاركونا فرحتنا،\nوتكونوا جزء من يوم نتمنى يفضل\nذكرى حلوة في قلوبنا كلنا.',
        pp48: 'بنعتذر إن الدعوة مخصصة\nللأسماء المذكورة فقط،\nوده بسبب إن الأماكن محدودة.',
        pp49: 'وجودكم معانا أحلى من أي هدية،\nودعواتكم تكمّل فرحتنا.',
        pp50: 'مستنيينكم بكل الحب 🤍',
        pp51: 'نتمنى تكونوا\nجزء من فرحتنا',
        pp52: 'شاركونا تأكيد حضوركم',
      };
      const set = {};
      Object.keys(T).forEach((k) => { set['customizations.texts.' + k] = T[k]; });
      const hidden = Array.isArray(c.hidden) ? c.hidden.slice() : [];
      if (!hidden.includes('pp5')) hidden.push('pp5');
      set['customizations.hidden'] = hidden;
      return set;
    },
  },
  {
    // zLgiOT3 — المالك (2026-11-13): دعوة عمرو وشيماء (الصفحة نفسها custom-invitations/zLgiOT3.*). البيانات عشان
    // لوحة العميل والعدّاد والتقويم: الخميس 10/12/2026 الدخول 7:30 مساءً (بتوقيت القاهرة)، إنتركونتيننتال سميراميس.
    // مرة واحدة: بس لو الدعوة لسه بالأسامي الافتراضية.
    name: 'zLgiOT3-amr-shimaa',
    shortId: 'zLgiOT3',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://www.google.com/maps/search/?api=1&query=InterContinental+Cairo+Semiramis';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'Amr', groomNameAr: 'عمرو', brideName: 'Shimaa', brideNameAr: 'شيماء',
        venueName: 'InterContinental Cairo Semiramis', venueCity: 'Cairo',
        venueMapQuery: link,
        weddingDate: '2026-12-10', weddingTime: '19:30',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      set.venueMapDirectLink = link;
      return set;
    },
  },
  {
    // zLgiOT3 — المالك (2026-11-13) بعت لينك المكان: InterContinental Cairo Semiramis by IHG (الخريطة وزرار الموقع
    // والتقويم). مرة واحدة: بس لو اللينك لسه مش هو.
    name: 'zLgiOT3-owner-map-link',
    shortId: 'zLgiOT3',
    select: 'customizations venueMapDirectLink venueMapEmbedSrc venueMapQuery',
    when: (c, inv) => inv.venueMapDirectLink !== 'https://maps.app.goo.gl/yWjAbHwmuqzcNJQg9',
    apply: () => ({
      venueMapDirectLink: 'https://maps.app.goo.gl/yWjAbHwmuqzcNJQg9',
      venueMapQuery: 'https://maps.app.goo.gl/yWjAbHwmuqzcNJQg9',
      venueMapEmbedSrc: 'https://www.google.com/maps?q=InterContinental+Cairo+Semiramis+by+IHG,+Nile+Corniche,+Qasr+El+Nil,+Cairo&output=embed',
    }),
  },
  {
    // JlZYcU7 — المالك (2026-11-14): دعوة عمر وسمية (الصفحة نفسها custom-invitations/JlZYcU7.*، نسخة من دعوته على
    // موقعه التاني). البيانات عشان لوحة العميل والتقويم والخريطة: الجمعة 11/12/2026 الساعة 8 مساءً، قاعة ليالي البنفسج
    // للضيافة — المعترض، العين (الإمارات)، واللينك اللي بعته. مرة واحدة: بس لو الدعوة لسه بالأسامي الافتراضية.
    name: 'JlZYcU7-omar-sumaya',
    shortId: 'JlZYcU7',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/XRcLYKcj1piXBL5d9';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'Omar', groomNameAr: 'عمر', brideName: 'Sumaya', brideNameAr: 'سمية',
        venueName: 'قاعة ليالي البنفسج للضيافة', venueCity: 'العين',
        venueMapQuery: link,
        weddingDate: '2026-12-11', weddingTime: '20:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.venueMapDirectLink = link;
      set.venueMapQuery = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=24.2233503,55.7373967&hl=ar&z=16&output=embed';
      return set;
    },
  },  {
    // zukBi1U — المالك (2026-11-14): فرح الأخين عبدالرحمن وعبدالله نصار على الأختين جيهاد وشامية صلاح فهدي (الصفحة نفسها
    // custom-invitations/zukBi1U.js فوق قالب Blossom & Oud). البيانات عشان لوحة العميل والتقويم: الدعوة عربي، حفل الزفاف
    // الخميس 19/11/2026 الساعة 7:30 مساءً في قاعة الملكة، مركز ملوي، المنيا (لينك المالك). الحنة (الأربعاء 18/11) في
    // ملف الدعوة. مرة واحدة: بس لو الدعوة لسه بالأسامي الافتراضية.
    name: 'zukBi1U-double-wedding',
    shortId: 'zukBi1U',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/yq6fbmEmGyDwG9fp9';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'Abdelrahman & Abdallah', groomNameAr: 'عبدالرحمن وعبدالله',
        brideName: 'Gihad & Shamia', brideNameAr: 'جيهاد وشامية',
        venueName: 'قاعة الملكة', venueCity: 'مركز ملوي، المنيا',
        venueMapQuery: link,
        weddingDate: '2026-11-19', weddingTime: '19:30',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.venueMapDirectLink = link;
      set.venueMapQuery = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=27.7422125,30.8461406&hl=ar&z=16&output=embed';
      return set;
    },
  },
  {
    // omEC8BT — المالك (2026-11-14): العميل عامل هدية عيد ميلاد شهد (20 سنة) على قالب فرح (Royal Maroon) — تتنقل لقالب
    // "هدية عيد الميلاد" بالعربي بكلامه وصوره وأغنيته (+ قسم العيون في custom-invitations/omEC8BT.js). عيد الميلاد
    // 21 نوفمبر 2026 (العميل كاتبه "November 21st" ومعلّم 21 في النتيجة). مفيش اسم للي باعت الهدية، فمكانه جملة العميل
    // "عشانك انتي وبس ❣️". مرة واحدة: بس لو الدعوة لسه على Royal Maroon (القيم القديمة بتتسجّل في اللوج قبل التغيير).
    name: 'omEC8BT-birthday-gift',
    shortId: 'omEC8BT',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'royal-maroon',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: 'birthday-gift', language: 'ar', occasionType: 'birthday',
        hiddenSections: [], timeline: [], name: inv.name,
        brideName: 'Shahd', brideNameAr: 'شهد',
        groomName: 'عشانك انتي وبس ❣️', groomNameAr: 'عشانك انتي وبس ❣️',
        venueName: 'Home', venueCity: 'City',
        weddingDate: '2026-11-21', weddingTime: '00:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      const I = (v, id) => `https://res.cloudinary.com/dxtkmyscw/image/upload/${v}/mithaq/users/6ae3ed15bd8994520d0ef392/images/${id}.jpg`;
      set['customizations.images'] = {
        bg19: I('v1794349242', 's13cwxh9vqpfnwvhm9bc'), // صورتها وهي صغيرة بالطرطور والتورتة
        bg20: I('v1794349304', 'gbkcbr0caz2j8j07vtpo'),
        bg21: I('v1794349329', 'ckhqjfuvycudkuiymywo'),
        bg22: I('v1794349460', 'gzljynkrkq5hkc1d9ink'),
        bg23: I('v1794349585', 'dqbcaayoiwlh8rvlwxkz'),
      };
      set['customizations.texts'] = {
        bg7: '20',
        // جملة العميل اللي كانت فوق في الدعوة القديمة
        bg8: 'كُلُّ عامٍ وأنتِ الأجملُ',
        bg9: 'في عُيونِ كُلِّ مَن رآكِ ❣️',
        // الرسالة: كلام العميل زي ما هو، وعنوانها من جملته "عايز اقولك انك أحلى بنت ف الدنيا" (سطر واحد عشان الرسالة طويلة)
        bg13: 'إلى أحلى بنت في الدنيا ❣️',
        bg14: 'اجمل و احلى حد يتم ال 20 اول حاجه عايز اقولك كل سنه وانتي طيبه يا شهد و عقبال مليون سنه وانتي ف صحه وسعاده يارب و اشوفك كده دايما احسن حد ف الدنيا دي كلها انا اينعم مش بعرف أقول كلام حلو و كده بس هحاول عشان خاطر عيونك عايز اقولك انك اطيب و احن حد ف الدنيا دي و بجد بجد يا بخت الي ف حياته شهد لانك اجمل حاجه ف الدنيا دي كل سنه وانتي طيبه يا اجمل شهد في الدنيا ❣️',
        bg15: 'مع كل حبي،',
        bg24: 'أول شمعة 🎂', bg25: 'أطيب وأحن حد', bg26: 'أحلى بنت في الدنيا', bg27: 'كلها رقة', bg28: 'كل الحب',
        // الأمنيات من كلام العميل نفسه
        bg31: 'عقبال مليون سنة وانتي في صحة وسعادة.',
        bg32: 'وأشوفك كده دايمًا أحسن حد في الدنيا.',
        bg33: 'وتفضلي أطيب وأحن حد في الدنيا دي.',
        bg44: 'معمول بكل حب',
      };
      // تنسيقات القالب القديم مالهاش مكان في الهدية
      set['customizations.added'] = [];
      ['offsets', 'sizes', 'rotations', 'scales', 'aligns', 'elemFonts', 'colors', 'rsvp'].forEach((k) => { set[`customizations.${k}`] = {}; });
      set['customizations.hidden'] = [];
      set['customizations.fontFamily'] = '';
      set['customizations.calDay'] = 0;
      set['customizations.calLang'] = '';
      // كارت المشاركة: صورة العميل ووصفه زي ما هم، والعنوان بالعربي
      set['customizations.share'] = { ...((c && c.share) || {}), title: 'عيد ميلاد سعيد لأجمل بنت بتكمّل ٢٠ سنة ❤️' };
      // الهدية بتتفتح بغلافها هي (الفيونكة والورد) مش بغلاف المظروف اللي كان للفرح
      set.coverStyle = '';
      return set;
    },
  },
  {
    // omEC8BT — بعد النقل لقالب الهدية: غلاف "المظروف بالفيديو" اللي العميل كان مختاره للفرح كان لسه مغطّي غلاف الهدية
    // (الفيونكة والورد). المالك عايزها زي الهدية اللي على الموقع، فبتتفتح بغلافها هي. مرة واحدة.
    name: 'omEC8BT-gift-cover',
    shortId: 'omEC8BT',
    select: 'customizations templateId coverStyle',
    when: (c, inv) => inv.templateId === 'birthday-gift' && inv.coverStyle === 'envelope',
    apply: () => ({ coverStyle: '' }),
  },
  {
    // omEC8BT — المالك (2026-11-14) بعت أغنية الهدية: بتتقدّم من custom-invitations/omEC8BT.js مكان أغنية القالب، فأغنية
    // العميل القديمة (اللي كانت في التخصيصات وبتغلب) بتتشال. مرة واحدة: بس لو لسه هي نفس الأغنية القديمة.
    name: 'omEC8BT-owner-song',
    shortId: 'omEC8BT',
    when: (c) => c.audioUrl === 'https://res.cloudinary.com/dxtkmyscw/video/upload/v1794446199/mithaq/users/6ae3ed15bd8994520d0ef392/audio/udiia8breihcxzmwxcni.mp3',
    apply: () => ({ 'customizations.audioUrl': '', 'customizations.audioStart': 0, 'customizations.audioEnd': 0 }),
  },
  {
    // Bnm4rJd — المالك (2026-11-14): الأغنية بس تتغيّر لـ "Coming up roses" (بتتقدّم من custom-invitations/Bnm4rJd.js مكان
    // أغنية القالب)، فأغنية العميل اللي في التخصيصات (وبتغلب) بتتشال. مرة واحدة: بس لو لسه هي نفس أغنية العميل.
    name: 'Bnm4rJd-owner-song',
    shortId: 'Bnm4rJd',
    when: (c) => c.audioUrl === 'https://res.cloudinary.com/dxtkmyscw/video/upload/v1794684271/mithaq/users/6af6cbe3a065d325bd1a1e0b/audio/hvvm7hhl5lgtwjfx6s2d.mp3',
    apply: () => ({ 'customizations.audioUrl': '', 'customizations.audioStart': 0, 'customizations.audioEnd': 0 }),
  },
  {
    // l47wr2d (Champagne Lace) — المالك (2026-11-15): أحمد حسب النبي وچيلان حسام، الجمعة 8/1/2027 الساعة 7:30 م (الزفة)،
    // قاعة إخناتون — دار المراسم، نادي ضباط الشرطة، الجزيرة، بلينك الخريطة اللي بعته. الكلام باللغتين والصور والبرنامج
    // في custom-invitations/l47wr2d.js. بيتعمل بس لو الدعوة لسه بأسامي المسودة (Groom/Bride).
    name: 'l47wr2d-ahmed-jilan',
    shortId: 'l47wr2d',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'champagne-lace' && inv.brideName === 'Bride' && inv.groomName === 'Groom',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Ahmed Hasab El Naby', groomNameAr: 'أحمد محمد حسب النبي',
        brideName: 'Jilan Hossam', brideNameAr: 'چيلان حسام نصر',
        venueName: 'Akhenaton Hall', venueCity: 'Gezira, Cairo',
        venueAddress: 'Dar El Marasem – Police Officers Club, Gezira, Cairo',
        venueMapQuery: 'https://maps.app.goo.gl/woJFYWbDgcbrUiH29?g_st=ic',
        weddingDate: '2027-01-08', weddingTime: '19:30',
      }, { ownsTemplate: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      // لينك المالك بيفتح "Police Officers Club, Al Borg, Zamalek" — الخريطة جوه الدعوة على نفس المكان (مش بحث باسم القاعة)
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=Police%20Officers%20Club%2C%20Al%20Borg%2C%20Zamalek%2C%20Cairo&z=16&output=embed';
      return set;
    },
  },
  {
    // ltoG0xC (Royal Maroon + صفحة مخصوصة custom-invitations/ltoG0xC.*) — المالك (2026-11-16): أحمد ويارا، الاثنين
    // 21/12/2026، الحضور الساعة 8 مساءً، قاعة الورا (Alura Wedding Hall) بالزقازيق، بلينك الخريطة اللي بعته. البيانات عشان
    // لوحة العميل والتقويم وتأكيد الحضور. مرة واحدة: بس لو الدعوة لسه بأسامي القالب (العروسة "Bride"؛ العريس "Groom" أو
    // "علي" اللي كان متكتب في المحرر).
    name: 'ltoG0xC-ahmed-yara',
    shortId: 'ltoG0xC',
    select: '-__v',
    when: (c, inv) => inv.brideName === 'Bride' && ['Groom', 'علي'].includes(String(inv.groomName || '').trim()),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/wWPVs4n4Foz1Nw8G7';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'Ahmed', groomNameAr: 'أحمد', brideName: 'Yara', brideNameAr: 'يارا',
        venueName: 'Alura Wedding Hall', venueCity: 'Zagazig',
        venueMapQuery: link,
        weddingDate: '2026-12-21', weddingTime: '20:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'en';
      set.venueMapDirectLink = link;
      set.venueMapQuery = link;
      // اللينك بيفتح "قاعه الورا" (JF29+VV2) — الخريطة جوه الدعوة على نفس النقطة
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=30.602138,31.469641&hl=en&z=16&output=embed';
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      return set;
    },
  },
  {
    // 1KKXOzW (Velvet Voice عربي — خطوبة أحمد وتسنيم) — بطلب المالك (2026-11-19): الاثنين 30/11/2026
    // الساعة 7 مساءً، نادي الحرية — صالة "ست الكل" (حلب) بلينك الخريطة بتاعه، وآية الفرقان ٧٤.
    // صفحة "ممنوع الأطفال" وكارت المشاركة والعدّاد بتوقيت سوريا في custom-invitations/1KKXOzW.js.
    // الأهل اللي في القالب (عائلة إبراهيم/خيري…) مش بتوعهم → اتخفوا لحد ما يبعت أساميهم.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة ومكانها.
    name: '1KKXOzW-ahmed-tasneem',
    shortId: '1KKXOzW',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'velvet-voice' && (inv.groomNameAr || inv.groomName) === 'العريس'
      && (inv.brideNameAr || inv.brideName) === 'العروسة' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/gA8eALq1N2oj8ovk9';
      const data = await buildInvitationDataFromRequest({
        // (المالك) الدعوة دي خطوبة مش فرح
        templateId: inv.templateId, language: inv.language, occasionType: 'engagement',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'أحمد', groomNameAr: 'أحمد',
        brideName: 'تسنيم', brideNameAr: 'تسنيم',
        venueName: 'نادي الحرية — صالة ست الكل', venueCity: 'حلب',
        venueMapQuery: link,
        weddingDate: '2026-11-30', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      // اللينك بيفتح "ست الكل مسبح و مطعم نادي الحرية العائلي" (السريان، حلب)
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=' + encodeURIComponent('ست الكل مسبح و مطعم نادي الحرية العائلي، نادي الحرية الرياضي، السريان، حلب، سوريا') + '&hl=ar&z=16&output=embed';
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      set['customizations.texts'] = {
        ...(c.texts || {}),
        vv9: 'وَٱلَّذِينَ يَقُولُونَ رَبَّنَا هَبْ لَنَا مِنْ أَزْوَٰجِنَا وَذُرِّيَّٰتِنَا قُرَّةَ أَعْيُنٍ وَٱجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
        vv10: '۝٧٤',
        vv11: 'سورة الفرقان',
        vv12: 'يتبقّى على يوم الخطوبة',
        vv34: 'بقلوبٍ مفعمة بالفرح والامتنان، يتشرّف الأهل بدعوتكم لمشاركتنا فرحة الخطوبة.',
      };
      set['customizations.hidden'] = [...new Set([...(c.hidden || []), 'vv26', 'vv27', 'vv28', 'vv29', 'vv30', 'vv31', 'vv32', 'vv33'])];
      return set;
    },
  },
  {
    // 5vKDyVK (Mother of Pearl EN — Muhammad & Runah) — بطلب المالك (2026-11-19): أول صفحة
    // "بسم الله الرحمن الرحيم / The Wedding of / Muhammad & Runah / Together with their families".
    // العميل كان كاتب "THE WEDDING OF" مكان اسم العريس و﷽ مكان "The Wedding of" → الاسم
    // Muhammad، والسطر mp1 رجع "The Wedding of" بمقاسه الأصلي، والبسملة سطر لوحدها
    // (custom-invitations/5vKDyVK.js). مقاس وخط اسم العريس اللي كانوا للجملة اتشالوا عشان
    // الاسم يبقى بنفس خط ومقاس Runah. بيتعمل بس لو اسم العريس لسه "THE WEDDING OF".
    name: '5vKDyVK-muhammad-runah',
    shortId: '5vKDyVK',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'mother-of-pearl' && /^the wedding of$/i.test((inv.groomName || '').trim()),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const d = new Date(inv.weddingDateTime);
      const p2 = (n) => String(n).padStart(2, '0');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Muhammad', groomNameAr: inv.groomNameAr === inv.groomName ? 'Muhammad' : inv.groomNameAr,
        brideName: inv.brideName, brideNameAr: inv.brideNameAr,
        venueName: inv.venueName, venueCity: inv.venueCity, venueAddress: inv.venueAddress,
        venueMapQuery: inv.venueMapQuery,
        // نفس طريقة utils/invitationData.js (ساعة مصر مكتوبة كساعة السيرفر)
        weddingDate: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`,
        weddingTime: `${p2(d.getHours())}:${p2(d.getMinutes())}`,
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      // الخريطة زي ما العميل حطها بالظبط
      ['venueMapQuery', 'venueMapEmbedSrc', 'venueMapDirectLink'].forEach((k) => { set[k] = inv[k]; });
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      set['customizations.texts'] = { ...(c.texts || {}), mp1: 'The Wedding of' };
      const sizes = { ...(c.sizes || {}) }; delete sizes.mp1; delete sizes.mp2;
      set['customizations.sizes'] = sizes;
      const fonts = { ...(c.elemFonts || {}) }; delete fonts.mp1; delete fonts.mp2;
      set['customizations.elemFonts'] = fonts;
      return set;
    },
  },
  {
    // 5vKDyVK — بطلب المالك (2026-11-19، الجولة التانية): الاسم بيتكتب Mohamed مش Muhammad.
    // بيتعمل بس لو الاسم لسه "Muhammad" (اللي اتحط في 5vKDyVK-muhammad-runah).
    name: '5vKDyVK-mohamed',
    shortId: '5vKDyVK',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'mother-of-pearl' && (inv.groomName || '').trim() === 'Muhammad',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const d = new Date(inv.weddingDateTime);
      const p2 = (n) => String(n).padStart(2, '0');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: inv.occasionType,
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Mohamed', groomNameAr: inv.groomNameAr === 'Muhammad' ? 'Mohamed' : inv.groomNameAr,
        brideName: inv.brideName, brideNameAr: inv.brideNameAr,
        venueName: inv.venueName, venueCity: inv.venueCity, venueAddress: inv.venueAddress,
        venueMapQuery: inv.venueMapQuery,
        weddingDate: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`,
        weddingTime: `${p2(d.getHours())}:${p2(d.getMinutes())}`,
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      ['venueMapQuery', 'venueMapEmbedSrc', 'venueMapDirectLink'].forEach((k) => { set[k] = inv[k]; });
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      return set;
    },
  },
  {
    // G55weuy (خطوبة خلود وبلال) — بطلب المالك (2026-11-19): الساعة 7 بالليل بدل 8 (نفس اليوم 12/12/2026).
    // سطر الساعة في الدعوة والعدّاد وملف التقويم وتقويم جوجل كلهم بيتحسبوا من weddingDateTime. نفس طريقة
    // utils/invitationData.js (ساعة الدعوة مكتوبة كساعة السيرفر UTC). بيتعمل بس لو الساعة لسه 8:00.
    name: 'G55weuy-7pm',
    shortId: 'G55weuy',
    select: 'templateId weddingDateTime',
    when: (c, inv) => inv.templateId === 'pearl-peony' && inv.weddingDateTime
      && new Date(inv.weddingDateTime).getUTCHours() === 20 && new Date(inv.weddingDateTime).getUTCMinutes() === 0,
    apply(c, inv) {
      const d = new Date(inv.weddingDateTime);
      return { weddingDateTime: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 19, 0, 0)) };
    },
  },
  {
    // G55weuy — بطلب المالك (2026-11-19): بلال الأول (على اليمين) وخلود بعده — على الظرف (pp2/pp62) وفي
    // الصفحة (pp7/pp63). بيتعمل بس لو الترتيب لسه خلود الأول.
    name: 'G55weuy-belal-first',
    shortId: 'G55weuy',
    select: 'customizations templateId',
    when: (c, inv) => inv.templateId === 'pearl-peony' && (c.texts || {}).pp7 === 'خلود' && (c.texts || {}).pp63 === 'بلال',
    apply: (c) => ({
      'customizations.texts': { ...(c.texts || {}), pp2: 'بلال', pp62: 'خلود', pp7: 'بلال', pp63: 'خلود' },
    }),
  },
  {
    // cF6HMkh (Ivory Swans — محمد وزهراء) — بطلب المالك (2026-11-19): الميعاد 6:30 مساءً (كان 6:00)،
    // "نرجوا" → "نرجو"، و"بقلوب... المباركة" ترجع الجملة كاملة (جملة القالب الأصلية اللي العميل شال نصها).
    // بيتعمل بس لو iv27 لسه "بقلوب... المباركة".
    name: 'cF6HMkh-630-texts',
    shortId: 'cF6HMkh',
    select: 'customizations templateId weddingDateTime',
    when: (c, inv) => inv.templateId === 'ivory-swans' && (c.texts || {}).iv27 === 'بقلوب... المباركة',
    apply(c, inv) {
      const t = { ...(c.texts || {}) };
      t.iv27 = 'بقلوب مفعمة بالفرح والامتنان، يتشرف الأهل بدعوتكم للمشاركة في هذه الليلة المباركة';
      if (t.iv20) t.iv20 = t.iv20.replace('نرجوا', 'نرجو');
      const set = { 'customizations.texts': t };
      const d = new Date(inv.weddingDateTime);
      if (inv.weddingDateTime && d.getUTCHours() === 18 && d.getUTCMinutes() === 0) {
        set.weddingDateTime = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 18, 30, 0));
      }
      return set;
    },
  },
  {
    // rMMB3F1 (Champagne Lace — محمد وشمس) — بطلب المالك (2026-11-19): ألبوم الذكريات (cl62–cl65) يظهر تاني
    // (العميل كان مخبّيه) — الصور نفسها (الـ4 اللي المالك بعتها) في custom-invitations/rMMB3F1.js.
    // بيتعمل بس لو صور العميل القديمة لسه موجودة والألبوم لسه مستخبي.
    name: 'rMMB3F1-album-photos',
    shortId: 'rMMB3F1',
    select: 'customizations templateId',
    when: (c, inv) => inv.templateId === 'champagne-lace' && /tz1llcnaple0lcogqtdm/.test(((c.images || {}).cl62) || '')
      && (c.hidden || []).includes('cl62'),
    apply: (c) => ({
      'customizations.hidden': (c.hidden || []).filter((id) => !['cl62', 'cl63', 'cl64', 'cl65'].includes(id)),
    }),
  },
  {
    // 25gFXIO (دعوة كاستم — فيروز وزياد) — بطلب المالك (2026-11-19): البيانات الحقيقية مكان المسودة (Groom/Bride)
    // عشان عنوان الدعوة واللوحة وملف التقويم: الجمعة 18/12/2026 الساعة 7 مساءً، InterContinental Cairo Semiramis.
    // الصفحة نفسها في custom-invitations/25gFXIO.html. بيتعمل بس لو الدعوة لسه مسودة القالب.
    name: '25gFXIO-fayrouz-ziad',
    shortId: '25gFXIO',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/EhxNyKNSxFVQSnRg6';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Ziad', groomNameAr: 'زياد', brideName: 'Fayrouz', brideNameAr: 'فيروز',
        venueName: 'InterContinental Cairo Semiramis', venueCity: 'Cairo', venueAddress: 'Nile Corniche, Garden City',
        venueMapQuery: link,
        weddingDate: '2026-12-18', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=' + encodeURIComponent('InterContinental Cairo Semiramis, Nile Corniche, Cairo') + '&z=16&output=embed';
      return set;
    },
  },
  {
    // E3iWqZ9 — ندى ومحمود (2026-11-30، بطلب المالك): الدعوة كانت مسودة Pearl Peony فاضية (Groom/Bride) — "تمسح منها
    // كل حاجة" وتبقى دعوة مخصوصة جديدة (custom-invitations/E3iWqZ9.js + .html). العريس محمود، العروسة ندى، السبت
    // 26/12/2026، Dusit Thani LakeView Cairo (لينك المالك). الوصول ٧ مساءً بتوقيت القاهرة.
    // التخصيصات بتتمسح (كانت فاضية أصلًا). بيتعمل بس لو الدعوة لسه فاضية.
    name: 'E3iWqZ9-nada-mahmoud',
    shortId: 'E3iWqZ9',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'Groom' && inv.brideName === 'Bride' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/e1bHrzuVYMVLeeVo6';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Mahmoud', groomNameAr: 'محمود', brideName: 'Nada', brideNameAr: 'ندى',
        venueName: 'Dusit Thani LakeView Cairo', venueCity: 'Cairo',
        venueMapQuery: link,
        weddingDate: '2026-12-26', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=' + encodeURIComponent('Dusit Thani LakeView Cairo, El-Tessen street, Cairo') + '&z=16&output=embed';
      set.customizations = {};
      return set;
    },
  },
  {
    // Ye053hU — بطلب المالك (2026-11-20): الدعوة ترجع لشكل قالب Lace الطبيعي. كل الكلام اللي اتحط في
    // Ye053hU-fares-safaa (البسملة، رقية عصر، الفقرات الأربعة، التنويه القديم…) والعناصر المستخبية بيتشالوا،
    // ويستخبى بس: الإقامة والهدية والمواصلات (عينات روما) والخريطة (المالك عايز زرار الاتجاهات بس) وجملة روما (lc20).
    // الأسامي والميعاد والمكان زي ما هم. الكلام الجديد في custom-invitations/Ye053hU.js.
    // بيتعمل بس لو الكلام القديم لسه موجود.
    name: 'Ye053hU-natural-nov20',
    shortId: 'Ye053hU',
    select: 'customizations templateId hiddenSections',
    when: (c, inv) => inv.templateId === 'lace' && (c.texts || {}).lc1 === 'بارك الله لهما',
    apply: (c, inv) => {
      const OLD = ['lc1', 'lc2', 'lc8', 'lc9', 'lc10', 'lc11', 'lc19', 'lc23', 'lc25', 'lc26', 'lc28', 'lc29', 'lc30', 'lc31',
        'lc32', 'lc33', 'lc34', 'lc35', 'lc43', 'lc44', 'lc46', 'ya1', 'ya2', 'ya3', 'ya4', 'ya8'];
      const texts = { ...(c.texts || {}) };
      OLD.forEach((k) => { delete texts[k]; });
      return {
        'customizations.texts': texts,
        'customizations.hidden': ['lc20'],
        hiddenSections: [...new Set([...(inv.hiddenSections || []).filter((x) => x !== 'dressCode'), 'stay', 'gift', 'transport', 'map'])],
      };
    },
  },
  {
    // ucZLlRU (Champagne Lace EN برجندي — custom-invitations/ucZLlRU.js) — بطلب المالك (2026-11-21): إبراهيم وعبير،
    // السبت 5/12/2026 من 7 لـ 11 مساءً، Tia Vie (Askar Group) أكتوبر. الخريطة على المكان نفسه (كود المكان 23W4+5C بيطلّع
    // "Tia vie askargroup october" في جوجل)، وزرار الاتجاهات على لينك المالك. سطرين الميعاد (cl9/cl10) بالمدة واليوم،
    // والدريس كود (cl13/cl14) اتشال من الكارت بنفس "الحذف" بتاع المحرر (صاحبها يقدر يرجّعه).
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة.
    name: 'ucZLlRU-ebraheem-abeer',
    shortId: 'ucZLlRU',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'champagne-lace' && inv.groomName === 'Groom' && inv.brideName === 'Bride',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/BnQcZATe8cFEqafx5';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'en', occasionType: inv.occasionType || 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Ibrahim', groomNameAr: 'إبراهيم', brideName: 'Abeer', brideNameAr: 'عبير',
        venueName: 'Tia Vie', venueCity: '6th of October', venueAddress: 'Askar Group, 6th of October',
        venueMapQuery: link,
        weddingDate: '2026-12-05', weddingTime: '19:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=' + encodeURIComponent('23W4+5C Tia Vie, Kerdasa, Giza') + '&z=16&output=embed';
      set['customizations.texts'] = { ...(c.texts || {}), cl9: 'on Saturday, from seven', cl10: 'until eleven in the evening' };
      set['customizations.hidden'] = [...new Set([...(c.hidden || []), 'cl13', 'cl14'])];
      return set;
    },
  },
  {
    // ucZLlRU — بطلب المالك (2026-11-21): "ألف الصلاة وألف السلام" لحسين الجسمي من مكتبة الموسيقى.
    // بيتعمل بس لو مفيش أغنية متختارة، فلو اتغيّرت بعد كده مابنرجّعهاش.
    name: 'ucZLlRU-song-aljasmi',
    shortId: 'ucZLlRU',
    when: (c) => !c.audioUrl,
    apply: () => alfSalatSong('ucZLlRU-song-aljasmi'),
  },
  {
    // ucZLlRU — المالك (2026-11-21): اسم العريس بالإنجليزي Ibrahim (كان Ebraheem وبعدين Ibraheem) — الكارت والختام
    // وعنوان اللينك.
    name: 'ucZLlRU-ibrahim',
    shortId: 'ucZLlRU',
    select: 'customizations groomName',
    when: (c, inv) => inv.groomName === 'Ebraheem' || inv.groomName === 'Ibraheem',
    apply: () => ({ groomName: 'Ibrahim' }),
  },
  {
    // qCUFp1B (Lace عربي — custom-invitations/qCUFp1B.js) — بطلب المالك (2026-11-24): عمران وفاطمة، الخميس 24/12/2026
    // الساعة 8 مساءً، فندق جولدن جويل — قاعة لازوردي، الإسماعيلية (لينك المالك). برنامج اليوم والمواصلات والإقامة
    // مستخبيين (صاحبها يقدر يرجّعهم من المحرر). بيتعمل بس لو الدعوة لسه بأسامي المسودة.
    name: 'qCUFp1B-omran-fatma',
    shortId: 'qCUFp1B',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'lace' && ['Groom', 'العريس'].includes(inv.groomName) && ['Bride', 'العروسة'].includes(inv.brideName)
      && ['Venue', ''].includes(inv.venueName || ''),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/GEpALf2qQ3V3AhsB6';
      const hiddenSections = [...new Set([...(inv.hiddenSections || []), 'timeline', 'transport', 'stay'])];
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language || 'ar', occasionType: inv.occasionType || 'wedding',
        hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'عمران', groomNameAr: 'عمران', brideName: 'فاطمة', brideNameAr: 'فاطمة',
        venueName: 'فندق جولدن جويل - قاعة لازوردي', venueCity: 'الإسماعيلية', venueAddress: '',
        venueMapQuery: link,
        weddingDate: '2026-12-24', weddingTime: '20:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.hiddenSections = hiddenSections;
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=' + encodeURIComponent('H8Q3+68 Golden Jewel, Ismailia') + '&z=16&output=embed';
      return set;
    },
  },
  {
    // 7j2tOWl (Mother of Pearl عربي — custom-invitations/7j2tOWl.js) — بطلب المالك (2026-11-24): خطوبة مريم ومعاذ،
    // الثلاثاء 8/12/2026 الساعة 8 مساءً، قاعة الإليزيه — الإسكندرية (لينك المالك)، وتهاني صوتية من الضيوف (فويس نوت
    // تحت تأكيد الحضور → لوحة صاحبة الدعوة). الأسامي بترتيب المالك: مريم الأول. بيتعمل بس لو الدعوة لسه مسودة.
    name: '7j2tOWl-mariam-moaz',
    shortId: '7j2tOWl',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'mother-of-pearl' && ['Groom', 'العريس'].includes(inv.groomName)
      && ['Bride', 'العروسة'].includes(inv.brideName) && ['Venue', ''].includes(inv.venueName || ''),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/drVmw6ALacMbdXCEA';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'engagement',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'معاذ', groomNameAr: 'معاذ', brideName: 'مريم', brideNameAr: 'مريم',
        venueName: 'قاعة الإليزيه', venueCity: 'الإسكندرية', venueAddress: '',
        venueMapQuery: link,
        weddingDate: '2026-12-08', weddingTime: '20:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.occasionType = 'engagement';
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=31.2019399,29.9961984&z=17&output=embed';
      set['guestExtras.voice'] = true;
      // مريم الأول (زي ما المالك كتبها) — في أول صفحة وفي الختام
      set['customizations.texts'] = { ...(c.texts || {}), mp2: 'مريم', mp3: 'معاذ', mp50: 'مريم', mp51: 'معاذ' };
      return set;
    },
  },
  {
    // 7j2tOWl — بعد تصفير اللوحة (7j2tOWl-dashboard-reset-20261124) فحوصات السرعة بتاعتنا على الدعوة الحقيقية زوّدت
    // viewCount (العدّاد ده بيعدّ أي فتحة حتى البوتات/curl)، فاللوحة كانت هتبيّن مشاهدات مش حقيقية. العدّاد بيرجع
    // = مجموع InvitationDay.views للدعوة (دي بتعدّ الضيوف الحقيقيين بس، واتمسحت وقت التصفير — يعني من بعده بس).
    // مرة واحدة (fixes.viewResync20261124).
    name: '7j2tOWl-views-resync-20261124',
    shortId: '7j2tOWl',
    select: 'customizations viewCount fixes',
    when: (c, inv) => !(inv.fixes && inv.fixes.viewResync20261124) && !!(inv.fixes && inv.fixes.statsReset20261124),
    async apply() {
      const InvitationDay = require('../models/InvitationDay');
      const days = await InvitationDay.find({ shortId: '7j2tOWl' }).select('views').lean();
      const real = days.reduce((a, d) => a + (d.views || 0), 0);
      // العلامة بتتكتب مباشرة (fixes مش في الـ schema، فـ Mongoose كان هيشيلها من $set) — زي runStatsResets
      await Invitation.collection.updateOne({ shortId: '7j2tOWl' }, { $set: { 'fixes.viewResync20261124': new Date() } });
      return { viewCount: real };
    },
  },
  {
    // wImbSsn (custom-invitations/wImbSsn.js — نسخة من فيديو المالك) — بطلب المالك (2026-11-25): زفاف حسين وتسنيم،
    // الجمعة 16/10/2026 الساعة 8 مساءً، قاعات النعمان (قاعة رم) — نفس تفاصيل الفيديو. عشان عنوان الدعوة واللوحة والتقويم.
    // بيتعمل بس لو الدعوة لسه مسودة.
    name: 'wImbSsn-husain-tasneem',
    shortId: 'wImbSsn',
    select: '-__v',
    when: (c, inv) => ['Groom', 'العريس'].includes(inv.groomName) && ['Bride', 'العروسة'].includes(inv.brideName)
      && ['Venue', ''].includes(inv.venueName || ''),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'حسين', groomNameAr: 'حسين', brideName: 'تسنيم', brideNameAr: 'تسنيم',
        venueName: 'قاعات النعمان', venueCity: 'قاعة رم', venueAddress: '',
        venueMapQuery: 'قاعات النعمان',
        weddingDate: '2026-10-16', weddingTime: '20:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      return set;
    },
  },
  {
    // wImbSsn — المالك (2026-11-25، بعدها): نفس الدعوة ببيانات محمود وإيمان — الخميس 31/12/2026 ليلة رأس السنة الساعة
    // 8:30 مساءً، ستار كلوب عند مرور شبرا أمام كورنيش النيل (لينك المالك). بيتعمل بس لو البيانات لسه حسين وتسنيم.
    name: 'wImbSsn-mahmoud-eman',
    shortId: 'wImbSsn',
    select: '-__v',
    when: (c, inv) => inv.groomName === 'حسين' && inv.brideName === 'تسنيم',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/7v59yV5ovAHuSWdr7';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: inv.timeline, name: inv.name,
        groomName: 'محمود', groomNameAr: 'محمود', brideName: 'إيمان', brideNameAr: 'إيمان',
        venueName: 'ستار كلوب', venueCity: 'مرور شبرا - كورنيش النيل', venueAddress: '',
        venueMapQuery: link,
        weddingDate: '2026-12-31', weddingTime: '20:30',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      return set;
    },
  },
  {
    // ErcJsBi (Mother of Pearl — custom-invitations/ErcJsBi.js) — بطلب المالك (2026-11-25): خطوبة Azad & Najbir، السبت
    // 26/12/2026 الساعة 15:00 (لحد 00:00)، عربي (والكردي من زرار في الصفحة). الصور والدريس كود وتأكيد الحضور مستخبيين.
    // المكان: Am Eisenwerk 18, 30519 Hannover (لينك المالك). بيتعمل بس لو الدعوة لسه مسودة.
    name: 'ErcJsBi-azad-najbir',
    shortId: 'ErcJsBi',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'mother-of-pearl' && ['Groom', 'العريس'].includes(inv.groomName)
      && ['Bride', 'العروسة'].includes(inv.brideName),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const hiddenSections = ['gallery', 'rsvp', 'dressCode'];
      const link = 'https://maps.app.goo.gl/uCeAY6VcSC8cAmkRA';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'engagement',
        hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'Azad', groomNameAr: 'Azad', brideName: 'Najbir', brideNameAr: 'Najbir',
        venueName: 'Am Eisenwerk 18', venueCity: '30519 Hannover', venueAddress: 'Am Eisenwerk 18, 30519 Hannover-Döhren-Wülfel',
        venueMapQuery: link,
        weddingDate: '2026-12-26', weddingTime: '15:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.occasionType = 'engagement';
      set.hiddenSections = hiddenSections;
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=' + encodeURIComponent('Am Eisenwerk 18, 30519 Hannover') + '&z=16&output=embed';
      return set;
    },
  },
  {
    // qCUFp1B — المالك (2026-11-24، الجولة 4): أماكن الإقامة ترجع (فندق الحفل نفسه)، الهدية تتشال خالص، أول صفحة:
    // "بارك الله لكما وبارك عليكما / وجمع بينكما في خير" والمكان بالإنجليزي Golden Jewel Hotel / Ismailia.
    // الكلام في customizations.texts (صاحبها يقدر يعدّله من المحرر). بيتعمل مرة واحدة (لو lc1 لسه فاضي).
    name: 'qCUFp1B-round4',
    shortId: 'qCUFp1B',
    select: 'customizations templateId hiddenSections',
    when: (c, inv) => inv.templateId === 'lace' && !(c.texts || {}).lc1,
    apply: (c, inv) => ({
      'customizations.texts': {
        ...(c.texts || {}),
        lc1: 'بارك الله لكما وبارك عليكما',
        lc2: 'وجمع بينكما في خير',
        lc7: 'Golden Jewel Hotel',
        lc8: 'Ismailia',
        lc49: 'لضيوفنا القادمين من خارج الإسماعيلية، تقدروا تستريحوا وتقيموا في نفس فندق الحفل.',
        lc51: 'فندق جولدن جويل',
        lc58: 'في نفس مكان الحفل، إقامة مريحة وهادئة على بُعد خطوات من قاعة لازوردي.',
      },
      hiddenSections: [...new Set([...(inv.hiddenSections || []).filter((x) => x !== 'stay'), 'gift'])],
    }),
  },
  {
    // qCUFp1B — المالك (2026-11-24): أغنية "دخلة عروس تجنن 2023" من مكتبة الموسيقى. بيتعمل بس لو مفيش أغنية متختارة.
    name: 'qCUFp1B-song-dakhla',
    shortId: 'qCUFp1B',
    when: (c) => !c.audioUrl,
    async apply() {
      const Track = require('../models/Track');
      const norm = (t) => String(t || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
      const tracks = await Track.find({ active: true }).sort({ createdAt: -1 }).select('title artist url').lean();
      const pick = tracks.find((t) => /دخله عروس تجنن/.test(norm(t.title)) && /2023|٢٠٢٣/.test(t.title))
        || tracks.find((t) => /دخله عروس تجنن/.test(norm(t.title)));
      // لو الاسم في المكتبة مكتوب بشكل تاني: نفس ملف المكتبة اللي المالك بعته لـ 25gFXIO ("موسيقى دخلة عروس تجنن")
      const LIB = 'https://res.cloudinary.com/dxtkmyscw/video/upload/v1789344858/mithaq/library/music/t3uegfchmkj2soo00unm.mp3';
      const url = pick && /^https:\/\/res\.cloudinary\.com\//.test(pick.url) ? pick.url : LIB;
      console.log(`[oneOffFix] qCUFp1B-song-dakhla: ${pick ? pick.title : '(library file from 25gFXIO)'} (${url})`);
      return { 'customizations.audioUrl': url, 'customizations.audioStart': 0, 'customizations.audioEnd': 0 };
    },
  },
  {
    // qCUFp1B — المالك (2026-11-26، الجولة 5):
    //  • أول صفحة: "حين يقال للحب / بارك الله لكما وبارك عليكما / وجمع بينكما في الخير".
    //  • الإقامة: الغرف في فندق الحفل محجوزة لضيوف برّه الإسماعيلية من يوم 24، والحجز على أصحاب الفرح (الضيف مايحجزش
    //    بنفسه) — فسطر "الإقامة المقترحة · من ٢٣ إلى ٢٥" بقى "الغرف محجوزة لكم · ابتداءً من ٢٤ ديسمبر ٢٠٢٦"،
    //    وزرار "احجز إقامتك" بقى "موقع الفندق" (نفس لينك اللوكيشن).
    //  • سطر تأكيد الحضور ("…ستشاركوننا قبل ٥ ديسمبر ٢٠٢٦") فاضل ظاهر زي ما هو — مااتلمسش.
    // بيكتب المفاتيح دي بس جوه customizations.texts (باقي تعديلات العميل زي ما هي)، ومرة واحدة (لو lc1 لسه كلام الجولة 4).
    name: 'qCUFp1B-round5',
    shortId: 'qCUFp1B',
    when: (c) => !!(c.texts && c.texts.lc1 === 'بارك الله لكما وبارك عليكما'),
    apply: () => ({
      'customizations.texts.lc1': 'حين يقال للحب',
      'customizations.texts.lc2': 'بارك الله لكما وبارك عليكما\nوجمع بينكما في الخير',
      'customizations.texts.lc49': 'لضيوفنا الأعزاء القادمين من خارج الإسماعيلية، وفّرنا لكم غرفًا في فندق الحفل ابتداءً من يوم ٢٤ ديسمبر. الحجز علينا، فلا داعي للحجز بأنفسكم.',
      'customizations.texts.lc52': 'الغرف محجوزة لكم · ',
      'customizations.texts.lc53': 'ابتداءً من ٢٤ ديسمبر ٢٠٢٦',
      'customizations.texts.lc59': 'موقع الفندق',
    }),
  },
  {
    // Ol5uJoA — المالك (2026-11-28): "نرجّع الموسيقى بتاعتها الأساسية" → موسيقى قالب Velvet Voice.
    // بنشيل أغنية المكتبة اللي كانت متختارة بس لو لسه هي نفسها (لو العميل اختار غيرها بعد كده مابنلمسهاش).
    name: 'Ol5uJoA-template-music',
    shortId: 'Ol5uJoA',
    when: (c) => c.audioUrl === 'https://res.cloudinary.com/dxtkmyscw/video/upload/v1790882611/mithaq/library/music/yioeqw9kekdxie32eu2a.mp3',
    apply: () => ({ 'customizations.audioUrl': '', 'customizations.audioStart': 0, 'customizations.audioEnd': 0 }),
  },
  {
    // J3dUWhh (كانت دعوة Lace فاضية: Groom & Bride / Venue، City) — بطلب المالك (2026-11-28): قالب Finca الجديد
    // (views/finca.html) عليها عشان يشوفه على لينك حقيقي، بنفس بيانات الديمو الأصلي (finca-demo.thedigitalyes.com):
    // Mar & Jaume، السبت 8 مايو 2027 الساعة 5 العصر (17:00 — فبرنامج اليوم بيطلع بنفس مواعيد الأصل 17:00 → 03:00)،
    // Finca Biniagual (Mallorca). إنجليزي زي ما هي، ومن غير أقسام مخفية.
    // بيتعمل بس لو الدعوة لسه بأسامي البداية — لو حد كتب أسامي بنفسه مابنلمسهاش.
    name: 'J3dUWhh-finca-demo',
    shortId: 'J3dUWhh',
    select: '-__v',
    when: (c, inv) => inv.templateId !== 'finca'
      && ['Groom', 'العريس'].includes(inv.groomName || inv.groomNameAr)
      && ['Bride', 'العروسة'].includes(inv.brideName || inv.brideNameAr),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const data = await buildInvitationDataFromRequest({
        templateId: 'finca', language: 'en', occasionType: 'wedding',
        hiddenSections: [], timeline: [], name: inv.name,
        groomName: 'Mar', groomNameAr: 'مار', brideName: 'Jaume', brideNameAr: 'جاومي',
        venueName: 'Finca Biniagual', venueCity: 'Mallorca', venueAddress: '',
        venueMapQuery: 'Finca Biniagual, Mallorca',
        weddingDate: '2027-05-08', weddingTime: '17:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.templateId = 'finca';
      set.language = 'en';
      set.hiddenSections = [];
      return set;
    },
  },  {
    // J3dUWhh — بطلب المالك (2026-11-28): بقت دعوة محمد مصطفى عبدالحفيظ سليم ويارا هشام فاروق وافي (custom-invitations/J3dUWhh.js)
    // — السبت 12/12/2026 الساعة 11:30 الصبح، بيت يزد (الجيزة) بلينك المالك، عربي (والإنجليزي على /en)، وألبوم صور الضيوف.
    // بيتعمل بس لو الدعوة لسه بأسامي الديمو (Mar & Jaume) أو أسامي البداية.
    name: 'J3dUWhh-mohamed-yara',
    shortId: 'J3dUWhh',
    select: '-__v',
    when: (c, inv) => ['Mar', 'Groom', 'العريس'].includes(inv.groomName) && ['Jaume', 'Bride', 'العروسة'].includes(inv.brideName),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/o4cD5S18Z4FtJM5c8';
      const data = await buildInvitationDataFromRequest({
        templateId: 'finca', language: 'ar', occasionType: 'wedding',
        hiddenSections: [], timeline: [], name: inv.name,
        groomName: 'Mohamed', groomNameAr: 'محمد', brideName: 'Yara', brideNameAr: 'يارا',
        venueName: 'بيت يزد', venueCity: 'الجيزة', venueAddress: '',
        venueMapQuery: link,
        weddingDate: '2026-12-12', weddingTime: '11:30',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.templateId = 'finca';
      set.language = 'ar';
      set.hiddenSections = [];
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      set['guestExtras.photos'] = true;
      return set;
    },
  },
  {
    // swPVN4w — بطلب المالك (2026-11-28): دعوة Finca دي بالعربي، محمود ويارا (الأسامي بخط المالك نفسه — صور في
    // custom-invitations/swPVN4w.js). التاريخ والساعة زي ما هما؛ "Venue / City" (كلام البداية) بقوا كلام عربي مؤقت
    // لحد ما صاحب الدعوة يكتب المكان. بيتعمل بس لو الدعوة لسه بأسامي البداية (Groom & Bride).
    name: 'swPVN4w-mahmoud-yara-ar',
    shortId: 'swPVN4w',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'finca'
      && ['Groom', 'العريس'].includes(inv.groomName) && ['Bride', 'العروسة'].includes(inv.brideName),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const d = new Date(inv.weddingDateTime);
      const pad = (n) => String(n).padStart(2, '0');
      const venueName = inv.venueName && !['Venue', 'القاعة'].includes(inv.venueName) ? inv.venueName : 'قاعة الاحتفال';
      const venueCity = inv.venueCity && !['City', 'المدينة'].includes(inv.venueCity) ? inv.venueCity : 'مصر';
      const data = await buildInvitationDataFromRequest({
        templateId: 'finca', language: 'ar', occasionType: inv.occasionType || 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: [], name: inv.name,
        groomName: 'Mahmoud', groomNameAr: 'محمود', brideName: 'Yara', brideNameAr: 'يارا',
        venueName, venueCity, venueAddress: inv.venueAddress || '', venueMapQuery: '',
        weddingDate: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        weddingTime: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.templateId = 'finca';
      set.language = 'ar';
      return set;
    },
  },
  {
    // j6nvonE (Ivory Swans) — بطلب المالك (2026-11-28): حيان وفرح، الأربعاء 6/1/2027 الساعة 7:30 مساءً بتوقيت عمّان،
    // فندق ماريوت عمّان (لينك المالك). عربي، والإنجليزي بزرار جوه الدعوة (custom-invitations/j6nvonE.js).
    // الساعة متخزّنة 18:30: النظام بيحسب ساعة الحائط بتوقيت مصر (يناير UTC+2) وعمّان UTC+3 → العدّاد يخلص 7:30 بتوقيت عمّان.
    // بيتعمل بس لو الدعوة لسه بأسامي البداية (Groom & Bride).
    name: 'j6nvonE-hayyan-farah',
    shortId: 'j6nvonE',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'ivory-swans'
      && ['Groom', 'العريس'].includes(inv.groomName) && ['Bride', 'العروسة'].includes(inv.brideName),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/fyQv6S7mATYgW9ia8';
      const data = await buildInvitationDataFromRequest({
        templateId: 'ivory-swans', language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: [], name: inv.name,
        groomName: 'Hayyan', groomNameAr: 'حيان', brideName: 'Farah', brideNameAr: 'فرح',
        venueName: 'فندق ماريوت عمّان', venueCity: 'عمّان', venueAddress: '',
        venueMapQuery: link, weddingDate: '2027-01-06', weddingTime: '18:30',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.templateId = 'ivory-swans';
      set.language = 'ar';
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      return set;
    },
  },
  {
    // kUWdiyT (Lace عربي — هشام وياسمين) — بطلب المالك (2026-11-28): فريم الدانتيل اللي بيلف ورا الأسامي في أول شاشة بعد
    // الفتح (lc122، فيديو hero-bg) اتشال بالغلط من المحرر — بيرجع. باقي المحذوفات زي ما هي. بيتعمل لحد بكرة بس، فلو
    // صاحب الدعوة شاله تاني بنفسه بعد كده مابنرجّعوش.
    name: 'kUWdiyT-restore-hero-frame',
    shortId: 'kUWdiyT',
    when: (c) => Array.isArray(c.hidden) && c.hidden.includes('lc122') && Date.now() < Date.parse('2026-11-29T22:00:00Z'),
    apply: (c) => ({ 'customizations.hidden': c.hidden.filter((id) => id !== 'lc122') }),
  },
  {
    // kUWdiyT — المالك (نفس اليوم، بعدها): مكان الفريم ده كان عليه صورة مرفوعة (كاسات) متصغّرة 65% بدل فيديو الدانتيل،
    // فلما رجع ظهرت الصورة. بيرجع فيديو فريم الدانتيل الأصلي (hero-bg) — بتتشال الصورة والتصغير من lc122 بس.
    name: 'kUWdiyT-hero-frame-lace-video',
    shortId: 'kUWdiyT',
    when: (c) => Date.now() < Date.parse('2026-11-29T22:00:00Z')
      && ((c.images && c.images.lc122) || (c.scales && c.scales.lc122 != null)),
    apply: (c) => {
      const images = { ...(c.images || {}) };
      const scales = { ...(c.scales || {}) };
      delete images.lc122;
      delete scales.lc122;
      return { 'customizations.images': images, 'customizations.scales': scales };
    },
  },
  {
    // j6nvonE — بطلب المالك (2026-11-28): تهنئة صوتية (فويس نوت) تحت تأكيد الحضور
    name: 'j6nvonE-voice',
    shortId: 'j6nvonE',
    select: 'customizations guestExtras',
    when: (c, inv) => !(inv.guestExtras && inv.guestExtras.voice),
    apply: () => ({ 'guestExtras.voice': true }),
  },
  {
    // nseQJ0k (Ivory Swans) — بطلب المالك (2026-11-28): محمد ويارا، عربي (والإنجليزي بزرار جوه الدعوة —
    // custom-invitations/nseQJ0k.js). التاريخ والساعة زي ما هما؛ المكان كلام عربي مؤقت لحد ما المالك يبعته.
    // بيتعمل بس لو الدعوة لسه بأسامي البداية (Groom & Bride).
    name: 'nseQJ0k-mohamed-yara',
    shortId: 'nseQJ0k',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'ivory-swans'
      && ['Groom', 'العريس'].includes(inv.groomName) && ['Bride', 'العروسة'].includes(inv.brideName),
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const d = new Date(inv.weddingDateTime);
      const pad = (n) => String(n).padStart(2, '0');
      const venueName = inv.venueName && !['Venue', 'القاعة'].includes(inv.venueName) ? inv.venueName : 'قاعة الاحتفال';
      const venueCity = inv.venueCity && !['City', 'المدينة'].includes(inv.venueCity) ? inv.venueCity : 'مصر';
      const data = await buildInvitationDataFromRequest({
        templateId: 'ivory-swans', language: 'ar', occasionType: inv.occasionType || 'wedding',
        hiddenSections: inv.hiddenSections || [], timeline: [], name: inv.name,
        groomName: 'Mohamed', groomNameAr: 'محمد', brideName: 'Yara', brideNameAr: 'يارا',
        venueName, venueCity, venueAddress: inv.venueAddress || '', venueMapQuery: '',
        weddingDate: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        weddingTime: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.templateId = 'ivory-swans';
      set.language = 'ar';
      return set;
    },
  },
  {
    // nseQJ0k — المالك (2026-11-28، بعدها): الفرح السبت 12 ديسمبر 2026 من 1:30 ظهرًا حتى 5:00 مساءً (مصر).
    // الميعاد بيتخزّن ساعة حائط بتوقيت السيرفر (زي buildInvitationDataFromRequest: new Date(y,m,d,h,mi)) وبيتحوّل
    // لتوقيت مصر وقت العرض (utils/cairoTime.js). نهاية الحفل (5:00) في custom-invitations/nseQJ0k.js.
    // بيتعمل بس لو الميعاد لسه ميعاد القالب القديم (28 فبراير 2027، 6 مساءً) — فلو المالك غيّره بعد كده مابنلمسوش.
    name: 'nseQJ0k-dec12',
    shortId: 'nseQJ0k',
    select: 'weddingDateTime customizations',
    when: (c, inv) => {
      if (!inv.weddingDateTime) return false;
      const d = new Date(inv.weddingDateTime);
      return d.getFullYear() === 2027 && d.getMonth() === 1 && d.getDate() === 28 && d.getHours() === 18 && d.getMinutes() === 0;
    },
    apply: () => ({ weddingDateTime: new Date(2026, 11, 12, 13, 30, 0) }),
  },
  {
    // nseQJ0k — المالك بعت جدول اليوم وفيه المكان: بيت يزد – الجيزة (كان كلام مؤقت "قاعة الاحتفال، مصر")، وبعدها لينك
    // جوجل ماب بتاعه. اللينك المختصر بيتفك وقت التعديل (زي الحفظ من المحرر) عشان الخريطة جوه الدعوة تقف على المكان نفسه،
    // وزرار "الموقع على الخريطة" بيفتح اللينك زي ما هو. بيتعمل بس لو المكان لسه المؤقت (اسم المكان أو بحث الخريطة القديم).
    name: 'nseQJ0k-beit-yazd',
    shortId: 'nseQJ0k',
    select: 'venueName venueCity venueMapQuery customizations',
    when: (c, inv) => inv.venueName === 'قاعة الاحتفال' || inv.venueMapQuery === 'قاعة الاحتفال, مصر',
    async apply() {
      const { resolveMapInput } = require('./mapsLink');
      const link = 'https://maps.app.goo.gl/o4cD5S18Z4FtJM5c8';
      // لو فك اللينك فشل، الخريطة بتدوّر على الاسم بالإنجليزي (أقرب لقائمة جوجل)
      const { embedSrc, directLink } = await resolveMapInput({ raw: link, venueName: 'Beit Yazd', venueCity: 'Giza, Egypt', skipNetwork: false });
      return { venueName: 'بيت يزد', venueCity: 'الجيزة', venueMapQuery: link, venueMapEmbedSrc: embedSrc, venueMapDirectLink: directLink };
    },
  },
  {
    // nseQJ0k — تحت تأكيد الحضور: الضيوف يرفعوا صور الفرح للعروسين (utils/guestExtras.js)، بكلام الدعوة
    // (custom-invitations/nseQJ0k.js). كانت تهنئة صوتية (nseQJ0k-voice) — المالك طلب الصور مكانها، فالصوت بيتقفل.
    name: 'nseQJ0k-photos',
    shortId: 'nseQJ0k',
    select: 'customizations guestExtras',
    when: (c, inv) => !(inv.guestExtras && inv.guestExtras.photos && !inv.guestExtras.voice),
    apply: () => ({ 'guestExtras.voice': false, 'guestExtras.photos': true }),
  },
  {
    // nseQJ0k — المالك (2026-11-29): اسم العريس بالإنجليزي Mohammed (كان Mohamed) — اللي بيظهر في لوحة صاحب الدعوة
    // وإشعارات الردود. الدعوة نفسها بالإنجليزي من custom-invitations/nseQJ0k.js.
    name: 'nseQJ0k-mohammed-en',
    shortId: 'nseQJ0k',
    select: 'groomName customizations',
    when: (c, inv) => inv.groomName === 'Mohamed',
    apply: () => ({ groomName: 'Mohammed' }),
  },
  {
    // 7jtry4o (Royal Maroon — د/ كريم ود/ شذى) — بطلب المالك (2026-11-28): الفرح 6/1/2027. ميعاد الدعوة نفسه متسجّل صح
    // (الأربعاء 6 يناير 2027، 6 مساءً)، بس نتيجة الشهر كانت معلّمة على يوم 20 — ضغطة قديمة على رقم 20 في المحرر
    // (customizations.calDay). بترجع صفر فالعلامة تمشي مع يوم الفرح لوحدها (views/royal-maroon.html → CAL.day).
    // وتحت "بداية أجمل حكاية" الاسمين بالكامل: د/ كريم رمزي — د/ شذى الشاعر. الأسامي اللي فوق زي ما هي (د/ كريم & د/ شذى).
    // مرة واحدة: بيتعمل بس والعلامة لسه على 20.
    name: '7jtry4o-date-full-names',
    shortId: '7jtry4o',
    when: (c) => Number(c.calDay) === 20,
    apply: (c) => ({
      'customizations.calDay': 0,
      'customizations.texts': { ...(c.texts || {}), '7000000000026': 'د/ كريم رمزي', '7000000000027': 'د/ شذى الشاعر' },
    }),
  },
  {
    // LZjXOkC (Velvet Voice عربي — ماهر ونعيمة) — بطلب المالك (2026-12-01): الأربعاء 9/12/2026 الساعة 6:30 مساءً بتوقيت
    // إسطنبول، والمكان لينك المالك (بيفتح Simge Düğün Salonu) بعنوانه، وأسامي الآباء (سطر العائلتين مخفي في
    // custom-invitations/LZjXOkC.js، ومعاه صفحة الأطفال وقوانين الصالة والعدّاد بتوقيت تركيا).
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة ومكانها.
    name: 'LZjXOkC-maher-naima',
    shortId: 'LZjXOkC',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'velvet-voice' && (inv.groomNameAr || inv.groomName) === 'العريس'
      && (inv.brideNameAr || inv.brideName) === 'العروسة' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/Ju5FBpV4rZRBdxNq8';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: inv.language, occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'ماهر', groomNameAr: 'ماهر',
        brideName: 'نعيمة', brideNameAr: 'نعيمة',
        venueName: 'Simge Düğün Salonu', venueCity: 'İstanbul',
        venueAddress: 'Nuripaşa Mahallesi, Merv Caddesi, 235. Sk. No:1/A, 34025 Zeytinburnu/İstanbul',
        venueMapQuery: link,
        weddingDate: '2026-12-09', weddingTime: '18:30',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      // معرّف المكان نفسه من لينك المالك (البحث بالاسم بيطلّع صالتين)
      set.venueMapEmbedSrc = 'https://www.google.com/maps?cid=1897599246182738009&hl=ar&z=16&output=embed';
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      set['customizations.texts'] = { ...(c.texts || {}), vv31: 'محمد بوظ', vv33: 'ياسر النومه' };
      return set;
    },
  },
  {
    // L0OUEuO (Ivory Swans — ماهر ونعيمة) — بطلب المالك (2026-12-01): نفس معلومات LZjXOkC بالظبط على التصميم ده، عربي.
    // صورة القاعة الافتراضية (مش صالتهم) وسطر العائلات اتخفوا. الباقي في custom-invitations/L0OUEuO.js.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة ومكانها.
    name: 'L0OUEuO-maher-naima',
    shortId: 'L0OUEuO',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'ivory-swans' && inv.groomName === 'Groom' && inv.brideName === 'Bride' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/Ju5FBpV4rZRBdxNq8';
      const address = 'Nuripaşa Mahallesi, Merv Caddesi, 235. Sk. No:1/A, 34025 Zeytinburnu/İstanbul';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: inv.hiddenSections, timeline: inv.timeline, name: inv.name,
        groomName: 'ماهر', groomNameAr: 'ماهر',
        brideName: 'نعيمة', brideNameAr: 'نعيمة',
        venueName: 'Simge Düğün Salonu', venueCity: 'İstanbul', venueAddress: address,
        venueMapQuery: link,
        weddingDate: '2026-12-09', weddingTime: '18:30',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      // معرّف المكان نفسه من لينك المالك
      set.venueMapEmbedSrc = 'https://www.google.com/maps?cid=1897599246182738009&hl=ar&z=16&output=embed';
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      set['customizations.texts'] = {
        ...(c.texts || {}),
        '1779566247730000001__1': 'ماهر',
        '1779566247730000001__2': 'نعيمة',
        '1779566247730000004': 'و',
        '1771277026942000001': 'يتبقّى على ليلة العمر',
        iv11: 'سورة الروم — الآية ٢١',
        iv12: 'احفظوا الموعد',
        iv40: 'الأربعاء ٩ ديسمبر ٢٠٢٦ — الساعة ٦:٣٠ مساءً',
        iv14: 'هنا', iv15: 'تبدأ', iv16: 'الحكاية',
        iv17: 'حفل زفافنا',
        iv23: 'والد العريس', iv24: 'محمد بوظ',
        iv25: 'والد العروسة', iv26: 'ياسر النومه',
        iv28: 'مكان الحفل',
        iv30: address,
      };
      set['customizations.hidden'] = [...new Set([...(c.hidden || []), 'iv5', 'iv10', 'iv22'])];
      return set;
    },
  },
  {
    // L0OUEuO — المالك (2026-12-01): الآية تفضل بالعربي والإنجليزي زي القالب (الترجمة iv10 ترجع، واسم السورة iv11 زي ما كان).
    name: 'L0OUEuO-verse-both',
    shortId: 'L0OUEuO',
    when: (c) => (c.texts || {}).iv11 === 'سورة الروم — الآية ٢١' && (c.hidden || []).includes('iv10'),
    apply(c) {
      const texts = { ...(c.texts || {}) };
      delete texts.iv11;
      return { 'customizations.texts': texts, 'customizations.hidden': (c.hidden || []).filter((id) => id !== 'iv10') };
    },
  },
  {
    // L0OUEuO — المالك (2026-12-01): اسم العريس عمر (كان ماهر) في كل حتة: البيانات وأول شاشة. كارت اللينك وعنوانه في
    // custom-invitations/L0OUEuO.js. (دعوة LZjXOkC فضلت ماهر — المالك طلب دي بس.)
    name: 'L0OUEuO-groom-omar',
    shortId: 'L0OUEuO',
    select: 'groomName groomNameAr customizations',
    when: (c, inv) => inv.groomNameAr === 'ماهر' || inv.groomName === 'ماهر',
    apply(c) {
      const set = { groomName: 'عمر', groomNameAr: 'عمر' };
      const id = '1779566247730000001__1';
      if ((c.texts || {})[id] === 'ماهر') set['customizations.texts'] = { ...(c.texts || {}), [id]: 'عمر' };
      return set;
    },
  },
  {
    // 1TUI0KX (Dolce Vita — محمد وسلوى) — بطلب المالك (2026-12-01): الثلاثاء 15/12/2026، الاستقبال 3:30 مساءً،
    // فيلا الوزير – قاعة هايسيندا (لينك المالك). عربي، من غير الزي المقترح وتأكيد الحضور. البرنامج ٥ فقرات (نصوص على
    // صفوف القالب عشان 3:30 فيها دقايق، والصف السادس متشال). الآية والخريطة والصورة في custom-invitations/1TUI0KX.js.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة ومكانها.
    name: '1TUI0KX-mohamed-salwa',
    shortId: '1TUI0KX',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'dolce-vita' && inv.groomName === 'Groom' && inv.brideName === 'Bride' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/1AogxZs5gUGCt4LfA';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: [...new Set([...(inv.hiddenSections || []), 'dressCode', 'rsvp'])], name: inv.name,
        timeline: [{ key: 'reception', hour: 15 }, { key: 'ceremony', hour: 16 }, { key: 'cocktail', hour: 18 }, { key: 'dinner', hour: 19 }, { key: 'party', hour: 20 }, { key: 'farewell', hour: 20 }],
        groomName: 'محمد', groomNameAr: 'محمد',
        brideName: 'سلوى', brideNameAr: 'سلوى',
        venueName: 'فيلا الوزير', venueCity: 'قاعة هايسيندا',
        venueMapQuery: link,
        weddingDate: '2026-12-15', weddingTime: '15:30',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.language = 'ar';
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      // معرّف المكان نفسه اللي لينك المالك بيفتحه (فيلا الوزير، كورنيش النيل، سقيل، أوسيم)
      set.venueMapEmbedSrc = 'https://www.google.com/maps?cid=1406911007331571441&hl=ar&z=16&output=embed';
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      set['customizations.texts'] = {
        ...(c.texts || {}),
        1730310670432: 'دعوة زفاف',
        1772803062504: '3:30 م', 1763405268776: 'الاستقبال',
        '1772803288793000003': '4:00 م', '1772803288793000002': 'عقد القران',
        '1772803465944000006': '6:00 م', '1772803465944000005': 'البوفيه',
        '1776687683335000002': '7:00 م', '1776687683335000001': 'الحفل',
        '1772803619332000009': '8:00 م', '1772803619332000008': 'انتهاء الحفل',
        '1776866271348000001': 'مكان الحفل',
        '1776859758252000001': '✦ اخدشوا ليظهر لكم التاريخ ✦',
      };
      set['customizations.hidden'] = [...new Set([...(c.hidden || []), '1776878815963000012', '1776878815963000013', '1776878752933000010'])];
      // الأغنية: "ألف الصلاة وألف السلام" من مكتبة الموسيقى (لو صاحب الدعوة مختار أغنية بنفسه مابنلمسهاش)
      if (!c.audioUrl) Object.assign(set, await alfSalatSong('1TUI0KX-mohamed-salwa'));
      return set;
    },
  },
  {
    // 1TUI0KX — بعد المراجعة (2026-12-01): "ونحنا بنبدأ" في الجواب (نص القالب) → "وإحنا بنبدأ" زي أول الفقرة، والصف السادس
    // في البرنامج بيتخفي من ملف الدعوة بس (لو رجع من "المحذوفات" في المحرر كان هيفضل مخفي). مرة واحدة.
    name: '1TUI0KX-letter-row6',
    shortId: '1TUI0KX',
    when: (c) => (c.hidden || []).includes('1776878815963000012'),
    apply(c) {
      const texts = { ...(c.texts || {}) };
      if (!texts['1705235414678__2'] && !texts['1705235414678']) texts['1705235414678__2'] = 'وجودكم معانا هيكون أكبر هدية، ووجودكم هيشرّفنا وإحنا بنبدأ حياتنا الجديدة مع بعض.';
      return { 'customizations.texts': texts, 'customizations.hidden': (c.hidden || []).filter((id) => !['1776878815963000012', '1776878815963000013', '1776878752933000010'].includes(id)) };
    },
  },
  {
    // PTJ5Bex (Finca) — بطلب المالك (2026-12-01): عبدالرحمن وشروق، ٧/١/٢٠٢٧ الساعة ٣ عصرًا، Casa Lake – فاميلي بارك – بوابة ٣.
    // الدعوة بلغتين (الصفحة في views/finca-ptj5bex.html). أماكن الإقامة والأسئلة والهدية (كلام القالب) مخفيين — صاحب الدعوة
    // يقدر يرجّعهم. بيتعمل بس لو الدعوة لسه بأسامي المسودة ومكانها.
    name: 'PTJ5Bex-abdelrahman-shorouk',
    shortId: 'PTJ5Bex',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'finca' && inv.groomName === 'Groom' && inv.brideName === 'Bride' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/PCfDb7GaqqaZYAkv7';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: [...new Set([...(inv.hiddenSections || []), 'stay', 'faq', 'gift'])], timeline: inv.timeline, name: inv.name,
        groomName: 'Abdelrahman', groomNameAr: 'عبدالرحمن',
        brideName: 'Shorouk', brideNameAr: 'شروق',
        venueName: 'كازا ليك', venueCity: 'فاميلي بارك – بوابة ٣',
        venueMapQuery: link,
        weddingDate: '2027-01-07', weddingTime: '15:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      // نقطة لينك العميلة بالظبط (من غير اسم: جوجل مسمّيها Gate 2 والعميلة كاتبة Gate 3)
      set.venueMapEmbedSrc = 'https://www.google.com/maps?q=30.0816282,31.5025838&hl=ar&z=16&output=embed';
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      return set;
    },
  },
  ...[['PTJ5Bex', 4], ['6pY2jp4', 1]].map(([sid, n]) => ({
    // فحوصاتنا (2026-12-03 الساعة ٥ مساءً بتوقيت القاهرة) فتحت /i/<id> بمتصفح مش متعلّم كبوت، فاتعدّت زيارات ضيوف
    // (PTJ5Bex ٤ و 6pY2jp4 واحدة: مباشر، كمبيوتر، زائر جديد كل مرة). بنشيلهم من إحصائيات اليوم ومن viewCount — مرة واحدة،
    // ومن غير ما أي رقم ينزل تحت الصفر.
    name: `${sid}-check-visits-20261203`,
    shortId: sid,
    select: 'viewCount fixes',
    when: (c, inv) => !(inv.fixes && inv.fixes.checkVisits20261203),
    async apply(c, inv) {
      const InvitationDay = require('../models/InvitationDay');
      const day = await InvitationDay.findOne({ shortId: sid, day: '2026-12-03' }).lean();
      if (day) {
        const dec = {};
        const take = (k, v) => { const m = Math.min(n, v || 0); if (m > 0) dec[k] = -m; };
        take('views', day.views); take('uniques', day.uniques);
        take('src.direct', day.src && day.src.direct); take('dev.desktop', day.dev && day.dev.desktop);
        take('hours.h17', day.hours && day.hours.h17);
        if (Object.keys(dec).length) await InvitationDay.updateOne({ _id: day._id }, { $inc: dec });
        console.log(`[oneOffFix] ${sid} day 2026-12-03 ${JSON.stringify(dec)}`);
      }
      await Invitation.collection.updateOne({ shortId: sid }, { $set: { 'fixes.checkVisits20261203': new Date() } });
      return { viewCount: Math.max(0, (inv.viewCount || 0) - n) };
    },
  })),
  {
    // PTJ5Bex — العروسة (2026-12-03): اسمها بالإنجليزي Sherouk مش Shorouk. الاسم اللاتيني بيطلع في السطرين الإنجليزي
    // (fc5e / fc102e)، ولو كانت عدّلت السطرين دول من المحرر بيتصلّحوا هما كمان. كارت اللينك في custom-invitations/PTJ5Bex.js.
    name: 'PTJ5Bex-bride-sherouk',
    shortId: 'PTJ5Bex',
    select: 'brideName customizations',
    when: (c, inv) => inv.brideName === 'Shorouk' || Object.values(c.texts || {}).some((t) => /Shorouk/.test(String(t))),
    apply(c, inv) {
      const set = {};
      if (inv.brideName === 'Shorouk') set.brideName = 'Sherouk';
      const texts = c.texts || {};
      if (Object.values(texts).some((t) => /Shorouk/.test(String(t)))) {
        const next = {};
        Object.keys(texts).forEach((k) => { next[k] = typeof texts[k] === 'string' ? texts[k].replace(/Shorouk/g, 'Sherouk') : texts[k]; });
        set['customizations.texts'] = next;
      }
      return set;
    },
  },
  {
    // IxfgzU8 (Lace) — بطلب المالك (2026-12-01): عقد قران داود وسارة، ٢/١/٢٠٢٧ الساعة ١٤:٠٠ (توقيت فيينا)، المركز الإسلامي في فيينا.
    // الصفحة في views/lace-ixfgzu8.html (عربي/إنجليزي). الأقسام اللي المالك شالها متسجّلة مخفية عشان لوحة المحرر تبقى مطابقة.
    // بيتعمل بس لو الدعوة لسه بأسامي المسودة ومكانها.
    name: 'IxfgzU8-dawood-sara',
    shortId: 'IxfgzU8',
    select: '-__v',
    when: (c, inv) => inv.templateId === 'lace' && inv.groomName === 'Groom' && inv.brideName === 'Bride' && inv.venueName === 'Venue',
    async apply(c, inv) {
      const { buildInvitationDataFromRequest } = require('./invitationData');
      const link = 'https://maps.app.goo.gl/ZMYy2pPMt453LVVV9';
      const data = await buildInvitationDataFromRequest({
        templateId: inv.templateId, language: 'ar', occasionType: 'wedding',
        hiddenSections: [...new Set([...(inv.hiddenSections || []), 'welcome', 'timeline', 'dressCode', 'transport', 'stay', 'gift'])],
        timeline: inv.timeline, name: inv.name,
        groomName: 'Dawood', groomNameAr: 'داود',
        brideName: 'Sara', brideNameAr: 'سارة',
        venueName: 'المركز الإسلامي في فيينا', venueCity: 'فيينا', venueAddress: 'Am Bruckhaufen 3, 1210 Wien',
        venueMapQuery: link,
        weddingDate: '2027-01-02', weddingTime: '14:00',
      }, { ownsTemplate: true, skipMapNetwork: true });
      const set = {};
      Object.keys(data).forEach((k) => { set[k] = data[k]; });
      set.venueMapQuery = link;
      set.venueMapDirectLink = link;
      // معرّف المكان نفسه من لينك المالك (Islamic Centre of Vienna)
      set.venueMapEmbedSrc = 'https://www.google.com/maps?cid=13615698481823482059&hl=ar&z=16&output=embed';
      if (inv.coverStyle) set.coverStyle = inv.coverStyle;
      return set;
    },
  },
  {
    // IxfgzU8 — بطلب المالك (2026-12-02): الأسامي بالإنجليزي Dawud و Sarah. بس لو لسه زي ما اتكتبت أول مرة.
    name: 'IxfgzU8-dawud-sarah-en',
    shortId: 'IxfgzU8',
    select: 'groomName brideName templateId',
    when: (c, inv) => inv.templateId === 'lace' && inv.groomName === 'Dawood' && inv.brideName === 'Sara',
    apply: async () => ({ groomName: 'Dawud', brideName: 'Sarah' }),
  },
  {
    // 4jxp3YZ (Lace عربي، مصطفى زيتون وميرنا الهادي) — بطلب المالك (2026-12-03): الفرح يوم الأربعاء 23/12/2026
    // الساعة 6 مساءً في كل حتة (العدّاد وتاريخ الدعوة كانوا على 24). كان في الأول اتطلب 24 (a887d98، غيّر نصّين
    // المحرر لـ 24) وبعدها المالك رجع لـ 23 — فالنصّين بيرجعوا زي ما العميل كتبهم. مرة واحدة: بس لو الميعاد لسه 24.
    name: '4jxp3YZ-date-23',
    shortId: '4jxp3YZ',
    select: 'customizations weddingDateTime',
    // المخزّن ساعة حائط (6 مساءً = 18:00Z) والصفحة بتحوّله لتوقيت القاهرة — فبنرجّع نفس اللحظة المخزّنة يوم واحد بالظبط.
    when: (c, inv) => !!inv.weddingDateTime && new Date(inv.weddingDateTime).toISOString().slice(0, 10) === '2026-12-24',
    apply(c, inv) {
      const t = { ...(c.texts || {}) };
      if (t.lc6 === 'يوم الخميس الموافق 24/12/2026') t.lc6 = 'يوم الاربعاء الموافق 23/12/2026';
      if (t.lc94 === '24/12/2026') t.lc94 = '23/12/2026';
      return { weddingDateTime: new Date(new Date(inv.weddingDateTime).getTime() - 864e5), 'customizations.texts': t };
    },
  },
];

let done = false;

// تعديلات لمرة واحدة على لينكات الإعلانات (Campaign) بطلب المالك.
// بتتعمل بس لو اللينك لسه على الحالة اللي اتشافت وقت الطلب ومااتعدّلش بعدها
// (updatedAt قبل وقت الطلب) — فلو المالك غيّره بنفسه بعد كده مابنلمسوش.
const CAMPAIGN_FIXES = [
  {
    // ig-4ff2 — المالك عايز لينك الإعلان يفتح الصفحة الرئيسية (التصاميم) مش الباقات
    name: 'ig-4ff2-landing-home',
    code: 'ig-4ff2',
    when: (c) => c.landing === '/packages' && new Date(c.updatedAt || 0) < new Date('2026-10-15T20:30:00Z'),
    set: { landing: '/' },
  },
];

async function runCampaignFixes() {
  const Campaign = require('../models/Campaign');
  for (const fix of CAMPAIGN_FIXES) {
    try {
      const c = await Campaign.findOne({ code: fix.code }).lean();
      if (!c || !fix.when(c)) continue;
      console.log(`[oneOffFix] ${fix.name} before: ${JSON.stringify({ landing: c.landing })}`);
      await Campaign.updateOne({ _id: c._id }, { $set: { ...fix.set, updatedAt: new Date() } });
      console.log(`[oneOffFix] ${fix.name} applied`);
    } catch (err) {
      console.error(`[oneOffFix] ${fix.name} failed:`, err.message);
    }
  }
}

// الدخول بجوجل — الـ Client ID اللي المالك بعته (مشروع Google Cloud: tota-490915).
// بيتحط بس لو الخانة لسه فاضية، فأي تغيير بعدين من لوحة التحكم هو اللي بيمشي.
async function runSiteConfigFixes() {
  const SiteConfig = require('../models/SiteConfig');
  const GOOGLE_CLIENT_ID = '426024477984-5qdbvcc0pu5cq5ptvs2h7amv6iosrjbm.apps.googleusercontent.com';
  try {
    const r = await SiteConfig.updateOne(
      { key: 'default', $or: [{ googleClientId: { $exists: false } }, { googleClientId: '' }] },
      { $set: { googleClientId: GOOGLE_CLIENT_ID, googleLoginEnabled: true, updatedAt: new Date() } },
    );
    if (r.modifiedCount) console.log('[oneOffFix] google-client-id applied');
    else if (!(await SiteConfig.exists({ key: 'default' }))) {
      await SiteConfig.create({ key: 'default', googleClientId: GOOGLE_CLIENT_ID, googleLoginEnabled: true });
      console.log('[oneOffFix] google-client-id applied (new config)');
    }
  } catch (err) {
    console.error('[oneOffFix] google-client-id failed:', err.message);
  }
}

// KAST — لينك الدفع اللي المالك بعته (2026-10-20). اللينك القديم كان بيقول "منتهي".
// مرة واحدة بس (علامة fixes.kastLink20261020 في المستند) — فأي تغيير بعد كده من اللوحة هو اللي بيمشي.
async function runPaymentFixes() {
  const PaymentSettings = require('../models/PaymentSettings');
  const LINK = 'https://app.kast.xyz/kasttag/alielghazoly';
  const MARK = 'fixes.kastLink20261020';
  try {
    const col = PaymentSettings.collection;
    let doc = await col.findOne({ key: 'default' });
    if (!doc) { await PaymentSettings.create({ key: 'default' }); doc = await col.findOne({ key: 'default' }); }
    if (doc.fixes && doc.fixes.kastLink20261020) return;
    console.log(`[oneOffFix] kast-link before: ${JSON.stringify({ kast: doc.kast || null })}`);
    await col.updateOne({ _id: doc._id }, { $set: { 'kast.link': LINK, 'kast.enabled': true, [MARK]: new Date(), updatedAt: new Date() } });
    console.log('[oneOffFix] kast-link applied');
  } catch (err) {
    console.error('[oneOffFix] kast-link failed:', err.message);
  }
}

// رسالة الترحيب الطويلة القديمة → السطرين الجداد (بطلب المالك 2026-10-20:
// "رسائل الدعم مجعلصة"). أول سطر (أهلًا بيك يا فلان في ميثاق 🤍) بيفضل زي ما هو.
// بتلمس بس الرسالة اللي فيها نص الترحيب القديم بالظبط — فبتتنفّذ مرة واحدة.
async function runSupportFixes() {
  const SupportMessage = require('../models/SupportMessage');
  try {
    const r = await SupportMessage.updateMany(
      { from: 'admin', body: { $regex: 'حسابك جاهز\\. تقدر تتفرّج على كل التصاميم' } },
      [{
        $set: {
          body: {
            $concat: [
              { $arrayElemAt: [{ $split: ['$body', '\n'] }, 0] },
              '\nمحتاج أي مساعدة؟ اكتبلي هنا أو ابعت فويس، وأنا معاك.',
            ],
          },
        },
      }],
    );
    if (r.modifiedCount) console.log(`[oneOffFix] short-welcome applied to ${r.modifiedCount} messages`);
  } catch (err) {
    console.error('[oneOffFix] short-welcome failed:', err.message);
  }
}

// تصفير إحصائيات دعوة بطلب المالك (مرة واحدة، بعلامة على الدعوة نفسها): عدد الفتحات (viewCount) + أيام الإحصائيات
// (InvitationDay: الزيارات، الزوار، المصادر، الأجهزة، الساعات). ردود الضيوف (Rsvp) مابتتلمسش. القيم القديمة بتتسجّل في اللوج.
const STATS_RESETS = [
  { name: 'l47wr2d-stats-reset-20261116', shortId: 'l47wr2d', mark: 'statsReset20261116' },
  // G55weuy (خطوبة خلود وبلال) — المالك (2026-11-20) "نصفر الداشبورد": الإحصائيات + ردود الحضور والفويسات
  // والصور والتهاني اللي اتبعتت قبل كده (تجارب). الردود مابتتمسحش: بتتنقل لـ shortId أرشيف
  // ("G55weuy~reset-20261120") فمابتظهرش في أي مكان، وممكن ترجع بتغيير الـ shortId تاني.
  { name: 'G55weuy-dashboard-reset-20261120', shortId: 'G55weuy', mark: 'statsReset20261120', guests: true },
  // 7j2tOWl (خطوبة مريم ومعاذ) — المالك (2026-11-24) "نصفر الداشبورد": المشاهدات + أي فويسات/ردود اتبعتت قبل كده
  // (تجارب) بتتنقل لأرشيف "7j2tOWl~reset-20261124" — مابتتمسحش. اللي هيبعت من دلوقتي بس هو اللي يظهر.
  { name: '7j2tOWl-dashboard-reset-20261124', shortId: '7j2tOWl', mark: 'statsReset20261124', guests: true },
];
async function runStatsResets() {
  const InvitationDay = require('../models/InvitationDay');
  for (const r of STATS_RESETS) {
    try {
      const col = Invitation.collection;
      const inv = await col.findOne({ shortId: r.shortId }, { projection: { _id: 1, viewCount: 1, fixes: 1 } });
      if (!inv || (inv.fixes && inv.fixes[r.mark])) continue;
      const days = await InvitationDay.find({ shortId: r.shortId }).lean();
      const tot = days.reduce((a, d) => ({ views: a.views + (d.views || 0), uniques: a.uniques + (d.uniques || 0) }), { views: 0, uniques: 0 });
      console.log(`[oneOffFix] ${r.name} before: ${JSON.stringify({ viewCount: inv.viewCount || 0, days: days.length, ...tot })}`);
      await InvitationDay.deleteMany({ shortId: r.shortId });
      if (r.guests) {
        const archive = `${r.shortId}~reset-${r.mark.replace(/\D/g, '')}`;
        for (const m of ['Rsvp', 'GuestVoice', 'GuestPhoto', 'GuestWish']) {
          const res = await require(`../models/${m}`).collection.updateMany({ shortId: r.shortId }, { $set: { shortId: archive } });
          console.log(`[oneOffFix] ${r.name} ${m} archived → ${archive}: ${res.modifiedCount}`);
        }
      }
      await col.updateOne({ _id: inv._id }, { $set: { viewCount: 0, [`fixes.${r.mark}`]: new Date() } });
      console.log(`[oneOffFix] ${r.name} applied`);
    } catch (err) {
      console.error(`[oneOffFix] ${r.name} failed:`, err.message);
    }
  }
}

async function runOneOffFixes() {
  if (done) return;
  done = true;
  await runCampaignFixes();
  await runSiteConfigFixes();
  await runPaymentFixes();
  await runSupportFixes();
  await runStatsResets();
  try { await require('./banGate').runBanSeeds(); } catch (err) { console.error('[ban] seeds failed:', err.message); }
  for (const fix of FIXES) {
    try {
      // select: التعديلات اللي محتاجة حقول الدعوة نفسها (مش التخصيصات بس)
      const inv = await Invitation.findOne({ shortId: fix.shortId }).select(fix.select || 'customizations').lean();
      if (!inv) continue;
      const c = inv.customizations || {};
      if (!fix.when(c, inv)) continue;
      const set = await fix.apply(c, inv);
      const before = {};
      Object.keys(set).forEach((k) => {
        before[k] = k.startsWith('customizations.') ? c[k.replace('customizations.', '')] : inv[k];
      });
      console.log(`[oneOffFix] ${fix.name} before: ${JSON.stringify(before)}`);
      await Invitation.updateOne({ _id: inv._id }, { $set: set });
      console.log(`[oneOffFix] ${fix.name} applied`);
    } catch (err) {
      console.error(`[oneOffFix] ${fix.name} failed:`, err.message);
    }
  }
}

module.exports = runOneOffFixes;
module.exports.FIXES = FIXES;
module.exports.runStatsResets = runStatsResets;
