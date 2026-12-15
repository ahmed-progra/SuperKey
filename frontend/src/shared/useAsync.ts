import { useCallback, useEffect, useState } from 'react'

/**
 * Runs `fn` on mount and whenever `key` changes. No cache: every mount refetches,
 * so screens always show fresh data after a payment.
 * While a request is in flight both `data` and `error` are undefined (→ skeleton).
 */
export function useAsync<T>(fn: () => Promise<T>, key: string | number = '') {
  const [tick, setTick] = useState(0)
  const [result, setResult] = useState<{ for: string; data?: T; error?: Error }>()
  const current = `${key}#${tick}`

  useEffect(() => {
    let alive = true
    fn().then(
      (data) => alive && setResult({ for: current, data }),
      (error: Error) => alive && setResult({ for: current, error }),
    )
    return () => {
      alive = false
    }
    // fn is recreated each render; `current` (key + reload tick) is the real trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])

  const fresh = result?.for === current ? result : undefined
  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data: fresh?.data, error: fresh?.error, loading: !fresh, reload }
}
