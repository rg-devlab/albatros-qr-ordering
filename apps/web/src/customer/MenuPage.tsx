import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, ChevronRight, ClipboardList, Flame, Leaf, Search, ShoppingBag, Sparkles, Star, Tag, X } from 'lucide-react';
import type { MenuProduct } from '@albatros/shared';
import { useCustomer, lineTotal } from './context';
import { useCart, EMPTY_LINES } from './cartStore';
import { ProductImage } from './ProductImage';
import { ProductSheet } from './ProductSheet';
import { ServiceSheet } from './ServiceSheet';
import { formatRON } from '../lib/format';
import { cn } from '../components/ui/cn';
import { DemoRibbon, Wordmark } from '../components/ui/Misc';
import { CategoryIcon } from '../components/ui/CategoryIcon';

const RECOMMENDED_ID = '__recommended';

export default function MenuPage() {
  const { menu, scope, productsById } = useCustomer();
  const nav = useNavigate();
  const lines = useCart((s) => s.carts[scope] ?? EMPTY_LINES);
  const [q, setQ] = useState('');
  const [active, setActive] = useState<string>(RECOMMENDED_ID);
  const [open, setOpen] = useState<MenuProduct | null>(null);
  const [service, setService] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const chipsRef = useRef<HTMLDivElement>(null);

  const recommended = useMemo(() => menu.products.filter((p) => p.tags.includes('RECOMMENDED') && p.available), [menu.products]);
  const sections = useMemo(() => {
    const list = [{ id: RECOMMENDED_ID, name: 'Recomandările noastre', icon: 'star', products: recommended }];
    for (const c of menu.categories) {
      const products = menu.products.filter((p) => p.categoryId === c.id);
      if (products.length) list.push({ id: c.id, name: c.name, icon: c.icon ?? '', products });
    }
    return list.filter((s) => s.products.length > 0);
  }, [menu, recommended]);

  const query = q.trim().toLowerCase();
  const searchResults = useMemo(() => query ? menu.products.filter((p) => p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query)) : null, [query, menu.products]);

  const cartCount = lines.reduce((s, l) => s + l.quantity, 0);
  const cartTotal = lines.reduce((s, l) => { const p = productsById.get(l.productId); return p ? s + lineTotal(p, l) : s; }, 0);

  // scroll-spy for category chips
  useEffect(() => {
    if (searchResults) return;
    const obs = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visible) setActive(visible.target.id.replace('sec-', ''));
    }, { rootMargin: '-140px 0px -60% 0px', threshold: 0 });
    for (const s of sections) { const el = sectionRefs.current[s.id]; if (el) obs.observe(el); }
    return () => obs.disconnect();
  }, [sections, searchResults]);
  useEffect(() => {
    const chip = chipsRef.current?.querySelector<HTMLElement>(`[data-chip="${active}"]`);
    chip?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [active]);

  const jump = (id: string) => {
    setQ('');
    const el = sectionRefs.current[id];
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 128, behavior: 'smooth' });
  };

  const closed = !menu.ordering.open;

  return (
    <div className="pb-28">
      {/* hero header */}
      <header className="bg-navy-900 text-white rounded-b-[2rem] relative overflow-hidden">
        <div className="absolute -right-10 -top-16 size-56 rounded-full bg-sea-600/30 blur-2xl" />
        <div className="absolute -left-10 top-10 size-40 rounded-full bg-sun-500/20 blur-2xl" />
        <div className="relative px-5 pt-5 pb-5">
          <div className="flex items-center justify-between">
            <Wordmark light text={menu.tenant.logoText} tagline={menu.tenant.tagline} />
            <Link to="orders" className="relative size-11 grid place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Comenzile mele">
              <ClipboardList size={22} />
            </Link>
          </div>
          <div className="mt-5 flex items-end justify-between gap-3">
            <div>
              <p className="text-white/60 text-xs font-semibold uppercase tracking-[0.18em]">Locația ta</p>
              <h1 className="text-[26px] leading-tight font-semibold mt-1">{menu.location.display}</h1>
              <p className="text-white/70 text-sm mt-1">Timp estimat de pregătire ~{menu.zone.estimatedPrepMinutes} min</p>
            </div>
            {menu.ordering.serviceRequestsEnabled && (
              <button onClick={() => setService(true)} className="shrink-0 inline-flex items-center gap-2 h-11 px-4 rounded-full bg-white text-navy-900 font-semibold text-sm shadow-card active:scale-95">
                <Bell size={18} className="text-sea-600" /> Personal
              </button>
            )}
          </div>
          <div className="mt-3"><DemoRibbon>Demo · meniu și prețuri ilustrative</DemoRibbon></div>
        </div>
      </header>

      {closed && (
        <div className="mx-4 mt-4 rounded-2xl bg-coral-100 text-coral-600 px-4 py-3 text-sm font-semibold">
          {menu.ordering.reason ?? 'Comenzile sunt momentan indisponibile.'} Puteți consulta meniul în continuare.
        </div>
      )}

      {/* sticky search + chips */}
      <div className="sticky top-0 z-30 bg-sand-50/95 backdrop-blur border-b border-navy-900/5">
        <div className="px-4 pt-3 pb-2">
          <div className="relative">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy-900/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută în meniu…" className="w-full h-11 rounded-full bg-white border border-navy-900/10 pl-10 pr-10 text-[15px] shadow-card focus:outline-none focus:ring-4 focus:ring-sea-600/15" />
            {q && <button onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 size-8 grid place-items-center rounded-full hover:bg-navy-900/5" aria-label="Șterge"><X size={18} /></button>}
          </div>
        </div>
        {!searchResults && (
          <div ref={chipsRef} className="flex gap-2 overflow-x-auto no-scrollbar px-4 pb-3">
            {sections.map((s) => (
              <button key={s.id} data-chip={s.id} onClick={() => jump(s.id)}
                className={cn('shrink-0 h-9 px-3.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors border', active === s.id ? 'bg-navy-900 text-white border-navy-900' : 'bg-white text-navy-900/75 border-navy-900/10')}>
                <span className="inline-flex items-center gap-1.5"><CategoryIcon name={s.icon} size={15} />{s.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* content */}
      <main className="px-4">
        {searchResults ? (
          <section className="pt-4">
            <h2 className="text-lg font-semibold text-navy-900 mb-3">{searchResults.length ? `${searchResults.length} rezultate` : 'Niciun rezultat'}</h2>
            <div className="space-y-3">{searchResults.map((p) => <ProductCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}</div>
          </section>
        ) : sections.map((s) => (
          <section key={s.id} id={`sec-${s.id}`} ref={(el) => { sectionRefs.current[s.id] = el; }} className="pt-6">
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-[22px] font-semibold text-navy-900 flex items-center gap-2"><span className="size-8 rounded-lg bg-navy-900 text-white grid place-items-center"><CategoryIcon name={s.icon} size={17} /></span>{s.name}</h2>
              <span className="text-xs font-semibold text-navy-900/40">{s.products.length} produse</span>
            </div>
            {s.id === RECOMMENDED_ID ? (
              <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
                {s.products.map((p) => <FeaturedCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}
              </div>
            ) : (
              <div className="space-y-3">{s.products.map((p) => <ProductCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}</div>
            )}
          </section>
        ))}
        <p className="text-center text-xs text-navy-900/40 mt-10">Meniu demonstrativ · Prețurile sunt ilustrative și nu reprezintă prețurile reale ale restaurantului.</p>
      </main>

      {/* sticky cart */}
      {cartCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 max-w-lg mx-auto px-4 safe-bottom pointer-events-none">
          <button onClick={() => nav('cart')} className="pointer-events-auto w-full h-14 rounded-2xl bg-sea-600 text-white shadow-float flex items-center justify-between px-4 font-semibold active:scale-[0.99] animate-slideup">
            <span className="flex items-center gap-2.5"><span className="size-8 rounded-full bg-white/20 grid place-items-center text-sm font-bold">{cartCount}</span> Vezi coșul</span>
            <span className="flex items-center gap-1.5 text-lg">{formatRON(cartTotal)} <ChevronRight size={20} /></span>
          </button>
        </div>
      )}

      <ProductSheet product={open} onClose={() => setOpen(null)} disabled={closed} />
      <ServiceSheet open={service} onClose={() => setService(false)} />
      {cartCount === 0 && <div className="fixed bottom-5 right-5 pointer-events-none opacity-0"><ShoppingBag /></div>}
    </div>
  );
}

function TagRow({ p }: { p: MenuProduct }) {
  const tags = p.tags.filter((t) => t !== 'RECOMMENDED');
  if (!tags.length) return null;
  const icon = { POPULAR: <Star size={11} />, PROMO: <Tag size={11} />, NEW: <Sparkles size={11} />, VEGETARIAN: <Leaf size={11} />, SPICY: <Flame size={11} />, RECOMMENDED: null } as const;
  const label = { POPULAR: 'Popular', PROMO: 'Promoție', NEW: 'Nou', VEGETARIAN: 'Vegetarian', SPICY: 'Picant', RECOMMENDED: '' } as const;
  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {tags.slice(0, 3).map((t) => (
        <span key={t} className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide', t === 'PROMO' ? 'bg-coral-100 text-coral-600' : t === 'SPICY' ? 'bg-coral-100 text-coral-600' : t === 'VEGETARIAN' ? 'bg-emerald-100 text-emerald-800' : 'bg-sun-100 text-[#7A5A12]')}>{icon[t]}{label[t]}</span>
      ))}
    </div>
  );
}

function Price({ p, className }: { p: MenuProduct; className?: string }) {
  return p.promoPriceBani != null ? (
    <span className={cn('flex items-baseline gap-1.5', className)}><span className="font-bold text-coral-600">{formatRON(p.promoPriceBani)}</span><s className="text-xs text-navy-900/40">{formatRON(p.priceBani)}</s></span>
  ) : <span className={cn('font-bold text-navy-900', className)}>{formatRON(p.priceBani)}</span>;
}

function ProductCard({ p, onOpen }: { p: MenuProduct; onOpen: () => void }) {
  return (
    <button onClick={onOpen} disabled={!p.available} className={cn('w-full text-left bg-white rounded-2xl shadow-card border border-navy-900/5 p-3 flex gap-3 active:scale-[0.99] transition-transform', !p.available && 'opacity-60')}>
      <div className="grow min-w-0 flex flex-col">
        <h3 className="font-semibold text-navy-900 leading-snug">{p.name}</h3>
        <p className="text-[13px] text-navy-900/60 mt-1 line-clamp-2 leading-snug">{p.description}</p>
        <TagRow p={p} />
        <div className="mt-auto pt-2 flex items-center justify-between">
          <Price p={p} />
          <span className="text-xs text-navy-900/50">{p.portion}</span>
        </div>
      </div>
      <div className="relative shrink-0">
        <ProductImage src={p.imageUrl} alt={p.name} className="size-[104px] rounded-xl" />
        {p.available ? (
          <span className="absolute -bottom-1.5 -right-1.5 size-8 rounded-full bg-navy-900 text-white grid place-items-center shadow-card text-xl leading-none">+</span>
        ) : (
          <span className="absolute inset-0 grid place-items-center rounded-xl bg-white/70 text-xs font-bold text-navy-900/70">Indisponibil</span>
        )}
      </div>
    </button>
  );
}

function FeaturedCard({ p, onOpen }: { p: MenuProduct; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="shrink-0 w-[210px] text-left bg-white rounded-2xl shadow-card border border-navy-900/5 overflow-hidden active:scale-[0.99] transition-transform">
      <ProductImage src={p.imageUrl} alt={p.name} className="w-full h-32" />
      <div className="p-3">
        <h3 className="font-semibold text-navy-900 leading-snug line-clamp-1">{p.name}</h3>
        <p className="text-xs text-navy-900/60 mt-1 line-clamp-2 leading-snug h-8">{p.description}</p>
        <div className="mt-2 flex items-center justify-between"><Price p={p} /><span className="size-7 rounded-full bg-sea-600 text-white grid place-items-center text-lg leading-none">+</span></div>
      </div>
    </button>
  );
}
