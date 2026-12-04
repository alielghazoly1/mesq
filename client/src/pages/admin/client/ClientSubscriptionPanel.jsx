// "التحكم في الاشتراك" — نفس الإجراءات اللي كانت في الدرج الجانبي، بنفس التأكيدات، والحالة في useClientActions.
import { Ban, PauseCircle, PlayCircle, Trash2, Plus, Save } from 'lucide-react';
import { useGetAdminPackagesQuery } from '../../../store/adminApi.js';
import { Panel, Btn, Field, fmtDate } from '../../../components/admin/ui.jsx';
import { Confirm, RemovalConfirm } from '../ClientPanels.jsx';
import useClientActions from './useClientActions.js';

export default function ClientSubscriptionPanel({ userId, user, totals }) {
  const a = useClientActions(userId);
  const { data: pkgData } = useGetAdminPackagesQuery();
  const sub = user.subscription;

  return (
    <Panel title="التحكم في الاشتراك" subtitle="كل إجراء هنا بيتسجّل في سجل الإجراءات">
      {a.error && <div className="mb-3 rounded-xl bg-error/15 px-4 py-3 text-[12.5px] text-error" role="alert">{a.error}</div>}
      {a.confirm && a.confirm.kind ? (
        <RemovalConfirm
          userId={userId} mode={a.confirm.kind} busy={a.saving}
          onYes={() => a.act({ action: a.confirm.kind })} onCancel={a.cancel}
        />
      ) : a.confirm ? (
        <Confirm text={a.confirm.text} busy={a.busy} onYes={a.confirm.run} onCancel={a.cancel} />
      ) : (
        <div className="space-y-4" data-client-controls>
          <div className="flex flex-wrap gap-2">
            {sub.status === 'active' && sub.packageId && (
              <Btn tone="danger" icon={PauseCircle} onClick={() => a.ask({
                text: 'إيقاف الباقة هيقفل كل أدوات المحرر عن العميل فورًا. رصيده هيفضل محفوظ زي ما هو، وتقدر تشغّلها تاني في أي وقت.',
                run: () => a.act({ action: 'suspend' }),
              })}
              >
                أوقف الباقة
              </Btn>
            )}
            {sub.status === 'suspended' && (
              <Btn tone="ok" icon={PlayCircle} loading={a.saving} onClick={() => a.act({ action: 'resume' })}>شغّل الباقة تاني</Btn>
            )}
            {sub.packageId && <Btn tone="danger" icon={Trash2} onClick={() => a.ask({ kind: 'cancel' })}>ألغِ الباقة</Btn>}
            {(sub.packageId || totals.invitations > 0 || totals.drafts > 0) && (
              <Btn tone="danger" icon={Trash2} onClick={() => a.ask({ kind: 'remove' })}>إزالة الباقة نهائيًا</Btn>
            )}
            <Btn
              tone={user.isBlocked ? 'ok' : 'danger'} icon={Ban}
              onClick={() => a.ask({
                text: user.isBlocked
                  ? 'رفع الحظر هيخلي العميل يقدر يسجّل دخول تاني.'
                  : 'حظر الحساب هيقفل كل جلساته المفتوحة فورًا ومش هيقدر يدخل تاني لحد ما ترفع الحظر.',
                run: () => a.block(!user.isBlocked),
              })}
            >
              {user.isBlocked ? 'ارفع الحظر' : 'احظر الحساب'}
            </Btn>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            {/* منح باقة */}
            <div className="rounded-xl border border-line-lite p-4">
              <p className="mb-2.5 text-[12px] text-ivory/55">امنح باقة يدويًا (الرصيد بيتضاف للموجود)</p>
              <div className="flex flex-wrap gap-2">
                <select
                  value={a.grantId} onChange={(e) => a.setField('grantId', e.target.value)}
                  className="rounded-xl border border-line-lite bg-night/60 px-3.5 py-2.5 text-[13px] text-ivory focus:border-brass/60 focus:outline-none"
                >
                  <option value="">اختار باقة...</option>
                  {(pkgData?.packages || []).map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — {p.invitations} دعوة</option>
                  ))}
                </select>
                <Btn tone="gold" icon={Plus} disabled={!a.grantId} loading={a.saving}
                  onClick={() => a.act({ action: 'grant', packageId: a.grantId }, { grantId: '' })}>
                  امنح
                </Btn>
              </div>
            </div>

            {/* تعديل الرصيد */}
            <div className="rounded-xl border border-line-lite p-4">
              <p className="mb-2.5 text-[12px] text-ivory/55">تعديل الرصيد مباشرة (الحالي: {sub.invitationsLeft})</p>
              <div className="flex flex-wrap gap-2">
                <Field type="number" min="0" max="10000" placeholder={String(sub.invitationsLeft)}
                  value={a.credits} onChange={(e) => a.setField('credits', e.target.value)} className="w-32" />
                <Btn icon={Save} disabled={a.credits === ''} loading={a.saving}
                  onClick={() => a.act({ action: 'setCredits', invitationsLeft: Number(a.credits) }, { credits: '' })}>
                  احفظ الرصيد
                </Btn>
              </div>
            </div>
          </div>

          {/* مدة التعديل: الجديد بياخد مدة من التفعيل، والقديم مفتوح — من هنا تمدّها أو تفتحها */}
          {sub.packageId && (
            <div className="rounded-xl border border-line-lite p-4">
              <p className="mb-1 text-[12px] text-ivory/55">مدة التعديل (المحرر)</p>
              <p className={`mb-2.5 text-[13px] font-bold ${sub.editOpen ? 'text-ivory' : 'text-error'}`}>
                {!sub.editUntil
                  ? 'مفتوح من غير حد'
                  : sub.editOpen
                    ? `مفتوح لحد ${fmtDate(sub.editUntil)} (باقي ${sub.editDaysLeft} يوم)`
                    : `خلصت يوم ${fmtDate(sub.editUntil)}`}
              </p>
              <p className="mb-2.5 text-[11.5px] leading-relaxed text-ivory/45">الدعوات نفسها بتفضل شغالة مدى الحياة — المدة دي بتحكم التعديل بس.</p>
              <div className="flex flex-wrap gap-2">
                <Btn size="sm" icon={Plus} loading={a.saving} onClick={() => a.act({ action: 'extendEdit', days: 7 })}>7 أيام</Btn>
                <Btn size="sm" icon={Plus} loading={a.saving} onClick={() => a.act({ action: 'extendEdit', days: 30 })}>30 يوم</Btn>
                {sub.editUntil && (
                  <Btn size="sm" tone="gold" loading={a.saving} onClick={() => a.ask({
                    text: 'تعديل بلا حدود هيشيل تاريخ الانتهاء نهائيًا، والعميل هيقدر يعدّل في أي وقت.',
                    run: () => a.act({ action: 'unlimitedEdit' }),
                  })}
                  >
                    تعديل بلا حدود
                  </Btn>
                )}
              </div>
            </div>
          )}

          {/* ملاحظة إدارية */}
          <div className="rounded-xl border border-line-lite p-4">
            <p className="mb-2.5 text-[12px] text-ivory/55">ملاحظة إدارية (بتظهرلك إنت بس، مش للعميل)</p>
            <textarea
              rows={2} maxLength={500}
              value={a.note === null ? (sub.adminNote || '') : a.note}
              onChange={(e) => a.setField('note', e.target.value)}
              className="w-full rounded-xl border border-line-lite bg-night/60 px-3.5 py-2.5 text-[13px] text-ivory placeholder:text-ivory/30 focus:border-brass/60 focus:outline-none"
              placeholder="سبب الإيقاف، تفاصيل تحويل، أي حاجة..."
            />
            <div className="mt-2">
              <Btn icon={Save} size="sm" loading={a.saving} disabled={a.note === null}
                onClick={() => a.act({ action: 'note', adminNote: a.note }, { note: null })}>
                احفظ الملاحظة
              </Btn>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
