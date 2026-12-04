// خانة الدولة في التسجيل (طلب المالك 2026-12-04: "ما يقولوش يختار الدولة").
//
// الدولة بتتعرف لوحدها (hooks/useVisitorGeo.js — من الـ IP)، فمكان قايمة الدول بقى سطر صغير:
//   "ده مكانك: 🇪🇬 مصر — القليوبية      [مش صح؟ غيّر]"  (طلب المالك: من غير أي كلام عن الأسعار)
// "غيّر" (أو لو مفيش دولة معروفة خالص، أو فيه غلط عليها) بيفتح نفس قايمة الدول القديمة (CountrySelect).
// الكومبوننت عرض بس — القيمة نفسها في react-hook-form (Controller) زي أي خانة.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';
import useVisitorGeo from '../../hooks/useVisitorGeo.js';
import { AnimatePresence, motion } from 'motion/react';
import CountrySelect from './CountrySelect.jsx';
import { COUNTRY_OPTIONS } from '../../data/countries.js';

function labelOf(code, lang) {
  const c = COUNTRY_OPTIONS.find((o) => o.value === code);
  return c ? String(c[lang] || '').trim() : '';
}

export default function CountryField({ value, onChange, error }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const [editing, setEditing] = useState(false);
  const label = labelOf(value, lang);
  // المحافظة بتتكتب جنب الدولة بس لو الدولة المختارة هي نفس اللي الـ IP قالها
  const geo = useVisitorGeo();
  const region = geo.ipCountry && geo.ipCountry === value ? (lang === 'ar' ? geo.regionAr : geo.region) : '';
  // مفيش دولة معروفة، أو فيه غلط → القايمة مفتوحة على طول
  useEffect(() => { if (error) setEditing(true); }, [error]);
  const showSelect = editing || !value || !label;

  return (
    <div data-field="country" data-country-mode={showSelect ? 'select' : 'auto'}>
      <AnimatePresence initial={false} mode="wait">
        {showSelect ? (
          <motion.div key="select" initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            <label className="mb-1 block text-[13px] font-bold text-ink/80">{t('auth.country')}</label>
            <CountrySelect value={value} onChange={onChange} invalid={!!error} />
          </motion.div>
        ) : (
          <motion.div
            key="auto"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            className="flex items-center gap-2.5 rounded-2xl border border-line/80 bg-ivory/60 px-3.5 py-2.5"
            data-country-auto={value}
          >
            <MapPin size={15} className="shrink-0 text-emerald" />
            <span className="min-w-0 flex-1 text-[13px] leading-snug text-ink">
              <span className="block text-[11.5px] text-ink-dim">{t('auth.countryAutoHint')}</span>
              <span className="font-extrabold" data-country-place>{label}{region ? ` — ${region}` : ''}</span>
            </span>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold text-ink-dim underline underline-offset-4 hover:text-ink"
              data-country-change
            >
              {t('auth.countryChange')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {error && <p className="pt-1.5 text-[12.5px] text-error" role="alert">{error}</p>}
    </div>
  );
}
