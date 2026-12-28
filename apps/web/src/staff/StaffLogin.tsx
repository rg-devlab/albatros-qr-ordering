import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Beer, ChefHat, ConciergeBell, LogIn, Truck, UserCog } from 'lucide-react';
import { api, post, ApiError } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { Wordmark, DemoRibbon } from '../components/ui/Misc';
import { useToast } from '../components/ui/Toast';

const DEMO = [
  { role: 'waiter', label: 'Ospătar', icon: <ConciergeBell size={20} /> },
  { role: 'bar', label: 'Bar', icon: <Beer size={20} /> },
  { role: 'kitchen', label: 'Bucătărie', icon: <ChefHat size={20} /> },
  { role: 'runner', label: 'Livrator', icon: <Truck size={20} /> },
  { role: 'manager', label: 'Manager', icon: <UserCog size={20} /> },
] as const;

export function StaffLogin({ title = 'Aplicația personalului', subtitle = 'Autentifică-te pentru a vedea comenzile.', demoRoles = DEMO.map((d) => d.role) as readonly string[] }: { title?: string; subtitle?: string; demoRoles?: readonly string[] }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const demoQ = useQuery<{ demoMode: boolean }>({ queryKey: ['demo-info'], queryFn: () => api('/api/demo/info'), staleTime: Infinity });

  const finish = async () => { await qc.invalidateQueries({ queryKey: ['me'] }); };
  const login = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy('form');
    try { await post('/api/auth/login', { email, password }); await finish(); } catch (err) { toast.push('error', 'Autentificare eșuată', err instanceof ApiError ? err.message : undefined); } finally { setBusy(null); }
  };
  const demo = async (role: string) => {
    setBusy(role);
    try { await post('/api/auth/demo-login', { role }); await finish(); } catch (err) { toast.push('error', 'Cont demo indisponibil', err instanceof ApiError ? err.message : undefined); } finally { setBusy(null); }
  };

  return (
    <div className="min-h-dvh bg-navy-900 grid place-items-center p-4 relative overflow-hidden">
      <div className="absolute -right-20 -top-20 size-96 rounded-full bg-sea-600/20 blur-3xl" />
      <div className="absolute -left-20 bottom-0 size-80 rounded-full bg-sun-500/10 blur-3xl" />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex justify-center"><Wordmark light size="lg" tagline="Restaurant & Plajă" /></div>
        <div className="bg-white rounded-3xl shadow-float p-6">
          <h1 className="text-2xl font-semibold text-navy-900">{title}</h1>
          <p className="text-sm text-navy-900/60 mt-1">{subtitle}</p>
          <form onSubmit={login} className="mt-5 space-y-3">
            <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></Field>
            <Field label="Parolă"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></Field>
            <Button type="submit" size="lg" className="w-full" loading={busy === 'form'} iconLeft={<LogIn size={18} />}>Autentificare</Button>
          </form>
          {demoQ.data?.demoMode && demoRoles.length > 0 && (
            <div className="mt-6 pt-5 border-t border-navy-900/10">
              <div className="flex items-center justify-between mb-3"><p className="text-sm font-semibold text-navy-900">Intră rapid cu un cont demo</p><DemoRibbon>Demo</DemoRibbon></div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO.filter((d) => demoRoles.includes(d.role)).map((d) => (
                  <Button key={d.role} variant="secondary" size="lg" loading={busy === d.role} disabled={!!busy} onClick={() => demo(d.role)} iconLeft={<span className="text-sea-600">{d.icon}</span>} className="justify-start">{d.label}</Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
