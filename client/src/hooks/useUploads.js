// إدارة حالة الرفع في مكان واحد (طلب المالك 2026-11-30) — أي صورة أو أغنية أو إيصال بيترفع
// في الموقع بيعدّي من هنا، والكارت المشترك (components/upload/UploadProgress.jsx) بيعرض الحالة.
//
// كل رفعة ليها مراحل واضحة:
//   preparing  → بنصغّر الصورة على الجهاز (prepareImage)
//   uploading  → الملف بيتبعت — النسبة والحجم والوقت الفاضل حقيقيين من المتصفح
//   processing → الملف وصل كله والسيرفر بيفحصه ويحفظه (Cloudinary)
//   done       → خلص (الكارت بيختفي لوحده بعد لحظة)
//   error      → رسالة واضحة + "جرّب تاني" بنفس الملف من غير ما يختاره تاني
//
// أكتر من رفعة في نفس الوقت مسموح (زي تغيير صورتين ورا بعض في المحرر)، وكل واحدة بمفتاحها؛
// لو نفس المفتاح اترفع تاني (نفس الصورة اتغيرت تاني قبل ما الأولى تخلص) القديمة بتتلغي
// عشان آخر اختيار هو اللي يكسب.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { uploadFile } from '../lib/uploadFile.js';
import { tooBig, sizeError, uploadError } from '../lib/uploadLimits.js';

const DONE_HIDE_MS = 1600;
const ACTIVE = new Set(['preparing', 'uploading', 'processing']);

export function isActive(item) { return !!item && ACTIVE.has(item.phase); }

let seq = 0;

/**
 * @returns {{
 *   items: object[],
 *   start: (job: object) => string,
 *   retry: (key: string) => void,
 *   cancel: (key: string) => void,
 *   dismiss: (key: string) => void,
 *   busy: (kind?: string) => boolean,
 *   get: (key: string) => object | undefined,
 * }}
 *
 * job = {
 *   key?, kind: 'image'|'audio'|'receipt'|'track', file, url,
 *   fields?: {[k]: string}, headers?, label?,
 *   prepare?: (file) => Promise<File>,   // تصغير الصور قبل الرفع
 *   validate?: (file) => string,         // رسالة لو الملف مرفوض قبل الرفع (الافتراضي: الحجم)
 *   onSuccess?: (res, file) => void,
 *   onError?: (err) => (boolean|void),   // ترجع true = اتعاملنا معاه (الكارت يختفي من غير رسالة)
 *   onState?: (item) => void,            // كل تغيير (المحرر بيبعته للمعاينة)
 *   errorText?: (err) => string,
 * }
 */
export default function useUploads() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const jobs = useRef(new Map());     // key → job (عشان "جرّب تاني")
  const ctrls = useRef(new Map());    // key → AbortController
  const timers = useRef(new Map());   // key → مؤقت إخفاء الكارت بعد ما يخلص
  const previews = useRef(new Map()); // key → object URL للصورة المصغّرة
  const live = useRef(true);
  const tRef = useRef(t);
  tRef.current = t;

  // مصدر الحقيقة خريطة متزامنة (مش state) — عشان onState/onSuccess يشوفوا آخر حالة على طول
  const map = useRef(new Map());
  const commit = useCallback(() => {
    if (live.current) setItems(Array.from(map.current.values()));
  }, []);

  const patch = useCallback((key, next) => {
    const cur = map.current.get(key);
    if (!cur) return;
    const out = { ...cur, ...next };
    map.current.set(key, out);
    const job = jobs.current.get(key);
    if (job && job.onState) { try { job.onState(out); } catch { /* */ } }
    commit();
  }, [commit]);

  const dropPreview = useCallback((key) => {
    const u = previews.current.get(key);
    if (u) { try { URL.revokeObjectURL(u); } catch { /* */ } previews.current.delete(key); }
  }, []);

  const remove = useCallback((key) => {
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    dropPreview(key);
    jobs.current.delete(key);
    ctrls.current.delete(key);
    map.current.delete(key);
    commit();
  }, [dropPreview, commit]);

  const run = useCallback(async (key) => {
    const job = jobs.current.get(key);
    if (!job) return;
    const ctrl = new AbortController();
    ctrls.current.set(key, ctrl);
    clearTimeout(timers.current.get(key));

    const isImage = job.kind === 'image' || job.kind === 'receipt';
    dropPreview(key);
    let preview = '';
    if (isImage && job.file && /^image\//.test(job.file.type || '')) {
      try { preview = URL.createObjectURL(job.file); previews.current.set(key, preview); } catch { preview = ''; }
    }
    const base = {
      key, kind: job.kind, label: job.label || '', name: job.file?.name || '',
      size: job.file?.size || 0, preview, loaded: 0, total: job.file?.size || 0,
      progress: 0, eta: null, error: '', canRetry: false, startedAt: Date.now(),
    };
    map.current.delete(key); // نفس المفتاح بيرجع آخر القايمة
    map.current.set(key, { ...base, phase: 'preparing' });
    patch(key, { phase: job.prepare ? 'preparing' : 'uploading' });

    let file = job.file;
    try {
      if (job.prepare) file = await job.prepare(file);
    } catch { file = job.file; }
    if (ctrl.signal.aborted) return;

    const why = job.validate ? job.validate(file) : (tooBig(file) ? sizeError(file) : '');
    if (why) {
      patch(key, { phase: 'error', error: why, canRetry: false });
      if (job.onError) job.onError({ status: 'INVALID', data: { error: why } });
      return;
    }

    const form = new FormData();
    Object.entries(job.fields || {}).forEach(([k, v]) => form.append(k, v));
    form.append('file', file, file.name || undefined);

    const t0 = performance.now();
    let lastPaint = 0;
    patch(key, { phase: 'uploading', size: file.size, total: file.size, loaded: 0, progress: 0 });
    try {
      const res = await uploadFile(job.url, form, {
        signal: ctrl.signal,
        headers: job.headers,
        onProgress: (loaded, total) => {
          const now = performance.now();
          // مرة كل ~80ms كفاية — أي أكتر مالوش لازمة وبيتقّل الموبايل
          if (now - lastPaint < 80 && loaded < total) return;
          lastPaint = now;
          const secs = (now - t0) / 1000;
          const rate = secs > 0.4 ? loaded / secs : 0;
          const eta = rate > 0 ? Math.max(0, (total - loaded) / rate) : null;
          patch(key, { loaded, total, progress: total ? loaded / total : 0, eta });
        },
        onSent: () => patch(key, { phase: 'processing', progress: 1, loaded: file.size, eta: null }),
      });
      if (ctrl.signal.aborted) return;
      patch(key, { phase: 'done', progress: 1, error: '' });
      try { if (job.onSuccess) await job.onSuccess(res, file); } catch { /* الكود بتاع الصفحة نفسها */ }
      timers.current.set(key, setTimeout(() => remove(key), DONE_HIDE_MS));
    } catch (err) {
      if (err && err.status === 'ABORTED') return; // اتلغت بإيد العميل أو رفعة أحدث مكانها
      if (job.onError && job.onError(err) === true) { remove(key); return; }
      const msg = job.errorText ? job.errorText(err) : uploadError(err, tRef.current);
      const s = err && (err.originalStatus ?? err.status);
      // "جرّب تاني" ليها معنى لو المشكلة نت أو سيرفر — مش لو الملف نفسه مرفوض
      const canRetry = !(s === 400 || s === 413 || s === 415);
      patch(key, { phase: 'error', error: msg, canRetry });
    }
  }, [patch, remove, dropPreview]);

  const start = useCallback((job) => {
    seq += 1;
    const key = job.key || `up${Date.now()}_${seq}`;
    const old = ctrls.current.get(key);
    if (old) old.abort();
    jobs.current.set(key, { ...job, key });
    run(key);
    return key;
  }, [run]);

  const retry = useCallback((key) => { if (jobs.current.has(key)) run(key); }, [run]);

  const cancel = useCallback((key) => {
    const c = ctrls.current.get(key);
    const job = jobs.current.get(key);
    if (c) c.abort();
    if (job && job.onState) job.onState({ key, kind: job.kind, phase: 'cancelled' });
    remove(key);
  }, [remove]);

  const dismiss = useCallback((key) => {
    const job = jobs.current.get(key);
    if (job && job.onState) job.onState({ key, kind: job.kind, phase: 'cancelled' });
    remove(key);
  }, [remove]);

  useEffect(() => {
    live.current = true;
    const c = ctrls.current; const tm = timers.current; const pv = previews.current;
    return () => {
      live.current = false;
      c.forEach((x) => { try { x.abort(); } catch { /* */ } });
      tm.forEach((x) => clearTimeout(x));
      pv.forEach((u) => { try { URL.revokeObjectURL(u); } catch { /* */ } });
    };
  }, []);

  const busy = useCallback((kind) => items.some((it) => isActive(it) && (!kind || it.kind === kind)), [items]);
  const get = useCallback((key) => items.find((it) => it.key === key), [items]);

  return { items, start, retry, cancel, dismiss, busy, get };
}
