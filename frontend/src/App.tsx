import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { BottomNav } from './customer/components/parts'
import BillDetails from './customer/pages/BillDetails'
import Bills from './customer/pages/Bills'
import Family from './customer/pages/Family'
import Home from './customer/pages/Home'
import Notifications from './customer/pages/Notifications'
import PayConfirm from './customer/pages/PayConfirm'
import Payments from './customer/pages/Payments'
import Receipt from './customer/pages/Receipt'
import { Entry, NotFound } from './shared/pages'
import { getRole, type Role } from './shared/session'
import { MiniAppBar } from './shared/ui'

// Separate chunk: customers never download the dashboard (or its Excel library).
const OwnerApp = lazy(() => import('./owner/OwnerApp'))

/** Signed in with this role, or back to the sign-in screen. */
function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  return getRole() === role ? children : <Navigate to="/" replace />
}

const TAB_PATHS = ['/customer', '/customer/bills', '/customer/payments', '/customer/family']

export default function App() {
  const { pathname } = useLocation()
  const back = useNavigationType() === 'POP'
  // The first screen after a load or refresh appears without a slide.
  const [firstPath] = useState(pathname)
  const [navigated, setNavigated] = useState(false)
  if (!navigated && pathname !== firstPath) setNavigated(true) // state update during render, no extra effect pass
  const transition = navigated || pathname !== firstPath ? (back ? 'page-back' : 'page-forward') : ''
  const withNav = TAB_PATHS.includes(pathname.replace(/\/$/, ''))
  // The owner dashboard is full width with its own shell, so it sits outside the mini-app frame.
  if (pathname === '/owner' || pathname.startsWith('/owner/')) {
    return <RequireRole role="owner"><Suspense fallback={null}><OwnerApp /></Suspense></RequireRole>
  }
  return (
    <>
      <MiniAppBar />
      {/* Keyed by path so every screen replays its entrance. The nav stays outside: a transform would break its position:fixed. */}
      <main key={pathname} className={`${transition} ${withNav ? 'pb-28' : ''}`}>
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
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {withNav && <BottomNav />}
    </>
  )
}
