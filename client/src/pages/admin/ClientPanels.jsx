// أجزاء صفحة العميل (ClientPage.jsx) — كانت جوه الدرج الجانبي (ClientDrawer) قبل 2026-12-04.
// الإجراءات الخطيرة (إيقاف باقة، إلغاء، حظر حساب) بتطلب تأكيد صريح
// قبل ما تتنفّذ، وكل واحد منها بيتسجّل في سجل الإجراءات على السيرفر.
import { useEffect, useState } from 'react';
import {
  Crown, Ban, Trash2, Save, Wallet, ShieldAlert, Monitor, Megaphone, Copy, MousePointerClick, UserPlus,
  Smartphone, Tablet, Pencil,
} from 'lucide-react';
import {
  useGetRemovalPreviewQuery, useSetUserUgcMutation, useGetUserVisitsQuery, useSetUserPhoneMutation,
} from '../../store/adminApi.js';
import {
  Panel, StatTile, Badge, Btn, Field, Table, Row, Cell, Spinner, Empty, fmtDate, fmtNum, fmtMoney, fmtLastSeen,
} from '../../components/admin/ui.jsx';
import { useMoneyHidden } from '../../components/admin/moneyPrivacy.js';

/** مدة الزيارة بشكل مقروء (الدقة دقيقتين — آخر نشاط بيتكتب كل دقيقتين) */
function fmtDuration(from, to) {
  const min = Math.round(Math.max(0, new Date(to) - new Date(from)) / 60000);
  if (min < 2) return 'أقل من دقيقتين';
  if (min < 60) return `${min} دقيقة`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} س ${m} د` : `${h} ساعة`;
}

export const DEVICE = {
  mobile: { icon: Smartphone, label: 'موبايل' },
  tablet: { icon: Tablet, label: 'تابلت' },
  desktop: { icon: Monitor, label: 'كمبيوتر' },
};

// زيارات العميل للموقع: كل جلسة تصفح بدأت إمتى وقعد قد إيه ومن أنهي جهاز.
// الصفحات بتتجمّع على بعض ("حمّل المزيد") من غير تكرار.
export function VisitsPanel({ userId, visitCount, firstVisitAt }) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const { data, isFetching } = useGetUserVisitsQuery({ id: userId, page });

  useEffect(() => { setPage(1); setItems([]); }, [userId]);
  useEffect(() => {
    if (!data) return;
    setItems((prev) => {
      if (data.page === 1) return data.visits;
      const seen = new Set(prev.map((v) => v.id));
      return [...prev, ...data.visits.filter((v) => !seen.has(v.id))];
    });
  }, [data]);

  return (
    <Panel
      title={`زياراته للموقع (${fmtNum(visitCount)})`}
      subtitle={firstVisitAt
        ? `أول زيارة متسجّلة ${fmtDate(firstVisitAt)} — الزيارة الجديدة بتتحسب لما يرجع بعد ربع ساعة من غير نشاط`
        : 'لسه مفيش زيارات متسجّلة (العدّ بدأ من يوم تشغيل الميزة)'}
    >
      {!data && isFetching ? <Spinner /> : items.length === 0 ? <Empty>مفيش زيارات متسجّلة.</Empty> : (
        <>
          <Table head={['بدأت', 'المدة', 'الجهاز', 'دخل من']}>
            {items.map((v) => {
              const d = DEVICE[v.device] || DEVICE.desktop;
              const DIcon = d.icon;
              return (
                <Row key={v.id}>
                  <Cell className="whitespace-nowrap">
                    {fmtDate(v.startedAt, true)}
                    <div className="text-[11px] text-ivory/35">{fmtLastSeen(v.startedAt, false)}</div>
                  </Cell>
                  <Cell className="whitespace-nowrap text-ivory/70">{fmtDuration(v.startedAt, v.lastSeenAt)}</Cell>
                  <Cell className="whitespace-nowrap text-ivory/60">
                    <span className="inline-flex items-center gap-1"><DIcon size={12} /> {d.label}{v.os ? ` · ${v.os}` : ''}</span>
                  </Cell>
                  <Cell className="text-[11.5px] text-ivory/45">
                    <span dir="ltr" className="block max-w-[140px] truncate">{v.path || '/'}</span>
                  </Cell>
                </Row>
              );
            })}
          </Table>
          {data?.hasMore && (
            <div className="mt-3 flex justify-center">
              <Btn size="sm" loading={isFetching} onClick={() => setPage((p) => p + 1)}>
                حمّل المزيد ({fmtNum((data?.total || 0) - items.length)} فاضلين)
              </Btn>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

/** تأكيد صريح قبل أي إجراء مش سهل الرجوع فيه */
export function Confirm({ text, onYes, onCancel, busy }) {
  return (
    <div className="rounded-xl border border-error/40 bg-error/10 p-4">
      <p className="mb-3 flex items-start gap-2 text-[12.5px] text-ivory/85">
        <ShieldAlert size={15} className="mt-0.5 shrink-0 text-error" /> {text}
      </p>
      <div className="flex gap-2">
        <Btn tone="danger" size="sm" loading={busy} onClick={onYes}>أيوه، نفّذ</Btn>
        <Btn size="sm" onClick={onCancel}>لأ</Btn>
      </div>
    </div>
  );
}

/**
 * تأكيد "ألغِ الباقة" / "إزالة الباقة نهائيًا" — بيعرض بالظبط إيه اللي هيتشال قبل أي حاجة
 * (من السيرفر: removal-preview). الإزالة النهائية محتاجة تكتب كلمة "إزالة" عشان ماتحصلش بالغلط.
 * اللي بيتشال بيتنقل لأرشيف في قاعدة البيانات (مش مسح للأبد) — يرجع لو حصل غلط.
 */
export function RemovalConfirm({ userId, mode, onYes, onCancel, busy }) {
  const { data, isFetching, isError } = useGetRemovalPreviewQuery(userId);
  const [typed, setTyped] = useState('');
  const remove = mode === 'remove';
  const hideMoney = useMoneyHidden();
  const ready = !!data && !isFetching;
  const canGo = ready && (!remove || typed.trim() === 'إزالة');
  const activeOrders = (data?.orders || []).filter((o) => o.status === 'activated');
  return (
    <div className="rounded-xl border border-error/40 bg-error/10 p-4 text-[12.5px] text-ivory/85">
      <p className="mb-2 flex items-start gap-2 font-bold text-ivory">
        <ShieldAlert size={15} className="mt-0.5 shrink-0 text-error" />
        {remove ? 'إزالة الباقة نهائيًا' : 'إلغاء الباقة'}
      </p>
      <ul className="mb-3 list-disc space-y-1 ps-5 leading-relaxed">
        <li>الباقة والرصيد بيتشالوا، والعميل يبقى زي العميل المجاني: مش هيقدر يعدّل ولا يعمل دعوات جديدة خالص.</li>
        <li>
          المسودات بتتشال من عنده
          {ready && <b className="text-ivory"> ({fmtNum(data.drafts)} مسودة)</b>}.
        </li>
        {remove ? (
          <>
            <li>
              كل دعواته المنشورة بتتشال ولينكاتها بتقفل
              {ready && <b className="text-ivory"> ({fmtNum(data.published.length)} دعوة)</b>}
              {ready && data.published.length > 0 && (
                <span className="text-ivory/60"> — {data.published.slice(0, 6).map((i) => `${i.shortId}${i.names ? ` (${i.names})` : ''}`).join('، ')}{data.published.length > 6 ? '…' : ''}</span>
              )}.
            </li>
            <li>
              كل طلباته بتتشال — مش هتظهر في "طلبات اليوم" ولا في الفلوس اللي دخلت
              {ready && <b className="text-ivory"> ({fmtNum(data.orders.length)} طلب{activeOrders.length ? `، منهم ${fmtNum(activeOrders.length)} مفعّل` : ''})</b>}
              {ready && !hideMoney && activeOrders.length > 0 && (
                <span className="text-ivory/60"> — {activeOrders.slice(0, 4).map((o) => fmtMoney(o.price, o.currency)).join(' + ')}</span>
              )}.
            </li>
          </>
        ) : (
          <li>الدعوات المنشورة بتفضل شغالة للضيوف زي ما هي (من غير تعديل). عايز تشيلها هي كمان؟ استخدم "إزالة الباقة نهائيًا".</li>
        )}
        <li className="text-ivory/55">اللي بيتشال بيتنقل للأرشيف مش بيتمسح للأبد — لو ضغطت بالغلط يرجع.</li>
      </ul>
      {isError && <p className="mb-2 text-error">مقدرناش نجيب التفاصيل — جرّب تاني.</p>}
      {!ready && !isError && <p className="mb-2 text-ivory/50">بنجيب التفاصيل...</p>}
      {remove && ready && (
        <label className="mb-3 block">
          <span className="mb-1 block text-[11.5px] text-ivory/60">اكتب كلمة <b className="text-ivory">إزالة</b> للتأكيد:</span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="w-40 rounded-lg border border-line-lite bg-night/60 px-3 py-2 text-[13px] text-ivory focus:border-error/60 focus:outline-none"
          />
        </label>
      )}
      <div className="flex gap-2">
        <Btn tone="danger" size="sm" loading={busy} disabled={!canGo} onClick={onYes}>
          {remove ? 'أزل الباقة نهائيًا' : 'ألغِ الباقة'}
        </Btn>
        <Btn size="sm" onClick={onCancel}>لأ</Btn>
      </div>
    </div>
  );
}

// قسم التسويق بالعمولة داخل ملف العميل: تفعيل/إلغاء الحساب كمسوّق، تحديد نسبته،
// ولينكه وإحصائياته (زيارات/تسجيلات/دافعين/أرباح بعملتين).
export function UgcPanel({ userId, ugc }) {
  const [setUgc, { isLoading }] = useSetUserUgcMutation();
  const [rate, setRate] = useState(String(ugc?.commissionRate || ''));
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState('');
  const isUgc = !!ugc?.isUgc;
  const s = ugc?.stats;
  const hideMoney = useMoneyHidden();
  const link = ugc?.referralCode ? `${window.location.origin}/r/${ugc.referralCode}` : '';

  async function run(body) {
    setErr('');
    try { await setUgc({ id: userId, ...body }).unwrap(); }
    catch (e) { setErr(e?.data?.error || 'حصل خطأ، جرّب تاني.'); }
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { /* المتصفح رفض */ }
  }

  return (
    <Panel title="التسويق بالعمولة (UGC)" subtitle="مسوّق بياخد نسبة على كل عميل بيجي من لينكه">
      {err && <div className="mb-3 rounded-lg bg-error/15 px-3 py-2 text-[12px] text-error">{err}</div>}
      {!isUgc ? (
        <div className="space-y-3">
          <p className="text-[12.5px] text-ivory/55">
            فعّل الحساب ده كمسوّق: هياخد لينك إحالة خاص، وكل عميل يسجّل ويدفع من خلاله بتتحسبله نسبة.
          </p>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] text-ivory/45">نسبة العمولة %</label>
              <Field type="number" min="0" max="100" placeholder="مثلاً 30" value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            <Btn tone="gold" icon={Megaphone} loading={isLoading} disabled={rate === ''} onClick={() => run({ action: 'enable', commissionRate: Number(rate) })}>
              فعّل UGC
            </Btn>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="gold" icon={Megaphone}>UGC مفعّل</Badge>
            <span className="text-[12px] text-ivory/55">النسبة: <b className="text-brass-soft">{ugc.commissionRate}%</b></span>
          </div>

          {/* لينك الإحالة */}
          <div>
            <label className="mb-1 block text-[11px] text-ivory/45">لينك الإحالة</label>
            <div className="flex items-center gap-2">
              <input readOnly value={link} dir="ltr"
                className="flex-1 rounded-lg border border-line-lite bg-night px-3 py-2 text-[12px] text-ivory/80" />
              <Btn size="sm" icon={Copy} onClick={copyLink}>{copied ? 'اتنسخ ✓' : 'انسخ'}</Btn>
            </div>
          </div>

          {/* إحصائياته */}
          {s && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <StatTile icon={MousePointerClick} label="زيارات اللينك" value={fmtNum(s.clicks)} />
              <StatTile icon={UserPlus} label="سجّلوا" value={fmtNum(s.registrations)} />
              <StatTile icon={Crown} tone="gold" label="دفعوا" value={fmtNum(s.paidCustomers)} />
              {!hideMoney && <StatTile icon={Wallet} tone="ok" label="عمولته (جنيه)" value={fmtMoney(s.earned.EGP, 'EGP')} hint={`متاح ${fmtMoney(s.available.EGP, 'EGP')}`} />}
              {!hideMoney && <StatTile icon={Wallet} tone="ok" label="عمولته (دولار)" value={fmtMoney(s.earned.USD, 'USD')} hint={`متاح ${fmtMoney(s.available.USD, 'USD')}`} />}
            </div>
          )}

          {/* تعديل النسبة */}
          <div className="flex items-end gap-2 border-t border-line-lite pt-3">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] text-ivory/45">غيّر نسبة العمولة %</label>
              <Field type="number" min="0" max="100" value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            <Btn icon={Save} loading={isLoading} onClick={() => run({ action: 'setRate', commissionRate: Number(rate) })}>حدّث النسبة</Btn>
          </div>

          <Btn tone="danger" size="sm" icon={Ban} loading={isLoading} onClick={() => run({ action: 'disable' })}>
            ألغِ UGC (اللوحة ترجع عادية)
          </Btn>
        </div>
      )}
    </Panel>
  );
}

/**
 * تعديل/مسح رقم العميل — الرقم بقى إجباري ومش بيتكرر، فلو حد كتب رقم حد تاني غلط، صاحب الرقم الحقيقي
 * بيكلّمك على واتساب وانت بتمسحه من الحساب الغلط (أو تصلّحه) من هنا. نفس قواعد التسجيل على السيرفر.
 */
export function PhoneEdit({ user }) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const [save, { isLoading }] = useSetUserPhoneMutation();
  async function run(phone) {
    setErr('');
    try { await save({ id: user._id || user.id, phone, phoneCountry: user.country }).unwrap(); setOpen(false); }
    catch (e) { setErr((e && e.data && e.data.error) || 'حصل خطأ'); }
  }
  if (!open) {
    return (
      <button type="button" className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] text-ivory/45 hover:bg-ivory/10 hover:text-ivory" onClick={() => { setVal(user.phone || ''); setErr(''); setOpen(true); }} data-phone-edit>
        <Pencil size={11} /> تعديل الرقم
      </button>
    );
  }
  return (
    <span className="mt-1 flex w-full flex-wrap items-center gap-1.5" data-phone-edit-form>
      <input
        dir="ltr" inputMode="tel" value={val} onChange={(e) => setVal(e.target.value)}
        placeholder="+201012345678 أو 01012345678"
        className="h-8 w-44 rounded-full border border-line-lite bg-transparent px-3 text-[12.5px] text-ivory outline-none focus:border-ivory/40"
      />
      <Btn size="sm" tone="ok" icon={Save} loading={isLoading} onClick={() => run(val)}>حفظ</Btn>
      {user.phone ? <Btn size="sm" tone="danger" icon={Trash2} loading={isLoading} onClick={() => run('')}>مسح الرقم</Btn> : null}
      <Btn size="sm" onClick={() => setOpen(false)}>إلغاء</Btn>
      {err ? <span className="w-full text-[11.5px] text-error">{err}</span> : null}
    </span>
  );
}
