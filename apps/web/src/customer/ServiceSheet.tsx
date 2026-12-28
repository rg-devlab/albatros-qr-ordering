import { useState } from 'react';
import { Bell, HandHelping, Receipt } from 'lucide-react';
import type { ServiceRequestType } from '@albatros/shared';
import { Sheet } from '../components/ui/Sheet';
import { post, ApiError } from '../lib/api';
import { useToast } from '../components/ui/Toast';
import { cn } from '../components/ui/cn';

const OPTIONS: { type: ServiceRequestType; label: string; desc: string; icon: React.ReactNode }[] = [
  { type: 'CALL_WAITER', label: 'Cheamă ospătarul', desc: 'Un coleg vine la tine în câteva minute', icon: <Bell size={24} /> },
  { type: 'REQUEST_BILL', label: 'Cere nota', desc: 'Pregătim nota pentru comenzile tale', icon: <Receipt size={24} /> },
  { type: 'HELP', label: 'Solicită ajutor', desc: 'Orice altă nevoie — suntem aici', icon: <HandHelping size={24} /> },
];

export function ServiceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<ServiceRequestType | null>(null);
  const send = async (type: ServiceRequestType) => {
    setBusy(type);
    try {
      await post('/api/public/service-requests', { type });
      toast.push('success', 'Solicitare trimisă', 'Personalul a fost anunțat.');
      onClose();
    } catch (e) {
      toast.push('error', 'Nu am putut trimite solicitarea', e instanceof ApiError ? e.message : undefined);
    } finally { setBusy(null); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Cu ce te putem ajuta?">
      <div className="space-y-3 pb-2">
        {OPTIONS.map((o) => (
          <button key={o.type} disabled={!!busy} onClick={() => send(o.type)} className={cn('w-full flex items-center gap-4 rounded-2xl border border-navy-900/10 bg-white p-4 text-left active:scale-[0.99]', busy === o.type && 'opacity-60')}>
            <span className="size-12 rounded-xl bg-sea-50 text-sea-700 grid place-items-center shrink-0">{o.icon}</span>
            <span><span className="block font-semibold text-navy-900">{o.label}</span><span className="block text-sm text-navy-900/60">{o.desc}</span></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
