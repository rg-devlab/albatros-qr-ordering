import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from './cn';

const base = 'w-full rounded-xl border border-navy-900/15 bg-white px-3.5 text-[15px] text-navy-900 placeholder:text-navy-900/35 focus:outline-none focus:border-sea-600 focus:ring-4 focus:ring-sea-600/15 disabled:bg-navy-50';

export function Label({ children, hint }: { children: ReactNode; hint?: string }) {
  return <label className="block text-sm font-semibold text-navy-900/80 mb-1.5">{children}{hint && <span className="ml-1 font-normal text-navy-900/50">{hint}</span>}</label>;
}
export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) { return <input {...rest} className={cn(base, 'h-11', className)} />; }
export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea {...rest} className={cn(base, 'py-2.5 min-h-[88px]', className)} />; }
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) { return <select {...rest} className={cn(base, 'h-11', className)}>{children}</select>; }

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
      className={cn('inline-flex items-center gap-2.5 select-none disabled:opacity-50', label ? '' : '')}>
      <span className={cn('relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-sea-600' : 'bg-navy-900/20')}>
        <span className={cn('absolute top-0.5 size-6 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
      </span>
      {label && <span className="text-sm font-medium text-navy-900">{label}</span>}
    </button>
  );
}

export function Field({ label, hint, children, error }: { label: string; hint?: string; children: ReactNode; error?: string }) {
  return (
    <div>
      <Label hint={hint}>{label}</Label>
      {children}
      {error && <p className="text-xs text-coral-600 mt-1">{error}</p>}
    </div>
  );
}
