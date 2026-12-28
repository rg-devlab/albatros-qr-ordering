import { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import type { PaymentMethod, ProductTag } from '@albatros/shared';
import { ALLERGEN_LABEL, PRODUCT_TAG_LABEL, PRODUCT_TAGS, STATION_KIND_LABEL } from '@albatros/shared';
import { api, del, patch, post, put, ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Field, Input, Select, Textarea, Toggle } from '../components/ui/Field';
import { Sheet } from '../components/ui/Sheet';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/ui/Toast';
import { formatRON } from '../lib/format';
import { cn } from '../components/ui/cn';
import { Section } from './shell';
import { ProductImage } from '../customer/ProductImage';

interface Zone { id: string; name: string; kind: string; orderingEnabled: boolean; paymentMethods: PaymentMethod[] }
interface Category { id: string; name: string; icon: string | null; sortOrder: number; active: boolean }
interface Station { id: string; name: string; kind: string; active: boolean }
interface ModOpt { id?: string; name: string; priceBani: number; active: boolean }
interface ModGroup { id?: string; name: string; required: boolean; minSelect: number; maxSelect: number; options: ModOpt[] }
interface Product {
  id: string; name: string; description: string; priceBani: number; promoPriceBani: number | null; categoryId: string; stationId: string | null; imageUrl: string | null;
  allergens: string[]; tags: string[]; portion: string | null; prepMinutes: number; active: boolean; sortOrder: number;
  availability: { zoneId: string; available: boolean }[]; modifierGroups: ModGroup[]; recommendedIds: string[];
}
interface MenuData { categories: Category[]; products: Product[]; stations: Station[]; zones: Zone[] }

const emptyProduct = (categoryId: string, stationId: string | null): Product => ({
  id: '', name: '', description: '', priceBani: 0, promoPriceBani: null, categoryId, stationId, imageUrl: null, allergens: [], tags: [], portion: '', prepMinutes: 10, active: true, sortOrder: 0, availability: [], modifierGroups: [], recommendedIds: [],
});

export function MenuAdminPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery<MenuData>({ queryKey: ['admin', 'menu'], queryFn: () => api('/api/admin/menu') });
  const [edit, setEdit] = useState<Product | null>(null);
  const [filter, setFilter] = useState('');
  const [catEdit, setCatEdit] = useState<Partial<Category> | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'menu'] });

  const data = q.data;
  const grouped = useMemo(() => {
    if (!data) return [];
    const f = filter.trim().toLowerCase();
    return data.categories.map((c) => ({ c, products: data.products.filter((p) => p.categoryId === c.id && (!f || p.name.toLowerCase().includes(f))) }));
  }, [data, filter]);

  const toggleActive = async (p: Product, active: boolean) => {
    try { await patch(`/api/admin/products/${p.id}/availability`, { active }); refresh(); toast.push('success', active ? `${p.name} este din nou disponibil` : `${p.name} a fost dezactivat`, 'Meniul clienților s-a actualizat instant.'); }
    catch (e) { toast.push('error', 'Eroare', e instanceof ApiError ? e.message : undefined); }
  };
  const toggleZone = async (p: Product, zoneId: string, available: boolean) => {
    try { await patch(`/api/admin/products/${p.id}/availability`, { zoneId, available }); refresh(); } catch (e) { toast.push('error', 'Eroare', e instanceof ApiError ? e.message : undefined); }
  };
  const zoneAvail = (p: Product, zoneId: string) => p.availability.find((a) => a.zoneId === zoneId)?.available ?? true;

  if (!data) return null;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Input placeholder="Caută produs…" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-xs" />
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={() => setCatEdit({ name: '', sortOrder: data.categories.length })} iconLeft={<Plus size={18} />}>Categorie</Button>
          <Button onClick={() => setEdit(emptyProduct(data.categories[0]?.id ?? '', data.stations.find((s) => s.kind === 'KITCHEN')?.id ?? null))} iconLeft={<Plus size={18} />}>Produs nou</Button>
        </div>
      </div>

      <Section title="Stații de preparare" subtitle="Produsele sunt rutate automat către stația asociată. Stațiile inactive trimit comenzile la Bucătărie.">
        <div className="flex flex-wrap gap-2">
          {data.stations.map((s) => (
            <div key={s.id} className="flex items-center gap-3 rounded-xl border border-navy-900/10 px-3 h-11">
              <span className="font-semibold text-navy-900">{s.name}</span><span className="text-xs text-navy-900/50">{STATION_KIND_LABEL[s.kind as keyof typeof STATION_KIND_LABEL]}</span>
              <Toggle checked={s.active} onChange={async (v) => { try { await put(`/api/admin/stations/${s.id}`, { name: s.name, kind: s.kind, active: v }); refresh(); } catch (e) { toast.push('error', 'Eroare', e instanceof ApiError ? e.message : undefined); } }} />
            </div>
          ))}
        </div>
      </Section>

      {grouped.map(({ c, products }) => (
        <Section key={c.id} title={c.name} subtitle={`${products.length} produse`} action={<Button variant="ghost" size="sm" onClick={() => setCatEdit(c)} iconLeft={<Pencil size={14} />}>Editează categoria</Button>}>
          {products.length === 0 ? <p className="text-sm text-navy-900/50">Niciun produs.</p> : (
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full text-sm min-w-[760px]">
                <thead><tr className="text-left text-xs uppercase tracking-wider text-navy-900/50"><th className="py-2 font-semibold">Produs</th><th className="font-semibold">Preț</th><th className="font-semibold">Stație</th><th className="font-semibold">Activ</th>{data.zones.map((z) => <th key={z.id} className="font-semibold">{z.name}</th>)}<th /></tr></thead>
                <tbody className="divide-y divide-navy-900/5">
                  {products.map((p) => (
                    <tr key={p.id} className={cn(!p.active && 'opacity-60')}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-3">
                          <ProductImage src={p.imageUrl} alt="" className="size-11 rounded-lg shrink-0" />
                          <div className="min-w-0"><p className="font-semibold text-navy-900 truncate">{p.name}</p><div className="flex gap-1 mt-0.5 flex-wrap">{p.tags.map((t) => <Badge key={t} tone="sun" className="!px-1.5 !py-0 !text-[10px]">{PRODUCT_TAG_LABEL[t as ProductTag]}</Badge>)}{p.modifierGroups.length > 0 && <Badge tone="gray" className="!px-1.5 !py-0 !text-[10px]">{p.modifierGroups.length} opțiuni</Badge>}</div></div>
                        </div>
                      </td>
                      <td className="pr-3 tabular-nums font-semibold">{p.promoPriceBani != null ? <span><span className="text-coral-600">{formatRON(p.promoPriceBani)}</span> <s className="text-navy-900/40 font-normal text-xs">{formatRON(p.priceBani)}</s></span> : formatRON(p.priceBani)}</td>
                      <td className="pr-3 text-navy-900/70">{data.stations.find((s) => s.id === p.stationId)?.name ?? '—'}</td>
                      <td className="pr-3"><Toggle checked={p.active} onChange={(v) => toggleActive(p, v)} /></td>
                      {data.zones.map((z) => <td key={z.id} className="pr-3"><Toggle checked={zoneAvail(p, z.id)} onChange={(v) => toggleZone(p, z.id, v)} disabled={!p.active} /></td>)}
                      <td className="text-right"><Button variant="ghost" size="sm" onClick={() => setEdit(p)} iconLeft={<Pencil size={14} />}>Editează</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      ))}

      {edit && <ProductEditor product={edit} data={data} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); refresh(); }} />}
      <Sheet open={!!catEdit} onClose={() => setCatEdit(null)} title={catEdit?.id ? 'Editează categoria' : 'Categorie nouă'}>
        {catEdit && (
          <div className="space-y-3 pb-2">
            <Field label="Nume"><Input value={catEdit.name ?? ''} onChange={(e) => setCatEdit({ ...catEdit, name: e.target.value })} /></Field>
            <Field label="Ordine"><Input type="number" value={catEdit.sortOrder ?? 0} onChange={(e) => setCatEdit({ ...catEdit, sortOrder: Number(e.target.value) })} /></Field>
            <Toggle checked={catEdit.active ?? true} onChange={(v) => setCatEdit({ ...catEdit, active: v })} label="Categorie vizibilă" />
            <div className="flex justify-between pt-2">
              {catEdit.id ? <Button variant="ghost" className="text-coral-600" onClick={async () => { try { await del(`/api/admin/categories/${catEdit.id}`); setCatEdit(null); refresh(); } catch (e) { toast.push('error', 'Nu se poate șterge', e instanceof ApiError ? e.message : undefined); } }} iconLeft={<Trash2 size={16} />}>Șterge</Button> : <span />}
              <Button onClick={async () => {
                try {
                  const body = { name: catEdit.name, icon: catEdit.icon ?? undefined, sortOrder: catEdit.sortOrder ?? 0, active: catEdit.active ?? true };
                  if (catEdit.id) await put(`/api/admin/categories/${catEdit.id}`, body); else await post('/api/admin/categories', body);
                  setCatEdit(null); refresh();
                } catch (e) { toast.push('error', 'Eroare la salvare', e instanceof ApiError ? e.message : undefined); }
              }}>Salvează</Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function ProductEditor({ product, data, onClose, onSaved }: { product: Product; data: MenuData; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [p, setP] = useState<Product>({ ...product, availability: data.zones.map((z) => ({ zoneId: z.id, available: product.availability.find((a) => a.zoneId === z.id)?.available ?? true })) });
  const [price, setPrice] = useState((product.priceBani / 100).toFixed(2));
  const [promo, setPromo] = useState(product.promoPriceBani != null ? (product.promoPriceBani / 100).toFixed(2) : '');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isNew = !p.id;

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        name: p.name, description: p.description, priceBani: Math.round(Number(price) * 100), promoPriceBani: promo ? Math.round(Number(promo) * 100) : null, categoryId: p.categoryId, stationId: p.stationId,
        allergens: p.allergens, tags: p.tags, portion: p.portion || null, prepMinutes: p.prepMinutes, active: p.active, sortOrder: p.sortOrder, zoneAvailability: p.availability, recommendedIds: p.recommendedIds,
        modifierGroups: p.modifierGroups.map((g) => ({ name: g.name, required: g.required, minSelect: g.minSelect, maxSelect: g.maxSelect, options: g.options.map((o) => ({ name: o.name, priceBani: o.priceBani, active: o.active })) })),
      };
      if (isNew) await post('/api/admin/products', body); else await put(`/api/admin/products/${p.id}`, body);
      toast.push('success', 'Produs salvat', 'Meniul clienților s-a actualizat.');
      onSaved();
    } catch (e) { toast.push('error', 'Eroare la salvare', e instanceof ApiError ? e.message : undefined); } finally { setBusy(false); }
  };
  const archive = async () => {
    if (!confirm(`Arhivezi „${p.name}”? Produsul dispare din meniu; comenzile vechi rămân intacte.`)) return;
    try { await del(`/api/admin/products/${p.id}`); toast.push('success', 'Produs arhivat'); onSaved(); } catch (e) { toast.push('error', 'Eroare', e instanceof ApiError ? e.message : undefined); }
  };
  const upload = async (file: File) => {
    const fd = new FormData(); fd.append('file', file);
    try {
      const r = await fetch(`/api/admin/products/${p.id}/image`, { method: 'POST', body: fd, credentials: 'same-origin' });
      const j = await r.json(); if (!r.ok) throw new Error(j.message);
      setP({ ...p, imageUrl: j.imageUrl }); toast.push('success', 'Fotografie încărcată');
    } catch (e) { toast.push('error', 'Încărcare eșuată', (e as Error).message); }
  };
  const setGroup = (i: number, g: ModGroup) => setP({ ...p, modifierGroups: p.modifierGroups.map((x, j) => (j === i ? g : x)) });

  return (
    <Sheet open onClose={onClose} size="lg" title={isNew ? 'Produs nou' : `Editează: ${product.name}`}
      footer={<div className="flex justify-between gap-2">{!isNew ? <Button variant="ghost" className="text-coral-600" onClick={archive} iconLeft={<Trash2 size={16} />}>Arhivează</Button> : <span />}<div className="flex gap-2"><Button variant="ghost" onClick={onClose}>Renunță</Button><Button loading={busy} onClick={save} disabled={!p.name || !(Number(price) > 0)}>Salvează</Button></div></div>}>
      <div className="space-y-4 pb-2">
        <div className="flex gap-4">
          <div className="shrink-0">
            <ProductImage src={p.imageUrl} alt="" className="size-28 rounded-xl" />
            {!isNew && (<><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /><Button variant="secondary" size="sm" className="w-full mt-2" onClick={() => fileRef.current?.click()} iconLeft={<ImagePlus size={14} />}>Fotografie</Button></>)}
          </div>
          <div className="grow space-y-3">
            <Field label="Nume"><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
            <Field label="Descriere"><Textarea value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} className="min-h-[72px]" /></Field>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label="Preț (lei)"><Input type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          <Field label="Preț promo (lei)"><Input type="number" step="0.01" min="0" value={promo} onChange={(e) => setPromo(e.target.value)} placeholder="—" /></Field>
          <Field label="Porție"><Input value={p.portion ?? ''} onChange={(e) => setP({ ...p, portion: e.target.value })} placeholder="ex: 350 g" /></Field>
          <Field label="Preparare (min)"><Input type="number" min="0" value={p.prepMinutes} onChange={(e) => setP({ ...p, prepMinutes: Number(e.target.value) })} /></Field>
          <Field label="Categorie"><Select value={p.categoryId} onChange={(e) => setP({ ...p, categoryId: e.target.value })}>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Stație"><Select value={p.stationId ?? ''} onChange={(e) => setP({ ...p, stationId: e.target.value || null })}><option value="">Implicit (Bucătărie)</option>{data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}{!s.active ? ' (inactivă)' : ''}</option>)}</Select></Field>
          <Field label="Ordine"><Input type="number" value={p.sortOrder} onChange={(e) => setP({ ...p, sortOrder: Number(e.target.value) })} /></Field>
          <div className="pt-7"><Toggle checked={p.active} onChange={(v) => setP({ ...p, active: v })} label="Disponibil" /></div>
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-900/80 mb-1.5">Etichete</p>
          <div className="flex flex-wrap gap-1.5">{PRODUCT_TAGS.map((t) => <button key={t} onClick={() => setP({ ...p, tags: p.tags.includes(t) ? p.tags.filter((x) => x !== t) : [...p.tags, t] })} className={cn('h-8 px-3 rounded-full text-xs font-bold border', p.tags.includes(t) ? 'bg-navy-900 text-white border-navy-900' : 'border-navy-900/15 text-navy-900/70')}>{PRODUCT_TAG_LABEL[t]}</button>)}</div>
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-900/80 mb-1.5">Alergeni</p>
          <div className="flex flex-wrap gap-1.5">{Object.entries(ALLERGEN_LABEL).map(([k, v]) => <button key={k} onClick={() => setP({ ...p, allergens: p.allergens.includes(k) ? p.allergens.filter((x) => x !== k) : [...p.allergens, k] })} className={cn('h-8 px-3 rounded-full text-xs font-bold border', p.allergens.includes(k) ? 'bg-coral-600 text-white border-coral-600' : 'border-navy-900/15 text-navy-900/70')}>{v}</button>)}</div>
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-900/80 mb-1.5">Disponibilitate pe zone</p>
          <div className="flex flex-wrap gap-3">{data.zones.map((z) => <Toggle key={z.id} checked={p.availability.find((a) => a.zoneId === z.id)?.available ?? true} onChange={(v) => setP({ ...p, availability: p.availability.map((a) => (a.zoneId === z.id ? { ...a, available: v } : a)) })} label={z.name} />)}</div>
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-900/80 mb-1.5">Recomandări complementare</p>
          <div className="flex flex-wrap gap-1.5">{data.products.filter((x) => x.id !== p.id).map((x) => <button key={x.id} onClick={() => setP({ ...p, recommendedIds: p.recommendedIds.includes(x.id) ? p.recommendedIds.filter((i) => i !== x.id) : p.recommendedIds.length < 6 ? [...p.recommendedIds, x.id] : p.recommendedIds })} className={cn('h-7 px-2.5 rounded-full text-xs border', p.recommendedIds.includes(x.id) ? 'bg-sea-600 text-white border-sea-600' : 'border-navy-900/10 text-navy-900/60')}>{x.name}</button>)}</div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5"><p className="text-sm font-semibold text-navy-900/80">Opțiuni și extra-uri</p><Button variant="secondary" size="sm" onClick={() => setP({ ...p, modifierGroups: [...p.modifierGroups, { name: '', required: false, minSelect: 0, maxSelect: 1, options: [{ name: '', priceBani: 0, active: true }] }] })} iconLeft={<Plus size={14} />}>Grup</Button></div>
          <div className="space-y-3">
            {p.modifierGroups.map((g, gi) => (
              <div key={gi} className="rounded-xl border border-navy-900/10 p-3 space-y-2">
                <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 items-end">
                  <Field label="Nume grup"><Input value={g.name} onChange={(e) => setGroup(gi, { ...g, name: e.target.value })} placeholder="ex: Mărime" /></Field>
                  <Field label="Min"><Input type="number" min="0" className="w-16" value={g.minSelect} onChange={(e) => setGroup(gi, { ...g, minSelect: Number(e.target.value) })} /></Field>
                  <Field label="Max"><Input type="number" min="1" className="w-16" value={g.maxSelect} onChange={(e) => setGroup(gi, { ...g, maxSelect: Number(e.target.value) })} /></Field>
                  <div className="pb-2"><Toggle checked={g.required} onChange={(v) => setGroup(gi, { ...g, required: v })} label="Oblig." /></div>
                </div>
                {g.options.map((o, oi) => (
                  <div key={oi} className="grid grid-cols-[1fr_120px_auto] gap-2 items-center">
                    <Input value={o.name} onChange={(e) => setGroup(gi, { ...g, options: g.options.map((x, j) => (j === oi ? { ...x, name: e.target.value } : x)) })} placeholder="Opțiune" />
                    <Input type="number" step="0.01" value={(o.priceBani / 100).toFixed(2)} onChange={(e) => setGroup(gi, { ...g, options: g.options.map((x, j) => (j === oi ? { ...x, priceBani: Math.round(Number(e.target.value) * 100) } : x)) })} />
                    <button onClick={() => setGroup(gi, { ...g, options: g.options.filter((_, j) => j !== oi) })} className="size-9 grid place-items-center text-navy-900/40 hover:text-coral-600"><Trash2 size={16} /></button>
                  </div>
                ))}
                <div className="flex justify-between"><Button variant="ghost" size="sm" onClick={() => setGroup(gi, { ...g, options: [...g.options, { name: '', priceBani: 0, active: true }] })} iconLeft={<Plus size={14} />}>Opțiune</Button><Button variant="ghost" size="sm" className="text-coral-600" onClick={() => setP({ ...p, modifierGroups: p.modifierGroups.filter((_, j) => j !== gi) })}>Șterge grupul</Button></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
