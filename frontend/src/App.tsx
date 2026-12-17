import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { BottomNav } from './customer/components/parts'
import { OwnerNav } from './owner/components/parts'
import BillDetails from './customer/pages/BillDetails'
import Bills from './customer/pages/Bills'
import Family from './customer/pages/Family'
import Home from './customer/pages/Home'
import Notifications from './customer/pages/Notifications'
import PayConfirm from './customer/pages/PayConfirm'
import Payments from './customer/pages/Payments'
import Receipt from './customer/pages/Receipt'
import { Entry, NotFound } from './shared/pages'
import { ErrorBoundary } from './shared/ErrorBoundary'
import { getRole, type Role } from './shared/session'
import { MiniAppBar } from './shared/ui'

// Owner screens are a separate chunk: customers never download them.
const owner = {
  Dashboard: lazy(() => import('./owner/pages/Dashboard')),
  Subscribers: lazy(() => import('./owner/pages/Subscribers')),
  Import: lazy(() => import('./owner/pages/Import')),
  Bills: lazy(() => import('./owner/pages/Bills')),
  IssueBills: lazy(() => import('./owner/pages/IssueBills')),
  Collect: lazy(() => import('./owner/pages/Collect')),
  Cash: lazy(() => import('./owner/pages/Cash')),
  Late: lazy(() => import('./owner/pages/Late')),
  Notifications: lazy(() => import('./owner/pages/Notifications')),
  Profile: lazy(() => import('./owner/pages/Profile')),
}

/** This side was chosen, or back to the role choice. */
function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  return getRole() === role ? children : <Navigate to="/" replace />
}

const TAB_PATHS = ['/customer', '/customer/bills', '/customer/payments', '/customer/family']
const OWNER_TABS = ['/owner', '/owner/subscribers', '/owner/bills', '/owner/collect']

export default function App() {
  const { pathname } = useLocation()
  const back = useNavigationType() === 'POP'
  // The first screen after a load or refresh appears without a slide.
  const [firstPath] = useState(pathname)
  const [navigated, setNavigated] = useState(false)
  if (!navigated && pathname !== firstPath) setNavigated(true) // state update during render, no extra effect pass
  const transition = navigated || pathname !== firstPath ? (back ? 'page-back' : 'page-forward') : ''
  const path = pathname.replace(/\/$/, '') || '/'
  const nav = TAB_PATHS.includes(path) ? <BottomNav /> : OWNER_TABS.includes(path) ? <OwnerNav /> : null
  return (
    <>
      <MiniAppBar />
      {/* Keyed by path so every screen replays its entrance. The nav stays outside: a transform would break its position:fixed. */}
      <main key={pathname} className={`${transition} ${nav ? 'pb-28' : ''}`}>
        <ErrorBoundary>
          <Routes>
          <Route path="/" element={<Entry />} />
          <Route path="/customer" element={<RequireRole role="customer"><Outlet /></RequireRole>}>
            <Route index element={<Home />} />
            <Route path="bills" element={<Bills />} />
            <Route path="bills/:id" element={<BillDetails />} />
            <Route path="pay/:billId" element={<PayConfirm />} />
            <Route path="receipts/:id" element={<Receipt />} />
            <Route path="payments" element={<Payments />} />
            <Route path="family" element={<Family />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/owner" element={<RequireRole role="owner"><Suspense fallback={null}><Outlet /></Suspense></RequireRole>}>
            <Route index element={<owner.Dashboard />} />
            <Route path="subscribers" element={<owner.Subscribers />} />
            <Route path="subscribers/import" element={<owner.Import />} />
            <Route path="bills" element={<owner.Bills />} />
            <Route path="bills/issue" element={<owner.IssueBills />} />
            <Route path="collect" element={<owner.Collect />} />
            <Route path="collect/cash" element={<owner.Cash />} />
            <Route path="late" element={<owner.Late />} />
            <Route path="notifications" element={<owner.Notifications />} />
            <Route path="profile" element={<owner.Profile />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="*" element={<NotFound />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {nav}
    </>
  )
}
