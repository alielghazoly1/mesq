// useAccordion — مين من الأقسام مفتوح (بطاقات قابلة للطي).
//
// حالة واحدة في reducer: { open: { [id]: true } }. أكتر من قسم ممكن يتفتحوا مع بعض (المالك بيقارن
// بين طريقتين أحيانًا)، و"افتح الكل / اقفل الكل" بتغيّرهم مرة واحدة.
//
//   const acc = useAccordion();
//   acc.isOpen('vodafone'); acc.toggle('vodafone'); acc.openMany(ids); acc.closeAll();
import { useCallback, useMemo, useReducer } from 'react';

function reducer(state, a) {
  switch (a.type) {
    case 'toggle': {
      const open = { ...state.open };
      if (open[a.id]) delete open[a.id]; else open[a.id] = true;
      return { open };
    }
    case 'open':
      return state.open[a.id] ? state : { open: { ...state.open, [a.id]: true } };
    case 'openMany':
      return { open: Object.fromEntries(a.ids.map((id) => [id, true])) };
    case 'closeAll':
      return Object.keys(state.open).length ? { open: {} } : state;
    default:
      return state;
  }
}

/** @param {string[]} [initiallyOpen] */
export default function useAccordion(initiallyOpen = []) {
  const [state, dispatch] = useReducer(reducer, initiallyOpen, (ids) => ({
    open: Object.fromEntries(ids.map((id) => [id, true])),
  }));
  const isOpen = useCallback((id) => !!state.open[id], [state.open]);
  const toggle = useCallback((id) => dispatch({ type: 'toggle', id }), []);
  const open = useCallback((id) => dispatch({ type: 'open', id }), []);
  const openMany = useCallback((ids) => dispatch({ type: 'openMany', ids }), []);
  const closeAll = useCallback(() => dispatch({ type: 'closeAll' }), []);
  const openCount = Object.keys(state.open).length;
  return useMemo(
    () => ({ isOpen, toggle, open, openMany, closeAll, openCount }),
    [isOpen, toggle, open, openMany, closeAll, openCount],
  );
}
