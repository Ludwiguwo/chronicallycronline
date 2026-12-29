import { useMemo, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { api, errorMessage, json } from '@/lib/api'
import { useProfile, useRegion } from '@/lib/state'
import { readEntries, type Board, type Feeds } from './reports'

type Snapshot = {
  entries: Feeds[Board]
  checked: number
  error: string | null
  loading: boolean
}

const initial: Snapshot = { entries: [], checked: 0, error: null, loading: true }
const inactive = () => () => {}

// The global alert listener and a visible page share a request and poller.
// Scope each subscription to the account too, because 'mine' and 'liked' vary.
const feeds = new Map<string, ReturnType<typeof makeFeed>>()
function makeFeed(kind: Board, region: string) {
  const url = '/api/board/' + kind
  const refreshSeconds = kind === 'boss-health' ? 15 : 30
  const listeners = new Set<() => void>()
  let timer: number | undefined
  let snapshot = initial
  let request: AbortController | null = null
  function publish(next: Snapshot) {
    snapshot = next
    for (const notify of listeners) notify()
  }
  async function refresh() {
    window.clearTimeout(timer)
    request?.abort()
    const active = new AbortController()
    request = active
    publish({ ...snapshot, loading: true })
    try {
      const result = await api<unknown>(url + '?region=' + encodeURIComponent(region) + '&limit=500', {
        signal: AbortSignal.any([active.signal, AbortSignal.timeout(15_000)]),
        cache: 'no-store',
      })
      if (active.signal.aborted) return
      const checked = Date.now()
      const entries = readEntries(kind, result, region, checked)
      publish({ entries, checked, error: null, loading: false })
    } catch (error) {
      if (!active.signal.aborted) publish({ ...snapshot, loading: false, error: errorMessage(error) })
    } finally {
      if (request === active) {
        request = null
        if (listeners.size) timer = window.setTimeout(refresh, refreshSeconds * 1000)
      }
    }
  }
  function onVisible() {
    if (!document.hidden && !request && Date.now() - snapshot.checked > 5000) void refresh()
  }
  function subscribe(notify: () => void) {
    listeners.add(notify)
    if (listeners.size === 1) {
      document.addEventListener('visibilitychange', onVisible)
      window.addEventListener('online', onVisible)
      void refresh()
    }
    return () => {
      listeners.delete(notify)
      if (!listeners.size) {
        request?.abort()
        request = null
        window.clearTimeout(timer)
        document.removeEventListener('visibilitychange', onVisible)
        window.removeEventListener('online', onVisible)
        snapshot = initial
      }
    }
  }
  return { subscribe, snapshot: () => snapshot, refresh, refreshSeconds, url }
}

export function useBoard<K extends Board>(kind: K, active = true) {
  const region = useRegion()
  const profile = useProfile()
  const owner = profile?.id ?? 'guest'
  const [busy, setBusy] = useState(false)
  const feed = useMemo(() => {
    const key = [kind, region, owner].join(':')
    let value = feeds.get(key)
    if (!value) {
      value = makeFeed(kind, region)
      feeds.set(key, value)
    }
    return value
  }, [kind, region, owner])
  const snapshot = useSyncExternalStore(active ? feed.subscribe : inactive, feed.snapshot, () => initial)

  async function change(url: string, body: unknown, method: 'POST' | 'DELETE', success?: string) {
    if (busy || !profile) return false
    setBusy(true)
    try {
      await json(url, body, method)
      if (success) toast.success(success)
      await feed.refresh()
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    } finally {
      setBusy(false)
    }
  }
  return {
    ...snapshot,
    entries: snapshot.entries as Feeds[K],
    signedIn: !!profile,
    busy,
    region,
    refresh: feed.refresh,
    refreshSeconds: feed.refreshSeconds,
    add: (data: Feeds[K][number]['data']) => change(feed.url, { region, data }, 'POST', 'Report added to ' + region),
    remove: (id: string) => change(feed.url + '/' + encodeURIComponent(id), {}, 'DELETE', 'Report removed'),
    confirm: (id: string) => change(feed.url + '/' + encodeURIComponent(id) + '/like', {}, 'POST'),
  }
}
