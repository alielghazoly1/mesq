// طرق الدفع في صفحة "بيانات الدفع" — لكل طريقة: لمين بتظهر، حالتها، وخلاصة أهم بياناتها.
//
// الحالة بتتحسب من القيم اللي في الفورم دلوقتي (قبل الحفظ كمان)، بنفس شروط السيرفر في إظهارها للعميل
// (utils/paymentInfo / publicPaymentInfo): مقفولة = مش بتظهر خالص؛ مفعّلة وناقصها البيانات الأساسية =
// "ناقصها بيانات" (العميل مش هيعرف يدفع بيها).
const t = (v) => (typeof v === 'string' ? v.trim() : '');
const join = (...xs) => xs.map(t).filter(Boolean).join(' · ');
const shortAddr = (a) => (t(a).length > 16 ? `${t(a).slice(0, 6)}…${t(a).slice(-4)}` : t(a));

const ON = (label = 'بيظهر للعملاء') => ({ tone: 'on', label });
const OFF = { tone: 'off', label: 'مقفول' };
const WARN = (label) => ({ tone: 'warn', label });

/** حالة طريقة ليها زرار "فعّل": مقفولة / ناقصها / شغّالة */
const toggled = (m, ok, missing) => (!m || !m.enabled ? OFF : ok ? ON() : WARN(missing));

export const PAY_GROUPS = [
  { id: 'eg', title: 'العملاء في مصر', methods: ['vodafone', 'instapay'] },
  { id: 'intl', title: 'العملاء برّه مصر', methods: ['bank', 'kast', 'usdt', 'taptap'] },
  { id: 'eu', title: 'أوروبا (باليورو)', methods: ['sepa'] },
  { id: 'sa', title: 'السعودية (بالريال)', methods: ['barq'] },
  { id: 'contact', title: 'التواصل', methods: ['whatsapp'] },
];

/** @type {Record<string, { title: string, audience: string, status: (v: any) => {tone:string,label:string}, summary: (v: any) => string }>} */
export const PAY_METHODS = {
  vodafone: {
    title: 'فودافون كاش',
    audience: 'بيظهر لكل العملاء المصريين',
    status: (v) => (t(v.vodafone?.number) ? ON() : WARN('الرقم فاضي')),
    summary: (v) => join(v.vodafone?.number, v.vodafone?.holderName),
  },
  instapay: {
    title: 'إنستاباي',
    audience: 'للمصريين جنب فودافون كاش — العميل بيختار',
    status: (v) => toggled(v.instapay, t(v.instapay?.link) || t(v.instapay?.address), 'ناقصه اللينك أو العنوان'),
    summary: (v) => join(v.instapay?.address || v.instapay?.link, v.instapay?.name),
  },
  bank: {
    title: 'الحساب البنكي',
    audience: 'لأي عميل برّه مصر',
    status: (v) => (t(v.bank?.iban) || t(v.bank?.accountNumber) ? ON() : WARN('ناقصه الـ IBAN أو رقم الحساب')),
    summary: (v) => join(v.bank?.bankName, v.bank?.iban || v.bank?.accountNumber),
  },
  kast: {
    title: 'KAST',
    audience: 'جنب الحساب البنكي للعملاء برّه مصر',
    status: (v) => toggled(v.kast, t(v.kast?.link), 'ناقصه اللينك'),
    summary: (v) => join(v.kast?.holderName, v.kast?.link),
  },
  usdt: {
    title: 'USDT على Solana',
    audience: 'للعملاء برّه مصر بس',
    status: (v) => toggled(v.usdt, t(v.usdt?.address), 'ناقصه عنوان المحفظة'),
    summary: (v) => shortAddr(v.usdt?.address),
  },
  taptap: {
    title: 'Taptap Send',
    audience: 'للعملاء في البلاد اللي التطبيق بيبعت منها لمصر',
    status: (v) => toggled(v.taptap, t(v.taptap?.phone) && t(v.taptap?.recipientName), 'ناقصه الرقم أو اسم المستلم'),
    summary: (v) => join(v.taptap?.phone, v.taptap?.recipientName),
  },
  sepa: {
    title: 'تحويل باليورو — SEPA',
    audience: 'لعملاء أوروبا — أول تبويب عندهم',
    status: (v) => toggled(v.sepa, t(v.sepa?.iban) && t(v.sepa?.beneficiary), 'ناقصه الاسم أو الـ IBAN'),
    summary: (v) => join(v.sepa?.beneficiary, v.sepa?.iban),
  },
  barq: {
    title: 'برق (للسعودية)',
    audience: 'أول طريقة قدام العملاء السعوديين',
    // فاضي = بيستخدم رقم واسم فودافون كاش (زي السيرفر)
    status: (v) => toggled(v.saudi?.barq, t(v.saudi?.barq?.phone) || t(v.vodafone?.number), 'مفيش رقم يستقبل'),
    summary: (v) => join(v.saudi?.barq?.phone || v.vodafone?.number, v.saudi?.barq?.name || v.vodafone?.holderName),
  },
  whatsapp: {
    title: 'واتساب الدعم',
    audience: 'طريقة تواصل سريعة للعميل',
    status: (v) => (t(v.whatsapp) ? ON('ظاهر') : { tone: 'off', label: 'مش ظاهر' }),
    summary: (v) => (t(v.whatsapp) ? `+${t(v.whatsapp).replace(/^\+/, '')}` : ''),
  },
};

/** كام طريقة شغّالة / ناقصها بيانات — للسطر اللي فوق */
export function payOverview(v) {
  const all = Object.values(PAY_METHODS).filter((m) => m !== PAY_METHODS.whatsapp).map((m) => m.status(v || {}).tone);
  return { on: all.filter((x) => x === 'on').length, warn: all.filter((x) => x === 'warn').length, total: all.length };
}
