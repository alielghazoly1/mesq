// "منين وداخل بإيه وإمتى" في صفحة العميل (طلب المالك 2026-12-04).
// البيانات من السيرفر (utils/clientProfile.js): المكان من الـ IP (DB-IP)، الجهاز من node-device-detector.
import { MapPin, Smartphone, Tablet, Monitor, Clock, Info } from 'lucide-react';
import { Panel, fmtDate, fmtNum, fmtLastSeen } from '../../../components/admin/ui.jsx';
import { countryName } from '../format.js';

const TYPE_ICON = { mobile: Smartphone, tablet: Tablet, desktop: Monitor, tv: Monitor };
const TYPE_LABEL = { mobile: 'موبايل', tablet: 'تابلت', desktop: 'كمبيوتر', tv: 'شاشة' };

/** "Samsung Galaxy A54 5G" / "iPhone" / "كمبيوتر Windows" */
export function deviceTitle(d) {
  if (!d) return '';
  if (d.model) return d.brand && !d.model.startsWith(d.brand) && d.brand !== 'Apple' ? `${d.brand} ${d.model}` : d.model;
  if (d.brand) return d.brand;
  return `${TYPE_LABEL[d.type] || 'جهاز'}${d.os ? ` ${d.os}` : ''}`;
}
function deviceSub(d) {
  return [d.os && `${d.os}${d.osVersion ? ` ${d.osVersion}` : ''}`, d.browser].filter(Boolean).join(' · ');
}
function placeText(g) {
  if (!g) return '';
  const c = countryName(g.country);
  return g.regionAr ? `${c} — ${g.regionAr}` : c;
}

function Line({ icon: Icon, label, title, sub, empty, data }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line-lite bg-night/30 px-3.5 py-3" {...data}>
      <Icon size={16} className="mt-0.5 shrink-0 text-brass-soft" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-ivory/45">{label}</div>
        {title ? (
          <>
            <div className="text-[13.5px] font-bold text-ivory">{title}</div>
            {sub && <div className="text-[11.5px] text-ivory/50">{sub}</div>}
          </>
        ) : <div className="text-[12.5px] text-ivory/35">{empty}</div>}
      </div>
    </div>
  );
}

export function ClientWherePanel({ user }) {
  const w = user.where || {};
  const d = user.device || {};
  const legacy = !w.signup && !d.signup;
  return (
    <Panel title="منين وداخل بإيه" subtitle="المكان من الإنترنت بتاعه (الدولة دقيقة — المحافظة تقريبية) · IP geolocation by DB-IP">
      <div className="space-y-2.5" data-client-where>
        <Line
          icon={MapPin} label="دولة الحساب (اللي بتتحسب بيها الأسعار)" title={countryName(user.country)}
          data={{ 'data-account-country': user.country }}
        />
        <Line
          icon={MapPin} label="سجّل من" title={placeText(w.signup)} empty="مش متسجّل — الحساب أقدم من الميزة"
          sub={w.signup && w.signup.country !== user.country ? `⚠️ مختلفة عن دولة الحساب (ممكن VPN أو غيّرها بنفسه)` : ''}
          data={{ 'data-signup-place': w.signup ? `${w.signup.country}|${w.signup.region}` : '' }}
        />
        <Line
          icon={MapPin} label="آخر دخول من" title={placeText(w.last)} empty="لسه مدخلش من ساعة الميزة"
          sub={w.last && w.last.at ? fmtLastSeen(w.last.at, false) : ''}
          data={{ 'data-last-place': w.last ? `${w.last.country}|${w.last.region}` : '' }}
        />
        <Line
          icon={TYPE_ICON[d.signup?.type] || Smartphone} label="سجّل من جهاز" title={deviceTitle(d.signup)}
          sub={d.signup ? deviceSub(d.signup) : ''} empty="مش متسجّل — الحساب أقدم من الميزة"
          data={{ 'data-signup-device': d.signup ? deviceTitle(d.signup) : '' }}
        />
        <Line
          icon={TYPE_ICON[d.last?.type] || Smartphone} label="آخر جهاز" title={deviceTitle(d.last)}
          sub={d.last ? [deviceSub(d.last), d.last.at && fmtLastSeen(d.last.at, false)].filter(Boolean).join(' · ') : ''}
          empty="لسه مدخلش من ساعة الميزة"
          data={{ 'data-last-device': d.last ? deviceTitle(d.last) : '' }}
        />
        {legacy && (
          <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-ivory/40">
            <Info size={12} className="mt-0.5 shrink-0" /> المكان والجهاز بيتسجّلوا من 4 ديسمبر 2026 — أول ما العميل ده يدخل تاني هيظهروا.
          </p>
        )}
      </div>
    </Panel>
  );
}

/** كل الأجهزة اللي دخل منها (آخر 30 يوم) */
export function ClientDevicesPanel({ user }) {
  const list = (user.device && user.device.list) || [];
  return (
    <Panel title={`أجهزته (${fmtNum(list.length)})`} subtitle="كل جهاز دخل منه آخر 30 يوم — الآيفون مبيقولش رقم الموديل لأي موقع">
      {list.length === 0 ? <p className="text-[12.5px] text-ivory/40">مفيش زيارات متسجّلة آخر 30 يوم.</p> : (
        <ul className="space-y-2" data-client-devices>
          {list.map((dv, i) => {
            const Icon = TYPE_ICON[dv.type] || Monitor;
            return (
              <li key={i} className="flex items-center gap-3 rounded-xl border border-line-lite px-3.5 py-2.5">
                <Icon size={16} className="shrink-0 text-ivory/55" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-bold text-ivory">{deviceTitle(dv)}</div>
                  <div className="truncate text-[11.5px] text-ivory/45">
                    {[deviceSub(dv), dv.regionAr || (dv.country && countryName(dv.country))].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div className="shrink-0 text-end text-[11px] text-ivory/45">
                  <div className="font-bold text-ivory/75">{fmtNum(dv.visits)} زيارة</div>
                  <div>{fmtLastSeen(dv.lastAt, false)}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

const fmtHour = (h) => {
  const p = h < 12 ? 'ص' : 'م';
  const x = h % 12 === 0 ? 12 : h % 12;
  return `${x}${p}`;
};

/** بيدخل الساعة كام؟ — عمود لكل ساعة (توقيت القاهرة)، لون واحد، الأطول = أكتر وقت */
export function ClientHoursPanel({ hours, firstVisitAt }) {
  const h = Array.isArray(hours) && hours.length === 24 ? hours : Array(24).fill(0);
  const total = h.reduce((s, n) => s + n, 0);
  const max = Math.max(1, ...h);
  const peak = h.indexOf(Math.max(...h));
  return (
    <Panel
      title="بيدخل الساعة كام؟"
      subtitle={total ? `${fmtNum(total)} زيارة بتوقيت القاهرة${firstVisitAt ? ` من ${fmtDate(firstVisitAt)}` : ''}` : 'لسه مفيش زيارات متسجّلة'}
    >
      {total === 0 ? <p className="text-[12.5px] text-ivory/40">هيظهر هنا أول ما يزور الموقع.</p> : (
        <div data-client-hours>
          <p className="mb-3 flex items-center gap-1.5 text-[12.5px] text-ivory/70">
            <Clock size={13} className="text-brass-soft" /> أكتر وقت: <b className="text-ivory">{fmtHour(peak)} – {fmtHour((peak + 1) % 24)}</b>
          </p>
          <div className="flex h-28 items-end gap-[2px]" dir="ltr" role="img" aria-label="عدد الزيارات في كل ساعة">
            {h.map((n, i) => (
              <div key={i} className="group relative flex h-full flex-1 items-end" title={`${fmtHour(i)}: ${fmtNum(n)} زيارة`}>
                <div
                  className={`w-full rounded-t-[4px] transition-colors ${i === peak ? 'bg-brass-soft' : 'bg-brass/45 group-hover:bg-brass/70'}`}
                  style={{ height: n ? `${Math.max(4, (n / max) * 100)}%` : '1px' }}
                />
                <span className="pointer-events-none absolute -top-6 start-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-night px-1.5 py-0.5 text-[10.5px] text-ivory shadow group-hover:block rtl:translate-x-1/2">
                  {fmtHour(i)} · {fmtNum(n)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-ivory/35" dir="ltr">
            <span>12ص</span><span>6ص</span><span>12م</span><span>6م</span><span>11م</span>
          </div>
        </div>
      )}
    </Panel>
  );
}
