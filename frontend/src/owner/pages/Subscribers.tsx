import { useState, type FormEvent } from 'react'
import { ownerApi, type Line, type Subscriber, type SubscriberInput } from '../../api'
import { positiveInteger, isValidPhone, normalizePhone } from '../../shared/csv'
import { errorMessage, lineLabel } from '../../shared/format'
import { CoinsIcon, PlusIcon, SearchIcon, TrashIcon, UploadIcon, UsersIcon } from '../../shared/icons'
import { Banner, Button, Chips, EmptyState, ErrorState, Field, inputCls, Ltr, Sheet, Skeleton, StatusPill, Toast } from '../../shared/ui'
import { useAsync, useDebounced } from '../../shared/useAsync'
import { useToast } from '../../shared/useToast'
import { ListCard, PageTitle, StatStrip } from '../components/parts'

type LineFilter = 'all' | Line
const LINES: { value: LineFilter; label: string }[] = [
  { value: 'all', label: 'جميع الخطوط' }, { value: 'golden', label: 'الخط الذهبي' }, { value: 'normal', label: 'الخط العادي' },
]

export default function Subscribers() {
  const [search, setSearch] = useState('')
  const [line, setLine] = useState<LineFilter>('all')
  const q = useDebounced(search.trim())
  const { data, error, reload } = useAsync(() => ownerApi.getSubscribers(q), q)
  const [open, setOpen] = useState<Subscriber | 'new' | null>(null)
  const [toast, setToast] = useToast()

  const shown = data?.filter((s) => line === 'all' || s.line === line)
  const all = shown ?? []
  return (
    <div className="flex flex-col gap-4 px-5">
      <PageTitle title="المشتركون">
        <Button size="sm" icon={<PlusIcon size={18} />} onClick={() => setOpen('new')}>إضافة</Button>
      </PageTitle>

      {!error && (!data ? <Skeleton className="h-20 rounded-card" /> : <StatStrip items={[
        { label: 'المشتركون', value: String(all.length) },
        { label: 'الخط الذهبي', value: String(all.filter((s) => s.line === 'golden').length) },
        { label: 'أمبير', value: String(all.reduce((a, s) => a + s.amps, 0)) },
      ]} />)}

      <div className="relative">
        <SearchIcon size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
        <input type="search" aria-label="بحث بالاسم أو رقم الهاتف" placeholder="بحث بالاسم أو رقم الهاتف"
          value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputCls} ps-11`} />
      </div>
      <Chips label="تصفية حسب الخط" options={LINES} value={line} onChange={setLine} />
      <Button to="/owner/subscribers/import" variant="outline" size="sm" icon={<UploadIcon size={18} />}>استيراد من ملف CSV</Button>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !shown ? (
        [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-card" />)
      ) : shown.length === 0 ? (
        <EmptyState icon={<UsersIcon size={28} />} title={q || line !== 'all' ? 'لا يوجد مشتركون مطابقون' : 'لا يوجد مشتركون بعد'}
          body="أضف مشتركاً جديداً أو استورد قائمة من ملف CSV." />
      ) : (
        <ListCard>
          {shown.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => setOpen(s)} className="pressable flex min-h-16 w-full items-center gap-3 py-2 text-start">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{s.name}</span>
                  <span className="block truncate text-xs text-muted"><Ltr>{s.phone}</Ltr> · {s.amps} أمبير · {lineLabel(s.line)}</span>
                </span>
                {s.current_bill_status
                  ? <StatusPill bill={{ status: s.current_bill_status, is_overdue: false }} className="px-2 py-0.5" />
                  : <span className="text-xs text-muted">لا فاتورة</span>}
              </button>
            </li>
          ))}
        </ListCard>
      )}
      <div className="h-2" />

      {open && (
        <SubscriberSheet subscriber={open === 'new' ? null : open} onClose={() => setOpen(null)}
          onDone={(msg) => { setOpen(null); setToast(msg); reload() }} />
      )}
      <Toast message={toast} />
    </div>
  )
}

/** Add / edit form; for an existing subscriber also cash and delete. */
function SubscriberSheet({ subscriber: s, onClose, onDone }: { subscriber: Subscriber | null; onClose: () => void; onDone: (msg: string) => void }) {
  const [f, setF] = useState({ name: s?.name ?? '', phone: s?.phone ?? '', amps: s ? String(s.amps) : '', line: s?.line ?? 'normal' as Line })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof f, string>>>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const phone = normalizePhone(f.phone)
    const amps = positiveInteger(f.amps)
    const v: typeof errors = {}
    if (!f.name.trim()) v.name = 'الاسم مطلوب'
    if (!isValidPhone(phone)) v.phone = 'رقم الهاتف يبدأ بـ 07 ويتكون من 11 رقماً'
    if (!amps) v.amps = 'أدخل عدد أمبيرات صحيحاً'
    setErrors(v)
    if (Object.keys(v).length) {
      const fields = e.currentTarget.querySelectorAll('input')
      fields[v.name ? 0 : v.phone ? 1 : 2]?.focus()
      return
    }
    const body: SubscriberInput = { name: f.name.trim(), phone, amps, line: f.line }
    setBusy('save')
    setApiError(null)
    try {
      if (s) await ownerApi.updateSubscriber(s.id, body)
      else await ownerApi.createSubscriber(body)
      onDone(s ? 'تم تحديث بيانات المشترك' : 'تمت إضافة المشترك')
    } catch (er) {
      setApiError(errorMessage(er, 'تعذّر حفظ المشترك. حاول مرة أخرى.'))
      setBusy(null)
    }
  }

  async function remove() {
    if (!s || busy) return
    setBusy('delete')
    setApiError(null)
    try {
      await ownerApi.deleteSubscriber(s.id)
      onDone(`تم حذف ${s.name}`)
    } catch (er) {
      setApiError(errorMessage(er, 'تعذّر حذف المشترك.'))
      setBusy(null)
      setConfirmDelete(false)
    }
  }

  return (
    <Sheet title={s ? s.name : 'إضافة مشترك جديد'} onClose={onClose} dismissible={!busy}>
      {(close) => (
        <form onSubmit={save} noValidate className="flex flex-col gap-4 pb-1">
          <Field label="الاسم الكامل" error={errors.name}>
            <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!errors.name} autoComplete="off" className={inputCls} />
          </Field>
          <Field label="رقم الهاتف" error={errors.phone}>
            <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} aria-invalid={!!errors.phone}
              type="tel" inputMode="tel" dir="ltr" placeholder="07XXXXXXXXX" className={`${inputCls} text-end`} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="عدد الأمبيرات" error={errors.amps}>
              <input value={f.amps} onChange={(e) => setF({ ...f, amps: e.target.value })} aria-invalid={!!errors.amps}
                type="text" inputMode="numeric" className={inputCls} />
            </Field>
            <Field label="نوع الخط">
              <select value={f.line} onChange={(e) => setF({ ...f, line: e.target.value as Line })} className={inputCls}>
                <option value="normal">عادي</option>
                <option value="golden">ذهبي</option>
              </select>
            </Field>
          </div>
          {s && <p className="text-xs text-muted">الفواتير الصادرة سابقاً تحتفظ بأمبيراتها وسعرها.</p>}
          {apiError && <Banner tone="overdue" alert>{apiError}</Banner>}
          <Button type="submit" loading={busy === 'save'} disabled={busy === 'delete'} className="w-full">{s ? 'حفظ التعديلات' : 'إضافة المشترك'}</Button>
          {s && (
            <div className="grid grid-cols-2 gap-2">
              <Button to={`/owner/collect/cash?subscriber=${s.id}`} variant="outline" size="sm" icon={<CoinsIcon size={18} />}>دفع نقدي</Button>
              {confirmDelete ? (
                <Button size="sm" className="bg-overdue! text-on-primary" loading={busy === 'delete'} onClick={remove}>تأكيد الحذف</Button>
              ) : (
                <Button variant="outline" size="sm" className="text-overdue!" icon={<TrashIcon size={18} />} onClick={() => setConfirmDelete(true)}>حذف</Button>
              )}
            </div>
          )}
          <Button variant="text" size="sm" onClick={close} disabled={!!busy}>إلغاء</Button>
        </form>
      )}
    </Sheet>
  )
}
