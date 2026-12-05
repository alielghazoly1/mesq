// موبايل جوّاه فيديو المحرر وهو شغّال — ده بطل الصفحة الرئيسية.
//
// ليه موبايل مش إطار متصفح: التسجيل نفسه من موبايل (284×624)، وكل
// ضيوف العميل هيفتحوا الدعوة من موبايل. الإطار بيخلي اللي بيتفرّج
// يشوف نفسه ماسك التليفون، مش بيتفرّج على لقطة شاشة.
//
// الوزن: اللقطة الصامتة (0.45 ميجا) هي اللي بتتحمّل مع الصفحة،
// والنسخة الكاملة بصوتها مبتتحمّلش غير لما يضغط عليها بنفسه.
// والتشغيل بيبدأ لما الفيديو يبان في الشاشة بس.
//
// المكوّن بيرجّع حتّتين منفصلين (التليفون، والرسالة اللي تحته) عشان
// الهيرو يحطّ كل واحدة في مكانها من الشبكة: على الموبايل التليفون
// جنب الكلام، والرسالة تحتهم بعرض الشاشة كلها.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import ReviewsTeaser from './ReviewsTeaser.jsx';
import EditableFeatures from './EditableFeatures.jsx';
import LazyVideo from './LazyVideo.jsx';

const LOOP_SOURCES = [
  { src: '/video/hero-demo-loop.webm', type: 'video/webm' },
  { src: '/video/hero-demo-loop.mp4', type: 'video/mp4' },
];
const POSTER = '/video/hero-demo-poster.jpg';

export default function HeroDemo() {
  const { t } = useTranslation();
  const wrapRef = useRef(null);
  // شغّال دلوقتي؟ (LazyVideo بيحط ملفات الفيديو ويشغّل/يوقّف على حسبها)
  const [playing, setPlaying] = useState(false);

  // بيشتغل وهو بايـن بس — مفيش فيديو بيلف في الخلفية وبياكل بطارية
  // وبيانات من غير ما حد شايفه
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    // الفيديو مبيتحمّلش غير بعد ما الصفحة تخلص تحميل وتهدى (كان بينزل مع أول ثانية ويزاحم
    // التصاميم والخطوط على نت الموبايل — وعلى الموبايل الصفحة بتنزل للمعرض أصلًا). لحد ساعتها
    // صورة البوستر هي اللي ظاهرة.
    let ready = false;
    let visible = false;
    let timer = 0;
    const sync = () => setPlaying(ready && visible);
    const arm = () => { timer = window.setTimeout(() => { ready = true; sync(); }, 3500); };
    if (document.readyState === 'complete') arm();
    else window.addEventListener('load', arm, { once: true });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { visible = e.isIntersecting; });
      sync();
    }, { threshold: 0.25 });
    io.observe(el);
    return () => { io.disconnect(); window.clearTimeout(timer); window.removeEventListener('load', arm); };
  }, []);

  return (
    <>
      {/* ===== التليفون ===== */}
      {/* المقاس على الشاشة الكبيرة متظبط عشان التليفون والرسالة اللي
          تحته يبانوا مع بعض في شاشة واحدة من غير تمرير */}
      {/* التليفون + شريط "تقدر تغيّر كل ده" جنبه على طول (ناحية الكلام) */}
      <div className="flex items-stretch justify-center gap-1.5 sm:gap-3 lg:gap-4">
      <EditableFeatures />
      <div ref={wrapRef} className="relative min-w-0 flex-1 max-w-[168px] sm:max-w-[240px] lg:max-w-[264px]">
        <div
          className="pointer-events-none absolute -inset-8 blur-[24px]"
          style={{ background: 'radial-gradient(circle at 50% 40%, rgba(201,120,138,0.3), transparent 62%)' }}
        />

        {/* من غير حركة دخول: التليفون أكبر حاجة في أول شاشة (LCP)، وكان بيبدأ شفاف
            (opacity 0) ومابيبانش غير لما الحركة تشتغل — على موبايل متوسط حوالي الثانية 3.5،
            مع إن صورته بتكون جاهزة من الثانية 1.2. كده بيبان مع أول رسمة للصفحة. */}
        <motion.div
          className="relative"
          initial={false}
        >
          <div className="relative rounded-[22px] border-[5px] border-[#050b08] bg-[#050b08] shadow-[0_28px_60px_-24px_rgba(0,0,0,.85)] sm:rounded-[28px] sm:border-[6px] lg:rounded-[34px] lg:border-[7px]">
            <span className="absolute start-1/2 top-1.5 z-10 h-1 w-10 -translate-x-1/2 rounded-full bg-[#1c2b24] sm:top-2 sm:h-1.5 sm:w-14" />
            {/* aspect-[568/1248] = مقاس البوستر والفيديو نفسه (284×624 ×2). من غيره المتصفح
                بيرسم الفيديو 2:1 لحد ما البوستر يوصل، وبعدها التليفون بيطول فجأة وبيزق الصفحة
                كلها لتحت (CLS ‎0.66 على الموبايل). كده المكان محجوز من أول لحظة — الشكل النهائي زي ما هو */}
            {/* LazyVideo: مفيش ملف فيديو لحد ما يشتغل — من غيره سفاري كان بيمسك تحميل الصفحة */}
            <LazyVideo
              active={playing}
              sources={LOOP_SOURCES}
              className="block aspect-[568/1248] w-full rounded-[17px] sm:rounded-[22px] lg:rounded-[27px]"
              poster={POSTER}
              muted
              loop
              playsInline
              aria-label={t('heroDemo.alt')}
            />
          </div>

          {/* شارة على حرف التليفون — بتقول ده إيه من غير ما يقرا حاجة */}
          <span className="absolute -top-2.5 start-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-brass to-brass-soft px-2 py-1 text-[9.5px] font-extrabold text-[#241608] shadow-[0_8px_20px_-8px_rgba(0,0,0,.6)] sm:-top-3 sm:start-5 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-[11px]">
            <Sparkles size={10} /> {t('heroDemo.chip')}
          </span>
        </motion.div>
      </div>
      </div>

      {/* ===== آراء العملاء ===== */}
      {/* بعرض الشاشة كلها على الموبايل (تحت الكلام والتليفون)، وتحت
          التليفون بس على الشاشة الكبيرة */}
      <div className="col-span-2 rounded-2xl border border-brass-soft/25 bg-ivory/[0.05] px-4 py-3.5 text-center lg:col-span-1 lg:col-start-2 lg:mt-1">
        {/* آراء العملاء الحقيقية — بتفتح رسايلهم */}
        <ReviewsTeaser />
      </div>

    </>
  );
}
