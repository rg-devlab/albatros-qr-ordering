import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Plus, QrCode, RefreshCw } from 'lucide-react';
import type { LocationType, PaymentMethod, ZoneKind } from '@albatros/shared';
import { LOCATION_TYPES, LOCATION_TYPE_LABEL, PAYMENT_METHODS, PAYMENT_METHOD_LABEL, ZONE_KIND_LABEL } from '@albatros/shared';
import { api, post, put, ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Field, Input, Select, Toggle } from '../components/ui/Field';
import { Sheet } from '../components/ui/Sheet';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/ui/Toast';
import { cn } from '../components/ui/cn';
import { Section } from './shell';

interface Zone { id: string; name: string; kind: ZoneKind; orderingEnabled: boolean; paymentMethods: PaymentMethod[]; cashRequiresConfirmation: boolean; estimatedPrepMinutes: number }
interface Loc { id: string; zoneId: string; type: LocationType; label: string; token: string; active: boolean; url: string }

export function LocationsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery<{ zones: Zone[]; locations: Loc[] }>({ queryKey: ['admin', 'locations'], queryFn: () => api('/api/admin/locations') });
  const [add, setAdd] = useState<{ zoneId: string; type: LocationType; label: string; count: number } | null>(null);
  const [qr, setQr] = useState<Loc | null>(null);
  const [zoneEdit, setZoneEdit] = useState<Zone | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'locations'] });
  const err = (e: unknown) => toast.push('error', 'Eroare', e instanceof ApiError ? e.message : undefined);
  if (!q.data) return null;
  const { zones, locations } = q.data;

  return (
    <div className="space-y-5">
      {zones.map((z) => {
        const locs = locations.filter((l) => l.zoneId === z.id);
        return (
          <Section key={z.id} title={`${z.name}`} subtitle={`${ZONE_KIND_LABEL[z.kind]} · ${locs.length} locații · pregătire ~${z.estimatedPrepMinutes} min · ${z.paymentMethods.map((m) => PAYMENT_METHOD_LABEL[m]).join(', ')}`}
            action={<div className="flex flex-wrap gap-2 items-center">
              <Toggle checked={z.orderingEnabled} onChange={async (v) => { try { await put(`/api/admin/zones/${z.id}`, { orderingEnabled: v }); refresh(); toast.push('success', v ? `Comenzile sunt acceptate în ${z.name}` : `Comenzile sunt oprite în ${z.name}`); } catch (e) { err(e); } }} label="Acceptă comenzi" />
              <Button variant="secondary" size="sm" onClick={() => setZoneEdit(z)}>Setări zonă</Button>
              <a href={`/api/admin/qr-labels.pdf?zoneId=${z.id}`} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-sm font-semibold bg-navy-900 text-white hover:bg-navy-800"><FileText size={16} /> Etichete PDF</a>
              <Button size="sm" variant="sea" onClick={() => setAdd({ zoneId: z.id, type: z.kind === 'BEACH' ? 'SUNBED' : z.kind === 'TERRACE' ? 'TERRACE_TABLE' : z.kind === 'VIP' ? 'VIP' : 'TABLE', label: String(locs.length + 1), count: 1 })} iconLeft={<Plus size={16} />}>Adaugă</Button>
            </div>}>
            <div className="flex flex-wrap gap-2">
              {locs.map((l) => (
                <button key={l.id} onClick={() => setQr(l)} className={cn('h-11 min-w-[72px] px-3 rounded-xl border text-sm font-bold inline-flex items-center gap-1.5 transition-colors', l.active ? 'bg-white border-navy-900/10 text-navy-900 hover:border-sea-600' : 'bg-navy-900/5 border-transparent text-navy-900/40 line-through')}>
                  <QrCode size={14} className="text-sea-600" />{LOCATION_TYPE_LABEL[l.type]} {l.label}
                </button>
              ))}
            </div>
          </Section>
        );
      })}

      <Sheet open={!!qr} onClose={() => setQr(null)} title={qr ? `${LOCATION_TYPE_LABEL[qr.type]} ${qr.label}` : ''}>
        {qr && (
          <div className="pb-2 text-center">
            <img src={`/api/admin/locations/${qr.id}/qr.png`} alt="QR" className="mx-auto size-56 rounded-xl border border-navy-900/10" />
            <p className="mt-3 text-xs text-navy-900/60 break-all">{qr.url}</p>
            <div className="mt-2 flex justify-center gap-2 flex-wrap"><Badge tone={qr.active ? 'green' : 'gray'}>{qr.active ? 'Activă' : 'Dezactivată'}</Badge><Badge tone="navy">{zones.find((z) => z.id === qr.zoneId)?.name}</Badge></div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href={`/api/admin/locations/${qr.id}/qr.png`} download className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-navy-900 text-white font-semibold text-sm"><Download size={16} /> PNG</a>
              <a href={`/api/admin/qr-labels.pdf?ids=${qr.id}`} className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-white border border-navy-900/10 text-navy-900 font-semibold text-sm"><FileText size={16} /> Etichetă PDF</a>
              <Button variant="secondary" onClick={async () => { try { await put(`/api/admin/locations/${qr.id}`, { active: !qr.active }); refresh(); setQr({ ...qr, active: !qr.active }); } catch (e) { err(e); } }}>{qr.active ? 'Dezactivează' : 'Activează'}</Button>
              <Button variant="outline" onClick={async () => { if (!confirm('Codul QR vechi nu va mai funcționa. Continui?')) return; try { const r = await post<{ location: Loc }>(`/api/admin/locations/${qr.id}/rotate-token`); refresh(); setQr({ ...qr, token: r.location.token, url: qr.url.replace(qr.token, r.location.token) }); toast.push('success', 'Cod QR regenerat'); } catch (e) { err(e); } }} iconLeft={<RefreshCw size={16} />}>Regenerează</Button>
            </div>
            <a href={qr.url} target="_blank" rel="noreferrer" className="inline-block mt-3 text-sm font-semibold text-sea-700">Deschide meniul clientului →</a>
          </div>
        )}
      </Sheet>

      <Sheet open={!!add} onClose={() => setAdd(null)} title="Adaugă locații">
        {add && (
          <div className="space-y-3 pb-2">
            <Field label="Zonă"><Select value={add.zoneId} onChange={(e) => setAdd({ ...add, zoneId: e.target.value })}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</Select></Field>
            <Field label="Tip"><Select value={add.type} onChange={(e) => setAdd({ ...add, type: e.target.value as LocationType })}>{LOCATION_TYPES.map((t) => <option key={t} value={t}>{LOCATION_TYPE_LABEL[t]}</option>)}</Select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Etichetă / număr de start"><Input value={add.label} onChange={(e) => setAdd({ ...add, label: e.target.value })} /></Field>
              <Field label="Câte"><Input type="number" min="1" max="100" value={add.count} onChange={(e) => setAdd({ ...add, count: Number(e.target.value) })} /></Field>
            </div>
            <p className="text-xs text-navy-900/60">Fiecare locație primește un token QR unic, criptografic sigur. Dacă eticheta este numerică, se generează consecutiv.</p>
            <Button className="w-full" onClick={async () => { try { await post('/api/admin/locations', add); setAdd(null); refresh(); toast.push('success', 'Locații create'); } catch (e) { err(e); } }}>Creează</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={!!zoneEdit} onClose={() => setZoneEdit(null)} title={zoneEdit ? `Setări · ${zoneEdit.name}` : ''}>
        {zoneEdit && (
          <div className="space-y-4 pb-2">
            <Field label="Timp estimat de pregătire (minute)"><Input type="number" min="1" value={zoneEdit.estimatedPrepMinutes} onChange={(e) => setZoneEdit({ ...zoneEdit, estimatedPrepMinutes: Number(e.target.value) })} /></Field>
            <div>
              <p className="text-sm font-semibold text-navy-900/80 mb-1.5">Metode de plată disponibile</p>
              <div className="space-y-2">{PAYMENT_METHODS.map((m) => <Toggle key={m} checked={zoneEdit.paymentMethods.includes(m)} onChange={(v) => setZoneEdit({ ...zoneEdit, paymentMethods: v ? [...zoneEdit.paymentMethods, m] : zoneEdit.paymentMethods.filter((x) => x !== m) })} label={PAYMENT_METHOD_LABEL[m]} />)}</div>
            </div>
            <Toggle checked={zoneEdit.cashRequiresConfirmation} onChange={(v) => setZoneEdit({ ...zoneEdit, cashRequiresConfirmation: v })} label="Comenzile cu plata la livrare necesită confirmarea personalului" />
            <Button className="w-full" disabled={zoneEdit.paymentMethods.length === 0} onClick={async () => { try { await put(`/api/admin/zones/${zoneEdit.id}`, { estimatedPrepMinutes: zoneEdit.estimatedPrepMinutes, paymentMethods: zoneEdit.paymentMethods, cashRequiresConfirmation: zoneEdit.cashRequiresConfirmation }); setZoneEdit(null); refresh(); toast.push('success', 'Zonă actualizată'); } catch (e) { err(e); } }}>Salvează</Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
