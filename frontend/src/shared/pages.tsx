import { Link, Navigate } from 'react-router-dom'
import { isMock, resetMockData } from '../api'
import { GeneratorArt, LogoMark } from './art'
import { BoltIcon, ForwardIcon, HomeIcon } from './icons'
import { clearRole, getRole, HOME, setRole, type Role } from './session'
import { Button, EmptyState } from './ui'

/** Demo only: restore the shared mock seed for both sides. */
async function resetDemo() {
  if (!window.confirm('إعادة بيانات العرض التجريبي إلى حالتها الأولى؟')) return
  try {
    await resetMockData()
  } catch {
    window.alert('تعذّرت إعادة ضبط بيانات العرض. تحقّق من إعدادات التخزين.')
    return
  }
  clearRole()
  window.location.reload()
}

const ROLES: { role: Role; title: string; body: string; icon: typeof HomeIcon }[] = [
  { role: 'customer', title: 'أنا مشترك', body: 'فواتيري، الدفع عبر سوبر كي، الإيصالات', icon: HomeIcon },
  { role: 'owner', title: 'أنا صاحب المولدة', body: 'المشتركون، إصدار الفواتير، التحصيل', icon: BoltIcon },
]

/** Entry `/`: pick a side. The choice is remembered, so the app reopens on it until «تبديل الحساب». */
export function Entry() {
  const role = getRole()
  if (role) return <Navigate to={HOME[role]} replace />

  return (
    <div className="flex min-h-[calc(100dvh-44px)] flex-col px-6 pb-8">
      <div className="flex flex-1 flex-col items-center pt-6 text-center">
        <span className="grid size-24 place-items-center rounded-card bg-card shadow-soft"><LogoMark className="size-16" /></span>
        <h1 className="mt-3 text-display leading-tight font-bold text-primary">أمبيري</h1>
        <p className="mt-2 max-w-[280px] text-lg leading-8 text-ink/85">
          دفع اشتراك المولدات الأهلية بسهولة وأمان عبر سوبر كي
        </p>
        <div className="relative mt-8 grid w-full place-items-center py-2">
          <span aria-hidden="true" className="absolute inset-x-6 bottom-0 h-16 rounded-full bg-primary-50 blur-xl" />
          <GeneratorArt className="relative w-[64%] max-w-[230px]" />
        </div>
      </div>
      <nav aria-label="اختر نوع الحساب" className="flex flex-col gap-3 pt-6">
        {ROLES.map(({ role, title, body, icon: Icon }) => (
          <Link key={role} to={HOME[role]} replace onClick={() => setRole(role)}
            className="pressable flex min-h-20 items-center gap-4 rounded-card bg-card p-4 text-start shadow-soft">
            <span className={`grid size-12 shrink-0 place-items-center rounded-full ${role === 'owner' ? 'bg-primary text-gold' : 'bg-primary-50 text-primary'}`}>
              <Icon size={24} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold">{title}</span>
              <span className="block text-sm text-muted">{body}</span>
            </span>
            <ForwardIcon size={20} className="shrink-0 text-muted" />
          </Link>
        ))}
        {isMock && (
          <Button variant="text" size="sm" className="self-center" onClick={resetDemo}>
            إعادة ضبط البيانات
          </Button>
        )}
      </nav>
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
