import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Beer, ChefHat, ConciergeBell, LayoutDashboard, ShieldCheck, Smartphone, Umbrella, UtensilsCrossed, ArrowRight, Waves } from 'lucide-react';
import { api, post, ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Wordmark, DemoRibbon } from '../components/ui/Misc';
import { useToast } from '../components/ui/Toast';

interface Info { tenant: { slug: string; name: string; logoText: string }; restaurant: string | null; beach: string | null; baseUrl: string; demoMode: boolean }

const STEPS = [
  'Deschide aplicația personalului pe tabletă sau laptop (Bar + Bucătărie + Ospătar).',
  'Proprietarul scanează codul QR al mesei sau șezlongului cu telefonul.',
  'Răsfoiește meniul și adaugă o bere și o pizza în coș.',
  'Finalizează cu o plată online simulată.',
  'Barul primește sarcina pentru bere, bucătăria pentru pizza.',
  'Personalul actualizează statusul; clientul vede totul în timp real.',
  'Comanda este livrată, statisticile din administrare se actualizează.',
  'Dashboard-ul platformei calculează comisionul de 3%.',
];

export default function DemoPage() {
  const q = useQuery<Info>({ queryKey: ['demo-info'], queryFn: () => api('/api/demo/info'), staleTime: 60_000 });
  const qc = useQueryClient();
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const info = q.data;

  const asRole = async (role: string, to: string) => {
    setBusy(role);
    try { await post('/api/auth/logout'); await post('/api/auth/demo-login', { role }); await qc.invalidateQueries({ queryKey: ['me'] }); nav(to); }
    catch (e) { toast.push('error', 'Cont demo indisponibil', e instanceof ApiError ? e.message : undefined); } finally { setBusy(null); }
  };

  return (
    <div className="min-h-dvh bg-navy-900 text-white relative overflow-hidden">
      <div className="absolute -right-32 -top-32 size-[520px] rounded-full bg-sea-600/25 blur-3xl" />
      <div className="absolute -left-32 bottom-0 size-[420px] rounded-full bg-sun-500/10 blur-3xl" />
      <div className="relative max-w-6xl mx-auto px-5 py-8 lg:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Wordmark light size="lg" text={info?.tenant.logoText ?? 'Albatros'} tagline="Restaurant & Plajă · Călărași" />
          <DemoRibbon>Demo de prezentare · date fictive</DemoRibbon>
        </header>

        <section className="mt-10 lg:mt-14 grid lg:grid-cols-[1.1fr_1fr] gap-10 items-center">
          <div>
            <h1 className="text-4xl lg:text-6xl font-semibold leading-[1.05] tracking-tight">Clienții comandă<br />de la masă sau<br /><span className="text-sea-500">de pe șezlong.</span></h1>
            <p className="mt-5 text-lg text-white/75 max-w-xl">Scanează, alege, plătește, urmărește comanda în timp real. Fără aplicație de instalat, fără așteptat ospătarul. Barul și bucătăria primesc automat sarcinile lor, iar tu vezi totul într-un singur sistem.</p>
            <ul className="mt-6 grid sm:grid-cols-2 gap-2 text-sm text-white/80">
              {['Meniu digital premium, în română', 'Plăți online, numerar sau card la livrare', 'Rutare automată bar / bucătărie', 'Statistici și comision 3% transparent'].map((t) => <li key={t} className="flex items-center gap-2"><span className="size-5 rounded-full bg-sea-600 grid place-items-center text-[11px]">✓</span>{t}</li>)}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <QrCard title="Restaurant" subtitle="Masa 12" icon={<UtensilsCrossed size={18} />} img="/api/demo/qr.png?target=restaurant" href={info?.restaurant} />
            <QrCard title="Plajă" subtitle="Șezlong 24" icon={<Umbrella size={18} />} img="/api/demo/qr.png?target=beach" href={info?.beach} />
          </div>
        </section>

        <section className="mt-12 grid md:grid-cols-3 gap-4">
          <Panel title="Personal" desc="Comenzi în timp real, sarcini pe stații, livrări, solicitări clienți." icon={<ConciergeBell size={22} />}>
            <div className="grid grid-cols-1 gap-2">
              <Button variant="sea" size="lg" loading={busy === 'bar'} onClick={() => asRole('bar', '/staff')} iconLeft={<Beer size={18} />} className="justify-start">Demo Bar</Button>
              <Button variant="sea" size="lg" loading={busy === 'kitchen'} onClick={() => asRole('kitchen', '/staff')} iconLeft={<ChefHat size={18} />} className="justify-start">Demo Bucătărie</Button>
              <Button variant="sea" size="lg" loading={busy === 'waiter'} onClick={() => asRole('waiter', '/staff')} iconLeft={<ConciergeBell size={18} />} className="justify-start">Demo Ospătar</Button>
            </div>
            <p className="text-xs text-white/50 mt-3">Deschide fiecare rol într-un browser sau dispozitiv separat pentru a vedea sincronizarea.</p>
          </Panel>
          <Panel title="Administrare restaurant" desc="Vânzări, meniu, locații & QR, personal, setări operaționale." icon={<LayoutDashboard size={22} />}>
            <Button variant="secondary" size="lg" loading={busy === 'manager'} onClick={() => asRole('manager', '/admin')} iconRight={<ArrowRight size={18} />} className="w-full justify-between">Demo Administrare</Button>
            <p className="text-xs text-white/50 mt-3">Cont de manager pe restaurantul demo. Modificările se văd instant în meniul clienților.</p>
          </Panel>
          <Panel title="Platformă (SaaS)" desc="Restaurante partenere, comisioane, decontări lunare, export CSV, reset demo." icon={<ShieldCheck size={22} />}>
            <Button variant="secondary" size="lg" onClick={() => nav('/platform')} iconRight={<ArrowRight size={18} />} className="w-full justify-between">Dashboard platformă</Button>
            <p className="text-xs text-white/50 mt-3">Acces protejat cu parolă (fără cont demo public).</p>
          </Panel>
        </section>

        <section className="mt-12 bg-white/5 rounded-3xl p-6 lg:p-8 border border-white/10">
          <div className="flex items-center gap-3 mb-4"><Waves className="text-sea-500" /><h2 className="text-2xl font-semibold">Scenariul de prezentare (≈ 5 minute)</h2></div>
          <ol className="grid md:grid-cols-2 gap-x-8 gap-y-3">
            {STEPS.map((s, i) => <li key={s} className="flex gap-3 text-white/85"><span className="size-7 shrink-0 rounded-full bg-sea-600 text-white text-sm font-bold grid place-items-center">{i + 1}</span><span>{s}</span></li>)}
          </ol>
          <p className="mt-5 text-sm text-white/50 flex items-center gap-2"><Smartphone size={16} /> Link direct pentru telefon: <a className="text-sea-500 underline break-all" href={info?.restaurant ?? '#'}>{info?.restaurant}</a></p>
        </section>

        <footer className="mt-10 text-xs text-white/40 text-center">Demonstrație tehnică. Meniul, prețurile și statisticile sunt fictive și ilustrative. Plățile sunt simulate; nu se procesează bani reali și nu se emit bonuri fiscale. Nu reprezintă un parteneriat oficial.</footer>
      </div>
    </div>
  );
}

function QrCard({ title, subtitle, icon, img, href }: { title: string; subtitle: string; icon: React.ReactNode; img: string; href: string | null | undefined }) {
  return (
    <a href={href ?? '#'} target="_blank" rel="noreferrer" className="bg-white rounded-3xl p-4 text-navy-900 shadow-float hover:-translate-y-0.5 transition-transform block">
      <div className="flex items-center gap-2 text-sm font-bold"><span className="size-8 rounded-lg bg-navy-900 text-white grid place-items-center">{icon}</span>{title}</div>
      <img src={img} alt={`QR ${title}`} className="w-full aspect-square rounded-xl mt-3 border border-navy-900/5" />
      <p className="mt-3 font-semibold text-lg leading-tight">{subtitle}</p>
      <p className="text-xs text-navy-900/60">Scanează cu telefonul sau atinge pentru a deschide</p>
    </a>
  );
}
function Panel({ title, desc, icon, children }: { title: string; desc: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-3xl p-5">
      <div className="flex items-center gap-3"><span className="size-11 rounded-xl bg-white/10 grid place-items-center text-sea-500">{icon}</span><div><h3 className="font-semibold text-lg leading-tight">{title}</h3><p className="text-xs text-white/60">{desc}</p></div></div>
      <div className="mt-4">{children}</div>
    </div>
  );
}
