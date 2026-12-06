import { useCallback } from 'react'
import { useSearchParams } from '@/analytics-workspace/router'

export function useUrlState() {
  const [searchParams, setSearchParams] = useSearchParams()

  const setParam = useCallback((key: string, value?: string | null) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (!value || value === 'all') next.delete(key)
      else next.set(key, value)
      return next
    }, { replace: true })
  }, [setSearchParams])

  const setParams = useCallback((values: Record<string, string | null | undefined>) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      Object.entries(values).forEach(([key, value]) => {
        if (!value || value === 'all') next.delete(key)
        else next.set(key, value)
      })
      return next
    }, { replace: true })
  }, [setSearchParams])

  return { searchParams, setParam, setParams }
}
