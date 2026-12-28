import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type { MenuProduct } from '@albatros/shared';
import { useCustomer, lineTotal, modifierNames } from './context';
import { useCart, EMPTY_LINES } from './cartStore';
import { ProductImage } from './ProductImage';
import { ProductSheet } from './ProductSheet';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/Misc';
import { formatRON } from '../lib/format';

export default function CartPage() {
  const { scope, productsById, menu } = useCustomer();
  const nav = useNavigate();
  const lines = useCart((s) => s.carts[scope] ?? EMPTY_LINES);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const add = useCart((s) => s.add);
  const [open, setOpen] = useState<MenuProduct | null>(null);

  const rows = lines.map((l) => ({ line: l, p: productsById.get(l.productId) })).filter((r): r is { line: typeof r.line; p: MenuProduct } => !!r.p);
  const total = rows.reduce((s, r) => s + lineTotal(r.p, r.line), 0);
  const unavailable = rows.filter((r) => !r.p.available);

  const recs = useMemo(() => {
    const inCart = new Set(lines.map((l) => l.productId));
    const ids = new Set<string>();
    for (const r of rows) for (const id of r.p.recommendedIds) if (!inCart.has(id)) ids.add(id);
    if (ids.size < 3) for (const p of menu.products) if (p.tags.includes('POPULAR') && !inCart.has(p.id)) ids.add(p.id);
    return [...ids].map((id) => productsById.get(id)).filter((p): p is MenuProduct => !!p && p.available).slice(0, 6);
  }, [rows, lines, menu.products, productsById]);

  const closed = !menu.ordering.open;
  const belowMin = total < menu.ordering.minOrderBani;

  return (
    <div className="pb-32 min-h-dvh">
      <header className="sticky top-0 z-30 bg-sand-50/95 backdrop-blur px-4 h-14 flex items-center gap-3 border-b border-navy-900/5">
        <Link to=".." relative="path" className="size-10 grid place-items-center rounded-full hover:bg-navy-900/5" aria-label="Înapoi"><ArrowLeft size={22} /></Link>
        <h1 className="text-xl font-semibold text-navy-900">Coșul tău</h1>
        <span className="ml-auto text-xs font-semibold text-navy-900/50">{menu.location.display}</span>
      </header>

      {rows.length === 0 ? (
        <EmptyState icon={<ShoppingBag />} title="Coșul este gol" body="Alege ceva bun din meniu." action={<Button onClick={() => nav('..', { relative: 'path' })}>Înapoi la meniu</Button>} />
      ) : (
        <div className="px-4 pt-4 space-y-3">
          {rows.map(({ line, p }) => (
            <div key={line.key} className="bg-white rounded-2xl shadow-card border border-navy-900/5 p-3 flex gap-3">
              <ProductImage src={p.imageUrl} alt={p.name} className="size-20 rounded-xl shrink-0" />
              <div className="grow min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-navy-900 leading-snug">{p.name}</h3>
                  <span className="font-bold text-navy-900 whitespace-nowrap">{formatRON(lineTotal(p, line))}</span>
                </div>
                {line.modifierOptionIds.length > 0 && <p className="text-xs text-navy-900/60 mt-0.5">{modifierNames(p, line.modifierOptionIds).join(' · ')}</p>}
                {line.note && <p className="text-xs text-navy-900/60 italic mt-0.5">„{line.note}”</p>}
                {!p.available && <p className="text-xs text-coral-600 font-semibold mt-1">Produs indisponibil momentan</p>}
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center rounded-lg border border-navy-900/15 h-10">
                    <button onClick={() => setQty(scope, line.key, line.quantity - 1)} className="size-10 grid place-items-center" aria-label="Mai puțin"><Minus size={16} /></button>
                    <span className="w-6 text-center font-bold tabular-nums">{line.quantity}</span>
                    <button onClick={() => setQty(scope, line.key, Math.min(50, line.quantity + 1))} className="size-10 grid place-items-center" aria-label="Mai mult"><Plus size={16} /></button>
                  </div>
                  <button onClick={() => remove(scope, line.key)} className="size-10 grid place-items-center rounded-lg text-navy-900/50 hover:text-coral-600" aria-label="Șterge"><Trash2 size={18} /></button>
                </div>
              </div>
            </div>
          ))}

          {recs.length > 0 && (
            <div className="pt-3">
              <h2 className="font-semibold text-navy-900 mb-2">Ai uitat ceva?</h2>
              <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
                {recs.map((r) => (
                  <div key={r.id} className="shrink-0 w-44 bg-white rounded-xl border border-navy-900/5 shadow-card p-2 flex items-center gap-2">
                    <button onClick={() => setOpen(r)} className="shrink-0"><ProductImage src={r.imageUrl} alt={r.name} className="size-12 rounded-lg" /></button>
                    <div className="min-w-0 grow"><p className="text-sm font-semibold text-navy-900 truncate">{r.name}</p><p className="text-xs text-navy-900/60">{formatRON(r.promoPriceBani ?? r.priceBani)}</p></div>
                    <button onClick={() => (r.modifierGroups.some((g) => g.required) ? setOpen(r) : add(scope, { productId: r.id, quantity: 1, modifierOptionIds: [] }))} className="size-8 rounded-full bg-navy-900 text-white grid place-items-center shrink-0" aria-label={`Adaugă ${r.name}`}><Plus size={16} /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-card border border-navy-900/5 p-4 mt-2">
            <div className="flex justify-between text-sm text-navy-900/70"><span>Subtotal</span><span>{formatRON(total)}</span></div>
            <div className="flex justify-between text-sm text-navy-900/70 mt-1"><span>Servire la {menu.location.display.split('–')[1]?.trim()}</span><span>Gratuit</span></div>
            <div className="flex justify-between text-lg font-bold text-navy-900 mt-3 pt-3 border-t border-navy-900/10"><span>Total</span><span>{formatRON(total)}</span></div>
            {belowMin && <p className="text-xs text-coral-600 font-semibold mt-2">Comanda minimă este {formatRON(menu.ordering.minOrderBani)}.</p>}
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 max-w-lg mx-auto px-4 safe-bottom bg-gradient-to-t from-sand-50 via-sand-50 to-transparent pt-6">
          <Button size="xl" variant="sea" className="w-full justify-between px-5" disabled={closed || belowMin || unavailable.length > 0} onClick={() => nav('../checkout', { relative: 'path' })}>
            <span className="whitespace-nowrap">{closed ? 'Comenzi indisponibile' : unavailable.length ? 'Produse indisponibile' : 'Continuă spre plată'}</span><span className="whitespace-nowrap">{formatRON(total)}</span>
          </Button>
        </div>
      )}
      <ProductSheet product={open} onClose={() => setOpen(null)} />
    </div>
  );
}
