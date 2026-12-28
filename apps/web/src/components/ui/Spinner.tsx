import { cn } from './cn';
export function Spinner({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg className={cn('animate-spin', className)} width={size} height={size} viewBox="0 0 24 24" fill="none" aria-label="Se încarcă">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
export function FullPageSpinner({ label }: { label?: string }) {
  return (
    <div className="min-h-dvh grid place-items-center bg-sand-50">
      <div className="flex flex-col items-center gap-3 text-navy-700">
        <Spinner size={36} className="text-sea-600" />
        {label && <p className="text-sm font-medium">{label}</p>}
      </div>
    </div>
  );
}
