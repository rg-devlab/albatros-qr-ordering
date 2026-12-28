import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from './cn';

/** Bottom sheet on mobile, centered dialog on larger screens. */
export function Sheet({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'md' | 'lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-navy-950/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cn('relative w-full bg-white sm:rounded-3xl rounded-t-3xl shadow-float max-h-[92dvh] flex flex-col animate-slideup', size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="flex items-center justify-between px-5 pt-4 pb-2 shrink-0">
          <div className="sm:hidden absolute left-1/2 -translate-x-1/2 top-2 h-1.5 w-12 rounded-full bg-navy-900/15" />
          <div className="text-lg font-semibold text-navy-900 pt-2">{title}</div>
          <button onClick={onClose} aria-label="Închide" className="size-10 grid place-items-center rounded-full hover:bg-navy-900/5 text-navy-900/70"><X size={22} /></button>
        </div>
        <div className="overflow-y-auto px-5 pb-4 grow">{children}</div>
        {footer && <div className="shrink-0 border-t border-navy-900/5 px-5 py-3 safe-bottom bg-white sm:rounded-b-3xl">{footer}</div>}
      </div>
    </div>
  );
}
