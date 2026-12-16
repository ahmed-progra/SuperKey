import { useEffect, useState } from 'react'

/** A message for the shared <Toast>, cleared after 2.2 s. */
export function useToast() {
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])
  return [toast, setToast] as const
}
