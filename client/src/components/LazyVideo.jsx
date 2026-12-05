// فيديو صامت للعرض (التليفون في الرئيسية، لقطة المحرر) مابيلمسش تحميل الصفحة خالص.
//
// ليه مكوّن لوحده (فحص السرعة 2026-12-05): فيديو عليه <source> من الأول — حتى مع preload="none" — بيبدأ
// "اختيار الملف" أول ما الصفحة تترسم. في محرك سفاري (WebKit) ده بيمسك حدث "load" بتاع الصفحة كلها:
// في اختبار محرك الآيفون الرئيسية وصفحة الباقات ماكانوش بيخلصوا تحميل خالص (الفيديو بيفضل "بيحمّل"
// ومابيهداش). وحاجات مستنية الحدث ده: كود ميتا للزوار العاديين (lib/metaPixel.js)، تحميل الصفحات
// الجاية مسبقًا (App.jsx)، وتشغيل فيديو التليفون نفسه (HeroDemo).
// هنا الفيديو مالوش أي ملف لحد ما يتطلب تشغيله (active) — قبلها صورة البوستر بس، زي ما كان شكله بالظبط.
// أول ما active يبقى true: الملفات بتتحط وبيشتغل؛ false: بيقف (والملفات بتفضل عشان مايحمّلش من الأول).
//
// sources: [{ src, type }] بالترتيب — المتصفح بياخد أول ملف يعرف يشغّله (زي <source> العادي).
// باقي الخصائص (poster, muted, loop, playsInline, className, aria-label...) بتروح للـ <video> زي ما هي.
import { useCallback, useEffect, useRef, useState } from 'react';

export default function LazyVideo({ sources, active = false, ref, ...props }) {
  const own = useRef(null);
  // بعد أول تشغيل الملفات بتفضل موجودة (الوقوف والتشغيل تاني من غير تحميل جديد)
  const [attached, setAttached] = useState(active);
  if (active && !attached) setAttached(true);

  const setRef = useCallback((node) => {
    own.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }, [ref]);

  // التشغيل بعد ما الملفات تكون اتحطت في الصفحة (الـ effect بيشتغل بعد الرسم)
  useEffect(() => {
    const v = own.current;
    if (!v) return;
    if (active) {
      const p = v.play();
      if (p && typeof p.catch === 'function') p.catch(() => { /* وضع توفير البطارية/التشغيل التلقائي ممنوع: البوستر بيفضل */ });
    } else if (!v.paused) {
      v.pause();
    }
  }, [active]);

  return (
    // eslint-disable-next-line jsx-a11y/media-has-caption -- لقطات صامتة للعرض بس
    <video ref={setRef} {...props} preload="none">
      {attached ? sources.map((s) => <source key={s.src} src={s.src} type={s.type} />) : null}
    </video>
  );
}
