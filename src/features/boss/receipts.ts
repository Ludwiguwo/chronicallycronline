import { createStore, update, type UseStore } from 'idb-keyval'

// Device-local, short-lived event IDs. No message bodies or profile data.
const storageKey = 'boss:recent-alerts'
const lifetime = 5 * 60_000
const capacity = 128
const fresh = (at: number, now: number) => Number.isFinite(at) && at <= now && now - at < lifetime

function receipts(now: number): Map<string, number> | null {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(storageKey)
  } catch {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return new Map(
        Object.entries(parsed)
          .filter(([, at]) => fresh(at, now))
          .slice(-capacity),
      )
    }
  } catch {
    // Replace a malformed cache on the next successful claim.
  }
  return new Map()
}

function record(log: Map<string, number> | null, id: string, now: number) {
  if (!log) return false
  try {
    log.set(id, now)
    window.localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries([...log].slice(-capacity))))
    return true
  } catch {
    return false
  }
}

// A storage event can arrive in another renderer after a Web Lock is
// released. Read and write the receipt in one IndexedDB transaction so two
// active tabs cannot both claim an event from their localStorage snapshots.
let receiptDatabase: UseStore | undefined
async function takeReceipt(id: string): Promise<boolean | undefined> {
  try {
    if (typeof indexedDB === 'undefined') return
    const store = (receiptDatabase ??= createStore('cronline-receipts', 'alerts'))
    let taken = false
    await update<[string, number][]>(
      'recent',
      (previous) => {
        const now = Date.now()
        const valid = Array.isArray(previous)
          ? previous.filter((pair) => Array.isArray(pair) && typeof pair[0] === 'string' && fresh(pair[1], now))
          : []
        if (valid.some(([key]) => key === id)) return valid
        taken = true
        return [...valid.slice(1 - capacity), [id, now]]
      },
      store,
    )
    return taken
  } catch {
    // Private browsing or a full device may disallow IndexedDB.
    return undefined
  }
}

// Fall back to Web Locks with local storage or a same-origin channel.
export function createAlertGate() {
  const memory = new Map<string, number>()
  const pending = new Map<string, string>()
  let channel: BroadcastChannel | undefined
  function remember(id: string, at: number) {
    const now = Date.now()
    memory.set(id, Math.max(at, memory.get(id) ?? 0))
    for (const [key, time] of memory) if (!fresh(time, now) || memory.size > capacity) memory.delete(key)
  }
  function send(message: object) {
    try {
      channel?.postMessage(message)
    } catch {
      /* The tab can be closing. */
    }
  }
  function connect() {
    if (channel || typeof window === 'undefined') return
    try {
      if (!window.BroadcastChannel) return
      channel = new window.BroadcastChannel('chronicallycronline-alerts')
      channel.onmessage = ({ data }) => {
        if (!data || typeof data.id !== 'string' || !fresh(data.at, Date.now())) return
        const { id, at, ticket, type } = data
        if (type === 'sent') {
          remember(id, at)
          return
        }
        if (type !== 'bid' || typeof ticket !== 'string') return
        const sent = memory.get(id)
        if (sent && fresh(sent, Date.now())) {
          send({ type: 'sent', id, at: sent })
          return
        }
        const own = pending.get(id)
        if (!own) return
        if (ticket < own) pending.set(id, '')
        else if (ticket > own) send({ type: 'bid', id, ticket: own, at: Date.now() })
      }
    } catch {
      /* The in-memory gate still protects this tab. */
    }
  }

  async function run(id: string, deliver: () => void): Promise<boolean> {
    if (!id || pending.has(id) || fresh(memory.get(id) ?? NaN, Date.now())) return false
    const ticket = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + '-' + Date.now()
    pending.set(id, ticket)
    async function claim(locked: boolean) {
      let now = Date.now()
      const log = receipts(now)
      if (log?.has(id) || fresh(memory.get(id) ?? NaN, now)) return false
      if (!locked || !record(log, id, now)) {
        connect()
        if (channel) {
          send({ type: 'bid', id, ticket, at: now })
          await new Promise((resolve) => setTimeout(resolve, 85))
        }
        now = Date.now()
        const current = receipts(now)
        if (!pending.get(id) || current?.has(id) || fresh(memory.get(id) ?? NaN, now)) return false
        record(current, id, now)
      }
      remember(id, now)
      send({ type: 'sent', id, at: now })
      deliver()
      return true
    }
    try {
      // Prefer a visible tab, where the user is more likely to have unlocked
      // playback. A background-only session can still claim the same event.
      if (typeof document !== 'undefined' && document.hidden) await new Promise((resolve) => setTimeout(resolve, 120))
      const acquired = await takeReceipt(id)
      if (acquired !== undefined) {
        if (!acquired) return false
        const now = Date.now()
        remember(id, now)
        send({ type: 'sent', id, at: now })
        deliver()
        return true
      }
      let claimed = false
      try {
        if (typeof navigator !== 'undefined' && navigator.locks) {
          return await navigator.locks.request('boss-alerts', () => {
            claimed = true
            return claim(true)
          })
        }
      } catch (error) {
        if (claimed) throw error
      }
      return await claim(false)
    } finally {
      pending.delete(id)
    }
  }
  return {
    run,
    close: () => {
      channel?.close()
      channel = undefined
    },
  }
}

export const runAlertOnce = createAlertGate().run
