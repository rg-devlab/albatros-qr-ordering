import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'sea' | 'outline' | 'sand';
type Size = 'sm' | 'md' | 'lg' | 'xl';

const variants: Record<Variant, string> = {
  primary: 'bg-navy-900 text-white hover:bg-navy-800 active:bg-navy-950 shadow-card',
  sea: 'bg-sea-600 text-white hover:bg-sea-700 active:bg-sea-700 shadow-card',
  secondary: 'bg-white text-navy-900 border border-navy-100 hover:bg-navy-50 shadow-card',
  outline: 'bg-transparent text-navy-900 border-2 border-navy-900/15 hover:border-navy-900/40',
  ghost: 'bg-transparent text-navy-800 hover:bg-navy-900/5',
  danger: 'bg-coral-600 text-white hover:bg-coral-500',
  sand: 'bg-sand-200 text-navy-900 hover:bg-sand-300',
};
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm rounded-xl gap-1.5',
  md: 'h-11 px-4 text-[15px] rounded-xl gap-2',
  lg: 'h-13 px-5 text-base rounded-2xl gap-2 min-h-[52px]',
  xl: 'h-14 px-6 text-lg rounded-2xl gap-2.5 min-h-[56px]',
};

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, iconLeft, iconRight, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean; iconLeft?: ReactNode; iconRight?: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={cn('inline-flex items-center justify-center font-semibold transition-all select-none disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-sea-600/30', variants[variant], sizes[size], className)}
    >
      {loading ? <Spinner size={18} className="text-current" /> : iconLeft}
      {children}
      {!loading && iconRight}
    </button>
  );
}
