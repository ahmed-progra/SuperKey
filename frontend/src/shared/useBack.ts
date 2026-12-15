import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** Go back in history; on a deep link with no history, go to `fallback` instead. */
export function useBack(fallback: string) {
  const navigate = useNavigate()
  const { key } = useLocation()
  return useCallback(() => {
    if (key !== 'default') navigate(-1)
    else navigate(fallback, { replace: true })
  }, [key, navigate, fallback])
}
