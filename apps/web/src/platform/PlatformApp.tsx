import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Download, FileSpreadsheet, Pencil, RotateCcw, ShieldCheck, Plus } from 'lucide-react';
import { useLogout, useMe } from '../lib/auth';
import { FullPageSpinner } from '../components/ui/Spinner';
import { StaffLogin } from '../staff/StaffLogin';
import { AdminShell, Section } from '../admin/shell';
import { api, post, put, ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Field';
import { Sheet } from '../components/ui/Sheet';
import { Badge } from '../components/ui/Badge';
import { Stat } from '../components/ui/Misc';
import { useToast } from '../components/ui/Toast';
import { fmtDate, fmtDateTime, formatRON, pct } from '../lib/format';

interface Tenant { id: string; slug: string; name: string; status: 'ACTIVE' | 'SUSPENDED'; commissionBps: number; commissionFreeUntil: string | null; logoText: string; brandColor: string; accentColor: string; tagline: string; isDemo: boolean; createdAt: string; totals: { eligibleOrders: number; gmvBani: number; commissionBani: number; cancelled: number; refundedBani: number } }
interface Settlement { month: string; tenantId: string; eligibleOrders: number; gmvBani: number; commissionBani: number; cancelled: number; refundedBani: number; delivered: number }
interface Overview { tenants: Tenant[]; settlements: Settlement[] }
interface CommissionRow { orderId: string; number: number; placedAt: string; deliveredAt: string | null; status: string; paymentStatus: string; paymentMethod: string; zone: string; location: string; totalBani: number; refundedBani: number; baseAmountBani: number; rateBps: number; commissionBani: number; eligible: boolean; reason: string | null; isSeed: boolean }

const NAV = [{ to: '/platform', end: true, label: 'Restaurante & comisioane', icon: <Building2 size={18} /> }];
const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function PlatformApp() {
  const me = useMe();
  const logout = useLogout();
  if (me.isLoading) return <FullPageSpinner />;
  const u = me.data?.user;
  if (!u) return <StaffLogin title="Administrare platformă" subtitle="Acces rezervat proprietarului platformei. Nu există cont demo pentru această zonă." demoRoles={[]} />;
  if (u.role !== 'PLATFORM_ADMIN') return <div className="min-h-dvh grid place-items-center p-6 text-center"><div><p className="font-semibold text-navy-900">Această zonă este rezervată administratorului platformei.</p><p className="text-sm text-navy-900/60 mt-1">Restaurantele nu au acces aici.</p><Button className="mt-4" variant="secondary" onClick={() => void logout()}>Schimbă contul</Button></div></div>;
  return (
    <Routes>
      <Route index element={<AdminShell title="Platformă" subtitle="Restaurante partenere, comisioane și decontări lunare" user={{ name: u.name, role: 'Administrator platformă' }} tenantName="Albatros SaaS" nav={NAV} backTo={null} ribbon="Super-admin · date demo"><PlatformHome /></AdminShell>} />
    </Routes>
  );
}

function PlatformHome() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery<Overview>({ queryKey: ['platform', 'overview'], queryFn: () => api('/api/platform/overview'), refetchInterval: 30_000 });
  const [edit, setEdit] = useState<Partial<Tenant> & { ownerEmail?: string; ownerName?: string; ownerPassword?: string } | null>(null);
  const [sel, setSel] = useState<{ tenantId: string; month: string } | null>(null);
  const [resetting, setResetting] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ['platform'] });
  const report = useQuery<{ rows: CommissionRow[]; summary: { eligibleOrders: number; gmvBani: number; commissionBani: number; excluded: number; refundedBani: number } }>({ queryKey: ['platform', 'commissions', sel], queryFn: () => api(`/api/platform/tenants/${sel!.tenantId}/commissions?month=${sel!.month}`), enabled: !!sel });
  if (!q.data) return <FullPageSpinner />;
  const { tenants, settlements } = q.data;
  const totals = tenants.reduce((s, t) => ({ gmv: s.gmv + t.totals.gmvBani, com: s.com + t.totals.commissionBani, orders: s.orders + t.totals.eligibleOrders, ref: s.ref + t.totals.refundedBani }), { gmv: 0, com: 0, orders: 0, ref: 0 });
  const months = [...new Set(settlements.map((s) => s.month))].sort().reverse();

  const saveTenant = async () => {
    if (!edit) return;
    try {
      const body = { name: edit.name, slug: edit.slug, status: edit.status, brandColor: edit.brandColor, accentColor: edit.accentColor, logoText: edit.logoText, tagline: edit.tagline ?? '', commissionBps: edit.commissionBps, commissionFreeUntil: edit.commissionFreeUntil ? new Date(edit.commissionFreeUntil).toISOString() : null };
      if (edit.id) await put(`/api/platform/tenants/${edit.id}`, body); else await post('/api/platform/tenants', { ...body, ownerEmail: edit.ownerEmail, ownerName: edit.ownerName, ownerPassword: edit.ownerPassword });
      setEdit(null); refresh(); toast.push('success', 'Restaurant salvat');
    } catch (e) { toast.push('error', 'Eroare la salvare', e instanceof ApiError ? e.message : undefined); }
  };
  const resetDemo = async () => {
    if (!confirm('Resetezi datele demo? Toate comenzile din sesiunea live pentru restaurantul demo vor fi șterse și datele istorice regenerate.')) return;
    setResetting(true);
    try { const r = await post<{ orders: number }>('/api/platform/demo/reset'); toast.push('success', 'Date demo resetate', `${r.orders} comenzi istorice regenerate.`); qc.invalidateQueries(); }
    catch (e) { toast.push('error', 'Resetarea a eșuat', e instanceof ApiError ? e.message : undefined); } finally { setResetting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Volum tranzacționat (GMV)" value={formatRON(totals.gmv)} sub="comenzi eligibile, toate restaurantele" />
        <Stat label="Venit platformă (comisioane)" value={formatRON(totals.com)} sub="de facturat separat către restaurante" tone="sea" />
        <Stat label="Comenzi eligibile" value={totals.orders} sub="livrate și plătite" tone="sand" />
        <Stat label="Rambursări" value={formatRON(totals.ref)} sub="excluse din baza de comision" tone="coral" />
      </div>

      <Section title="Restaurante partenere" subtitle="Comisionul se aplică doar comenzilor livrate și plătite prin aplicație; rata este înghețată pe fiecare comandă la plasare."
        action={<div className="flex gap-2"><Button variant="outline" loading={resetting} onClick={resetDemo} iconLeft={<RotateCcw size={16} />}>Resetează datele demo</Button><Button onClick={() => setEdit({ name: '', slug: '', status: 'ACTIVE', brandColor: '#0B2545', accentColor: '#13A89E', logoText: '', tagline: '', commissionBps: 300, commissionFreeUntil: null })} iconLeft={<Plus size={16} />}>Restaurant nou</Button></div>}>
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-sm min-w-[820px]">
            <thead><tr className="text-left text-xs uppercase tracking-wider text-navy-900/50"><th className="py-2 font-semibold">Restaurant</th><th className="font-semibold">Stare</th><th className="font-semibold">Comision</th><th className="font-semibold">Comenzi eligibile</th><th className="font-semibold">GMV</th><th className="font-semibold">Comision datorat</th><th className="font-semibold">Anulate</th><th /></tr></thead>
            <tbody className="divide-y divide-navy-900/5">
              {tenants.map((t) => (
                <tr key={t.id}>
                  <td className="py-3"><div className="flex items-center gap-3"><span className="size-9 rounded-lg grid place-items-center text-white font-bold" style={{ background: t.brandColor }}>{t.logoText.slice(0, 1)}</span><div><p className="font-semibold text-navy-900">{t.name}{t.isDemo && <Badge tone="sun" className="ml-2 !py-0 !text-[10px]">demo</Badge>}</p><p className="text-xs text-navy-900/50">/{t.slug} · din {fmtDate(t.createdAt)}</p></div></div></td>
                  <td><Badge tone={t.status === 'ACTIVE' ? 'green' : 'coral'}>{t.status === 'ACTIVE' ? 'Activ' : 'Suspendat'}</Badge></td>
                  <td className="font-semibold">{pct(t.commissionBps)}{t.commissionFreeUntil && new Date(t.commissionFreeUntil) > new Date() && <span className="block text-[11px] text-sea-700 font-normal">gratuit până la {fmtDate(t.commissionFreeUntil)}</span>}</td>
                  <td className="tabular-nums">{t.totals.eligibleOrders}</td>
                  <td className="tabular-nums">{formatRON(t.totals.gmvBani)}</td>
                  <td className="tabular-nums font-bold text-sea-700">{formatRON(t.totals.commissionBani)}</td>
                  <td className="tabular-nums text-navy-900/60">{t.totals.cancelled}</td>
                  <td className="text-right whitespace-nowrap"><Button variant="ghost" size="sm" onClick={() => setSel({ tenantId: t.id, month: months[0] ?? thisMonth() })} iconLeft={<FileSpreadsheet size={14} />}>Raport</Button><Button variant="ghost" size="sm" onClick={() => setEdit({ ...t })} iconLeft={<Pencil size={14} />}>Editează</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Decontări lunare" subtitle="Sumele pe care platforma le poate factura fiecărui restaurant. Platforma nu încasează și nu deține banii clienților.">
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-sm min-w-[760px]">
            <thead><tr className="text-left text-xs uppercase tracking-wider text-navy-900/50"><th className="py-2 font-semibold">Luna</th><th className="font-semibold">Restaurant</th><th className="font-semibold">Livrate</th><th className="font-semibold">Eligibile</th><th className="font-semibold">GMV eligibil</th><th className="font-semibold">Rambursări</th><th className="font-semibold">Anulate</th><th className="font-semibold">Comision</th><th /></tr></thead>
            <tbody className="divide-y divide-navy-900/5">
              {settlements.map((s) => { const t = tenants.find((x) => x.id === s.tenantId); return (
                <tr key={s.month + s.tenantId}>
                  <td className="py-2.5 font-semibold text-navy-900">{s.month}</td><td>{t?.name}</td><td className="tabular-nums">{s.delivered}</td><td className="tabular-nums">{s.eligibleOrders}</td>
                  <td className="tabular-nums">{formatRON(s.gmvBani)}</td><td className="tabular-nums text-coral-600">{formatRON(s.refundedBani)}</td><td className="tabular-nums text-navy-900/60">{s.cancelled}</td>
                  <td className="tabular-nums font-bold text-sea-700">{formatRON(s.commissionBani)}</td>
                  <td className="text-right whitespace-nowrap"><Button variant="ghost" size="sm" onClick={() => setSel({ tenantId: s.tenantId, month: s.month })}>Detalii</Button><a className="inline-flex items-center gap-1 h-9 px-3 text-sm font-semibold text-navy-900 hover:bg-navy-900/5 rounded-xl" href={`/api/platform/tenants/${s.tenantId}/commissions.csv?month=${s.month}`}><Download size={14} /> CSV</a></td>
                </tr>
              ); })}
            </tbody>
          </table>
        </div>
      </Section>

      <Sheet open={!!sel} onClose={() => setSel(null)} size="lg" title={sel ? `Raport comisioane · ${tenants.find((t) => t.id === sel.tenantId)?.name} · ${sel.month}` : ''}>
        {sel && (
          <div className="pb-2">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Select value={sel.month} onChange={(e) => setSel({ ...sel, month: e.target.value })} className="w-40">{(months.includes(sel.month) ? months : [sel.month, ...months]).map((m) => <option key={m} value={m}>{m}</option>)}</Select>
              <a className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl bg-navy-900 text-white text-sm font-semibold" href={`/api/platform/tenants/${sel.tenantId}/commissions.csv?month=${sel.month}`}><Download size={16} /> Export CSV</a>
            </div>
            {report.data && (<>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-sm">
                <div className="rounded-xl bg-sand-100 p-3"><p className="text-xs text-navy-900/50 font-bold uppercase">Eligibile</p><p className="font-bold text-lg">{report.data.summary.eligibleOrders}</p></div>
                <div className="rounded-xl bg-sand-100 p-3"><p className="text-xs text-navy-900/50 font-bold uppercase">GMV</p><p className="font-bold text-lg">{formatRON(report.data.summary.gmvBani)}</p></div>
                <div className="rounded-xl bg-sea-50 p-3"><p className="text-xs text-navy-900/50 font-bold uppercase">Comision</p><p className="font-bold text-lg text-sea-700">{formatRON(report.data.summary.commissionBani)}</p></div>
                <div className="rounded-xl bg-sand-100 p-3"><p className="text-xs text-navy-900/50 font-bold uppercase">Excluse</p><p className="font-bold text-lg">{report.data.summary.excluded}</p><p className="text-[11px] text-navy-900/50">anulate / rambursate integral</p></div>
              </div>
              <div className="max-h-[50vh] overflow-auto -mx-5 px-5">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white"><tr className="text-left text-navy-900/50 uppercase"><th className="py-1.5">#</th><th>Data</th><th>Locație</th><th>Stare</th><th>Total</th><th>Ramb.</th><th>Bază</th><th>Rată</th><th>Comision</th></tr></thead>
                  <tbody className="divide-y divide-navy-900/5">
                    {report.data.rows.map((r) => (
                      <tr key={r.orderId} className={!r.eligible ? 'text-navy-900/40' : ''}>
                        <td className="py-1.5 font-semibold">{r.number}</td><td className="tabular-nums">{fmtDateTime(r.placedAt)}</td><td>{r.zone} {r.location}</td>
                        <td>{r.eligible ? <Badge tone="green" className="!py-0 !text-[10px]">eligibilă</Badge> : <Badge tone="gray" className="!py-0 !text-[10px]">{r.reason}</Badge>}</td>
                        <td className="tabular-nums">{formatRON(r.totalBani)}</td><td className="tabular-nums">{r.refundedBani ? formatRON(r.refundedBani) : '—'}</td><td className="tabular-nums">{formatRON(r.baseAmountBani)}</td><td>{pct(r.rateBps)}</td><td className="tabular-nums font-bold">{formatRON(r.commissionBani)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>)}
          </div>
        )}
      </Sheet>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Editează · ${edit.name}` : 'Restaurant nou'}>
        {edit && (
          <div className="space-y-3 pb-2">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nume"><Input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="Slug (URL)"><Input value={edit.slug ?? ''} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
              <Field label="Wordmark"><Input value={edit.logoText ?? ''} onChange={(e) => setEdit({ ...edit, logoText: e.target.value })} /></Field>
              <Field label="Tagline"><Input value={edit.tagline ?? ''} onChange={(e) => setEdit({ ...edit, tagline: e.target.value })} /></Field>
              <Field label="Culoare brand"><Input type="color" value={edit.brandColor ?? '#0B2545'} onChange={(e) => setEdit({ ...edit, brandColor: e.target.value })} className="h-11 p-1" /></Field>
              <Field label="Culoare accent"><Input type="color" value={edit.accentColor ?? '#13A89E'} onChange={(e) => setEdit({ ...edit, accentColor: e.target.value })} className="h-11 p-1" /></Field>
              <Field label="Comision (%)"><Input type="number" step="0.01" min="0" max="50" value={((edit.commissionBps ?? 300) / 100).toString()} onChange={(e) => setEdit({ ...edit, commissionBps: Math.round(Number(e.target.value) * 100) })} /></Field>
              <Field label="Fără comision până la" hint="(opțional)"><Input type="date" value={edit.commissionFreeUntil ? edit.commissionFreeUntil.slice(0, 10) : ''} onChange={(e) => setEdit({ ...edit, commissionFreeUntil: e.target.value || null })} /></Field>
              <Field label="Stare"><Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as Tenant['status'] })}><option value="ACTIVE">Activ</option><option value="SUSPENDED">Suspendat</option></Select></Field>
            </div>
            {!edit.id && (<div className="rounded-xl bg-sand-100 p-3 space-y-2"><p className="text-sm font-semibold flex items-center gap-1.5"><ShieldCheck size={16} className="text-sea-600" /> Cont proprietar</p><Input placeholder="Nume" value={edit.ownerName ?? ''} onChange={(e) => setEdit({ ...edit, ownerName: e.target.value })} /><Input placeholder="Email" type="email" value={edit.ownerEmail ?? ''} onChange={(e) => setEdit({ ...edit, ownerEmail: e.target.value })} /><Input placeholder="Parolă (min. 8)" type="password" value={edit.ownerPassword ?? ''} onChange={(e) => setEdit({ ...edit, ownerPassword: e.target.value })} /></div>)}
            <p className="text-xs text-navy-900/60">Schimbarea comisionului afectează doar comenzile viitoare: fiecare comandă păstrează rata valabilă la plasare.</p>
            <Button className="w-full" onClick={saveTenant}>Salvează</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
