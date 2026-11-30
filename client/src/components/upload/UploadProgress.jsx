// كارت حالة الرفع المشترك (طلب المالك 2026-11-30): أي صورة أو أغنية أو إيصال بيترفع في الموقع
// بيبان بنفس الشكل — صورة مصغّرة (أو أيقونة للأغنية) بحلقة تقدّم، الحالة بكلام واضح، النسبة،
// شريط بلمعة، الحجم والوقت الفاضل، وزرار إلغاء. لو فشل: الرسالة + "جرّب تاني" بنفس الملف.
//   <UploadCard item={...} />  — جوه الصفحة (الدفع، مكتبة الموسيقى)
//   <UploadTray items={...} /> — كروت عايمة تحت الشاشة (المحرر: الرفع بيبدأ من جوه الدعوة كمان)
// الحالة نفسها من hooks/useUploads.js.
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Check, Music, RotateCw, X, FileImage } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const TXT = {
  ar: {
    preparing: { image: 'بنجهّز الصورة…', receipt: 'بنجهّز صورة الإيصال…', audio: 'بنجهّز الأغنية…', track: 'بنجهّز الأغنية…' },
    uploading: { image: 'بنرفع الصورة', receipt: 'بنرفع الإيصال', audio: 'بنرفع الأغنية', track: 'بنرفع الأغنية' },
    processing: { image: 'وصلت — بنحفظها…', receipt: 'وصل — بنحفظه…', audio: 'وصلت — بنحفظها…', track: 'وصلت — بنحفظها…' },
    done: { image: 'الصورة اترفعت', receipt: 'الإيصال اترفع', audio: 'الأغنية اترفعت', track: 'الأغنية اترفعت' },
    failTitle: 'الرفع ماكملش',
    retry: 'جرّب تاني', cancel: 'إلغاء الرفع', close: 'قفل',
    mb: 'ميجا', kb: 'كيلو', of: 'من',
    eta: (s) => (s < 1.5 ? 'خلاص قرّبت' : s < 60 ? `فاضل حوالي ${Math.ceil(s)} ثانية` : `فاضل حوالي ${Math.ceil(s / 60)} دقيقة`),
  },
  en: {
    preparing: { image: 'Preparing photo…', receipt: 'Preparing receipt…', audio: 'Preparing song…', track: 'Preparing song…' },
    uploading: { image: 'Uploading photo', receipt: 'Uploading receipt', audio: 'Uploading song', track: 'Uploading song' },
    processing: { image: 'Received — saving…', receipt: 'Received — saving…', audio: 'Received — saving…', track: 'Received — saving…' },
    done: { image: 'Photo uploaded', receipt: 'Receipt uploaded', audio: 'Song uploaded', track: 'Song uploaded' },
    failTitle: 'Upload didn’t finish',
    retry: 'Try again', cancel: 'Cancel upload', close: 'Close',
    mb: 'MB', kb: 'KB', of: 'of',
    eta: (s) => (s < 1.5 ? 'Almost there' : s < 60 ? `About ${Math.ceil(s)}s left` : `About ${Math.ceil(s / 60)} min left`),
  },
};

function size(bytes, L) {
  const mb = Number(bytes || 0) / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1).replace(/\.0$/, '')} ${L.mb}`;
  return `${Math.max(1, Math.round(Number(bytes || 0) / 1024))} ${L.kb}`;
}

function Ring({ value, active, dark }) {
  const r = 20; const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
      <circle cx="24" cy="24" r={r} fill="none" strokeWidth="3" className={dark ? 'stroke-ivory/15' : 'stroke-white/45'} />
      <circle
        cx="24" cy="24" r={r} fill="none" strokeWidth="3" strokeLinecap="round"
        className={`stroke-brass-soft transition-[stroke-dashoffset] duration-300 ease-out ${active ? '' : 'opacity-0'}`}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.max(0.02, Math.min(1, value)))}
      />
    </svg>
  );
}

function Thumb({ item, dark }) {
  const { phase, preview, kind, progress } = item;
  const active = phase === 'uploading' || phase === 'processing' || phase === 'preparing';
  const ringValue = phase === 'uploading' ? progress : phase === 'preparing' ? 0.04 : 1;
  return (
    <div className="relative h-[52px] w-[52px] shrink-0">
      <div className={`absolute inset-[3px] overflow-hidden rounded-full ${dark ? 'bg-ivory/10' : 'bg-gradient-to-br from-brass/25 to-rose/20'}`}>
        {preview
          ? <img src={preview} alt="" className={`h-full w-full object-cover transition duration-500 ${active ? 'scale-105 brightness-[.72]' : ''}`} draggable="false" />
          : (
            <span className={`flex h-full w-full items-center justify-center ${dark ? 'text-brass-soft' : 'text-[#8a6418]'}`}>
              {kind === 'audio' || kind === 'track' ? <Music size={19} /> : <FileImage size={19} />}
            </span>
          )}
        {/* مسحة نور ماشية فوق الصورة وهي بتترفع */}
        {active && <span className="upl-sweep pointer-events-none absolute inset-0" />}
      </div>
      <Ring value={ringValue} active={active} dark={dark} />
      {phase === 'processing' && <span className="upl-orbit pointer-events-none absolute inset-0 rounded-full" />}
      <AnimatePresence>
        {phase === 'done' && (
          <motion.span
            key="ok"
            initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
            className="absolute inset-[3px] flex items-center justify-center rounded-full bg-ok/90 text-white shadow-[0_6px_18px_-6px_rgba(47,156,128,.9)]"
          >
            <Check size={22} strokeWidth={3} />
          </motion.span>
        )}
        {phase === 'error' && (
          <motion.span
            key="err"
            initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-[3px] flex items-center justify-center rounded-full bg-error/90 text-white"
          >
            <AlertCircle size={21} />
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * @param {{ item: object, tone?: 'light'|'dark', lang?: 'ar'|'en', onCancel?: Function, onRetry?: Function, onDismiss?: Function, className?: string }} props
 */
export function UploadCard({ item, tone = 'light', lang, onCancel, onRetry, onDismiss, className = '' }) {
  const { i18n } = useTranslation();
  // lang: لوحة التحكم عربي دايمًا مهما كانت لغة الموقع
  const ar = lang ? lang === 'ar' : i18n.language !== 'en';
  const L = ar ? TXT.ar : TXT.en;
  const dark = tone === 'dark';
  const kind = item.kind || 'image';
  const { phase } = item;
  const active = phase === 'uploading' || phase === 'processing' || phase === 'preparing';
  const pct = phase === 'uploading' ? Math.min(99, Math.round((item.progress || 0) * 100)) : phase === 'done' || phase === 'processing' ? 100 : 0;
  const title = phase === 'error' ? L.failTitle : (L[phase] && (L[phase][kind] || L[phase].image)) || '';

  let sub = '';
  if (phase === 'error') sub = item.error;
  else if (phase === 'uploading' && item.total) {
    sub = `${size(item.loaded, L)} ${L.of} ${size(item.total, L)}`;
    if (item.eta != null && item.loaded > 0) sub += ` · ${L.eta(item.eta)}`;
  } else sub = item.label || item.name || '';

  const fillW = phase === 'uploading' ? `${Math.max(2, (item.progress || 0) * 100)}%` : phase === 'preparing' ? '0%' : '100%';

  return (
    <div
      role="status" aria-live="polite" data-upload-card data-phase={phase} data-kind={kind}
      dir={ar ? 'rtl' : 'ltr'}
      className={`relative flex w-full items-center gap-3 overflow-hidden rounded-[22px] border p-2.5 pe-3 backdrop-blur-xl ${
        dark
          ? 'border-line-lite bg-[#0f2119]/92 text-ivory shadow-[0_18px_50px_-22px_rgba(0,0,0,.9)]'
          : `bg-white/90 text-ink shadow-[0_22px_60px_-26px_rgba(15,29,24,.55)] ${phase === 'error' ? 'border-error/35' : 'border-white/70'}`
      } ${className}`}
    >
      <Thumb item={item} dark={dark} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={`truncate text-[13px] font-extrabold ${phase === 'error' ? 'text-error' : ''}`}>{title}</p>
          {(phase === 'uploading' || phase === 'done') && (
            <span className={`shrink-0 font-serif text-[15px] font-bold tabular-nums ${dark ? 'text-brass-soft' : 'text-[#8a6418]'}`} dir="ltr">{pct}%</span>
          )}
        </div>
        {phase !== 'error' && (
          <div
            className={`relative mt-1.5 h-[6px] overflow-hidden rounded-full ${dark ? 'bg-ivory/10' : 'bg-ink/[0.07]'}`}
            role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase === 'preparing' ? undefined : pct}
          >
            {phase === 'preparing'
              ? <span className="upl-indet absolute inset-y-0 w-1/3 rounded-full bg-gradient-to-l from-brass to-brass-soft" />
              : (
                <span
                  className={`absolute inset-y-0 start-0 rounded-full transition-[width] duration-300 ease-out ${phase === 'done' ? 'bg-ok' : 'bg-gradient-to-l from-brass to-brass-soft'}`}
                  style={{ width: fillW }}
                >
                  {active && <span className="upl-sheen absolute inset-0 rounded-full" />}
                </span>
              )}
          </div>
        )}
        {sub && (
          <p className={`mt-1 truncate text-[11.5px] ${phase === 'error' ? (dark ? 'text-ivory/75' : 'text-ink/75') : dark ? 'text-ivory/50' : 'text-ink-dim'}`} title={sub}>
            {sub}
          </p>
        )}
        {phase === 'error' && item.canRetry && onRetry && (
          <button
            type="button" onClick={() => onRetry(item.key)}
            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold transition ${dark ? 'bg-brass text-night hover:bg-brass-soft' : 'bg-night text-ivory hover:bg-emerald'}`}
          >
            <RotateCw size={12} /> {L.retry}
          </button>
        )}
      </div>
      {((active && onCancel) || (phase === 'error' && onDismiss)) && (
        <button
          type="button"
          onClick={() => (active ? onCancel(item.key) : onDismiss(item.key))}
          aria-label={active ? L.cancel : L.close} title={active ? L.cancel : L.close}
          className={`grid h-8 w-8 shrink-0 place-items-center self-start rounded-full transition ${dark ? 'text-ivory/45 hover:bg-ivory/10 hover:text-ivory' : 'text-ink-dim hover:bg-ink/5 hover:text-ink'}`}
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

/** شريط بيتملا جوه زرار الرفع نفسه (الزرار لازم يكون relative overflow-hidden) */
export function ButtonFill({ pct, className = 'bg-brass/25' }) {
  if (pct == null) return null;
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute inset-y-0 start-0 transition-[width] duration-300 ease-out ${className}`}
      style={{ width: `${Math.max(3, Math.min(100, pct))}%` }}
    >
      <span className="upl-sheen absolute inset-0" />
    </span>
  );
}

/** كروت الرفع جوه الصفحة (واحد تحت التاني) */
export function UploadList({ items, className = '', ...rest }) {
  return (
    <div className={`space-y-2 ${className}`}>
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.div
            key={it.key} layout
            initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          >
            <UploadCard item={it} {...rest} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** كروت عايمة تحت الشاشة — بتبان فوق أي درج أو نافذة (المحرر على الموبايل) */
export function UploadTray({ items, className = '', ...rest }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      data-upload-tray
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-[190] flex flex-col items-center gap-2 px-3 pb-[max(14px,env(safe-area-inset-bottom))] ${className}`}
    >
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.div
            key={it.key} layout
            className="pointer-events-auto w-full max-w-[420px]"
            initial={{ opacity: 0, y: 26, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
          >
            <UploadCard item={it} {...rest} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

export default UploadCard;
