import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { isMock, resetMockData } from '../api'
import { GeneratorArt, LogoMark } from './art'
import { DEMO_ACCOUNTS, getRole, HOME, signIn, signOut } from './session'
import { Button, EmptyState } from './ui'

/** Demo only: restore the mock seed (e.g. after paying the demo bill). */
function resetDemo() {
  if (!window.confirm('إعادة بيانات العرض التجريبي إلى حالتها الأولى؟')) return
  resetMockData()
  localStorage.removeItem('amperi_mock_db_v1') // owner dashboard mock (src/owner/mock/mockServer.ts)
  signOut()
  window.location.reload()
}

/** Entry `/`: welcome + sign-in. The phone number decides customer or owner side. */
export function Entry() {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const role = getRole()
  if (role) return <Navigate to={HOME[role]} replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = signIn(phone)
    if (r) navigate(HOME[r], { replace: true })
    else setError(phone.trim() ? 'هذا الرقم غير مسجّل. جرّب أحد الحسابات التجريبية.' : 'أدخل رقم الهاتف.')
  }

  return (
    <div className="flex min-h-[calc(100dvh-44px)] flex-col px-6 pb-8">
      <div className="flex flex-1 flex-col items-center pt-6 text-center">
        <span className="grid size-24 place-items-center rounded-card bg-card shadow-soft"><LogoMark className="size-16" /></span>
        <h1 className="mt-3 text-display leading-tight font-bold text-primary">أمبيري</h1>
        <p className="mt-2 max-w-[280px] text-lg leading-8 text-ink/85">
          دفع اشتراك المولدات الأهلية بسهولة وأمان عبر سوبر كي
        </p>
        <div className="relative mt-10 grid w-full place-items-center py-4">
          <span aria-hidden="true" className="absolute inset-x-6 bottom-0 h-16 rounded-full bg-primary-50 blur-xl" />
          <GeneratorArt className="relative w-[78%] max-w-[270px]" />
        </div>
      </div>
      <div className="flex flex-col gap-3 pt-4">
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <label htmlFor="phone" className="text-sm font-semibold">رقم الهاتف</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="07XX XXX XXXX"
            value={phone} onChange={(e) => { setPhone(e.target.value); setError('') }}
            aria-invalid={Boolean(error)} aria-describedby={error ? 'phone-error' : undefined}
            className="min-h-12 rounded-full bg-card px-5 text-center text-lg font-semibold tracking-wider ring-1 ring-line outline-none placeholder:text-muted focus:ring-2 focus:ring-primary" />
          {error && <p id="phone-error" role="alert" className="text-center text-sm text-overdue">{error}</p>}
          <Button type="submit" className="w-full">تسجيل الدخول</Button>
        </form>
        <div className="flex flex-wrap items-center justify-center gap-x-1 text-sm text-muted">
          حسابات تجريبية:
          {DEMO_ACCOUNTS.map((a) => (
            <Button key={a.phone} variant="text" size="sm" onClick={() => { setPhone(a.phone); setError('') }}>
              {a.label} <span dir="ltr">{a.phone}</span>
            </Button>
          ))}
        </div>
        {isMock && (
          <Button variant="text" size="sm" className="self-center" onClick={resetDemo}>
            إعادة ضبط البيانات
          </Button>
        )}
      </div>
    </div>
  )
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="px-5 pt-16">
      <EmptyState heading icon={<LogoMark className="size-10" />} title={title} body={body}>
        <Button to="/" variant="outline" size="sm">العودة للبداية</Button>
      </EmptyState>
    </div>
  )
}

export const NotFound = () => (
  <Notice title="الصفحة غير موجودة" body="الرابط الذي فتحته غير صحيح أو لم يعد متاحاً." />
)
