// رسالة "غيّر تاريخ العدّ التنازلي" في نص الشاشة (طلب المالك 2026-12-04).
// بتتفتح لما صاحب الدعوة يضغط على العدّاد في أي دعوة (editor-runtime.js → countdown-click)، أو من زرار
// "غيّر التاريخ والساعة" في الدرج. نفس شكل رسايل الموقع (ConfirmDialog): خلفية مضبّبة وكارت في النص.
//  • يختار اليوم (والساعة — إلا عيد الميلاد) ويشوف قبل ما يوافق العدّاد هيبدأ من كام يوم/ساعة/دقيقة.
//  • "وافق" بيحفظ ويعيد رسم الدعوة بالعدّاد الجديد، وعلامة ✓ لحظة والرسالة تقفل.
//  • Esc / الضغط برّه = إلغاء (من غير أي تغيير)، Enter = موافقة. وقت الحفظ مفيش قفل لحد ما يخلص.
// الحالة كلها في useCountdownDate (reducer) — الكومبوننت ده عرض بس.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, Check, Loader2, AlertTriangle, X } from 'lucide-react';

function fmtLong(date, time, withTime, lang) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
  const d = new Date(`${date}T${withTime && /^\d{2}:\d{2}$/.test(time || '') ? time : '12:00'}:00`);
  if (Number.isNaN(d.getTime())) return '';
  const loc = lang === 'en' ? 'en-GB' : 'ar-EG';
  const day = d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (!withTime || !time) return day;
  return `${day} — ${d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' })}`;
}

function Unit({ value, label }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center rounded-2xl border border-brass/30 bg-white/70 px-1 py-2.5">
      <span className="font-serif text-[24px] font-bold leading-none tabular-nums text-ink">{value}</span>
      <span className="mt-1 text-[10.5px] font-bold text-ink-dim">{label}</span>
    </div>
  );
}

export default function CountdownDateDialog({ ctl }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const dateRef = useRef(null);
  const { isOpen, date, time, status, error, withTime, valid, changed, preview } = ctl;
  const saving = status === 'saving';
  const saved = status === 'saved';

  useEffect(() => {
    if (!isOpen) return undefined;
    const prev = document.activeElement;
    const tm = setTimeout(() => { if (dateRef.current) dateRef.current.focus({ preventScroll: true }); }, 80);
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); ctl.close(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { clearTimeout(tm); window.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const birthday = !withTime;
  const field = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[14px] font-bold text-ink focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25 disabled:opacity-60';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cd-date"
          className="fixed inset-0 z-[210] flex items-center justify-center bg-night/45 p-4 backdrop-blur-[6px]"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) ctl.close(); }}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          data-countdown-dialog
        >
          <motion.form
            role="dialog" aria-modal="true" aria-labelledby="cdd-title" data-cd-status={status}
            onSubmit={(e) => { e.preventDefault(); ctl.confirm(); }}
            className="relative w-full max-w-[420px] rounded-[26px] border border-white/40 bg-white/90 p-5 shadow-[0_30px_80px_-30px_rgba(15,29,24,.55)] backdrop-blur-xl sm:p-6"
            initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            <button type="button" onClick={ctl.close} disabled={saving} aria-label={t('editor.cdCancel')}
              className="absolute end-3 top-3 grid h-8 w-8 place-items-center rounded-full text-ink-dim transition hover:bg-ink/[0.06] hover:text-ink disabled:opacity-40">
              <X size={16} />
            </button>

            <div className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brass/15 text-[#8a6a20]">
                <CalendarClock size={22} />
              </div>
              <h2 id="cdd-title" className="font-serif text-[18px] font-bold text-ink">
                {t(birthday ? 'editor.cdTitleBirthday' : 'editor.cdTitle')}
              </h2>
              <p className="mx-auto mt-1.5 max-w-[34ch] text-[13px] leading-[1.8] text-ink-dim">{t('editor.cdSub')}</p>
            </div>

            <div className={`mt-4 grid gap-2.5 ${birthday ? '' : 'grid-cols-[1fr_auto]'}`}>
              <label className="block">
                <span className="mb-1 block text-[11.5px] font-bold text-ink-dim">{t('editor.cdDate')}</span>
                <input ref={dateRef} type="date" required value={date} disabled={saving || saved}
                  onChange={(e) => ctl.setDate(e.target.value)} className={field} data-cd-date />
              </label>
              {!birthday && (
                <label className="block w-[128px]">
                  <span className="mb-1 block text-[11.5px] font-bold text-ink-dim">{t('editor.cdTime')}</span>
                  <input type="time" value={time} disabled={saving || saved}
                    onChange={(e) => ctl.setTime(e.target.value)} className={field} data-cd-time />
                </label>
              )}
            </div>

            {/* معاينة: العدّاد هيبدأ من كام — قبل ما يوافق */}
            <div className="mt-4 rounded-2xl bg-brass/[0.08] p-3">
              <div className="mb-2 text-center text-[11.5px] font-bold text-[#7a5a1a]">{fmtLong(date, time, withTime, lang) || t('editor.cdInvalid')}</div>
              {preview && !preview.past && (
                <div className="flex gap-2" data-cd-preview>
                  <Unit value={preview.days} label={t('editor.cdDays')} />
                  {!birthday && <Unit value={preview.hours} label={t('editor.cdHours')} />}
                  {!birthday && <Unit value={preview.minutes} label={t('editor.cdMinutes')} />}
                </div>
              )}
              {preview && preview.past && (
                <p className="flex items-center justify-center gap-1.5 text-[12.5px] font-bold text-[#a2465e]" data-cd-past>
                  <AlertTriangle size={14} /> {t('editor.cdPast')}
                </p>
              )}
            </div>

            {status === 'error' && (
              <p role="alert" className="mt-3 text-center text-[12.5px] font-bold text-error">{error || t('editor.errorSave')}</p>
            )}

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
              <button type="button" onClick={ctl.close} disabled={saving}
                className="rounded-full border border-line px-6 py-2.5 text-[13.5px] font-bold text-ink hover:border-ink/30 disabled:opacity-50">
                {t('editor.cdCancel')}
              </button>
              <button type="submit" disabled={!valid || saving || saved} data-cd-confirm
                className={`inline-flex min-w-[190px] items-center justify-center gap-2 rounded-full px-6 py-2.5 text-[13.5px] font-extrabold shadow-sm transition disabled:cursor-default ${
                  saved ? 'bg-[#1f7a4d] text-white' : 'bg-gradient-to-l from-brass to-brass-soft text-[#241608] hover:brightness-105 disabled:opacity-60'
                }`}>
                {saving && <Loader2 size={15} className="animate-spin" />}
                {saved && <Check size={15} />}
                {saving ? t('editor.cdSaving') : saved ? t('editor.cdSaved') : changed ? t('editor.cdConfirm') : t('editor.cdKeep')}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
