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

  // `fn` is a fresh closure every render, so it is deliberately not a dependency:
  // `current` (key + reload tick) is what decides when to refetch.
  useEffect(() => {
    let alive = true
    fn().then(
      (data) => alive && setResult({ for: current, data }),
      (error: Error) => alive && setResult({ for: current, error }),
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see comment above: `fn` is intentionally excluded
  }, [current])

  const fresh = result?.for === current ? result : undefined
  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data: fresh?.data, error: fresh?.error, reload }
}

/** `value`, but only after it stopped changing for `ms` (search boxes). */
export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
