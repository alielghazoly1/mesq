// بيانات الدفع اللي بتظهر للعميل بعد ما يطلب باقة.
//
// من 2026-12-05 (طلب المالك): كل طريقة دفع بطاقة مقفولة بتعرض حالتها (بتظهر للعملاء / مقفولة / ناقصها
// بيانات) وأهم بياناتها في سطر — ولما يضغط عليها بتفتح على الخانات. الطرق متقسّمة حسب العملاء اللي
// بيشوفوها. الفورم واحد زي الأول وأسماء الخانات زي ما هي، فالحفظ بيبعت نفس البيانات بالظبط.
//   • hooks/useAccordion.js — مين مفتوح
//   • components/admin/CollapsibleCard.jsx — البطاقة
//   • pages/admin/payments/payMethods.js — لكل طريقة: لمين، حالتها، خلاصتها
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Save, Smartphone, Landmark, MessageCircle, Check, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import {
  useGetPaymentSettingsQuery, useSavePaymentSettingsMutation,
} from '../../store/adminApi.js';
import { Btn, Field, Spinner, fmtDate } from '../../components/admin/ui.jsx';
import { countryName } from './format.js';
import { VodafoneMark } from '../../components/PayBrand.jsx';
import GoogleLoginPanel from '../../components/admin/GoogleLoginPanel.jsx';
import CollapsibleCard from '../../components/admin/CollapsibleCard.jsx';
import useAccordion from '../../hooks/useAccordion.js';
import { PAY_GROUPS, PAY_METHODS, payOverview } from './payments/payMethods.js';

const ALL_IDS = PAY_GROUPS.flatMap((g) => g.methods);

/** شكل الفورم من بيانات السيرفر (نفس اللي كان قبل كده بالظبط) */
function toForm(data) {
  return {
    vodafone: data.vodafone || {},
    instapay: { enabled: false, link: '', address: '', phone: '', name: '', note: '', ...(data.instapay || {}) },
    bank: data.bank || {},
    kast: data.kast || { enabled: false, link: '', holderName: '', note: '' },
    usdt: data.usdt || { enabled: false, address: '', note: '' },
    taptap: data.taptap || { enabled: false, phone: '', recipientName: '', location: '', note: '' },
    sepa: { enabled: false, beneficiary: '', iban: '', bic: '', bankName: '', bankAddress: '', note: '', ...(data.sepa || {}) },
    saudi: {
      bank: { enabled: false, bankName: '', accountName: '', iban: '', accountNumber: '', note: '', ...(data.saudi?.bank || {}) },
      barq: { enabled: false, phone: '', name: '', note: '', ...(data.saudi?.barq || {}) },
      wallet: { enabled: false, number: '', name: '', note: '', ...(data.saudi?.wallet || {}) },
    },
    whatsapp: data.whatsapp || '',
  };
}

const logo = (src, cls = 'h-6 w-6') => <img src={src} alt="" className={`${cls} object-contain`} />;
const ICONS = {
  vodafone: <VodafoneMark size={24} />,
  instapay: logo('/img/instapay-logo.webp', 'h-7 w-7 rounded-md bg-white'),
  bank: <Landmark size={19} className="text-brass-soft" />,
  kast: <span className="text-[11px] font-black tracking-tight text-ivory" dir="ltr">KAST</span>,
  usdt: logo('/img/usdt-logo.svg'),
  taptap: logo('/img/taptap-icon.webp'),
  sepa: (
    <span className="grid h-7 w-7 place-items-center rounded-full bg-[#003399]">
      <span className="text-[13px] font-black leading-none text-[#FFCC00]">€</span>
    </span>
  ),
  barq: logo('/img/barq-logo.svg', 'h-6 w-6 rounded-[5px]'),
  whatsapp: <MessageCircle size={19} className="text-ok" />,
};

function Note({ icon: Icon = Landmark, children }) {
  return (
    <div className="mt-4 flex items-start gap-2 rounded-xl bg-ivory/[0.04] p-3 text-[11.5px] leading-relaxed text-ivory/50">
      <Icon size={13} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

function EnableRow({ register, name, children }) {
  return (
    <label className="mb-3.5 flex cursor-pointer items-center gap-2.5 rounded-xl border border-ivory/10 bg-ivory/[0.03] p-3">
      <input type="checkbox" {...register(name)} className="h-4 w-4 accent-brass" />
      {children}
      <span className="text-[11.5px] text-ivory/40">— لو اتقفلت، مش هتظهر خالص</span>
    </label>
  );
}

/** الخانات بتاعة كل طريقة (نفس اللي كانت في الصفحة الطويلة) */
function MethodFields({ id, register, data }) {
  switch (id) {
    case 'vodafone':
      return (
        <>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="رقم المحفظة" dir="ltr" placeholder="01xxxxxxxxx" {...register('vodafone.number')} />
            <Field label="اسم صاحب المحفظة" {...register('vodafone.holderName')} />
            <Field label="ملاحظة للعميل" placeholder="اكتب اسمك في تعليق التحويل..." {...register('vodafone.note')} />
          </div>
          <Note icon={Smartphone}>العميل بيحوّل وبيرفع صورة التحويل من الموقع، وبتوصلك في قسم الطلبات.</Note>
        </>
      );
    case 'instapay':
      return (
        <>
          <EnableRow register={register} name="instapay.enabled">
            <span className="text-[13px] font-bold text-ivory">فعّل إنستاباي للعملاء في مصر</span>
          </EnableRow>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="لينك الدفع (من التطبيق ← مشاركة)" dir="ltr" placeholder="https://ipn.eg/S/..." {...register('instapay.link')} />
            <Field label="عنوان إنستاباي (IPA)" dir="ltr" placeholder="name@instapay" {...register('instapay.address')} />
            <Field label="رقم الموبايل المربوط بإنستاباي (اختياري)" dir="ltr" placeholder="01xxxxxxxxx" {...register('instapay.phone')} />
            <Field label="اسم صاحب الحساب (اختياري)" {...register('instapay.name')} />
            <Field label="ملاحظة للعميل (اختياري)" placeholder="بعد التحويل صوّر الإيصال وارفعه هنا..." {...register('instapay.note')} />
          </div>
          <Note icon={Smartphone}>
            العميل بيشوف زرار متحرك "اضغط هنا للدفع بإنستاباي مباشرةً" بيفتح التطبيق على حسابك على طول، وعلى الكمبيوتر بيصوّر الـ QR.
            العنوان والرقم والاسم مخفيين تحت "بيانات إنستاباي" — بيظهروا لو العميل داس عليها.
            اللينك لازم يكون من إنستاباي نفسها (ipn.eg) — السيرفر بيرفض أي لينك تاني.
          </Note>
        </>
      );
    case 'bank':
      return (
        <>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="اسم البنك" {...register('bank.bankName')} />
            <Field label="اسم الحساب بالعربي" {...register('bank.accountNameAr')} />
            <Field label="اسم الحساب بالإنجليزي" dir="ltr" {...register('bank.accountNameEn')} />
            <Field label="رقم الحساب" dir="ltr" {...register('bank.accountNumber')} />
            <Field label="IBAN" dir="ltr" className="font-mono" {...register('bank.iban')} />
            <Field label="SWIFT / BIC" dir="ltr" className="font-mono" {...register('bank.swift')} />
            <Field label="عنوان البنك" {...register('bank.address')} />
            <Field label="ملاحظة للعميل" {...register('bank.note')} />
          </div>
          <Note>اسم الحساب بيظهر بالعربي والإنجليزي مع العنوان — زي ما البنوك بتطلب في التحويلات الدولية.</Note>
        </>
      );
    case 'kast':
      return (
        <>
          <EnableRow register={register} name="kast.enabled">
            <span className="text-[13px] font-bold text-ivory">اعرض KAST للعملاء</span>
          </EnableRow>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="لينك KastTag" dir="ltr" placeholder="https://app.kast.xyz/kasttag/user_..." {...register('kast.link')} />
            <Field label="اسم صاحب الحساب (اختياري)" {...register('kast.holderName')} />
            <Field label="ملاحظة للعميل (اختياري)" placeholder="اكتب اسمك في الملاحظة عند التحويل..." {...register('kast.note')} />
          </div>
          <Note>العميل بيشوف لوجو KAST + QR بيتولّد من اللينك تلقائيًا + اللينك نفسه. غيّر اللينك أي وقت والـ QR بيتغيّر معاه.</Note>
        </>
      );
    case 'usdt':
      return (
        <>
          <EnableRow register={register} name="usdt.enabled">
            <img src="/img/usdt-logo.svg" alt="" className="h-5 w-5" />
            <span className="text-[13px] font-bold text-ivory">اعرض USDT للعملاء</span>
          </EnableRow>
          <div className="space-y-3.5">
            <Field label="عنوان المحفظة (Solana)" dir="ltr" className="font-mono" placeholder="DQZ5mr...p1Ec" {...register('usdt.address')} />
            <Field label="ملاحظة للعميل (اختياري)" placeholder="ابعت صورة التحويل بعد ما تبعت..." {...register('usdt.note')} />
          </div>
          <Note>
            العميل بيشوف لوجو USDT + شبكة Solana + QR بالعنوان + زرار نسخ، وتحذير إنه يبعت على Solana بس.
            السيرفر بيرفض أي عنوان مش بصيغة Solana عشان فلوس العميل ماتضيعش.
          </Note>
        </>
      );
    case 'taptap':
      return (
        <>
          <EnableRow register={register} name="taptap.enabled">
            <img src="/img/taptap-icon.webp" alt="" className="h-6 w-6" />
            <span className="text-[13px] font-bold text-ivory">اعرض Taptap Send للعملاء</span>
          </EnableRow>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="رقم فودافون كاش" dir="ltr" placeholder="01xxxxxxxxx" {...register('taptap.phone')} />
            <Field label="اسم المستلم (زي ما هيكتبه العميل في التطبيق)" {...register('taptap.recipientName')} />
            <Field label="ملاحظة للعميل (اختياري)" placeholder="ابعت صورة التحويل بعد ما تحوّل..." {...register('taptap.note')} />
          </div>
          <Note>
            العميل بيشوف لوجو Taptap Send + رقم فودافون كاش واسم المستلم بس (كل واحد بينتسخ بضغطة) + خطوات التحويل + المبلغ + زرار يفتح التطبيق.
            بتظهر لعملاء {data?.taptapCountries?.length || 33} دولة بس: {(data?.taptapCountries || []).map((c) => countryName(c)).join('، ')}.
          </Note>
        </>
      );
    case 'sepa':
      return (
        <>
          <EnableRow register={register} name="sepa.enabled">
            <span className="text-[13px] font-bold text-ivory">اعرض SEPA لعملاء أوروبا</span>
          </EnableRow>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="اسم المستفيد (زي ما هو في KAST بالظبط)" dir="ltr" {...register('sepa.beneficiary')} />
            <Field label="IBAN" dir="ltr" className="font-mono" placeholder="MT67CFTE..." {...register('sepa.iban')} />
            <Field label="BIC / SWIFT" dir="ltr" className="font-mono" placeholder="CFTEMTM1XXX" {...register('sepa.bic')} />
            <Field label="اسم البنك" dir="ltr" {...register('sepa.bankName')} />
            <Field label="عنوان البنك" dir="ltr" {...register('sepa.bankAddress')} />
            <Field label="ملاحظة للعميل (اختياري)" placeholder="بعد التحويل صوّر الإيصال وارفعه هنا..." {...register('sepa.note')} />
          </div>
          <Note>
            <p>
              SEPA = نظام التحويل باليورو بين بنوك أوروبا (41 دولة): العميل بيحوّل من تطبيق بنكه بالاسم والـ IBAN بس، كأنه تحويل محلي —
              رسومه زي التحويل المحلي، وبيوصل في العادة خلال يوم عمل.
              KAST بتستقبله بس لو كان SEPA باليورو (مش SWIFT)، وبتاخد 0.5% من المبلغ، وبتحطه في رصيدك USDC.
            </p>
            <p className="mt-2">
              العميل بيشوف: الخطوات من تطبيق بنكه + الاسم والـ IBAN والـ BIC (كل واحد بينتسخ بضغطة) + المبلغ باليورو + تنبيه إن التحويل يبقى SEPA باليورو بس.
              السيرفر بيرفض أي IBAN رقم التحقق بتاعه غلط.
              بيظهر لعملاء {data?.sepaCountries?.length || 35} دولة/إقليم (اللي أسعارهم عندنا باليورو): {(data?.sepaCountries || []).map((c) => countryName(c)).join('، ')}.
              بريطانيا وسويسرا والسويد والنرويج والدنمارك وبولندا بيدفعوا بالدولار عندنا، فمش بيشوفوه.
            </p>
          </Note>
        </>
      );
    case 'barq':
      return (
        <>
          <EnableRow register={register} name="saudi.barq.enabled">
            <img src="/img/barq-logo.svg" alt="" className="h-5 w-5 rounded-[5px]" />
            <span className="text-[13px] font-bold text-ivory">تطبيق برق ← محفظة ميزة ← فودافون كاش</span>
          </EnableRow>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="رقم فودافون كاش اللي هيستقبل (فاضي = رقم فودافون كاش المصري)" dir="ltr" placeholder="01xxxxxxxxx" {...register('saudi.barq.phone')} />
            <Field label="اسم المستلم (فاضي = اسم صاحب فودافون كاش)" {...register('saudi.barq.name')} />
            <Field label="ملاحظة للعميل (اختياري)" placeholder="بعد التحويل صوّر الإيصال وارفعه هنا..." {...register('saudi.barq.note')} />
          </div>
          <Note>
            العميل بيشوف لوجو برق والخطوات بالترتيب: تحويل دولي ← تحويل إلى مستفيد ← مصر ← محفظة الجوال ← ميزة، وبعدها الرقم والاسم والمبلغ بالريال.
            التبويبات اللي بعده هي نفس بيانات حسابك البنكي و KAST و USDT. أسعار الريال بتتغيّر من "الباقات والأسعار".
          </Note>
        </>
      );
    case 'whatsapp':
      return (
        <>
          <Field label="رقم الواتساب (بكود الدولة)" dir="ltr" placeholder="201xxxxxxxxx" {...register('whatsapp')} />
          <Note icon={MessageCircle}>سيبه فاضي لو مش عايز تعرض رقم — خانة الدعم جوه الموقع بتفضل شغالة عادي.</Note>
        </>
      );
    default:
      return null;
  }
}

export default function SettingsPage() {
  const { data, isLoading } = useGetPaymentSettingsQuery();
  const [save, { isLoading: saving, isSuccess, error: saveError }] = useSavePaymentSettingsMutation();
  const { register, handleSubmit, reset, formState, control } = useForm({ defaultValues: {} });
  const values = useWatch({ control }) || {};
  const acc = useAccordion();

  useEffect(() => {
    if (data) reset(toForm(data));
  }, [data, reset]);

  if (isLoading) return <Spinner />;

  const onSave = handleSubmit((v) => save(v));
  const dirty = formState.isDirty;
  const saved = isSuccess && !dirty;
  const ov = payOverview(values);

  return (
    <>
      <form onSubmit={onSave} className="space-y-5" data-pay-settings>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-[21px] font-bold text-ivory">بيانات الدفع</h1>
            <p className="mt-0.5 text-[12.5px] text-ivory/45">
              دي البيانات اللي العميل بيشوفها بالظبط لما يطلب باقة — اضغط على أي طريقة عشان تشوفها وتعدّلها.
              {data?.updatedAt && ` آخر تعديل: ${fmtDate(data.updatedAt, true)}`}
            </p>
          </div>
          <Btn tone="gold" icon={saved ? Check : Save} loading={saving} onClick={onSave}>
            {saved ? 'اتحفظ' : 'احفظ التعديلات'}
          </Btn>
        </div>

        {/* الخلاصة: كام طريقة شغّالة + افتح/اقفل الكل */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-lite bg-panel px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]" data-pay-overview>
            <span className="text-ivory/75">
              <b className="text-ok">{ov.on}</b> من {ov.total} طرق بتظهر للعملاء
            </span>
            {ov.warn > 0 && (
              <span className="text-brass-soft">⚠ {ov.warn} مفعّلة بس ناقصها بيانات</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => (acc.openCount ? acc.closeAll() : acc.openMany(ALL_IDS))}
            className="inline-flex items-center gap-1.5 rounded-full border border-line-lite px-3 py-1.5 text-[12px] font-bold text-ivory/70 hover:border-ivory/35 hover:text-ivory"
            data-pay-toggle-all
          >
            {acc.openCount ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
            {acc.openCount ? 'اقفل الكل' : 'افتح الكل'}
          </button>
        </div>

        {/* السيرفر بيرفض عنوان محفظة غلط — الرسالة بتظهر هنا */}
        {saveError && (
          <div className="rounded-xl bg-error/15 px-4 py-3 text-[12.5px] text-error" role="alert">
            {saveError?.data?.error || 'الحفظ فشل، جرّب تاني.'}
          </div>
        )}

        {PAY_GROUPS.map((g) => (
          <div key={g.id} className="space-y-2.5">
            <h2 className="px-1 text-[12px] font-bold tracking-wide text-ivory/40">{g.title}</h2>
            {g.methods.map((id) => {
              const m = PAY_METHODS[id];
              return (
                <CollapsibleCard
                  key={id}
                  testId={id}
                  icon={ICONS[id]}
                  title={m.title}
                  audience={m.audience}
                  status={m.status(values)}
                  summary={m.summary(values) ? <span dir="auto">{m.summary(values)}</span> : <span className="text-ivory/35">مفيش بيانات لسه</span>}
                  open={acc.isOpen(id)}
                  onToggle={() => acc.toggle(id)}
                >
                  <MethodFields id={id} register={register} data={data} />
                </CollapsibleCard>
              );
            })}
          </div>
        ))}

        {/* عنده تعديلات مش محفوظة: شريط تحت ثابت — مايضيّعش تعديله */}
        {dirty && (
          <div className="sticky bottom-3 z-20 flex items-center justify-between gap-3 rounded-2xl border border-brass/40 bg-night/95 px-4 py-3 shadow-2xl backdrop-blur" data-pay-unsaved>
            <span className="text-[12.5px] font-bold text-brass-soft">عندك تعديلات لسه ماتحفظتش</span>
            <div className="flex items-center gap-2">
              <Btn size="sm" onClick={() => reset(toForm(data || {}))}>رجّع زي ما كان</Btn>
              <Btn tone="gold" size="sm" icon={Save} loading={saving} onClick={onSave}>احفظ</Btn>
            </div>
          </div>
        )}
      </form>
      {/* الدخول بجوجل — فورم لوحده (مش جوه فورم بيانات الدفع) */}
      <div className="mt-5"><GoogleLoginPanel /></div>
    </>
  );
}
