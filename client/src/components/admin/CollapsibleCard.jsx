// بطاقة مقفولة بتعرض الخلاصة (الحالة + أهم بيانات) — ولما تضغط عليها بتفتح على التفاصيل.
//
// المحتوى بيفضل موجود في الصفحة وهي مقفولة (مخفي بس، و inert عشان الكيبورد مايدخلوش) — كده خانات
// الفورم فاضلة مسجّلة وقيمها ماتضيعش، والحفظ بيبعت كل حاجة زي الأول بالظبط.
import { useId } from 'react';
import { ChevronDown } from 'lucide-react';

const STATUS = {
  on: { dot: 'bg-ok', pill: 'bg-ok/12 text-ok' },
  warn: { dot: 'bg-brass-soft', pill: 'bg-brass/15 text-brass-soft' },
  off: { dot: 'bg-ivory/25', pill: 'bg-ivory/[0.07] text-ivory/50' },
};

/**
 * @param {{ icon?: React.ReactNode, title: string, audience?: string,
 *           status?: { tone: 'on'|'warn'|'off', label: string },
 *           summary?: React.ReactNode, open: boolean, onToggle: () => void,
 *           children: React.ReactNode, testId?: string }} p
 */
export default function CollapsibleCard({ icon, title, audience, status, summary, open, onToggle, children, testId }) {
  const uid = useId();
  const bodyId = `${uid}-body`;
  const st = STATUS[(status && status.tone) || 'off'];
  return (
    <section
      className={`overflow-hidden rounded-2xl border bg-panel transition-colors ${open ? 'border-brass/35' : 'border-line-lite hover:border-ivory/20'}`}
      data-pay-card={testId}
      data-open={open ? '1' : '0'}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex w-full items-center gap-3.5 px-4 py-3.5 text-start sm:px-5"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ivory/[0.06]">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-serif text-[15px] font-bold text-ivory">{title}</span>
            {status && (
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${st.pill}`} data-pay-status={status.tone}>
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                {status.label}
              </span>
            )}
          </span>
          {audience && <span className="mt-0.5 block text-[11.5px] text-ivory/40">{audience}</span>}
          {summary && (
            <span className="mt-1 block truncate text-[12.5px] text-ivory/70" data-pay-summary>
              {summary}
            </span>
          )}
        </span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-ivory/40 transition-transform duration-200 ${open ? 'rotate-180 text-brass-soft' : ''}`}
        />
      </button>
      {/* grid 0fr → 1fr: فتح وقفل ناعم من غير ما نحسب الطول */}
      <div
        id={bodyId}
        role="region"
        aria-label={title}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-line-lite px-4 py-4 sm:px-5 sm:py-5">{children}</div>
        </div>
      </div>
    </section>
  );
}
