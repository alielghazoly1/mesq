// useGuestProof — "ادفع الأول وسجّل بعدين" في صفحة الدفع (طلب المالك 2026-12-04).
//
// الزائر من غير حساب بيشوف طرق الدفع، يحوّل، ويختار الإيصال (أو يكتب الرقم اللي حوّل منه). مفيش حاجة
// بتترفع للسيرفر وهو مش مسجّل (عشان محدش يرفع ملفات من غير حساب) — الإيصال بيستنى هنا في الصفحة،
// ونافذة التسجيل بتتفتح. أول ما يبقى عنده حساب والطلب يتسجّل (orderReady) الإيصال بيترفع لوحده.
//
// الحالة في reducer واحد:
//   idle → holding (الإيصال مستني الحساب) → submitting → done
//                                            ↘ error (يفضل محفوظ — "جرّب تاني" بيعيد)
// الرقم (مش الملف) بيتحفظ في sessionStorage كمان، عشان لو الصفحة اتعملها refresh مايضيعش.
import { useCallback, useEffect, useReducer, useRef } from 'react';

const initial = { proof: null, status: 'idle', error: '' };

function reducer(state, a) {
  switch (a.type) {
    case 'hold': return { proof: a.proof, status: 'holding', error: '' };
    case 'submitting': return { ...state, status: 'submitting', error: '' };
    case 'done': return { proof: null, status: 'done', error: '' };
    case 'failed': return { ...state, status: 'error', error: a.error || '' };
    case 'retry': return state.proof ? { ...state, status: 'holding', error: '' } : state;
    case 'clear': return initial;
    default: return state;
  }
}

const storeKey = (pkgId) => `mithaq_pay_phone_${pkgId}`;

/**
 * @param {{ packageId: string, user: object|null, orderReady: boolean,
 *           submitFile: (file: File) => Promise<void>, submitPhone: (phone: string) => Promise<void>,
 *           askAuth: () => void }} o
 *   submitFile/submitPhone لازم يرموا error لو فشلوا.
 */
export default function useGuestProof({ packageId, user, orderReady, submitFile, submitPhone, askAuth }) {
  const [state, dispatch] = useReducer(reducer, initial, (init) => {
    try {
      const phone = sessionStorage.getItem(storeKey(packageId));
      return phone ? { proof: { kind: 'phone', phone }, status: 'holding', error: '' } : init;
    } catch { return init; }
  });

  // أحدث دوال من غير ما الـ effect يتعاد مع كل رسم
  const fns = useRef({ submitFile, submitPhone, askAuth });
  useEffect(() => { fns.current = { submitFile, submitPhone, askAuth }; });

  const hold = useCallback((proof) => {
    dispatch({ type: 'hold', proof });
    try { if (proof.kind === 'phone') sessionStorage.setItem(storeKey(packageId), proof.phone); } catch { /* */ }
    fns.current.askAuth();
  }, [packageId]);

  const clear = useCallback(() => {
    dispatch({ type: 'clear' });
    try { sessionStorage.removeItem(storeKey(packageId)); } catch { /* */ }
  }, [packageId]);

  // بقى عنده حساب والطلب اتسجّل → نرفع الإيصال المستني (مرة واحدة)
  useEffect(() => {
    if (!user || !orderReady || state.status !== 'holding' || !state.proof) return;
    const proof = state.proof;
    dispatch({ type: 'submitting' });
    (async () => {
      try {
        if (proof.kind === 'file') await fns.current.submitFile(proof.file);
        else await fns.current.submitPhone(proof.phone);
        try { sessionStorage.removeItem(storeKey(packageId)); } catch { /* */ }
        dispatch({ type: 'done' });
      } catch (err) {
        dispatch({ type: 'failed', error: err?.data?.error || err?.message || '' });
      }
    })();
  }, [user, orderReady, state.status, state.proof, packageId]);

  return {
    ...state,
    waiting: state.status === 'holding' && !user, // الإيصال جاهز ومستني الحساب
    hold,
    clear,
    retry: () => dispatch({ type: 'retry' }),
    askAuth: () => fns.current.askAuth(),
  };
}
