import { useCallback, useEffect, useState } from 'react'

/** Web Share API, falling back to the clipboard. Returns a toast message to show. */
export function useShare() {
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const share = useCallback(async (title: string, text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return // user closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setToast('تم نسخ التفاصيل')
    } catch {
      setToast('تعذّرت المشاركة على هذا الجهاز')
    }
  }, [])

  return { share, toast }
}
