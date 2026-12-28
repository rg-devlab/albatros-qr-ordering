import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { MenuProduct } from '@albatros/shared';
import { ALLERGEN_LABEL } from '@albatros/shared';
import { Sheet } from '../components/ui/Sheet';
import { Button } from '../components/ui/Button';
import { Textarea } from '../components/ui/Field';
import { useCustomer } from './context';
import { useCart } from './cartStore';
import { ProductImage } from './ProductImage';
import { formatRON } from '../lib/format';
import { cn } from '../components/ui/cn';
import { useToast } from '../components/ui/Toast';

export function ProductSheet({ product, onClose, disabled, onAdded }: { product: MenuProduct | null; onClose: () => void; disabled?: boolean; onAdded?: () => void }) {
  const { scope, productsById } = useCustomer();
  const add = useCart((s) => s.add);
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);

  useEffect(() => {
    if (!product) return;
    setQty(1); setNote(''); setShowNote(false);
    const init: Record<string, string[]> = {};
    for (const g of product.modifierGroups) init[g.id] = g.required && g.maxSelect === 1 && g.options[0] ? [g.options[0].id] : [];
    setSel(init);
  }, [product]);

  const chosenIds = useMemo(() => Object.values(sel).flat(), [sel]);
  const unit = product ? (product.promoPriceBani ?? product.priceBani) + product.modifierGroups.flatMap((g) => g.options).filter((o) => chosenIds.includes(o.id)).reduce((s, o) => s + o.priceBani, 0) : 0;
  const invalid = product?.modifierGroups.find((g) => (g.required && (sel[g.id]?.length ?? 0) < Math.max(1, g.minSelect)) || (sel[g.id]?.length ?? 0) < g.minSelect);

  const toggle = (gid: string, oid: string, max: number) => {
    setSel((s) => {
      const cur = s[gid] ?? [];
      if (cur.includes(oid)) return { ...s, [gid]: cur.filter((x) => x !== oid) };
      if (max === 1) return { ...s, [gid]: [oid] };
      if (cur.length >= max) return s;
      return { ...s, [gid]: [...cur, oid] };
    });
  };

  const submit = () => {
    if (!product || invalid) return;
    add(scope, { productId: product.id, quantity: qty, modifierOptionIds: chosenIds, note: note.trim() || undefined });
    toast.push('success', `${product.name} adăugat în coș`, qty > 1 ? `${qty} bucăți` : undefined);
    onAdded?.();
    onClose();
  };

  const recs = product?.recommendedIds.map((id) => productsById.get(id)).filter((p): p is MenuProduct => !!p && p.available) ?? [];

  return (
    <Sheet open={!!product} onClose={onClose} title={null}
      footer={product && (
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-xl border border-navy-900/15 h-13">
            <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="size-12 grid place-items-center text-navy-900" aria-label="Mai puțin"><Minus size={20} /></button>
            <span className="w-8 text-center font-bold text-lg tabular-nums">{qty}</span>
            <button onClick={() => setQty((q) => Math.min(20, q + 1))} className="size-12 grid place-items-center text-navy-900" aria-label="Mai mult"><Plus size={20} /></button>
          </div>
          <Button size="lg" variant="sea" className="grow justify-between px-5" disabled={!!invalid || disabled} onClick={submit}>
            <span className="whitespace-nowrap">{disabled ? 'Indisponibil' : 'Adaugă'}</span><span className="whitespace-nowrap">{formatRON(unit * qty)}</span>
          </Button>
        </div>
      )}>
      {product && (
        <div className="-mt-10">
          <ProductImage src={product.imageUrl} alt={product.name} className="w-full h-52 rounded-2xl" />
          <div className="mt-4 flex items-start justify-between gap-3">
            <h2 className="text-2xl font-semibold text-navy-900 leading-tight">{product.name}</h2>
            <span className="text-lg font-bold text-navy-900 whitespace-nowrap">{formatRON(product.promoPriceBani ?? product.priceBani)}</span>
          </div>
          <p className="text-navy-900/70 mt-2 leading-relaxed">{product.description}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-sm text-navy-900/60">
            {product.portion && <span>Porție: <b className="text-navy-900/80">{product.portion}</b></span>}
            <span>~{product.prepMinutes} min</span>
          </div>
          {product.allergens.length > 0 && (
            <p className="text-xs text-navy-900/60 mt-2">Alergeni: {product.allergens.map((a) => ALLERGEN_LABEL[a] ?? a).join(', ')}</p>
          )}

          {product.modifierGroups.map((g) => (
            <div key={g.id} className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-navy-900">{g.name}</h3>
                <span className={cn('text-xs font-semibold', g.required ? 'text-coral-600' : 'text-navy-900/50')}>{g.required ? 'Obligatoriu' : g.maxSelect > 1 ? `Maxim ${g.maxSelect}` : 'Opțional'}</span>
              </div>
              <div className="space-y-2">
                {g.options.map((o) => {
                  const on = sel[g.id]?.includes(o.id);
                  return (
                    <button key={o.id} onClick={() => toggle(g.id, o.id, g.maxSelect)} className={cn('w-full flex items-center justify-between rounded-xl border px-4 h-12 text-left', on ? 'border-sea-600 bg-sea-50' : 'border-navy-900/10 bg-white')}>
                      <span className="flex items-center gap-3">
                        <span className={cn('size-5 rounded-full border-2 grid place-items-center', on ? 'border-sea-600 bg-sea-600' : 'border-navy-900/30')}>{on && <span className="size-2 rounded-full bg-white" />}</span>
                        <span className="font-medium text-navy-900">{o.name}</span>
                      </span>
                      <span className="text-sm text-navy-900/60">{o.priceBani === 0 ? '' : (o.priceBani > 0 ? '+' : '−') + formatRON(Math.abs(o.priceBani))}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="mt-5">
            {showNote ? (
              <Textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} placeholder="Ex: fără ceapă, sos separat…" autoFocus />
            ) : (
              <button onClick={() => setShowNote(true)} className="text-sm font-semibold text-sea-700">+ Adaugă o observație</button>
            )}
          </div>

          {recs.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold text-navy-900 mb-2">Merge bine cu</h3>
              <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
                {recs.map((r) => (
                  <button key={r.id} onClick={() => { add(scope, { productId: r.id, quantity: 1, modifierOptionIds: r.modifierGroups.filter((g) => g.required).map((g) => g.options[0]?.id ?? '').filter(Boolean) }); toast.push('success', `${r.name} adăugat în coș`); }}
                    className="shrink-0 w-40 bg-sand-100 rounded-xl p-2 flex items-center gap-2 text-left">
                    <ProductImage src={r.imageUrl} alt={r.name} className="size-12 rounded-lg shrink-0" />
                    <div className="min-w-0"><p className="text-sm font-semibold text-navy-900 truncate">{r.name}</p><p className="text-xs text-navy-900/60">{formatRON(r.promoPriceBani ?? r.priceBani)} · +</p></div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
