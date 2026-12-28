import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { OctagonX, Plus, Pencil, Play } from 'lucide-react';
import type { StaffRole, TenantSettings } from '@albatros/shared';
import { STAFF_ROLES, STAFF_ROLE_LABEL } from '@albatros/shared';
import { api, post, put, ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Field, Input, Select, Textarea, Toggle } from '../components/ui/Field';
import { Sheet } from '../components/ui/Sheet';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/ui/Toast';
import { fmtDateTime, formatRON, pct } from '../lib/format';
import { Section } from './shell';

interface StaffUser { id: string; name: string; email: string; role: StaffRole; active: boolean; isDemo: boolean; lastLoginAt: string | null }
const DAYS = ['Duminică', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă'];

export function StaffPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery<{ users: StaffUser[] }>({ queryKey: ['admin', 'staff'], queryFn: () => api('/api/admin/staff') });
  const [edit, setEdit] = useState<Partial<StaffUser> & { password?: string } | null>(null);
  const [histUser, setHistUser] = useState<string | null>(null);
  const hist = useQuery<{ activity: { id: string; action: string; actorName: string; entityType: string; createdAt: string; meta: Record<string, unknown> }[] }>({ queryKey: ['admin', 'activity', histUser], queryFn: () => api(`/api/admin/activity?userId=${histUser}&limit=50`), enabled: !!histUser });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'staff'] });
  const save = async () => {
    if (!edit) return;
    try {
      const body = { name: edit.name, email: edit.email, role: edit.role, active: edit.active ?? true, password: edit.password || undefined };
      if (edit.id) await put(`/api/admin/staff/${edit.id}`, body); else await post('/api/admin/staff', body);
      setEdit(null); refresh(); toast.push('success', 'Cont salvat');
    } catch (e) { toast.push('error', 'Eroare la salvare', e instanceof ApiError ? e.message : undefined); }
  };
  return (
    <div className="space-y-5">
      <Section title="Conturi personal" subtitle="Roluri: proprietar, manager, ospătar, barman, bucătărie, livrator. Conturile demo nu pot fi dezactivate." action={<Button onClick={() => setEdit({ name: '', email: '', role: 'WAITER', active: true })} iconLeft={<Plus size={18} />}>Cont nou</Button>}>
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-sm min-w-[640px]">
            <thead><tr className="text-left text-xs uppercase tracking-wider text-navy-900/50"><th className="py-2 font-semibold">Nume</th><th className="font-semibold">Email</th><th className="font-semibold">Rol</th><th className="font-semibold">Stare</th><th className="font-semibold">Ultima autentificare</th><th /></tr></thead>
            <tbody className="divide-y divide-navy-900/5">
              {q.data?.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 font-semibold text-navy-900">{u.name}{u.isDemo && <Badge tone="sun" className="ml-2 !py-0 !text-[10px]">demo</Badge>}</td>
                  <td className="text-navy-900/70">{u.email}</td><td>{STAFF_ROLE_LABEL[u.role]}</td>
                  <td><Badge tone={u.active ? 'green' : 'gray'}>{u.active ? 'Activ' : 'Dezactivat'}</Badge></td>
                  <td className="text-navy-900/60 tabular-nums">{u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : '—'}</td>
                  <td className="text-right whitespace-nowrap"><Button variant="ghost" size="sm" onClick={() => setHistUser(u.id)}>Istoric</Button><Button variant="ghost" size="sm" onClick={() => setEdit({ ...u })} iconLeft={<Pencil size={14} />}>Editează</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editează cont' : 'Cont nou'}>
        {edit && (
          <div className="space-y-3 pb-2">
            <Field label="Nume"><Input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Email"><Input type="email" value={edit.email ?? ''} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label="Rol"><Select value={edit.role} disabled={edit.isDemo} onChange={(e) => setEdit({ ...edit, role: e.target.value as StaffRole })}>{STAFF_ROLES.map((r) => <option key={r} value={r}>{STAFF_ROLE_LABEL[r]}</option>)}</Select></Field>
            <Field label={edit.id ? 'Parolă nouă (opțional)' : 'Parolă'} hint="minim 8 caractere"><Input type="password" value={edit.password ?? ''} onChange={(e) => setEdit({ ...edit, password: e.target.value })} autoComplete="new-password" /></Field>
            <Toggle checked={edit.active ?? true} disabled={edit.isDemo} onChange={(v) => setEdit({ ...edit, active: v })} label="Cont activ" />
            <Button className="w-full" onClick={save} disabled={!edit.name || !edit.email || (!edit.id && (edit.password?.length ?? 0) < 8)}>Salvează</Button>
          </div>
        )}
      </Sheet>
      <Sheet open={!!histUser} onClose={() => setHistUser(null)} title="Istoric activitate">
        <ul className="divide-y divide-navy-900/5 text-sm pb-2">
          {hist.data?.activity.length === 0 && <li className="py-6 text-center text-navy-900/50">Nicio acțiune înregistrată.</li>}
          {hist.data?.activity.map((a) => <li key={a.id} className="py-2 flex justify-between gap-3"><span><b>{a.action}</b> <span className="text-navy-900/60">{a.entityType}</span></span><span className="text-navy-900/60 tabular-nums shrink-0">{fmtDateTime(a.createdAt)}</span></li>)}
        </ul>
      </Sheet>
    </div>
  );
}

export function SettingsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery<{ tenant: { name: string; slug: string; commissionBps: number; commissionFreeUntil: string | null }; settings: TenantSettings; zones: { id: string; name: string }[] }>({ queryKey: ['admin', 'settings'], queryFn: () => api('/api/admin/settings') });
  const [s, setS] = useState<TenantSettings | null>(null);
  const [minOrder, setMinOrder] = useState('0');
  useEffect(() => { if (q.data) { setS(q.data.settings); setMinOrder((q.data.settings.minOrderBani / 100).toFixed(0)); } }, [q.data]);
  const save = async (patchBody: Partial<TenantSettings>, msg: string) => {
    try { await put('/api/admin/settings', patchBody); qc.invalidateQueries({ queryKey: ['admin', 'settings'] }); toast.push('success', msg); } catch (e) { toast.push('error', 'Eroare', e instanceof ApiError ? e.message : undefined); }
  };
  if (!q.data || !s) return null;
  const hours = s.openingHours ?? [];
  return (
    <div className="space-y-5">
      <Section title="Control de urgență" subtitle="Oprește instant preluarea comenzilor noi din toate zonele (ex: bucătăria este depășită). Comenzile existente continuă normal.">
        <div className={`rounded-2xl p-4 flex flex-wrap items-center gap-4 ${s.orderingPaused ? 'bg-coral-100' : 'bg-emerald-50'}`}>
          <div className="grow">
            <p className="font-semibold text-navy-900">{s.orderingPaused ? 'Comenzile sunt SUSPENDATE' : 'Comenzile sunt acceptate'}</p>
            <p className="text-sm text-navy-900/70">{s.orderingPaused ? 'Clienții văd meniul, dar nu pot trimite comenzi.' : 'Totul funcționează normal.'}</p>
          </div>
          {s.orderingPaused
            ? <Button variant="sea" size="lg" onClick={() => save({ orderingPaused: false }, 'Comenzile au fost reluate')} iconLeft={<Play size={18} />}>Reia comenzile</Button>
            : <Button variant="danger" size="lg" onClick={() => save({ orderingPaused: true }, 'Comenzile au fost suspendate')} iconLeft={<OctagonX size={18} />}>Suspendă comenzile</Button>}
        </div>
        <div className="mt-3"><Field label="Mesaj afișat clienților când comenzile sunt suspendate"><Textarea value={s.pausedMessage} onChange={(e) => setS({ ...s, pausedMessage: e.target.value })} onBlur={() => s.pausedMessage !== q.data?.settings.pausedMessage && save({ pausedMessage: s.pausedMessage }, 'Mesaj salvat')} placeholder="Ex: Revenim în 15 minute, mulțumim pentru răbdare!" /></Field></div>
      </Section>

      <div className="grid lg:grid-cols-2 gap-5">
        <Section title="Comenzi" subtitle="Reguli generale pentru comenzile din aplicație">
          <div className="space-y-4">
            <Toggle checked={s.serviceRequestsEnabled} onChange={(v) => { setS({ ...s, serviceRequestsEnabled: v }); save({ serviceRequestsEnabled: v }, v ? 'Solicitările clienților sunt active' : 'Solicitările clienților sunt oprite'); }} label="Clienții pot chema ospătarul / cere nota / solicita ajutor" />
            <div className="flex items-end gap-2"><Field label="Valoare minimă comandă (lei)" hint="0 = fără minim"><Input type="number" min="0" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} className="w-40" /></Field><Button variant="secondary" onClick={() => save({ minOrderBani: Math.round(Number(minOrder) * 100) }, 'Valoare minimă salvată')}>Salvează</Button></div>
            <p className="text-sm text-navy-900/60">Metodele de plată, confirmarea comenzilor cu numerar și timpul estimat se configurează per zonă în <b>Locații & QR</b>. Stațiile de preparare se configurează în <b>Meniu</b>.</p>
          </div>
        </Section>
        <Section title="Program de funcționare" subtitle="Dacă este activ, comenzile sunt acceptate doar în intervalul orar.">
          <Toggle checked={s.enforceOpeningHours} onChange={(v) => { setS({ ...s, enforceOpeningHours: v }); save({ enforceOpeningHours: v }, 'Program actualizat'); }} label="Respectă programul de mai jos" />
          <div className="mt-3 space-y-2">
            {hours.map((h, i) => (
              <div key={h.day} className="grid grid-cols-[90px_1fr_1fr_auto] gap-2 items-center text-sm">
                <span className="font-semibold text-navy-900">{DAYS[h.day]}</span>
                <Input type="time" value={h.open} disabled={h.closed} onChange={(e) => setS({ ...s, openingHours: hours.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)) })} />
                <Input type="time" value={h.close} disabled={h.closed} onChange={(e) => setS({ ...s, openingHours: hours.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)) })} />
                <Toggle checked={!h.closed} onChange={(v) => setS({ ...s, openingHours: hours.map((x, j) => (j === i ? { ...x, closed: !v } : x)) })} />
              </div>
            ))}
          </div>
          <Button className="mt-3" variant="secondary" onClick={() => save({ openingHours: s.openingHours }, 'Program salvat')}>Salvează programul</Button>
        </Section>
      </div>

      <Section title="Contract platformă" subtitle="Informații setate de administratorul platformei (nu pot fi modificate de restaurant).">
        <div className="grid sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl bg-sand-100 p-3"><p className="text-xs uppercase tracking-wider text-navy-900/50 font-bold">Comision</p><p className="text-xl font-bold text-navy-900 mt-1">{pct(q.data.tenant.commissionBps)}</p><p className="text-navy-900/60">din comenzile livrate și plătite prin aplicație</p></div>
          <div className="rounded-xl bg-sand-100 p-3"><p className="text-xs uppercase tracking-wider text-navy-900/50 font-bold">Perioadă fără comision</p><p className="text-xl font-bold text-navy-900 mt-1">{q.data.tenant.commissionFreeUntil ? fmtDateTime(q.data.tenant.commissionFreeUntil) : '—'}</p></div>
          <div className="rounded-xl bg-sand-100 p-3"><p className="text-xs uppercase tracking-wider text-navy-900/50 font-bold">Abonament / setup</p><p className="text-xl font-bold text-navy-900 mt-1">{formatRON(0)}</p><p className="text-navy-900/60">fără costuri fixe</p></div>
        </div>
      </Section>
    </div>
  );
}

export function ActivityPage() {
  const q = useQuery<{ activity: { id: string; action: string; actorName: string; entityType: string; entityId: string | null; createdAt: string; meta: Record<string, unknown> }[] }>({ queryKey: ['admin', 'activity', 'all'], queryFn: () => api('/api/admin/activity?limit=200'), refetchInterval: 30_000 });
  return (
    <Section title="Jurnal de activitate" subtitle="Toate acțiunile personalului și ale clienților (audit trail), cele mai recente primele.">
      <div className="overflow-x-auto -mx-5 px-5">
        <table className="w-full text-sm min-w-[640px]">
          <thead><tr className="text-left text-xs uppercase tracking-wider text-navy-900/50"><th className="py-2 font-semibold">Când</th><th className="font-semibold">Cine</th><th className="font-semibold">Acțiune</th><th className="font-semibold">Entitate</th><th className="font-semibold">Detalii</th></tr></thead>
          <tbody className="divide-y divide-navy-900/5">
            {q.data?.activity.map((a) => (
              <tr key={a.id}><td className="py-2 tabular-nums text-navy-900/70 whitespace-nowrap">{fmtDateTime(a.createdAt)}</td><td className="font-semibold text-navy-900">{a.actorName}</td><td><code className="text-xs bg-navy-900/5 rounded px-1.5 py-0.5">{a.action}</code></td><td className="text-navy-900/70">{a.entityType}</td><td className="text-xs text-navy-900/60 max-w-md truncate">{Object.keys(a.meta ?? {}).length ? JSON.stringify(a.meta) : ''}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
