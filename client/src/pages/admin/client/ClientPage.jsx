// صفحة العميل الكاملة /admin/clients/:id (طلب المالك 2026-12-04: "يفتح لي صفحة كاملة للعميل … مش ملف على اليمين").
//
// أي مكان في اللوحة بيعمل dispatch(openUser(id)) (العملاء، الطلبات، الإعلانات، الدعم…) بيوصل هنا
// (ClientRouteSync في AdminApp.jsx) — فكل اللينكات القديمة شغالة من غير ما نلمسها.
// التاب المفتوح في اللينك نفسه (?tab=) — رجوع/تقدّم المتصفح والنسخ بيشتغلوا صح.
import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, Crown, Ban, PauseCircle, Mail, Calendar, Eye, FileText, MessageSquare, Wallet, Monitor, MessageCircle,
  Megaphone, Activity, Copy, LayoutDashboard, Settings2, ShoppingBag, Route as RouteIcon,
} from 'lucide-react';
import { useGetUserQuery } from '../../../store/adminApi.js';
import {
  Panel, StatTile, Badge, Table, Row, Cell, Spinner, Empty, fmtDate, fmtNum, fmtMoney, LiveDot, fmtLastSeen,
} from '../../../components/admin/ui.jsx';
import { useMoneyHidden } from '../../../components/admin/moneyPrivacy.js';
import { PinButton } from '../../../components/admin/Pins.jsx';
import { countryName, waLink } from '../format.js';
import SignupBadge from '../SignupBadge.jsx';
import ClientPasswordPanel from '../ClientPasswordPanel.jsx';
import ClientMessagePanel from '../ClientMessagePanel.jsx';
import ClientJourneysPanel from '../ClientJourneysPanel.jsx';
import { VisitsPanel, UgcPanel, PhoneEdit } from '../ClientPanels.jsx';
import ClientSubscriptionPanel from './ClientSubscriptionPanel.jsx';
import { ClientWherePanel, ClientDevicesPanel, ClientHoursPanel, deviceTitle } from './ClientWhere.jsx';

const TABS = [
  { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
  { id: 'control', label: 'التحكم', icon: Settings2 },
  { id: 'invitations', label: 'الدعوات', icon: FileText },
  { id: 'orders', label: 'الطلبات', icon: ShoppingBag },
  { id: 'visits', label: 'الزيارات', icon: RouteIcon },
];

function Header({ data, userId, onBack }) {
  const u = data.user;
  const lastDev = u.device && u.device.last;
  const lastWhere = u.where && u.where.last;
  return (
    <header className="rounded-2xl border border-line-lite bg-panel p-5" data-client-header>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[12.5px] text-ivory/55 hover:text-ivory" data-client-back>
          <ArrowRight size={15} /> رجوع
        </button>
        <PinButton kind="user" refId={userId} variant="pill" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-serif text-[24px] font-bold text-ivory" data-client-name>{u.name}</h1>
        {u.online ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#38a8ff]/12 px-2.5 py-1 text-[11px] font-bold text-[#8fcbff]">
            <LiveDot size={8} /> متصل دلوقتي
          </span>
        ) : (
          <span className="rounded-full bg-ivory/[0.06] px-2.5 py-1 text-[11px] text-ivory/45">آخر ظهور: {fmtLastSeen(u.lastSeenAt, false)}</span>
        )}
        {u.subscription.packageId && <Badge tone="gold" icon={Crown}>{u.subscription.packageName}</Badge>}
        {u.subscription.status === 'suspended' && <Badge tone="danger" icon={PauseCircle}>الباقة موقوفة</Badge>}
        {u.isBlocked && <Badge tone="danger" icon={Ban}>الحساب محظور</Badge>}
      </div>

      <div className="mt-3 grid gap-x-5 gap-y-2 text-[12.5px] text-ivory/60 sm:grid-cols-2 xl:grid-cols-3">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Mail size={12} /> <span className="truncate" dir="ltr">{u.email}</span>
          <button type="button" title="انسخ الإيميل" className="text-ivory/35 hover:text-ivory" onClick={() => navigator.clipboard?.writeText(u.email)}><Copy size={11} /></button>
        </span>
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {u.phone ? (
            <a href={waLink(u.phone, u.country)} target="_blank" rel="noopener noreferrer" dir="ltr"
              className="inline-flex items-center gap-1.5 font-bold text-emerald-bright hover:underline">
              <MessageCircle size={12} /> {u.phone}
            </a>
          ) : <span className="inline-flex items-center gap-1.5 text-ivory/35"><MessageCircle size={12} /> مفيش رقم</span>}
          <PhoneEdit user={u} />
        </span>
        <SignupBadge signup={u.signup} full />
        <span className="inline-flex items-center gap-1.5" data-header-place>
          📍 {countryName(u.country)}{lastWhere && lastWhere.regionAr ? ` — ${lastWhere.regionAr}` : ''}
        </span>
        {lastDev && <span className="inline-flex items-center gap-1.5" data-header-device><Monitor size={12} /> {deviceTitle(lastDev)}</span>}
        <span className="inline-flex items-center gap-1.5"><Calendar size={12} /> سجّل {fmtDate(u.createdAt, true)}</span>
        {u.campaign && (
          <span className="inline-flex items-center gap-1.5 font-bold text-brass-soft" title="سجّل من لينك إعلان">
            <Megaphone size={12} /> جه من إعلان: <span dir="ltr">{u.campaign}</span>
          </span>
        )}
        {u.subscription.activatedAt && <span className="inline-flex items-center gap-1.5"><Wallet size={12} /> دفع {fmtDate(u.subscription.activatedAt)}</span>}
        <span className="inline-flex items-center gap-1.5"><Monitor size={12} /> {u.activeSessions} جلسة مفتوحة</span>
      </div>
    </header>
  );
}

function Tiles({ data }) {
  const hideMoney = useMoneyHidden();
  const { totals, user } = data;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <StatTile icon={FileText} label="دعوات منشورة" value={fmtNum(totals.invitations)} hint={`${totals.drafts} مسودة`} />
      <StatTile icon={Eye} label="مشاهدات" value={fmtNum(totals.views)} />
      <StatTile icon={MessageSquare} label="ردود حضور" value={fmtNum(totals.rsvps)} hint={`${totals.rsvpYes} موافق`} />
      <StatTile icon={Crown} tone="gold" label="رصيد متبقي" value={fmtNum(user.subscription.invitationsLeft)} />
      <StatTile icon={Activity} label="فتح الموقع" value={`${fmtNum(user.visitCount)} مرة`}
        hint={user.firstVisitAt ? `من ${fmtDate(user.firstVisitAt)}` : 'العدّ لسه بادئ'} />
      {!hideMoney && ['EGP', 'USD', 'SAR', 'EUR'].filter((c) => c === 'EGP' || totals.paid[c] > 0).map((c) => (
        <StatTile key={c} icon={Wallet} tone="ok" label={`دفع (${c})`} value={fmtMoney(totals.paid[c], c)} />
      ))}
    </div>
  );
}

function InvitationsTable({ list }) {
  return (
    <Panel title={`دعواته (${list.length})`}>
      {list.length === 0 ? <Empty>مفيش دعوات.</Empty> : (
        <Table head={['الدعوة', 'الحالة', 'مشاهدات', 'اتعملت', 'آخر تعديل']}>
          {list.map((inv) => (
            <Row key={inv.shortId}>
              <Cell>
                <a href={`/i/${inv.shortId}`} target="_blank" rel="noopener noreferrer" className="text-ivory hover:text-brass-soft">{inv.names || inv.shortId}</a>
                <div className="text-[11px] text-ivory/35">{inv.shortId}</div>
              </Cell>
              <Cell>
                <div className="flex flex-wrap gap-1">
                  {inv.isDraft && <Badge>مسودة</Badge>}
                  {inv.isPremium && <Badge tone="gold">مميزة</Badge>}
                  {!inv.isDraft && !inv.isPremium && <Badge tone="muted">مجانية (قديمة)</Badge>}
                </div>
              </Cell>
              <Cell>{fmtNum(inv.views)}</Cell>
              <Cell className="whitespace-nowrap text-ivory/50">{fmtDate(inv.createdAt)}</Cell>
              <Cell className="whitespace-nowrap text-ivory/50">{fmtDate(inv.updatedAt)}</Cell>
            </Row>
          ))}
        </Table>
      )}
    </Panel>
  );
}

function OrdersTable({ list }) {
  const hideMoney = useMoneyHidden();
  return (
    <Panel title={`طلباته (${list.length})`}>
      {list.length === 0 ? <Empty>مفيش طلبات.</Empty> : (
        <Table head={['الباقة', ...(hideMoney ? [] : ['المبلغ']), 'الحالة', 'التاريخ', 'الإيصال']}>
          {list.map((o) => (
            <Row key={o.id}>
              <Cell>{o.packageName}</Cell>
              {!hideMoney && <Cell className="whitespace-nowrap">{fmtMoney(o.price, o.currency)}</Cell>}
              <Cell>
                <Badge tone={o.status === 'activated' ? 'ok' : o.status === 'pending' ? 'warn' : 'muted'}>
                  {o.status === 'activated' ? 'مفعّل' : o.status === 'pending' ? 'مستني' : 'ملغي'}
                </Badge>
              </Cell>
              <Cell className="whitespace-nowrap text-ivory/50">{fmtDate(o.createdAt)}</Cell>
              <Cell>
                {o.paymentProofUrl ? (
                  <a href={o.paymentProofUrl} target="_blank" rel="noopener noreferrer" className="text-brass-soft hover:underline">شوف</a>
                ) : o.paymentSenderPhone
                  ? <span className="whitespace-nowrap font-bold text-emerald-bright">📱 <span dir="ltr" className="select-all font-mono">{o.paymentSenderPhone}</span></span>
                  : <span className="text-ivory/30">—</span>}
              </Cell>
            </Row>
          ))}
        </Table>
      )}
    </Panel>
  );
}

export default function ClientPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = useMemo(() => (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'overview'), [params]);
  const { data, isLoading, isError } = useGetUserQuery(id, { skip: !/^[a-f0-9]{24}$/i.test(id || '') });

  const goBack = () => {
    // جه من صفحة في اللوحة → يرجعلها؛ فتح اللينك مباشرة → قايمة العملاء
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate('/admin/clients');
  };
  const setTab = (t) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });

  if (isLoading) return <Spinner />;
  if (isError || !data) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => navigate('/admin/clients')} className="inline-flex items-center gap-1.5 text-[12.5px] text-ivory/55 hover:text-ivory">
          <ArrowRight size={15} /> العملاء
        </button>
        <Empty>العميل ده مش موجود.</Empty>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-client-page={id}>
      <Header data={data} userId={id} onBack={goBack} />
      <Tiles data={data} />

      <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-line-lite bg-panel p-1.5" role="tablist">
        {TABS.map((t) => {
          const Icon = t.icon;
          const on = tab === t.id;
          const count = t.id === 'invitations' ? data.invitations.length : t.id === 'orders' ? data.orders.length : null;
          return (
            <button
              key={t.id} type="button" role="tab" aria-selected={on} onClick={() => setTab(t.id)} data-client-tab={t.id}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition ${
                on ? 'bg-brass/20 text-brass-soft' : 'text-ivory/55 hover:bg-ivory/5 hover:text-ivory'}`}
            >
              <Icon size={14} /> {t.label}{count !== null ? ` (${count})` : ''}
            </button>
          );
        })}
      </nav>

      {tab === 'overview' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-5">
            <ClientHoursPanel hours={data.user.visitHours} firstVisitAt={data.user.firstVisitAt} />
            <ClientJourneysPanel userId={id} />
          </div>
          <div className="space-y-5">
            <ClientWherePanel user={data.user} />
            <ClientDevicesPanel user={data.user} />
          </div>
        </div>
      )}

      {tab === 'control' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="min-w-0 space-y-5">
            <ClientSubscriptionPanel userId={id} user={data.user} totals={data.totals} />
            <UgcPanel userId={id} ugc={data.user.ugc} />
          </div>
          <div className="space-y-5">
            <ClientMessagePanel userId={id} userName={data.user.name} />
            <ClientPasswordPanel key={id} userId={id} userName={data.user.name} />
          </div>
        </div>
      )}

      {tab === 'invitations' && <InvitationsTable list={data.invitations} />}
      {tab === 'orders' && <OrdersTable list={data.orders} />}
      {tab === 'visits' && (
        <div className="space-y-5">
          <VisitsPanel userId={id} visitCount={data.user.visitCount || 0} firstVisitAt={data.user.firstVisitAt} />
        </div>
      )}
    </div>
  );
}
