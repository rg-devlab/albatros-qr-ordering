import { useMemo, useState } from 'react';
import { Bell, CheckCheck, Inbox, Receipt, HandHelping } from 'lucide-react';
import type { AuthUser, OrderView, ServiceRequestView } from '@albatros/shared';
import { SERVICE_REQUEST_LABEL } from '@albatros/shared';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/Misc';
import { post, ApiError } from '../lib/api';
import { useToast } from '../components/ui/Toast';
import { elapsed, formatRON } from '../lib/format';
import { cn } from '../components/ui/cn';
import { ItemLine, OrderCard, OrderHeader } from './OrderCard';
import type { Station } from './useStaffData';

const ACTIVE = ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'];

/* ---------------- Board (waiter / manager) ---------------- */
export function BoardView({ orders, now, onOpen, flash }: { orders: OrderView[]; now: number; onOpen: (o: OrderView) => void; flash: string | null }) {
  const cols = useMemo(() => {
    const by = (f: (o: OrderView) => boolean) => orders.filter(f).sort((a, b) => b.priority - a.priority || a.placedAt.localeCompare(b.placedAt));
    return [
      { key: 'new', title: 'Noi', hint: 'de confirmat / așteaptă plata', items: by((o) => o.status === 'PLACED'), tone: 'bg-sun-500' },
      { key: 'prep', title: 'În preparare', hint: 'bar & bucătărie', items: by((o) => o.status === 'CONFIRMED' || o.status === 'PREPARING'), tone: 'bg-navy-900' },
      { key: 'ready', title: 'Gata de livrare', hint: 'de dus la client', items: by((o) => o.status === 'READY' || o.status === 'DELIVERING'), tone: 'bg-sea-600' },
      { key: 'done', title: 'Finalizate recent', hint: 'ultimele 2 ore', items: by((o) => o.status === 'DELIVERED' || o.status === 'CANCELLED').reverse(), tone: 'bg-navy-900/30' },
    ];
  }, [orders]);
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
      {cols.map((c) => (
        <section key={c.key} className="bg-sand-100/70 rounded-2xl p-3 min-h-[200px]">
          <header className="flex items-center justify-between px-1 mb-3">
            <div className="flex items-center gap-2"><span className={cn('size-2.5 rounded-full', c.tone)} /><h2 className="font-semibold text-navy-900">{c.title}</h2><span className="text-xs text-navy-900/50">{c.hint}</span></div>
            <span className="text-sm font-bold text-navy-900/60 tabular-nums">{c.items.length}</span>
          </header>
          <div className="space-y-3">
            {c.items.length === 0 && <p className="text-sm text-navy-900/40 text-center py-6">Nimic aici</p>}
            {c.items.map((o) => <OrderCard key={o.id} o={o} now={now} onOpen={() => onOpen(o)} highlight={flash === o.id} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---------------- Station (bar / kitchen) ---------------- */
export function StationView({ orders, stations, kinds, now, onOpen }: { orders: OrderView[]; stations: Station[]; kinds: string[]; now: number; onOpen: (o: OrderView) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const myStations = stations.filter((s) => kinds.includes(s.kind));
  const myIds = new Set(myStations.map((s) => s.id));
  const cards = useMemo(() => {
    const out: { o: OrderView; task: OrderView['tasks'][number] }[] = [];
    for (const o of orders) {
      if (!['CONFIRMED', 'PREPARING', 'READY'].includes(o.status)) continue;
      for (const t of o.tasks) {
        if (!myIds.has(t.stationId) || t.status === 'CANCELLED') continue;
        if (t.status === 'READY' && t.readyAt && now - new Date(t.readyAt).getTime() > 10 * 60_000) continue;
        out.push({ o, task: t });
      }
    }
    return out.sort((a, b) => (a.task.status === 'READY' ? 1 : 0) - (b.task.status === 'READY' ? 1 : 0) || b.o.priority - a.o.priority || a.o.placedAt.localeCompare(b.o.placedAt));
  }, [orders, myIds, now]);

  const act = async (id: string, path: string) => {
    setBusy(id);
    try { await post(path); } catch (e) { toast.push('error', 'Acțiunea nu a reușit', e instanceof ApiError ? e.message : undefined); } finally { setBusy(null); }
  };

  if (cards.length === 0) return <EmptyState icon={<Inbox />} title="Nicio sarcină în așteptare" body={`Comenzile pentru ${myStations.map((s) => s.name).join(', ') || 'stația ta'} apar aici în timp real.`} />;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 items-start">
      {cards.map(({ o, task }) => {
        const items = o.items.filter((i) => task.itemIds.includes(i.id));
        const ready = task.status === 'READY';
        return (
          <div key={task.id} className={cn('bg-white rounded-2xl shadow-card border-2 p-4', ready ? 'border-emerald-200 opacity-70' : task.status === 'IN_PROGRESS' ? 'border-sand-500' : 'border-navy-900')}>
            <button className="w-full text-left" onClick={() => onOpen(o)}><OrderHeader o={o} now={now} /></button>
            <div className="mt-1 flex items-center gap-2 text-xs font-bold">
              <span className={cn('rounded-md px-1.5 py-0.5', ready ? 'bg-emerald-100 text-emerald-800' : task.status === 'IN_PROGRESS' ? 'bg-sand-200 text-sand-900' : 'bg-navy-900 text-white')}>{task.stationName} · {ready ? 'GATA' : task.status === 'IN_PROGRESS' ? 'ÎN LUCRU' : 'NOUĂ'}</span>
              {o.tasks.length > 1 && <span className="text-navy-900/50">+ {o.tasks.filter((t) => t.id !== task.id).map((t) => t.stationName).join(', ')}</span>}
            </div>
            <ul className="mt-3 space-y-2.5 text-[15px]">
              {items.map((it) => <ItemLine key={it.id} it={it} compact onReady={!ready && task.status === 'IN_PROGRESS' ? () => act(it.id, `/api/staff/items/${it.id}/ready`) : undefined} />)}
            </ul>
            {o.note && <p className="mt-3 text-sm text-coral-600 font-semibold">„{o.note}”</p>}
            <div className="mt-4 flex gap-2">
              {task.status === 'PENDING' && <Button size="lg" className="w-full" loading={busy === task.id} onClick={() => act(task.id, `/api/staff/tasks/${task.id}/start`)}>Începe prepararea</Button>}
              {task.status === 'IN_PROGRESS' && <Button size="lg" variant="sea" className="w-full" loading={busy === task.id} onClick={() => act(task.id, `/api/staff/tasks/${task.id}/ready`)} iconLeft={<CheckCheck size={20} />}>Totul gata</Button>}
              {ready && <p className="w-full text-center text-sm font-semibold text-emerald-700 py-2">Gata · {elapsed(task.readyAt!, now)}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Delivery (runner) ---------------- */
export function DeliveryView({ orders, now, onOpen, user }: { orders: OrderView[]; now: number; onOpen: (o: OrderView) => void; user: AuthUser }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const list = orders.filter((o) => o.status === 'READY' || o.status === 'DELIVERING').sort((a, b) => (a.status === 'DELIVERING' ? -1 : 1) - (b.status === 'DELIVERING' ? -1 : 1) || a.readyAt!.localeCompare(b.readyAt!));
  const act = async (id: string, path: string, body?: unknown) => {
    setBusy(id);
    try { await post(path, body); } catch (e) { toast.push('error', 'Acțiunea nu a reușit', e instanceof ApiError ? e.message : undefined); } finally { setBusy(null); }
  };
  if (list.length === 0) return <EmptyState icon={<Inbox />} title="Nicio comandă de livrat" body="Comenzile marcate „gata” de bar și bucătărie apar aici." />;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
      {list.map((o) => {
        const mine = o.assignedRunner?.id === user.id;
        const unpaid = !['PAID', 'PARTIALLY_REFUNDED'].includes(o.paymentStatus) && !(o.paymentStatus === 'PENDING');
        return (
          <div key={o.id} className={cn('bg-white rounded-2xl shadow-card border-2 p-4', o.status === 'DELIVERING' ? (mine ? 'border-sea-600' : 'border-navy-900/10') : 'border-emerald-300')}>
            <button className="w-full text-left" onClick={() => onOpen(o)}><OrderHeader o={o} now={now} /></button>
            <ul className="mt-3 space-y-1.5">{o.items.map((it) => <ItemLine key={it.id} it={it} compact />)}</ul>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className={cn('font-bold', unpaid ? 'text-coral-600' : 'text-emerald-700')}>{unpaid ? `De încasat ${formatRON(o.totalBani)}` : 'Plătită'}</span>
              {o.assignedRunner && <span className="text-navy-900/60">{mine ? 'Livrezi tu' : o.assignedRunner.name}</span>}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {o.status === 'READY' && <Button variant="sea" size="lg" loading={busy === o.id + 'd'} onClick={() => act(o.id + 'd', `/api/staff/orders/${o.id}/deliver`)}>Preia</Button>}
              {o.status === 'DELIVERING' && unpaid && <Button variant="sand" size="lg" loading={busy === o.id + 'c'} onClick={() => act(o.id + 'c', `/api/staff/orders/${o.id}/collect`, { method: o.paymentMethod === 'CARD_ON_DELIVERY' ? 'CARD_ON_DELIVERY' : 'CASH_ON_DELIVERY' })}>Încasează</Button>}
              <Button size="lg" className={o.status === 'DELIVERING' && !unpaid ? 'col-span-2' : ''} loading={busy === o.id + 'l'} onClick={() => act(o.id + 'l', `/api/staff/orders/${o.id}/delivered`)}>Livrată</Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Service requests ---------------- */
export function RequestsPanel({ requests, now, compact }: { requests: ServiceRequestView[]; now: number; compact?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const open = requests.filter((r) => r.status !== 'RESOLVED').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const act = async (id: string, path: string) => {
    setBusy(id);
    try { await post(path); } catch (e) { toast.push('error', 'Acțiunea nu a reușit', e instanceof ApiError ? e.message : undefined); } finally { setBusy(null); }
  };
  const icon = { CALL_WAITER: <Bell size={18} />, REQUEST_BILL: <Receipt size={18} />, HELP: <HandHelping size={18} /> };
  if (open.length === 0) return compact ? null : <EmptyState icon={<Bell />} title="Nicio solicitare" body="Când un client apasă „Cheamă ospătarul”, „Cere nota” sau „Solicită ajutor”, apare aici." />;
  return (
    <div className={cn('grid gap-3', compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3')}>
      {open.map((r) => (
        <div key={r.id} className={cn('rounded-2xl border-2 p-3.5 bg-white shadow-card flex items-center gap-3', r.status === 'OPEN' ? 'border-coral-500' : 'border-sand-500')}>
          <span className={cn('size-11 rounded-xl grid place-items-center shrink-0', r.status === 'OPEN' ? 'bg-coral-100 text-coral-600' : 'bg-sand-200 text-sand-900')}>{icon[r.type]}</span>
          <div className="grow min-w-0">
            <p className="font-semibold text-navy-900 leading-tight">{SERVICE_REQUEST_LABEL[r.type]}</p>
            <p className="text-sm text-navy-900/70">{r.location.display} · <span className="tabular-nums">{elapsed(r.createdAt, now)}</span></p>
            {r.note && <p className="text-xs text-navy-900/60 italic">„{r.note}”</p>}
          </div>
          {r.status === 'OPEN' ? (
            <Button size="sm" variant="sea" loading={busy === r.id} onClick={() => act(r.id, `/api/staff/service-requests/${r.id}/ack`)}>Mă ocup</Button>
          ) : (
            <Button size="sm" loading={busy === r.id} onClick={() => act(r.id, `/api/staff/service-requests/${r.id}/resolve`)}>Rezolvat</Button>
          )}
        </div>
      ))}
    </div>
  );
}

export const activeCount = (orders: OrderView[]) => orders.filter((o) => ACTIVE.includes(o.status)).length;
