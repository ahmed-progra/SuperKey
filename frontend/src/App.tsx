import { useState } from 'react'
import { Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { BottomNav } from './customer/components/parts'
import BillDetails from './customer/pages/BillDetails'
import Bills from './customer/pages/Bills'
import Family from './customer/pages/Family'
import Home from './customer/pages/Home'
import Notifications from './customer/pages/Notifications'
import PayConfirm from './customer/pages/PayConfirm'
import Payments from './customer/pages/Payments'
import Receipt from './customer/pages/Receipt'
import { Entry, NotFound, OwnerStub } from './shared/pages'
import { MiniAppBar } from './shared/ui'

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
  return (
    <>
      <MiniAppBar />
      {/* Keyed by path so every screen replays its entrance. The nav stays outside: a transform would break its position:fixed. */}
      <main key={pathname} className={`${transition} ${withNav ? 'pb-28' : ''}`}>
        <Routes>
          <Route path="/" element={<Entry />} />
          <Route path="/customer">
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
          <Route path="/owner/*" element={<OwnerStub />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {withNav && <BottomNav />}
    </>
  )
}
