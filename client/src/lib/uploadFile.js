// رفع ملف بشريط تقدّم حقيقي (طلب المالك 2026-11-30): RTK Query (fetch) مابيعرفش يقول
// "اترفع كام في المية"، فالرفع نفسه بيعدّي من هنا بـ XMLHttpRequest.
//
// الأخطاء بنفس شكل أخطاء RTK Query بالظبط ({ status, originalStatus, data }) عشان
// uploadError() في lib/uploadLimits.js وكل كود بيقرا err.data.code يفضل شغال زي ما هو.
//   status رقم        → السيرفر رد (data = الـ JSON لو موجود)
//   'FETCH_ERROR'     → النت فصل / الطلب ماوصلش
//   'TIMEOUT_ERROR'   → الرفع وقف أكتر من اللازم
//   'ABORTED'         → العميل لغاه (أو اترفع ملف تاني مكانه)

/**
 * @param {string} url  زي '/api/uploads/image'
 * @param {FormData} form
 * @param {{
 *   onProgress?: (loaded: number, total: number) => void,
 *   onSent?: () => void,           // الملف كله وصل السيرفر (لسه بيتحفظ هناك)
 *   signal?: AbortSignal,
 *   headers?: Record<string, string>,
 *   timeout?: number,
 * }} [opts]
 * @returns {Promise<any>} رد السيرفر (JSON)
 */
export function uploadFile(url, form, opts = {}) {
  const { onProgress, onSent, signal, headers, timeout = 180000 } = opts;
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) { reject({ status: 'ABORTED' }); return; }
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.withCredentials = true;
    xhr.timeout = timeout;
    Object.entries(headers || {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));

    let sent = false;
    const markSent = () => { if (!sent) { sent = true; if (onSent) onSent(); } };
    if (xhr.upload) {
      xhr.upload.onprogress = (e) => {
        if (!e.lengthComputable || !onProgress) return;
        onProgress(e.loaded, e.total);
      };
      xhr.upload.onload = markSent;
    }

    const onAbort = () => { try { xhr.abort(); } catch { /* */ } };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    const cleanup = () => { if (signal) signal.removeEventListener('abort', onAbort); };

    xhr.onload = () => {
      cleanup();
      markSent();
      let data = null;
      const text = xhr.responseText || '';
      try { data = text ? JSON.parse(text) : null; } catch { data = null; }
      if (xhr.status >= 200 && xhr.status < 300) { resolve(data || {}); return; }
      // رد مش JSON (زي 413 من المنصة) — نفس شكل RTK: originalStatus فيه الكود
      if (data == null && text) { reject({ status: 'PARSING_ERROR', originalStatus: xhr.status, data: text }); return; }
      reject({ status: xhr.status, originalStatus: xhr.status, data: data || {} });
    };
    xhr.onerror = () => { cleanup(); reject({ status: 'FETCH_ERROR', error: 'network' }); };
    xhr.ontimeout = () => { cleanup(); reject({ status: 'TIMEOUT_ERROR', error: 'timeout' }); };
    xhr.onabort = () => { cleanup(); reject({ status: 'ABORTED' }); };
    xhr.send(form);
  });
}

export default uploadFile;
