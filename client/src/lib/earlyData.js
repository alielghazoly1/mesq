// lib/earlyData.js
// طلبات بتتبعت من index.html قبل ما كود الموقع يتحمّل (window.__mithaqEarly): القوالب في الرئيسية،
// وحالة الحساب والأسعار في صفحة الباقات والدفع. على نت الموبايل الكود بياخد ثواني عقبال ما يتحمّل،
// فالطلبات دي بتكون خلصت لما الصفحة تحتاجها بدل ما تبدأ ساعتها.
//
// القواعد (عشان البيانات عمرها ما تبقى قديمة أو غلط):
//  - كل طلب بيتاخد مرة واحدة بس — أي طلب بعده بيروح للسيرفر عادي.
//  - لازم يتاخد في أول ثواني الصفحة؛ بعد كده بيتجاهل.
//  - أي دخول أو خروج من الحساب بيلغي كل اللي لسه ماتاخدش (dropEarly).
//  - اللغة لازم تبقى هي هي، والرد لازم يبقى بالشكل المتوقع — وإلا الطلب العادي.
//  - فشل الطلب البدري (نت، خطأ) = الطلب العادي، فالصفحة عمرها ما بتقف بسببه.

const MAX_AGE_MS = 30000;

function bag() {
  return typeof window !== 'undefined' ? window.__mithaqEarly : null;
}

/**
 * بياخد نتيجة طلب بدري مرة واحدة.
 * @param {string} key  اسم الطلب في window.__mithaqEarly (templates / me / packages)
 * @param {string} [lang] لو الطلب باللغة: لازم تطابق لغة الطلب البدري
 * @returns {Promise<any>|null} وعد بالبيانات (أو null لو فشل) — أو null لو مفيش طلب بدري يصلح
 */
export function takeEarly(key, lang) {
  const e = bag();
  if (!e || !e[key]) return null;
  const pending = e[key];
  e[key] = null;
  if (lang !== undefined && e.lang !== lang) return null;
  if (typeof performance !== 'undefined' && performance.now() > MAX_AGE_MS) return null;
  return pending;
}

/** دخول/خروج/تسجيل: أي طلب بدري لسه ماتاخدش بقى قديم */
export function dropEarly() {
  const e = bag();
  if (!e) return;
  Object.keys(e).forEach((k) => { if (k !== 'lang') e[k] = null; });
}

/**
 * queryFn لـ RTK Query: النتيجة البدرية لو موجودة وسليمة، وإلا نفس الطلب العادي بالظبط.
 * @param {{ key: string, url: (arg: any) => string, langOf?: (arg: any) => string, valid: (data: any) => boolean }} o
 *   langOf: للطلبات اللي باللغة — بيرجع لغة الطلب ده (لازم تطابق لغة الطلب البدري)
 */
export function earlyQueryFn({ key, url, langOf, valid }) {
  return async (arg, _api, _extra, fetchWithBQ) => {
    const pending = takeEarly(key, langOf ? langOf(arg) : undefined);
    if (pending) {
      const data = await pending;
      if (valid(data)) return { data };
    }
    return fetchWithBQ(url(arg));
  };
}
