// useVisitorGeo — الزائر منين؟ (طلب المالك 2026-12-04: "يعرف الدولة بتاعته فين على طول دايركت")
//
// المصدر الأول: السيرفر من الـ IP (/api/geo — utils/geo.js)، دقيق جدًا للدولة.
// لحد ما يرد (أو لو مقدرش): تخمين من جهازه (المنطقة الزمنية/اللغة — lib/guessCountry.js).
// useAutoCountry: بيحط الدولة دي في فورم react-hook-form (خانة الدولة + كود رقم الموبايل)
// طالما العميل ماغيّرهاش بنفسه — عمره ما بيكتب فوق اختياره.
import { useEffect, useMemo } from 'react';
import { useGetGeoQuery } from '../store/api.js';
import { guessCountry } from '../lib/guessCountry.js';
import { COUNTRY_OPTIONS } from '../data/countries.js';
import { phoneCountries } from '../lib/phone.js';

// دولة بنحطها لوحدها لازم تبقى في قايمة الدول بتاعتنا وفي مكتبة أرقام الموبايل — وإلا نعتبرها
// مش معروفة والعميل بيختار بنفسه زي الأول (عشان عمره ما يتعطّل في التسجيل بسبب كود غريب)
let SUPPORTED = null;
function supported(cc) {
  if (!SUPPORTED) {
    const ph = new Set(phoneCountries());
    SUPPORTED = new Set(COUNTRY_OPTIONS.map((o) => o.value).filter((c) => ph.has(c)));
  }
  return SUPPORTED.has(cc);
}

/**
 * @returns {{ country: string, ipCountry: string, region: string, regionAr: string,
 *             source: 'ip'|'device'|'none', settled: boolean }}
 */
export default function useVisitorGeo() {
  const { data, isLoading } = useGetGeoQuery(undefined);
  const device = useMemo(() => { const g = guessCountry() || ''; return supported(g) ? g : ''; }, []);
  const ip = data && supported(data.country) ? data.country : '';
  return {
    country: ip || device,
    ipCountry: ip,
    region: (data && data.region) || '',
    regionAr: (data && data.regionAr) || '',
    source: ip ? 'ip' : device ? 'device' : 'none',
    settled: !isLoading,
  };
}

/**
 * بيملى دولة الفورم من مكان الزائر لما توصل من السيرفر — لو العميل مالمسهاش.
 * @param {{ setValue: Function, getValues: Function, getFieldState: Function }} form من useForm
 */
export function useAutoCountry(form) {
  const geo = useVisitorGeo();
  const { setValue, getValues, getFieldState } = form;
  useEffect(() => {
    const cc = geo.ipCountry;
    if (!cc) return;
    // الدولة: بس لو ماغيّرهاش بنفسه (isDirty = هو اللي اختار)
    if (!getFieldState('country').isDirty && getValues('country') !== cc) setValue('country', cc);
    // كود رقم الموبايل: بس لو لسه ماكتبش رقم ولا اختار كود بإيده
    const p = getValues('phone');
    if (p && !p.input && !p.manual && p.country !== cc) setValue('phone', { ...p, country: cc });
  }, [geo.ipCountry, setValue, getValues, getFieldState]);
  return geo;
}
