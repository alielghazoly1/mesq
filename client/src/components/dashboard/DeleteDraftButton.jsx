// مسح مسودة — مكان واحد لكل الموقع (طلب المالك 2026-12-04): اللوحة (أيقونة سلة على كارت المسودة
// + زرار في لوحة الدعوة) والمحرر كلهم بيستخدموا نفس الـ hook: نفس رسالة التأكيد، نفس الطلب، نفس الأخطاء.
//  • المسودة بس: الزرار مبيترسمش أصلًا لدعوة منشورة، والسيرفر كمان رافض يمسح منشورة
//    (DELETE /api/editor/:shortId → 400) — حماية مرتين.
//  • بعد المسح RTK بيعيد تحميل اللوحة (invalidatesTags: Dashboard) فالكارت بيختفي لوحده.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2, Loader2 } from 'lucide-react';
import { useDeleteDraftMutation } from '../../store/api.js';
import { useConfirm } from '../ConfirmDialog.jsx';

/**
 * @returns {{ remove: (shortId: string, name?: string) => Promise<boolean>, busyId: string|null, error: string }}
 *   remove بيسأل الأول، ويرجّع true لو اتمسحت فعلًا.
 */
export function useDeleteDraft() {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const [deleteDraft] = useDeleteDraftMutation();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function remove(shortId, name) {
    if (!shortId || busyId) return false;
    setError('');
    const ok = await confirm({
      title: t('editor.discardTitle'),
      message: name ? t('dash.deleteDraftNamed', { name }) : t('editor.discardConfirm'),
      confirmText: t('editor.deleteYes'),
      tone: 'danger',
    });
    if (!ok) return false;
    setBusyId(shortId);
    try {
      await deleteDraft(shortId).unwrap();
      return true;
    } catch (err) {
      setError(err?.data?.error || t('dash.deleteDraftFailed'));
      return false;
    } finally {
      setBusyId(null);
    }
  }

  return { remove, busyId, error };
}

/**
 * زرار المسح نفسه. بيرجّع null لو الدعوة مش مسودة.
 * variant: 'icon' (دايرة صغيرة على الكارت) | 'pill' (زرار بكلام)
 */
export default function DeleteDraftButton({ inv, name, variant = 'icon', deleter, className = '' }) {
  const { t } = useTranslation();
  const own = useDeleteDraft();
  const { remove, busyId } = deleter || own;
  if (!inv || !inv.isDraft) return null;
  const busy = busyId === inv.shortId;
  const label = t('dash.deleteDraft');
  const onClick = (e) => { e.preventDefault(); e.stopPropagation(); remove(inv.shortId, name); };
  const Icon = busy ? Loader2 : Trash2;

  if (variant === 'pill') {
    return (
      <button type="button" onClick={onClick} disabled={busy} data-delete-draft={inv.shortId}
        className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-[#b02f45]/30 px-4 py-2.5 text-[12.5px] font-bold text-[#b02f45] transition hover:border-[#b02f45]/60 hover:bg-[#b02f45]/[0.06] disabled:opacity-60 ${className}`}>
        <Icon size={14} className={busy ? 'animate-spin' : ''} /> {label}
      </button>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={busy} data-delete-draft={inv.shortId}
      aria-label={name ? `${label}: ${name}` : label} title={label}
      className={`grid h-9 w-9 place-items-center rounded-full border border-line bg-card text-ink-dim shadow-sm transition hover:border-[#b02f45]/40 hover:bg-[#b02f45]/[0.07] hover:text-[#b02f45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b02f45]/40 disabled:opacity-60 ${className}`}>
      <Icon size={15} className={busy ? 'animate-spin' : ''} />
    </button>
  );
}
