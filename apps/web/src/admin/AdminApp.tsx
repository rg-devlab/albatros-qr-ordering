import { Route, Routes } from 'react-router-dom';
import { useMe } from '../lib/auth';
import { FullPageSpinner } from '../components/ui/Spinner';
import { StaffLogin } from '../staff/StaffLogin';
import { AdminShell } from './shell';
import { OverviewPage } from './Overview';
import { MenuAdminPage } from './MenuPage';
import { LocationsPage } from './LocationsPage';
import { ActivityPage, SettingsPage, StaffPage } from './StaffSettingsPages';
import { Button } from '../components/ui/Button';
import { useLogout } from '../lib/auth';

export default function AdminApp() {
  const me = useMe();
  const logout = useLogout();
  if (me.isLoading) return <FullPageSpinner />;
  const u = me.data?.user;
  if (!u) return <StaffLogin title="Administrare restaurant" subtitle="Cont de proprietar sau manager." demoRoles={['manager']} />;
  if (!u.tenantId || !['OWNER', 'MANAGER'].includes(u.role)) {
    return <div className="min-h-dvh grid place-items-center p-6 text-center"><div><p className="font-semibold text-navy-900">Contul tău nu are acces la administrare.</p><p className="text-sm text-navy-900/60 mt-1">Este nevoie de rol de proprietar sau manager.</p><Button className="mt-4" variant="secondary" onClick={() => void logout()}>Schimbă contul</Button></div></div>;
  }
  const tenantName = me.data?.tenant?.name ?? 'Albatros';
  const user = { name: u.name, role: u.role === 'OWNER' ? 'Proprietar' : 'Manager' };
  return (
    <Routes>
      <Route index element={<AdminShell title="Prezentare generală" subtitle="Vânzări prin aplicație, comenzi și performanță" user={user} tenantName={tenantName}><OverviewPage /></AdminShell>} />
      <Route path="menu" element={<AdminShell title="Meniu" subtitle="Produse, categorii, disponibilitate pe zone, stații de preparare" user={user} tenantName={tenantName}><MenuAdminPage /></AdminShell>} />
      <Route path="locations" element={<AdminShell title="Locații & coduri QR" subtitle="Mese, șezlonguri, umbrele · zone · etichete printabile" user={user} tenantName={tenantName}><LocationsPage /></AdminShell>} />
      <Route path="staff" element={<AdminShell title="Personal" subtitle="Conturi, roluri și istoric" user={user} tenantName={tenantName}><StaffPage /></AdminShell>} />
      <Route path="settings" element={<AdminShell title="Setări operaționale" subtitle="Program, suspendare comenzi, reguli" user={user} tenantName={tenantName}><SettingsPage /></AdminShell>} />
      <Route path="activity" element={<AdminShell title="Activitate" user={user} tenantName={tenantName}><ActivityPage /></AdminShell>} />
    </Routes>
  );
}
