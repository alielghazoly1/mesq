// useCountdownDate — حالة رسالة "غيّر تاريخ العدّ التنازلي" في المحرر (طلب المالك 2026-12-04).
//
// الحالة كلها في reducer واحد (مفيش useState متفرقة تتلخبط مع بعض):
//   closed → open (نسخة من تاريخ/ساعة الدعوة) → saving → saved (✓ لحظة وتقفل) | error (يفضل مفتوح ويقول السبب)
// النسخة اللي في الرسالة مسودة — الدعوة نفسها مابتتغيّرش غير لما يدوس "وافق".
// الحفظ نفسه بييجي من برّه (save) — المحرر بيستخدم نفس مسار حفظ البيانات بتاعه (saveDetails + إعادة رسم الدعوة).
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const SAVED_MS = 1100;

const initial = { isOpen: false, date: '', time: '', seed: { date: '', time: '' }, status: 'idle', error: '' };

function reducer(state, action) {
  switch (action.type) {
    case 'open': {
      const seed = { date: action.date || '', time: action.time || '' };
      return { ...initial, isOpen: true, seed, date: seed.date, time: seed.time };
    }
    case 'date': return state.status === 'saving' ? state : { ...state, date: action.value, status: 'idle', error: '' };
    case 'time': return state.status === 'saving' ? state : { ...state, time: action.value, status: 'idle', error: '' };
    case 'saving': return { ...state, status: 'saving', error: '' };
    case 'saved': return { ...state, status: 'saved', seed: { date: state.date, time: state.time } };
    case 'failed': return { ...state, status: 'error', error: action.error || '' };
    case 'close': return state.status === 'saving' ? state : { ...initial };
    default: return state;
  }
}

/** الوقت الفاضل للحظة دي (بتوقيت جهاز العميل — للمعاينة بس؛ الدعوة بتحسب بتوقيتها) */
export function remainingUntil(date, time, now = Date.now()) {
  if (!DATE_RE.test(date || '')) return null;
  const at = new Date(`${date}T${TIME_RE.test(time || '') ? time : '00:00'}:00`).getTime();
  if (Number.isNaN(at)) return null;
  const ms = at - now;
  if (ms <= 0) return { past: true, days: 0, hours: 0, minutes: 0 };
  const mins = Math.floor(ms / 60000);
  return { past: false, days: Math.floor(mins / 1440), hours: Math.floor((mins % 1440) / 60), minutes: mins % 60 };
}

/**
 * @param {{ details: {weddingDate?: string, weddingTime?: string, occasionType?: string}|null,
 *           save: (patch: {weddingDate: string, weddingTime?: string}) => Promise<void> }} opts
 *   save لازم يرمي error لو الحفظ فشل (رسالته بتتعرض في الرسالة).
 */
export default function useCountdownDate({ details, save }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const withTime = (details?.occasionType || 'wedding') !== 'birthday';

  // أحدث نسخة من البيانات والحفظ من غير ما الدوال تتغيّر (المحرر بيستدعي open من مستمع رسايل الـ iframe)
  const latest = useRef({ details, save });
  useEffect(() => { latest.current = { details, save }; }, [details, save]);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const closeTimer = useRef(null);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const open = useCallback(() => {
    const d = latest.current.details;
    if (!d) return;
    clearTimeout(closeTimer.current);
    dispatch({ type: 'open', date: d.weddingDate, time: d.weddingTime });
  }, []);
  const close = useCallback(() => dispatch({ type: 'close' }), []);
  const setDate = useCallback((value) => dispatch({ type: 'date', value }), []);
  const setTime = useCallback((value) => dispatch({ type: 'time', value }), []);

  const valid = DATE_RE.test(state.date) && (!withTime || !state.time || TIME_RE.test(state.time));
  const changed = state.date !== state.seed.date || (withTime && state.time !== state.seed.time);
  const preview = useMemo(() => remainingUntil(state.date, withTime ? state.time : ''), [state.date, state.time, withTime]);

  const confirm = useCallback(async () => {
    if (state.status === 'saving' || !valid) return;
    if (!changed) { dispatch({ type: 'close' }); return; }
    dispatch({ type: 'saving' });
    try {
      await latest.current.save(withTime ? { weddingDate: state.date, weddingTime: state.time } : { weddingDate: state.date });
      if (!alive.current) return;
      dispatch({ type: 'saved' });
      closeTimer.current = setTimeout(() => { if (alive.current) dispatch({ type: 'close' }); }, SAVED_MS);
    } catch (err) {
      if (alive.current) dispatch({ type: 'failed', error: err?.data?.error || err?.message || '' });
    }
  }, [state.status, state.date, state.time, valid, changed, withTime]);

  // isOpen = الحالة، open() = الفعل — اسمين مختلفين عشان مايغطّوش على بعض
  return { ...state, withTime, valid, changed, preview, open, close, setDate, setTime, confirm };
}
