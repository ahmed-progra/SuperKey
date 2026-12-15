import { isMock, resetMockData } from '../api'
import { Button, Card } from './ui'

/** Demo only: restore the mock seed (e.g. after paying the demo bill). */
function resetDemo() {
  if (!window.confirm('إعادة بيانات العرض التجريبي إلى حالتها الأولى؟')) return
  resetMockData()
  window.location.reload()
}

/** Entry `/`: the board's welcome screen. */
export function Entry() {
  return (
    <main className="flex min-h-[calc(100dvh-44px)] flex-col px-6 pb-8">
      <div className="flex flex-1 flex-col items-center pt-6 text-center">
        <img src="/assets/logo-mark.png" alt="" className="size-24 rounded-card object-contain shadow-soft" />
        <h1 className="mt-3 text-display leading-tight font-bold text-primary">أمبيري</h1>
        <p className="mt-2 max-w-[280px] text-lg leading-8 text-ink/85">
          دفع اشتراك المولدات الأهلية بسهولة وأمان عبر سوبر كي
        </p>
        <div className="relative mt-10 grid w-full place-items-center py-4">
          <span aria-hidden="true" className="absolute inset-x-6 bottom-0 h-16 rounded-full bg-primary-50 blur-xl" />
          <img src="/assets/generator.png" alt="مولدة كهرباء أهلية" className="relative w-[78%] max-w-[270px] object-contain img-soft" />
        </div>
      </div>
      <div className="flex flex-col gap-3 pt-4">
        <Button to="/customer" className="w-full">أنا مشترك</Button>
        <Button to="/owner" variant="outline" className="w-full">أنا صاحب مولدة</Button>
        {isMock && (
          <Button variant="text" size="sm" className="self-center" onClick={resetDemo}>
            إعادة ضبط البيانات
          </Button>
        )}
      </div>
    </main>
  )
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <main className="px-5 pt-16">
      <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <img src="/assets/logo-mark.png" alt="" className="size-16 object-contain" />
        <h1 className="text-lg font-bold">{title}</h1>
        <p className="text-sm leading-6 text-muted">{body}</p>
        <Button to="/" variant="outline" size="sm">العودة للبداية</Button>
      </Card>
    </main>
  )
}

export const OwnerStub = () => (
  <Notice title="واجهة صاحب المولدة — قيد التطوير" body="هذا الجزء يعمل عليه فريق آخر وسيكون متاحاً قريباً." />
)

export const NotFound = () => (
  <Notice title="الصفحة غير موجودة" body="الرابط الذي فتحته غير صحيح أو لم يعد متاحاً." />
)
