import { ownerApi } from '../../api'
import { countAr, SUBSCRIBERS } from '../../shared/count'
import { formatAmount } from '../../shared/format'
import { Link } from 'react-router-dom'
import { clearRole } from '../../shared/session'
import { BoltIcon, SwitchIcon } from '../../shared/icons'
import { Card, DetailRow, ErrorState, Header, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { cycleSummary } from '../data'

/** Teammate's generator registration, read-only: README has no endpoint to edit the generator. */
export default function Profile() {
  const { data, error, reload } = useAsync(() => Promise.all([cycleSummary(), ownerApi.getSubscribers()]))
  return (
    <>
      <Header title="ملف المولدة" backTo="/owner" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {error ? <ErrorState error={error} onRetry={reload} /> : !data ? <Skeleton className="h-64 rounded-card" /> : (() => {
          const [s, subs] = data
          return (
            <>
              <div className="flex flex-col items-center gap-2 pt-2 text-center">
                <span className="grid size-16 place-items-center rounded-full bg-primary text-gold"><BoltIcon size={30} /></span>
                <h2 className="text-xl font-bold">{s.generator_name}</h2>
              </div>
              <Card className="px-4">
                <DetailRow label="المشتركون">{subs.length}</DetailRow>
                <DetailRow label="الخط الذهبي">{countAr(subs.filter((x) => x.line === 'golden').length, SUBSCRIBERS)}</DetailRow>
                <DetailRow label="مجموع الأمبيرات">{subs.reduce((a, x) => a + x.amps, 0)} أمبير</DetailRow>
                <DetailRow label="جباية الشهر" last>{formatAmount(s.collected_amount)}</DetailRow>
              </Card>
              <Link to="/" replace onClick={clearRole}
                className="pressable flex min-h-12 items-center justify-center gap-2 rounded-full bg-card font-semibold text-primary shadow-soft">
                <SwitchIcon size={18} />تبديل الحساب
              </Link>
              <p className="text-center text-xs text-muted">تعديل بيانات المولدة غير متاح في واجهة الخادم الحالية.</p>
            </>
          )
        })()}
      </div>
    </>
  )
}
