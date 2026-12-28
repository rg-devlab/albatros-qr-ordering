import type { ReactNode } from 'react';
import { cn } from './cn';

export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('text-center py-10 px-6', className)}>
      {icon && <div className="mx-auto mb-3 size-14 rounded-2xl bg-navy-50 grid place-items-center text-navy-600">{icon}</div>}
      <p className="font-semibold text-navy-900">{title}</p>
      {body && <p className="text-sm text-navy-900/60 mt-1 max-w-sm mx-auto">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Wordmark({ text = 'Albatros', tagline, light, size = 'md' }: { text?: string; tagline?: string; light?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const sz = { sm: 'text-xl', md: 'text-2xl', lg: 'text-4xl' }[size];
  return (
    <div className="flex items-center gap-2.5">
      <svg width={size === 'lg' ? 40 : 30} height={size === 'lg' ? 40 : 30} viewBox="0 0 64 64" aria-hidden><rect width="64" height="64" rx="14" fill={light ? '#13A89E' : '#0B2545'} /><path d="M8 38c8-10 16-10 24 0 8-10 16-10 24 0" fill="none" stroke={light ? '#fff' : '#13A89E'} strokeWidth="4" strokeLinecap="round" /><path d="M14 48c6-6 12-6 18 0 6-6 12-6 18 0" fill="none" stroke="#F3E9D8" strokeWidth="3" strokeLinecap="round" /><circle cx="46" cy="18" r="6" fill="#F3C56B" /></svg>
      <div className="leading-none">
        <div className={cn('font-display font-semibold tracking-tight', sz, light ? 'text-white' : 'text-navy-900')}>{text}</div>
        {tagline && <div className={cn('text-[11px] font-semibold uppercase tracking-[0.18em] mt-1', light ? 'text-white/70' : 'text-navy-900/50')}>{tagline}</div>}
      </div>
    </div>
  );
}

export function DemoRibbon({ children = 'DEMO · date fictive' }: { children?: ReactNode }) {
  return <span className="inline-flex items-center rounded-md bg-sun-100 text-[#7A5A12] text-[11px] font-extrabold tracking-wider px-2 py-0.5 uppercase">{children}</span>;
}

export function Stat({ label, value, sub, tone = 'navy' }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'navy' | 'sea' | 'sand' | 'coral' }) {
  const bar = { navy: 'bg-navy-900', sea: 'bg-sea-600', sand: 'bg-sand-500', coral: 'bg-coral-500' }[tone];
  return (
    <div className="bg-white rounded-2xl shadow-card border border-navy-900/5 p-4 relative overflow-hidden">
      <div className={cn('absolute left-0 top-4 bottom-4 w-1 rounded-r', bar)} />
      <p className="text-xs font-semibold uppercase tracking-wider text-navy-900/50 pl-2">{label}</p>
      <p className="text-2xl font-bold text-navy-900 mt-1 pl-2 tabular-nums">{value}</p>
      {sub && <p className="text-xs text-navy-900/60 mt-0.5 pl-2">{sub}</p>}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-xl bg-navy-900/5 p-1 gap-1', className)}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={cn('px-3.5 h-9 rounded-lg text-sm font-semibold transition-colors', value === o.value ? 'bg-white text-navy-900 shadow-card' : 'text-navy-900/60 hover:text-navy-900')}>{o.label}</button>
      ))}
    </div>
  );
}

export function OfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <div className="fixed top-0 inset-x-0 z-[70] bg-coral-600 text-white text-center text-sm font-semibold py-2 px-4">
      Fără conexiune la internet. Comenzile nu pot fi trimise până la reconectare.
    </div>
  );
}
