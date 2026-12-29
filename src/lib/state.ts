import { useCallback, useRef, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react'
import { create } from 'zustand'
import { clearLibrary, stopSound } from './soundLibrary'
import { toast } from 'sonner'
import { api, ApiError, errorMessage, json } from './api'

export const regionNames = {
  EU: 'Europe',
  NA: 'North America',
  SEA: 'Southeast Asia',
  MENA: 'Turkey & MENA',
  SA: 'South America',
  KR: 'Korea',
  JP: 'Japan',
  TW: 'Taiwan',
  RU: 'Russia',
  TH: 'Thailand',
}
export type Region = keyof typeof regionNames
export const regions = Object.keys(regionNames) as Region[]
export type Profile = { id: string; name: string; avatar?: string; discord?: boolean }
type SavedRecord = { key: string; value: unknown; version: number }
type Session = { profile: Profile | null; discord: boolean; records?: SavedRecord[] }
export type SaveConflict = { owner: string; local: SavedRecord[]; server: SavedRecord[] }
type Auth = {
  profile: Profile | null
  ready: boolean
  discord: boolean
  offline: boolean
  pending: number
  conflict?: SaveConflict
}
export const useAuth = create<Auth>(() => ({ profile: null, ready: false, discord: false, offline: false, pending: 0 }))
export const useProfile = () => useAuth((s) => s.profile)

const prefix = 'cronline:2:'
const accountSignal = prefix + 'account-change'
let sessionRevision = 0
const listeners = new Map<string, Set<() => void>>()
type StoreRecord = { value: unknown; version: number; dirty: boolean }
const data = new Map<string, StoreRecord>()
const keyFor = (id: string, key: string) => prefix + id + ':' + key
const owner = () => useAuth.getState().profile?.id ?? 'guest'
const notify = (key: string) => listeners.get(key)?.forEach((listener) => listener())
const refresh = () => listeners.forEach((set) => set.forEach((fn) => fn()))
const allowedKey = (key: string) => key.length > 0 && key.length <= 150 && !/[\x00-\x1f]/.test(key)

function remember(id: string, key: string, record: StoreRecord) {
  data.set(keyFor(id, key), record)
  try {
    localStorage.setItem(keyFor(id, key), JSON.stringify(record))
  } catch {
    toast.error('Device storage is full. Export a backup from Settings.', { id: 'cc-storage' })
  }
}
function loadLocal(id: string) {
  const start = keyFor(id, '')
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const full = localStorage.key(i)
      if (!full?.startsWith(start)) continue
      let record
      try {
        record = JSON.parse(localStorage.getItem(full) ?? 'null')
      } catch {
        continue
      }
      if (record && typeof record === 'object' && 'value' in record && Number.isInteger(record.version))
        data.set(full, record)
    }
  } catch {
    toast.warning('Some device data was unavailable. Check your browser storage settings.', { id: 'cc-read' })
  }
}
function forOwner(id: string) {
  const start = keyFor(id, '')
  return Array.from(data.entries())
    .filter(([k]) => k.startsWith(start))
    .map(([k, r]) => ({ key: k.slice(start.length), record: r }))
}
function updatePending() {
  const user = owner()
  useAuth.setState({ pending: user === 'guest' ? 0 : forOwner(user).filter(({ record }) => record.dirty).length })
}
function switchProfile(session: Session, copyGuest = false) {
  ++sessionRevision
  const id = session.profile?.id ?? 'guest'
  loadLocal(id)
  if (session.profile) {
    for (const { key, value, version } of session.records ?? []) {
      const local = data.get(keyFor(id, key))
      if (!local?.dirty && (!local || local.version < version)) remember(id, key, { value, version, dirty: false })
    }
    if (copyGuest) {
      // Journal buckets and closet photos belong to one library each. Mixing
      // only some of them into an existing account can duplicate entries.
      const hasJournal = forOwner(id).some((e) => e.key.startsWith('grind.sessions.'))
      const hasCloset = data.has(keyFor(id, 'looks:closet'))
      for (const { key, record } of forOwner('guest')) {
        if (hasJournal && key.startsWith('grind.sessions.')) continue
        if (hasCloset && key.startsWith('looks:photos:')) continue
        if (!data.has(keyFor(id, key))) remember(id, key, { value: record.value, version: 0, dirty: true })
      }
    }
  }
  useAuth.setState({
    profile: session.profile,
    ready: true,
    offline: false,
    discord: session.discord,
    conflict: undefined,
  })
  refresh()
  updatePending()
  scheduleSync(0)
}

function signalAccount(action: 'refresh' | 'logout' | 'delete', id: string) {
  try {
    localStorage.setItem(accountSignal, JSON.stringify({ action, id, nonce: crypto.randomUUID() }))
  } catch {
    /* Browser storage may be disabled. Session cookies still apply on reload. */
  }
}
function endSession(id: string, remove = false) {
  if (owner() === id) {
    clearTimeout(timer)
    switchProfile({ profile: null, discord: useAuth.getState().discord })
  }
  stopSound(id)
  if (remove) clearLocal(id)
}
export async function initialize() {
  const revision = ++sessionRevision
  loadLocal('guest')
  try {
    const session = await api<Session>('/api/session', { signal: AbortSignal.timeout(5000) })
    if (revision === sessionRevision) switchProfile(session)
  } catch {
    if (revision === sessionRevision) {
      useAuth.setState({ ready: true, offline: true })
      refresh()
    }
  }
}
export async function authenticate(mode: 'login' | 'register', name: string, password: string, copyGuest: boolean) {
  switchProfile(await json<Session>('/api/' + mode, { name, password }), copyGuest)
  signalAccount('refresh', owner())
}
export async function logout() {
  const id = owner()
  await sync()
  if (useAuth.getState().pending && !useAuth.getState().offline) await sync()
  if (owner() !== id) return
  await json('/api/logout', {})
  endSession(id)
  signalAccount('logout', id)
}
export async function removeAccount() {
  const id = owner()
  await json('/api/account', { confirm: 'DELETE' }, 'DELETE')
  endSession(id, true)
  signalAccount('delete', id)
}
function clearLocal(id: string) {
  stopSound(id)
  if (typeof indexedDB !== 'undefined')
    void clearLibrary(id).catch(() => toast.warning('Please clear local sounds in browser site storage.'))
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith('backup:' + keyFor(id, 'conflict:'))) localStorage.removeItem(k)
    }
  } catch {
    /* no persistent storage */
  }
  for (const { key } of forOwner(id)) {
    const full = keyFor(id, key)
    data.delete(full)
    try {
      localStorage.removeItem(full)
    } catch {
      /* in-memory fallback */
    }
  }
}
export function clearGuest() {
  clearLocal('guest')
  refresh()
}
export async function updateName(name: string) {
  const result = await json<{ profile: Profile }>('/api/account', { name }, 'PATCH')
  useAuth.setState({ profile: result.profile })
  signalAccount('refresh', result.profile.id)
}
let timer: ReturnType<typeof setTimeout> | undefined
let retry = 0
function scheduleSync(delay = 300) {
  if (owner() === 'guest') return
  clearTimeout(timer)
  timer = setTimeout(() => void sync(), delay)
}
let saving: Promise<void> | undefined
// Changes to a single library travel together. A server never sees a timer
// reset without the corresponding run, or just part of a journal import.
function library(key: string) {
  if (/^(grind\.(sessions\.|timer\.)|companion\.(activity|draft|unfinished)\.)/.test(key)) return 'run'
  if (key === 'looks:closet' || key.startsWith('looks:photos:')) return 'closet'
  return 'entry:' + key
}
type Pending = { key: string; record: StoreRecord }
function toEntries(rows: Pending[]) {
  return rows.map(({ key, record: { value, version } }) => ({ key, value, version }))
}
function dirtyGroups(id: string) {
  const groups = new Map<string, Pending[]>()
  for (const entry of forOwner(id)) {
    if (!entry.record.dirty) continue
    const name = library(entry.key)
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name)!.push(entry)
  }
  return groups
}
async function push() {
  const id = owner()
  if (id === 'guest' || useAuth.getState().conflict) return
  for (const [name, rows] of dirtyGroups(id)) {
    if (owner() !== id) break
    // A previous request may have been in flight during a local move.
    if (rows.some(({ key, record }) => data.get(keyFor(id, key)) !== record)) continue
    const local = toEntries(rows)
    try {
      const result = await json<{ versions: { key: string; version: number }[] }>(
        '/api/records/batch',
        { userId: id, records: local },
        'PUT',
      )
      if (owner() !== id) break
      retry = 0
      for (const [i, { key, record }] of rows.entries()) {
        const current = data.get(keyFor(id, key))
        if (current)
          remember(id, key, { value: current.value, dirty: current !== record, version: result.versions[i].version })
      }
      useAuth.setState({ offline: false })
    } catch (error) {
      if (owner() !== id) break
      if (error instanceof ApiError && error.status === 409) {
        // Keep the entire unsent group locally until the player chooses.
        const { server } = error.details as { server: SavedRecord[] }
        const current = dirtyGroups(id).get(name) ?? []
        if (current.length !== rows.length || current.some(({ record }, index) => record !== rows[index].record))
          continue
        useAuth.setState({ offline: false, conflict: { owner: id, local, server } })
        toast.warning('Another device saved changes. Review both copies in Settings.', { id: 'cc-conflict' })
        break
      }
      useAuth.setState({ offline: true })
      if (error instanceof ApiError && error.status === 401)
        toast.warning('Your session expired. Sign in again to sync changes.', { id: 'cc-session' })
      else if (error instanceof ApiError && error.status < 500) toast.error(errorMessage(error), { id: 'cc-save' })
      else scheduleSync(Math.min(60000, 2000 * 2 ** Math.min(5, retry++)))
      break
    }
  }
  updatePending()
  const { pending, offline, conflict } = useAuth.getState()
  if (pending && !offline && !conflict) scheduleSync()
}

export async function resolveConflict(conflict: SaveConflict, choice: 'local' | 'server') {
  const id = owner()
  if (id !== conflict.owner || conflict !== useAuth.getState().conflict)
    throw new ApiError(409, 'Account changed. Reopen Settings.')
  const current = dirtyGroups(id).get(library(conflict.local[0].key)) ?? []
  if (JSON.stringify(toEntries(current)) !== JSON.stringify(conflict.local)) {
    useAuth.setState({ conflict: undefined })
    scheduleSync(0)
    throw new ApiError(409, 'Local changes arrived. Review the updated copies before choosing.')
  }
  const changes = new Map<string, StoreRecord | null>()
  conflict.server.forEach(({ key, value, version }, index) => {
    changes.set(
      key,
      choice === 'local'
        ? { value: conflict.local[index].value, version, dirty: true }
        : version
          ? { value, version, dirty: false }
          : null,
    )
  })
  // Keeping this device rebases on exactly the versions shown. A further
  // remote edit returns another conflict instead of overwriting newer work.
  applyLocal(id, changes)
  useAuth.setState({ conflict: undefined })
  await syncAccount()
}

export function sync() {
  if (!saving)
    saving = push().finally(() => {
      saving = undefined
    })
  return saving
}
export async function syncAccount() {
  const id = owner()
  await sync()
  if (owner() !== id || id === 'guest') return
  if (useAuth.getState().conflict) throw new ApiError(409, 'Review the changes in Settings before syncing.')
  const remote = await api<Session>('/api/session')
  if (owner() !== id) return
  if (remote.profile?.id !== id) {
    endSession(id)
    throw new ApiError(401, 'Your session expired. Sign in again to sync changes.')
  }
  switchProfile(remote)
  if (useAuth.getState().pending)
    throw new ApiError(409, 'Some edits are still on this device. Check your connection and account storage.')
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void sync())
  window.addEventListener('storage', (e) => {
    if (e.key === accountSignal && e.newValue) {
      try {
        const { id, action } = JSON.parse(e.newValue)
        if (typeof id !== 'string' || id === 'guest') return
        if (action === 'logout' || action === 'delete') endSession(id, action === 'delete')
        else if (action === 'refresh') void initialize()
      } catch {
        /* skip unreadable messages */
      }
      return
    }
    if (!e.key?.startsWith(keyFor(owner(), ''))) return
    if (!e.newValue) {
      data.delete(e.key)
      notify(e.key.slice(keyFor(owner(), '').length))
      return
    }
    try {
      const next = JSON.parse(e.newValue)
      if (!next?.dirty && !data.get(e.key)?.dirty && next && 'value' in next) {
        data.set(e.key, next)
        notify(e.key.slice(keyFor(owner(), '').length))
      }
    } catch {
      /* ignore corrupted writes from another tab */
    }
  })
}
// Recheck the latest record at an action boundary, e.g. after a review
// dialog was left open while another tab resumed the shared clock.
export function readSaved<T>(key: string, initial: T): T {
  const current = data.get(keyFor(owner(), key))
  return current ? (current.value as T) : initial
}
// Write destinations first. If one fails, restore this tab's earlier writes.
// Compare versions as well as values to detect a missed cross-tab event.
function applyLocal(id: string, records: Map<string, StoreRecord | null>) {
  const changed: { full: string; old: string | null; next: string | null }[] = []
  try {
    for (const [key, record] of records) {
      const full = keyFor(id, key)
      const old = localStorage.getItem(full)
      const current = data.get(full)
      if ((old === null) !== (current === undefined))
        throw new ApiError(409, 'Another tab changed these entries. Reload and review them.')
      if (old !== null) {
        const disk = JSON.parse(old)
        if (
          !current ||
          disk.version !== current.version ||
          JSON.stringify(disk.value) !== JSON.stringify(current.value)
        )
          throw new ApiError(409, 'Another tab changed these entries. Reload and review them.')
      }
      const next = record ? JSON.stringify(record) : null
      if (next === null) localStorage.removeItem(full)
      else localStorage.setItem(full, next)
      changed.push({ full, old, next })
    }
  } catch (error) {
    for (const { full, old, next } of changed.reverse()) {
      try {
        if (localStorage.getItem(full) !== next) continue
        if (old === null) localStorage.removeItem(full)
        else localStorage.setItem(full, old)
      } catch {
        /* Leave the attempted copy recoverable in the other record. */
      }
    }
    if (error instanceof ApiError) throw error
    throw new ApiError(413, 'Check available browser storage and try again.')
  }
  for (const [key, record] of records) {
    const full = keyFor(id, key)
    if (record) data.set(full, record)
    else data.delete(full)
  }
  for (const key of records.keys()) notify(key)
  updatePending()
}

export function moveSaved(changes: [string, unknown][], failure = 'Unable to move this draft.'): boolean {
  const id = owner()
  try {
    const records = new Map<string, StoreRecord>()
    for (const [key, value] of changes) {
      if (
        records.has(key) ||
        !allowedKey(key) ||
        value === undefined ||
        new Blob([JSON.stringify(value)]).size > 450 * 1024
      )
        throw new ApiError(400, 'Check entry size and format.')
      const current = data.get(keyFor(id, key))
      records.set(key, { value, version: current?.version ?? 0, dirty: id !== 'guest' })
    }
    applyLocal(id, records)
    scheduleSync()
    return true
  } catch (error) {
    toast.error(failure + ' ' + errorMessage(error))
    return false
  }
}
export function setSaved<T>(key: string, value: T) {
  const id = owner(),
    current = data.get(keyFor(id, key))
  if (Object.is(value, current?.value)) return
  if (!allowedKey(key) || value === undefined) return
  try {
    if (new Blob([JSON.stringify(value)]).size > 450 * 1024) {
      toast.error('This entry is too large to save. Export older data first.')
      return
    }
  } catch {
    toast.error('Unable to save this entry.')
    return
  }
  remember(id, key, { value, version: current?.version ?? 0, dirty: id !== 'guest' })
  notify(key)
  updatePending()
  scheduleSync()
}
export function useSaved<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const get = useCallback(() => data.get(keyFor(owner(), key)), [key])
  const sub = useCallback(
    (fn: () => void) => {
      let set = listeners.get(key)
      if (!set) {
        set = new Set()
        listeners.set(key, set)
      }
      set.add(fn)
      return () => {
        set.delete(fn)
        if (!set.size) listeners.delete(key)
      }
    },
    [key],
  )
  const record = useSyncExternalStore(sub, get, get)
  const fallback = useRef(initial)
  fallback.current = initial
  const set = useCallback<Dispatch<SetStateAction<T>>>(
    (action) => {
      const current = get()
      const previous = current ? (current.value as T) : fallback.current
      setSaved(key, typeof action === 'function' ? (action as (v: T) => T)(previous) : action)
    },
    [key, get],
  )
  return [record ? (record.value as T) : initial, set]
}
export const useRegion = (): Region => {
  const [region] = useSaved<Region>('region', 'EU')
  return regions.includes(region) ? region : 'EU'
}
export function backupData() {
  const id = owner()
  const entries = forOwner(id).map(({ key, record }) => [key, record.value])
  const conflicts: unknown[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith('backup:' + keyFor(id, 'conflict:'))) conflicts.push(JSON.parse(localStorage.getItem(k)!))
    }
  } catch {
    /* not available */
  }
  return { version: 1, exportedAt: new Date().toISOString(), data: Object.fromEntries(entries), conflicts }
}
