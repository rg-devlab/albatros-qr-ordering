import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from './cn';

type Kind = 'success' | 'error' | 'info';
interface Toast { id: number; kind: Kind; title: string; body?: string }
const Ctx = createContext<{ push: (kind: Kind, title: string, body?: string) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((kind: Kind, title: string, body?: string) => {
    const id = ++seq.current;
    setItems((xs) => [...xs.slice(-3), { id, kind, title, body }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  const icons = { success: <CheckCircle2 className="text-sea-600" size={20} />, error: <TriangleAlert className="text-coral-600" size={20} />, info: <Info className="text-navy-600" size={20} /> };
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="fixed top-3 inset-x-3 sm:inset-x-auto sm:right-4 sm:w-96 z-[60] flex flex-col gap-2 pointer-events-none">
        {items.map((t) => (
          <div key={t.id} className={cn('pointer-events-auto flex items-start gap-3 rounded-2xl bg-white shadow-float border px-4 py-3 animate-pop', t.kind === 'error' ? 'border-coral-100' : 'border-navy-900/5')}>
            <div className="mt-0.5">{icons[t.kind]}</div>
            <div className="grow min-w-0">
              <p className="font-semibold text-navy-900 text-sm">{t.title}</p>
              {t.body && <p className="text-sm text-navy-900/70 mt-0.5">{t.body}</p>}
            </div>
            <button onClick={() => setItems((xs) => xs.filter((x) => x.id !== t.id))} className="text-navy-900/40 hover:text-navy-900"><X size={18} /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error('ToastProvider missing');
  return c;
}
