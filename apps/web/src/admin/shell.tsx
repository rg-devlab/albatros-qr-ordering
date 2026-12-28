import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Activity, ClipboardList, LayoutDashboard, LogOut, MapPin, Settings, UtensilsCrossed, Users } from 'lucide-react';
import { useLogout } from '../lib/auth';
import { Wordmark, DemoRibbon } from '../components/ui/Misc';
import { cn } from '../components/ui/cn';

export const NAV = [
  { to: '/admin', end: true, label: 'Prezentare generală', icon: <LayoutDashboard size={18} /> },
  { to: '/admin/menu', label: 'Meniu', icon: <UtensilsCrossed size={18} /> },
  { to: '/admin/locations', label: 'Locații & QR', icon: <MapPin size={18} /> },
  { to: '/admin/staff', label: 'Personal', icon: <Users size={18} /> },
  { to: '/admin/settings', label: 'Setări', icon: <Settings size={18} /> },
  { to: '/admin/activity', label: 'Activitate', icon: <Activity size={18} /> },
];

export function AdminShell({ title, subtitle, children, user, tenantName, nav = NAV, backTo = { to: '/staff', label: 'Aplicația personalului', icon: <ClipboardList size={16} /> }, ribbon = 'Demo · date fictive' }:
  { title: string; subtitle?: string; children: ReactNode; user: { name: string; role: string }; tenantName: string; nav?: typeof NAV; backTo?: { to: string; label: string; icon: ReactNode } | null; ribbon?: string }) {
  const logout = useLogout();
  return (
    <div className="min-h-dvh bg-sand-50 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="bg-navy-900 text-white lg:min-h-dvh lg:sticky lg:top-0 lg:h-dvh flex flex-col">
        <div className="px-5 h-16 flex items-center justify-between border-b border-white/10"><Wordmark light text={tenantName} tagline="Administrare" /></div>
        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('shrink-0 h-10 px-3 rounded-xl inline-flex items-center gap-2.5 text-sm font-semibold transition-colors', isActive ? 'bg-white text-navy-900' : 'text-white/75 hover:bg-white/10')}>{n.icon}{n.label}</NavLink>
          ))}
        </nav>
        <div className="mt-auto p-4 border-t border-white/10 hidden lg:block">
          {backTo && <Link to={backTo.to} className="flex items-center gap-2 text-sm text-white/80 hover:text-white mb-3">{backTo.icon}{backTo.label}</Link>}
          <div className="flex items-center justify-between">
            <div className="leading-tight"><p className="text-sm font-semibold">{user.name}</p><p className="text-[11px] text-white/60">{user.role}</p></div>
            <button onClick={() => void logout()} className="size-9 grid place-items-center rounded-lg hover:bg-white/10" title="Ieșire"><LogOut size={18} /></button>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="px-5 lg:px-8 pt-6 pb-4 flex flex-wrap items-end justify-between gap-3">
          <div><h1 className="text-2xl lg:text-3xl font-semibold text-navy-900">{title}</h1>{subtitle && <p className="text-navy-900/60 mt-1">{subtitle}</p>}</div>
          <div className="flex items-center gap-2">
            <DemoRibbon>{ribbon}</DemoRibbon>
            {backTo && <Link to={backTo.to} className="lg:hidden text-sm font-semibold text-sea-700">{backTo.label}</Link>}
            <button onClick={() => void logout()} className="lg:hidden size-9 grid place-items-center rounded-lg hover:bg-navy-900/5"><LogOut size={18} /></button>
          </div>
        </header>
        <main className="px-5 lg:px-8 pb-12">{children}</main>
      </div>
    </div>
  );
}

export function Section({ title, subtitle, action, children, className }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('bg-white rounded-2xl shadow-card border border-navy-900/5', className)}>
      <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3 flex-wrap">
        <div><h2 className="text-lg font-semibold text-navy-900">{title}</h2>{subtitle && <p className="text-sm text-navy-900/60 mt-0.5">{subtitle}</p>}</div>
        {action}
      </div>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}

export const CHART = { series1: '#257de0', series2: '#f47230', series3: '#00b894', seq: '#0B2545', seqLight: '#B9C8DD', grid: '#E8EDF4', text: '#5B6B82' };
