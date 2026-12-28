import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../lib/api';
import { Stat } from '../components/ui/Misc';
import { FullPageSpinner } from '../components/ui/Spinner';
import { formatRON, minutesLabel } from '../lib/format';
import { CHART, Section } from './shell';

interface Overview {
  today: { salesBani: number; liveSalesBani: number; seedSalesBani: number; orders: number; liveOrders: number; completed: number; cancelled: number; active: number; avgOrderBani: number; onlineSalesBani: number; cashSalesBani: number; restaurantSalesBani: number; beachSalesBani: number };
  last30: { avgPrepSeconds: number | null; avgDeliverySeconds: number | null; byHour: { hour: number; salesBani: number; orders: number }[]; byDay: { day: string; salesBani: number; orders: number; seed: boolean }[]; byZone: { zone: string; kind: string; salesBani: number; orders: number }[]; popular: { name: string; qty: number; salesBani: number }[]; byPaymentType: { online: boolean; salesBani: number; orders: number }[] };
}

const money = (v: number) => formatRON(v);
const tooltipStyle = { borderRadius: 12, border: '1px solid #E8EDF4', boxShadow: '0 8px 24px -12px rgb(11 37 69 / .25)', fontSize: 13 };

export function OverviewPage() {
  const q = useQuery<Overview>({ queryKey: ['admin', 'overview'], queryFn: () => api('/api/admin/overview'), refetchInterval: 30_000 });
  if (!q.data) return <FullPageSpinner />;
  const { today: t, last30: l } = q.data;

  const byDay = (() => {
    const m = new Map<string, { day: string; live: number; seed: number; orders: number }>();
    for (const r of l.byDay) { const e = m.get(r.day) ?? { day: r.day, live: 0, seed: 0, orders: 0 }; if (r.seed) e.seed += r.salesBani; else e.live += r.salesBani; e.orders += r.orders; m.set(r.day, e); }
    return [...m.values()].sort((a, b) => a.day.localeCompare(b.day)).map((e) => ({ ...e, label: e.day.slice(8, 10) + '.' + e.day.slice(5, 7) }));
  })();
  const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, label: `${h}`, salesBani: l.byHour.find((x) => x.hour === h)?.salesBani ?? 0 })).filter((x) => x.hour >= 8 && x.hour <= 23);
  const maxPopular = Math.max(1, ...l.popular.map((p) => p.qty));
  const online = l.byPaymentType.find((p) => p.online)?.salesBani ?? 0;
  const cash = l.byPaymentType.find((p) => !p.online)?.salesBani ?? 0;
  const zoneTotal = Math.max(1, l.byZone.reduce((s, z) => s + z.salesBani, 0));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Vânzări azi (aplicație)" value={formatRON(t.salesBani)} sub={<span>{formatRON(t.liveSalesBani)} din sesiunea demo live · {formatRON(t.seedSalesBani)} date istorice</span>} tone="sea" />
        <Stat label="Comenzi azi" value={t.orders} sub={`${t.liveOrders} live · ${t.completed} finalizate · ${t.cancelled} anulate`} />
        <Stat label="Valoare medie comandă" value={formatRON(t.avgOrderBani)} sub="comenzi livrate azi" tone="sand" />
        <Stat label="Comenzi active acum" value={t.active} sub="în așteptare, preparare sau livrare" tone={t.active > 0 ? 'coral' : 'navy'} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Online vs numerar (azi)" value={<span className="text-lg">{formatRON(t.onlineSalesBani)} <span className="text-navy-900/40 font-normal">/</span> {formatRON(t.cashSalesBani)}</span>} sub="plăți online / la fața locului" />
        <Stat label="Restaurant vs plajă (azi)" value={<span className="text-lg">{formatRON(t.restaurantSalesBani)} <span className="text-navy-900/40 font-normal">/</span> {formatRON(t.beachSalesBani)}</span>} sub="restaurant & terasă / plajă" />
        <Stat label="Timp mediu de preparare" value={minutesLabel(l.avgPrepSeconds)} sub="ultimele 30 de zile" tone="sea" />
        <Stat label="Timp mediu de livrare" value={minutesLabel(l.avgDeliverySeconds)} sub="de la „gata” la „livrată”" tone="sea" />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Section title="Vânzări pe zile" subtitle="Ultimele 30 de zile · comenzi livrate" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={byDay} margin={{ left: 0, right: 8, top: 8 }} barCategoryGap={3}>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: CHART.text }} axisLine={false} tickLine={false} interval={4} />
                <YAxis tick={{ fontSize: 11, fill: CHART.text }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${Math.round(v / 100)}`} width={44} />
                <Tooltip cursor={{ fill: 'rgba(11,37,69,0.04)' }} contentStyle={tooltipStyle} formatter={(v: number, name: string) => [money(v), name === 'seed' ? 'Date istorice (demo)' : 'Sesiune live']} labelFormatter={(lbl) => `Ziua ${lbl}`} />
                <Bar dataKey="seed" stackId="a" fill={CHART.seqLight} radius={[0, 0, 0, 0]} name="seed" />
                <Bar dataKey="live" stackId="a" fill={CHART.series3} radius={[4, 4, 0, 0]} name="live" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex gap-4 text-xs text-navy-900/60 mt-2"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: CHART.seqLight }} /> Date istorice demo</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: CHART.series3 }} /> Comenzi din sesiunea live</span><span className="ml-auto">valori în lei</span></div>
        </Section>
        <Section title="Vânzări pe zone" subtitle="Ultimele 30 de zile">
          <ul className="space-y-3 mt-1">
            {l.byZone.map((z) => (
              <li key={z.zone}>
                <div className="flex justify-between text-sm"><span className="font-semibold text-navy-900">{z.zone}</span><span className="tabular-nums text-navy-900/70">{formatRON(z.salesBani)} · {z.orders} com.</span></div>
                <div className="h-2.5 rounded-full bg-navy-900/5 mt-1.5 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.round((z.salesBani / zoneTotal) * 100)}%`, background: z.kind === 'BEACH' ? CHART.series2 : CHART.series1 }} /></div>
              </li>
            ))}
          </ul>
          <div className="mt-5 pt-4 border-t border-navy-900/10">
            <p className="text-xs font-bold uppercase tracking-wider text-navy-900/50 mb-2">Plăți online vs la fața locului</p>
            <div className="flex h-3 rounded-full overflow-hidden bg-navy-900/5"><div style={{ width: `${Math.round((online / Math.max(1, online + cash)) * 100)}%`, background: CHART.series1 }} /><div style={{ width: `${Math.round((cash / Math.max(1, online + cash)) * 100)}%`, background: CHART.series2 }} /></div>
            <div className="flex justify-between text-xs mt-1.5 text-navy-900/70"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: CHART.series1 }} />Online {formatRON(online)}</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: CHART.series2 }} />Numerar/POS {formatRON(cash)}</span></div>
          </div>
        </Section>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Section title="Vânzări pe ore" subtitle="Ultimele 30 de zile, cumulat" className="lg:col-span-2">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={hours} margin={{ left: 0, right: 8, top: 8 }} barCategoryGap={3}>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: CHART.text }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}:00`} />
                <YAxis tick={{ fontSize: 11, fill: CHART.text }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${Math.round(v / 100)}`} width={44} />
                <Tooltip cursor={{ fill: 'rgba(11,37,69,0.04)' }} contentStyle={tooltipStyle} formatter={(v: number) => [money(v), 'Vânzări']} labelFormatter={(lbl) => `Ora ${lbl}:00`} />
                <Bar dataKey="salesBani" radius={[4, 4, 0, 0]}>{hours.map((h) => <Cell key={h.hour} fill={CHART.seq} fillOpacity={0.35 + 0.65 * (h.salesBani / Math.max(1, ...hours.map((x) => x.salesBani)))} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
        <Section title="Produse populare" subtitle="După cantitate, ultimele 30 de zile">
          <ol className="space-y-2.5 mt-1">
            {l.popular.map((p, i) => (
              <li key={p.name}>
                <div className="flex justify-between text-sm"><span className="font-medium text-navy-900 truncate"><span className="text-navy-900/40 tabular-nums mr-1.5">{i + 1}.</span>{p.name}</span><span className="tabular-nums text-navy-900/70 shrink-0 ml-2">{p.qty} buc</span></div>
                <div className="h-1.5 rounded-full bg-navy-900/5 mt-1 overflow-hidden"><div className="h-full rounded-full bg-navy-900" style={{ width: `${Math.round((p.qty / maxPopular) * 100)}%` }} /></div>
              </li>
            ))}
          </ol>
        </Section>
      </div>
      <p className="text-xs text-navy-900/50">Statisticile includ date istorice generate pentru demonstrație (marcate ca atare) și comenzile reale plasate în timpul sesiunii demo.</p>
    </div>
  );
}
