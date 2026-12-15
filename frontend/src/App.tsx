import { Outlet, Route, Routes, useLocation } from 'react-router-dom'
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

function CustomerLayout() {
  const { pathname } = useLocation()
  const withNav = TAB_PATHS.includes(pathname.replace(/\/$/, ''))
  return (
    <div className={withNav ? 'pb-28' : ''}>
      <Outlet />
      {withNav && <BottomNav />}
    </div>
  )
}

export default function App() {
  return (
    <>
      <MiniAppBar />
      <Routes>
        <Route path="/" element={<Entry />} />
        <Route path="/customer" element={<CustomerLayout />}>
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
    </>
  )
}
