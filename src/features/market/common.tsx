import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Bell, BellRing, LoaderCircle, RefreshCw, Search, Star, X } from 'lucide-react'
import clsx from 'clsx'
import { Button, Empty, Input, ItemIcon } from '@/components/ui'
import type { ItemIdentity } from '@/lib/marketDirectory'
import { api, errorMessage } from '@/lib/api'
import { silver } from '@/lib/format'
import { useRegion } from '@/lib/state'
import {
  dateTime,
  enhance,
  gradeNames,
  itemPath,
  keyFor,
  timestamp,
  type Listing,
  type Source,
  type WatchItem,
} from './model'
import type { Alert, Condition } from './conditions'
import { numberFrom } from './math'

export type TaxSeed = { price: number; name?: string; quantity?: number }
export type MarketContextData = {
  region: string
  catalog?: Source<Listing[]>
  byId: Map<number, Listing>
  identities: ReadonlyMap<number, ItemIdentity>
  items: Listing[]
  refresh: number
  favorites: WatchItem[]
  watching: Set<string>
  starred: Set<string>
  toggle: (v: WatchItem) => void
  alert: (v: WatchItem, edit?: Alert, kind?: Condition) => void
  tax: (seed: TaxSeed) => void
}
export const MarketContext = createContext<MarketContextData | null>(null)
export function useMarket() {
  const value = useContext(MarketContext)
  if (!value) throw new Error('Market provider is missing')
  return value
}
export function useFilters() {
  const [params, update] = useSearchParams()
  const set = (patch: Record<string, string>) =>
    update(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(patch))
          if (value) next.set(key, value)
          else next.delete(key)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  const clear = () => update({}, { replace: true, preventScrollReset: true })
  return { params, set, clear }
}

type RequestState<T> = { path: string; data?: T; error?: string; loading: boolean }
export function useMarketRequest<T>(path: string | null, refresh = 0, interval = 0) {
  const region = useRegion()
  const url = path ? '/api/market/' + path + (path.includes('?') ? '&' : '?') + 'region=' + region : ''
  const [state, setState] = useState<RequestState<T>>({ path: '', loading: false })
  const [retry, trigger] = useState(0)
  useEffect(() => {
    if (!url) return
    let disposed = false
    let controller: AbortController | undefined
    const load = () => {
      controller?.abort()
      controller = new AbortController()
      const current = controller
      setState((old) => (old.path === url ? { ...old, loading: true } : { path: url, loading: true }))
      api<T>(url, { signal: AbortSignal.any([current.signal, AbortSignal.timeout(14000)]) })
        .then((data) => {
          if (!disposed && !current.signal.aborted) setState({ path: url, data, loading: false })
        })
        .catch((error) => {
          if (!disposed && !current.signal.aborted)
            setState((old) => ({
              path: url,
              data: old.path === url ? old.data : undefined,
              error: errorMessage(error),
              loading: false,
            }))
        })
    }
    load()
    const timer = interval ? window.setInterval(load, interval) : undefined
    return () => {
      disposed = true
      controller?.abort()
      window.clearInterval(timer)
    }
  }, [url, refresh, interval, retry])
  const active: RequestState<T> = state.path === url ? state : { path: url, loading: !!url }
  return { ...active, reload: () => trigger((v) => v + 1) }
}

export function MarketLoading({ label = 'Loading market…' }: { label?: string }) {
  return (
    <div className="mk-loading muted" role="status">
      <LoaderCircle className="ui-spin" size={20} />
      {label}
    </div>
  )
}
export function Unavailable({ error, reload }: { error?: string; reload: () => void }) {
  return (
    <Empty className="panel" title="Market data unavailable" description={error}>
      <Button onClick={reload}>
        <RefreshCw size={15} /> Try again
      </Button>
    </Empty>
  )
}
export function SourceNote({ source }: { source?: Pick<Source<unknown>, 'asOf' | 'source' | 'stale'> | null }) {
  if (!source) return null
  return (
    <span
      className={clsx('mk-source', source.stale && 'mk-stale')}
      title={
        source.stale
          ? 'The most recent request failed. Showing saved prices.'
          : 'Arsha may cache prices for 30 minutes.'
      }
    >
      <span aria-hidden="true" />
      {source.source} ·{' '}
      <time dateTime={new Date(source.asOf).toISOString()} title={dateTime(source.asOf)}>
        {source.stale ? dateTime(source.asOf) : timestamp(source.asOf)}
      </time>
    </span>
  )
}

export function Amount({
  label,
  value,
  onChange,
  min = 0,
  max = 1_000_000_000_000,
  decimal = false,
  placeholder,
  disabled = false,
  compact = false,
  onClear,
}: {
  label: string
  onClear?: () => void
  value: number | undefined
  onChange: (n: number) => void
  min?: number
  max?: number
  decimal?: boolean
  placeholder?: string
  disabled?: boolean
  compact?: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const display = value === undefined ? '' : decimal ? String(value) : silver(value)
  const parse = (v: string) => Math.min(max, Math.max(min, decimal ? Number(v) || 0 : numberFrom(v, max)))
  return (
    <Input
      aria-label={label}
      label={compact ? undefined : label}
      className="mk-amount"
      value={draft ?? display}
      disabled={disabled}
      placeholder={placeholder}
      autoComplete="off"
      inputMode={decimal ? 'decimal' : 'numeric'}
      onFocus={(e) => {
        setDraft(value === undefined ? '' : String(value))
        e.currentTarget.select()
      }}
      onBlur={() => {
        if (draft !== null) {
          if (draft === '' && onClear) onClear()
          else onChange(parse(draft))
        }
        setDraft(null)
      }}
      onChange={(e) => {
        const raw = decimal ? e.target.value.replace(',', '.') : e.target.value.replace(/[ ,]/g, '')
        if (decimal ? !/^\d{0,6}(?:\.\d{0,3})?$/.test(raw) : !/^\d{0,16}$/.test(raw)) return
        setDraft(raw)
        if (raw === '' && onClear) onClear()
        else onChange(parse(raw))
      }}
    />
  )
}
export function Finder({
  query,
  onChange,
  placeholder = 'Search by name or item ID',
  shortcut = false,
}: {
  query: string
  onChange: (text: string) => void
  placeholder?: string
  shortcut?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!shortcut) return
    const focus = (event: KeyboardEvent) => {
      if (
        event.key !== '/' ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        document.querySelector('[role=dialog]') ||
        (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable=true]'))
      )
        return
      event.preventDefault()
      ref.current?.focus()
    }
    // Handle the local shortcut before the global search listener.
    document.addEventListener('keydown', focus, true)
    return () => document.removeEventListener('keydown', focus, true)
  }, [shortcut])
  return (
    <div className="mk-search">
      <Search size={17} aria-hidden="true" />
      <Input
        ref={ref}
        aria-label={placeholder}
        value={query}
        maxLength={100}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onChange('')
        }}
        placeholder={placeholder}
      />
      {query ? (
        <Button
          size="icon"
          variant="ghost"
          aria-label="Clear search"
          onClick={() => {
            onChange('')
            ref.current?.focus()
          }}
        >
          <X size={15} />
        </Button>
      ) : shortcut ? (
        <kbd>/</kbd>
      ) : null}
    </div>
  )
}
export function ItemLink({
  item,
  sub,
  size = 36,
}: {
  item: Pick<WatchItem, 'id' | 'name'> & { sid?: number; grade?: number; localName?: string; mainCategory?: number }
  sub?: ReactNode
  size?: number
}) {
  const { byId } = useMarket()
  const location = useLocation()
  const listing = byId.get(item.id),
    main = listing?.mainCategory ?? item.mainCategory,
    grade = listing?.grade ?? item.grade
  const label = grade !== undefined ? gradeNames[grade] + ' grade' : undefined
  return (
    <Link
      className="mk-item"
      title={listing?.localName || item.localName ? item.name : undefined}
      data-grade={grade}
      to={itemPath(item.id, item.sid)}
      state={{ back: location.pathname + location.search }}
    >
      <ItemIcon id={item.id} size={size} name={label} />
      <span>
        <span>
          {!!item.sid && <b className="mk-level">{enhance(item.sid, main, item.name)} </b>}
          {listing?.localName ?? item.localName ?? item.name}
        </span>
        {sub !== undefined && <small>{sub}</small>}
      </span>
    </Link>
  )
}
export function Markers({
  item,
  star = true,
  kind,
}: {
  item: Pick<WatchItem, 'id' | 'name'> & { sid?: number; grade?: number; localName?: string }
  star?: boolean
  kind?: Condition
}) {
  const { watching, starred, toggle, alert, byId } = useMarket()
  const display = byId.get(item.id)?.localName ?? item.localName ?? item.name
  const watch = { id: item.id, sid: item.sid ?? 0, name: item.name }
  const key = keyFor(watch),
    saved = starred.has(key),
    active = watching.has(key)
  const watchLabel = kind === 'queue' ? 'Create registration alert' : 'Create alert'
  const favorite = (saved ? 'Remove favorite · ' : 'Add favorite · ') + display
  return (
    <div className="mk-markers">
      {star && (
        <Button
          aria-pressed={saved}
          size="icon"
          variant="ghost"
          title={favorite}
          aria-label={favorite}
          onClick={() => toggle(watch)}
        >
          <Star size={16} fill={saved ? 'currentColor' : 'none'} />
        </Button>
      )}
      <Button
        size="icon"
        variant="ghost"
        title={watchLabel}
        aria-label={watchLabel + ' for ' + display}
        className={active ? 'mk-marked' : undefined}
        onClick={() => alert(watch, undefined, kind)}
      >
        {active ? <BellRing size={16} /> : <Bell size={16} />}
      </Button>
    </div>
  )
}
export function Stat({
  label,
  children,
  note,
  className,
}: {
  label: string
  children: ReactNode
  note?: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('mk-stat', className)}>
      <span>{label}</span>
      <strong>{children}</strong>
      {note !== undefined && <small>{note}</small>}
    </div>
  )
}
