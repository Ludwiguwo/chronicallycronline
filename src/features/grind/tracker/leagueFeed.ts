import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage } from '@/lib/api'
import { classNames } from '@/lib/classes'
import { useProfile } from '@/lib/state'
import { readBoard, type Region, type BoardEntry } from '../session'
import { useGrind } from '../state'

type Batch = { entries: unknown[]; next?: { before: number; cursor: string } }
/** Keyset pagination keeps a long league from silently truncating to recent posts.
 * Server filtering and the parser each exclude unranked and other-region data. */
export async function readCompetition(
  region: Region,
  signal: AbortSignal,
  read: (path: string, signal: AbortSignal) => Promise<Batch> = (path, s) => api<Batch>(path, { signal: s }),
) {
  const results: BoardEntry[] = []
  const seen = new Set<string>()
  const path = '/api/board/grind?league=1&ranked=1&region=' + region + '&limit=500'
  let suffix = '',
    omitted = 0
  const visited = new Set<string>()
  while (!signal.aborted) {
    const batch = await read(path + suffix, signal)
    const rows = readBoard(batch, region, classNames)
    omitted += rows.omitted
    for (const e of rows.entries) {
      const key = e.userId + '/' + e.data.key
      if (e.data.unranked || seen.has(key)) continue
      seen.add(key)
      results.push(e)
    }
    if (!batch.next) break
    const { before, cursor } = batch.next
    if (
      !Number.isSafeInteger(before) ||
      typeof cursor !== 'string' ||
      !/^[-\w]{1,80}$/.test(cursor) ||
      visited.has(cursor)
    )
      throw Error('Unable to verify the next page of standings.')
    visited.add(cursor)
    suffix = '&before=' + before + '&cursor=' + encodeURIComponent(cursor)
  }
  return { results, omitted }
}
type Load = {
  scope: string
  results: BoardEntry[]
  omitted: number
  updated?: number
  error?: string
  loading: boolean
}
const empty: BoardEntry[] = []
export function useLeagueFeed() {
  const { region, boardVersion } = useGrind()
  const identity = useProfile()?.id ?? ''
  const scope = identity + '/' + region
  const [state, save] = useState<Load>()
  const [serial, bump] = useState(0)
  const refresh = useCallback(() => bump((t) => t + 1), [])
  useEffect(() => {
    function visible() {
      if (!document.hidden) refresh()
    }
    const id = window.setInterval(visible, 60000)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [refresh])
  useEffect(() => {
    let live = true
    const control = new AbortController()
    const timeout = window.setTimeout(() => control.abort(), 30000)
    const initial = { scope, results: empty, omitted: 0 }
    save((s) => ({ ...((s?.scope === scope && s) || initial), loading: true }))
    readCompetition(region, control.signal)
      .then((result) => {
        if (control.signal.aborted) throw Error('League refresh timed out.')
        if (live) save({ ...result, scope, updated: Date.now(), loading: false })
      })
      .catch((error) => {
        if (live)
          save((s) => ({ ...((s?.scope === scope && s) || initial), loading: false, error: errorMessage(error) }))
      })
      .finally(() => window.clearTimeout(timeout))
    return () => {
      live = false
      control.abort()
      window.clearTimeout(timeout)
    }
  }, [serial, boardVersion, scope, region])
  return {
    refresh,
    ...(state?.scope === scope ? state : { scope, results: empty, omitted: 0, loading: true }),
  } as Load & { refresh: () => void }
}
