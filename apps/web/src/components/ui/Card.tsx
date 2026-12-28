import type { HTMLAttributes } from 'react';
import { cn } from './cn';
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn('bg-white rounded-2xl shadow-card border border-navy-900/5', className)} />;
}
export function CardHeader({ title, subtitle, action, className }: { title: string; subtitle?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 px-5 pt-5', className)}>
      <div>
        <h3 className="text-lg font-semibold text-navy-900 leading-tight">{title}</h3>
        {subtitle && <p className="text-sm text-navy-900/60 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
