import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { FullPageSpinner } from './components/ui/Spinner';

const CustomerApp = lazy(() => import('./customer/CustomerApp'));
const StaffApp = lazy(() => import('./staff/StaffApp'));
const AdminApp = lazy(() => import('./admin/AdminApp'));
const PlatformApp = lazy(() => import('./platform/PlatformApp'));
const DemoPage = lazy(() => import('./demo/DemoPage'));

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/" element={<Navigate to="/demo" replace />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/staff/*" element={<StaffApp />} />
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="/platform/*" element={<PlatformApp />} />
        <Route path="/:slug/order/:token/*" element={<CustomerApp />} />
        <Route path="*" element={<Navigate to="/demo" replace />} />
      </Routes>
    </Suspense>
  );
}
