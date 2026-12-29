import { useMemo } from 'react'
import { toast } from 'sonner'
import { useSaved } from '@/lib/state'
import { sizeOf } from './common'
import { tierRecord, type TierList, type TierRecord } from './tierModel'

const empty: TierRecord[] = []

export function useTierDrafts() {
  const [saved, store] = useSaved<TierRecord[]>('looks:tiers', empty)
  const lists = useMemo(
    () =>
      Array.isArray(saved)
        ? saved.flatMap((v) => {
            const record = tierRecord.safeParse(v)
            return record.success ? [record.data] : []
          })
        : [],
    [saved],
  )
  function save(list: TierList, key: string) {
    const next = [{ id: key, list, updated: Date.now() }, ...lists.filter((l) => l.id !== key)]
    if (sizeOf(next) > 445 * 1024) {
      toast.error('Export and remove older lists to make room.')
      return false
    }
    store(next)
    return true
  }
  return { lists, save, store }
}
