// useClientActions — حالة "التحكم في الاشتراك" في صفحة العميل، في reducer واحد.
//   idle → confirming (تأكيد عادي أو تأكيد إلغاء/إزالة) → running → idle | error
// وخانات الإدخال (الرصيد، الباقة الممنوحة، الملاحظة) مسودات محلية بتتمسح بعد الحفظ الناجح بس.
import { useCallback, useReducer } from 'react';
import { useUpdateSubscriptionMutation, useBlockUserMutation } from '../../../store/adminApi.js';

const initial = { confirm: null, error: '', credits: '', grantId: '', note: null };

function reducer(state, a) {
  switch (a.type) {
    case 'ask': return { ...state, confirm: a.confirm, error: '' };
    case 'cancel': return { ...state, confirm: null };
    case 'error': return { ...state, error: a.error };
    case 'done': return { ...state, confirm: null, error: '', ...(a.clear || {}) };
    case 'field': return { ...state, [a.name]: a.value };
    case 'reset': return initial;
    default: return state;
  }
}

export default function useClientActions(userId) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [updateSubscription, { isLoading: saving }] = useUpdateSubscriptionMutation();
  const [blockUser, { isLoading: blocking }] = useBlockUserMutation();

  /** بينفّذ وبيقفل التأكيد؛ clear = الخانات اللي تتمسح لو نجح */
  const run = useCallback(async (fn, clear) => {
    dispatch({ type: 'error', error: '' });
    try {
      await fn();
      dispatch({ type: 'done', clear });
      return true;
    } catch (err) {
      dispatch({ type: 'error', error: err?.data?.error || 'حصل خطأ، جرّب تاني.' });
      return false;
    }
  }, []);

  const act = useCallback((body, clear) => run(() => updateSubscription({ id: userId, ...body }).unwrap(), clear), [run, updateSubscription, userId]);
  const block = useCallback((blocked) => run(() => blockUser({ id: userId, blocked }).unwrap()), [run, blockUser, userId]);

  return {
    ...state,
    busy: saving || blocking,
    saving,
    blocking,
    ask: (confirm) => dispatch({ type: 'ask', confirm }),
    cancel: () => dispatch({ type: 'cancel' }),
    setField: (name, value) => dispatch({ type: 'field', name, value }),
    act,
    block,
  };
}
