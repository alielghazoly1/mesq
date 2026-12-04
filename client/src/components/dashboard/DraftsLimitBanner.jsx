// تنبيه "وصلت لأقصى عدد مسودات" فوق دعواتك في اللوحة (طلب المالك 2026-12-04).
// بيظهر لما العميل يحاول يبدأ دعوة جديدة وعنده المسودات كلها (TemplateCard → /dashboard?drafts=1&from=<تصميم>):
//  • لسه عند الحد: بيقوله يمسح مسودة من أيقونة السلة على كارتها (الكروت اللي تحت المسودات فيها أول).
//  • أول ما يوصل: رسالة في نص الشاشة (نفس رسالة التأكيد بتاعة الموقع — ConfirmDialog بزرار واحد) بتشرحله
//    في خطوات بسيطة هو اتنقل هنا ليه ويعمل إيه — لناس كتير مش بتقرا الشريط اللي فوق.
//  • أول ما يمسح واحدة: التنبيه بيتحوّل لـ "تقدر تبدأ دلوقتي" وزرار يرجّعه للتصميم اللي كان عايزه.
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { FileText, CheckCircle2, X, ArrowLeft, ArrowRight } from 'lucide-react';
import { useConfirm } from '../ConfirmDialog.jsx';

export default function DraftsLimitBanner({ drafts, limit, from, lang, onClose }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const full = drafts >= limit;
  const Back = lang === 'ar' ? ArrowLeft : ArrowRight;
  const confirm = useConfirm();
  const explained = useRef(false);
  // أول ما يوصل: الرسالة في النص، وبعد "تمام" الشريط ومسوداته قدامه على طول
  useEffect(() => {
    if (explained.current) return undefined;
    let alive = true;
    const reveal = () => { const el = ref.current; if (alive && el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    if (!full) { const tm = setTimeout(reveal, 250); return () => { alive = false; clearTimeout(tm); }; }
    const tm = setTimeout(() => {
      explained.current = true; // مرة واحدة بس (حتى لو الصفحة اترسمت مرتين)
      confirm({
        alert: true,
        icon: FileText,
        title: t('dash.draftsAlertTitle', { limit }),
        message: t('dash.draftsAlertBody', { count: drafts, limit }),
        confirmText: t('dash.draftsAlertOk'),
      }).then(() => setTimeout(reveal, 120));
    }, 350);
    return () => { alive = false; clearTimeout(tm); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const designHref = from && /^[a-z0-9-]{1,60}$/i.test(from) ? `/#tpl-${from}` : '/#gallery';

  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} layout
      role="status" data-drafts-banner={full ? 'full' : 'ok'}
      className={`relative mb-4 scroll-mt-4 rounded-[22px] border p-4 pe-12 sm:p-5 sm:pe-14 ${
        full ? 'border-brass/50 bg-brass/[0.09]' : 'border-[#1f7a4d]/35 bg-[#1f7a4d]/[0.07]'
      }`}
    >
      <button type="button" onClick={onClose} aria-label={t('dash.closeNotice')}
        className="absolute end-3 top-3 grid h-8 w-8 place-items-center rounded-full text-ink-dim transition hover:bg-ink/[0.06] hover:text-ink">
        <X size={16} />
      </button>
      <div className="flex items-start gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${full ? 'bg-brass/20 text-[#8a6a20]' : 'bg-[#1f7a4d]/15 text-[#1f7a4d]'}`}>
          {full ? <FileText size={18} /> : <CheckCircle2 size={18} />}
        </span>
        <div className="min-w-0">
          <p className="font-serif text-[16px] font-bold text-ink">
            {full ? t('dash.draftsFullTitle', { count: drafts, limit }) : t('dash.draftsOkTitle')}
          </p>
          <p className="mt-1 max-w-[70ch] text-[13px] leading-[1.85] text-ink-dim">
            {full ? t('dash.draftsFullBody') : t('dash.draftsOkBody', { count: drafts, limit })}
          </p>
          {!full && (
            <Link to={designHref}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-brass to-brass-soft px-5 py-2.5 text-[13px] font-extrabold text-[#241608] hover:brightness-105">
              {from ? t('dash.backToDesign') : t('dash2.pickDesign')} <Back size={14} />
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
}
