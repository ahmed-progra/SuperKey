import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { GeneratorProvider } from './components/GeneratorContext';
import { ToastProvider } from './components/Toast';
import { AppShell } from './components/AppShell';
import GeneratorRegistration from './pages/GeneratorRegistration';
import OwnerDashboard from './pages/OwnerDashboard';
import SubscribersManagement from './pages/SubscribersManagement';
const ExcelImport = lazy(() => import('./pages/ExcelImport'));
import MonthlyPricing from './pages/MonthlyPricing';
import GenerateBills from './pages/GenerateBills';
import BillsManagement from './pages/BillsManagement';
import PaymentsManagement from './pages/PaymentsManagement';
import ManualCashPayment from './pages/ManualCashPayment';
import OverdueSubscribers from './pages/OverdueSubscribers';
import Notifications from './pages/Notifications';
import { EmptyState, LoadingBlock } from './components/ui';

export default function App() {
  return (
    // owner-app: lifts the phone-width #root limit and scopes the owner fonts (index.css).
    <div className="owner-app min-h-dvh bg-canvas text-ink">
    <ToastProvider>
      <GeneratorProvider>
        <Routes>
          <Route path="/owner" element={<AppShell />}>
            <Route index element={<OwnerDashboard />} />
            <Route path="register" element={<GeneratorRegistration />} />
            <Route path="subscribers" element={<SubscribersManagement />} />
            <Route path="import" element={<Suspense fallback={<LoadingBlock />}><ExcelImport /></Suspense>} />
            <Route path="pricing" element={<MonthlyPricing />} />
            <Route path="bills/generate" element={<GenerateBills />} />
            <Route path="bills" element={<BillsManagement />} />
            <Route path="payments" element={<PaymentsManagement />} />
            <Route path="payments/cash" element={<ManualCashPayment />} />
            <Route path="overdue" element={<OverdueSubscribers />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="*" element={<EmptyState title="الصفحة غير موجودة" />} />
          </Route>
        </Routes>
      </GeneratorProvider>
    </ToastProvider>
    </div>
  );
}
