import { create } from 'zustand'
import { api } from '@/lib/api'

type Result = { delta?: number; error?: boolean }
export const useDifference = create<Result>(() => ({}))
let checking: Promise<void> | undefined
export function checkClock() {
  if (!checking)
    checking = (async () => {
      try {
        const start = Date.now()
        const result = await api<{ now: number }>('/api/time', { cache: 'no-store', signal: AbortSignal.timeout(6000) })
        const end = Date.now()
        if (!Number.isFinite(result.now) || end - start > 6000 || end < start) throw new Error('Unreliable timing')
        useDifference.setState({ delta: (end + start) / 2 - result.now, error: false })
      } catch {
        useDifference.setState({ delta: undefined, error: true })
      }
    })().finally(() => {
      checking = undefined
    })
  return checking
}
