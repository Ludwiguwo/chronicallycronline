import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { RefreshCw, RotateCcw, Settings2 } from 'lucide-react'
import { Button, Input, ItemIcon, Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { useRegion, useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { includeIngredients, materialIcon, materials, MAX_PRICE, quote, type Prices } from './prices'

type Response = { region?: string; prices: Prices; asOf: number; source: string }
type MarketState = { key: string; response?: Response; failed?: boolean }
const emptyPrices: Prices = {}
export function usePrices(items: string[]) {
  const region = useRegion()
  const [manual, setManual] = useSaved<Prices>('enhance.prices.' + region, emptyPrices)
  const [state, setState] = useState<MarketState>()
  const [version, setVersion] = useState(0)
  const keys = includeIngredients(items)
  const ids = keys
    .map((k) => materials[k]?.item)
    .filter(Boolean)
    .sort()
    .join(',')
  const key = region + '-' + ids + '-' + version
  const current = state?.key === key ? state : undefined
  const response = current?.response
  const market = response?.prices ?? emptyPrices
  useEffect(() => {
    if (!ids) return
    const abort = new AbortController()
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(15000)])
    api<Response>('/api/market/prices?region=' + region + '&ids=' + ids, { signal })
      .then((data) => {
        if (
          !data.prices ||
          typeof data.prices !== 'object' ||
          !Number.isFinite(data.asOf) ||
          typeof data.source !== 'string'
        )
          throw new Error('Unusable market response')
        if (!abort.signal.aborted) setState({ key, response: data })
      })
      .catch(() => {
        if (!abort.signal.aborted) setState({ key, failed: true })
      })
    return () => abort.abort()
  }, [ids, region, key])
  function editPrices(changes: Record<string, number | undefined>) {
    setManual((prev) => {
      const next = { ...prev }
      for (const [item, price] of Object.entries(changes)) {
        if (price === undefined) delete next[item]
        else next[item] = price
      }
      return next
    })
  }
  return {
    keys,
    region,
    manual,
    editPrices,
    setPrice: (item: string, price: number | undefined) => editPrices({ [item]: price }),
    market,
    get: (id: string) => quote(id, manual, market),
    base: (id: string) => quote(id, { ...manual, [id]: NaN }, market),
    source: response?.source,
    asOf: response?.asOf,
    loading: !!ids && !current,
    failed: current?.failed,
    canRefresh: !!ids,
    reload: () => setVersion((x) => x + 1),
  }
}
export type PriceBook = ReturnType<typeof usePrices>

export function PriceStatus({ book }: { book: PriceBook }) {
  if (!book.canRefresh) return null
  return (
    <div className="enh-price-status">
      <span>
        {book.region} ·{' '}
        {book.loading ? (
          'Loading prices…'
        ) : book.failed ? (
          'Market unavailable. Manual prices still apply.'
        ) : (
          <>
            {book.source} ·{' '}
            {book.asOf
              ? new Date(book.asOf).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
              : 'No timestamp'}
          </>
        )}
      </span>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Refresh market prices"
        disabled={book.loading}
        onClick={book.reload}
      >
        <RefreshCw size={14} />
      </Button>
    </div>
  )
}

export function PriceInput({
  book,
  id,
  compact = false,
  plannerLabel,
}: {
  book: PriceBook
  id: string
  compact?: boolean
  plannerLabel?: string
}) {
  const [editing, setEditing] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (editing) input.current?.select()
  }, [editing])
  const item = materials[id]
  const current = book.get(id),
    base = book.base(id)
  const manual = book.manual[id]
  const placeholder = base.value == null ? (plannerLabel && id === 'dim' ? '0' : 'Set price') : silver(base.value)
  const note =
    id === 'valksCry' || id === 'blackstarCrystal'
      ? 'Reference only. Excluded from estimated enhancement costs.'
      : id === 'dim'
        ? 'Available to the stack calculator. Excluded from Silver estimates.'
        : undefined
  return (
    <div className={'enh-price-input' + (compact ? ' enh-price-inline' : '')} data-custom={manual != null || undefined}>
      <div className="enh-item-name">
        <ItemIcon id={materialIcon(item)} name={item.name} size={plannerLabel ? 32 : 30} />
        <div>
          <strong title={note ?? item.name}>{plannerLabel ?? item.name}</strong>
          {plannerLabel ? (
            <small title={note}>
              {base.value != null
                ? base.source + ' · ' + silver(base.value)
                : id === 'dim'
                  ? 'Unpriced'
                  : book.loading
                    ? 'Loading…'
                    : 'Unpriced'}
            </small>
          ) : (
            <small>
              {current.source}
              {current.source === 'Manual' && base.value != null
                ? ' · ' + base.source + ' ' + silver(base.value, true)
                : ''}
              {current.missing.length && current.source === 'Crafting' ? ' · partial' : ''}
            </small>
          )}
        </div>
      </div>
      <div className="enh-money-input">
        <Input
          ref={input}
          type="text"
          inputMode="numeric"
          aria-label={item.name + ' price in silver'}
          aria-description={note}
          value={manual == null ? '' : editing ? String(manual) : silver(manual)}
          placeholder={placeholder}
          onFocus={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          onChange={(e) => {
            const input = e.target.value.trim()
            const raw = /^\d{1,3}(?:\.\d{3})+$/.test(input) ? input.replaceAll('.', '') : input.replace(/[,\s]/g, '')
            if (!raw) book.setPrice(id, undefined)
            else if (/^\d+$/.test(raw))
              book.setPrice(id, Math.min(id === 'cron' ? 100_000_000 : MAX_PRICE, Number(raw)))
          }}
        />
        <Button
          size="icon"
          variant="ghost"
          aria-label={'Reset ' + item.name + ' price'}
          disabled={manual == null}
          onClick={() => book.setPrice(id, undefined)}
        >
          <RotateCcw size={14} />
        </Button>
      </div>
      {item.recipe && !compact && (
        <small className="enh-recipe">
          {Object.entries(item.recipe)
            .map(([k, n]) => n + ' × ' + materials[k].name)
            .join(' + ')}
        </small>
      )}
    </div>
  )
}

export function EditPrices({ book }: { book: PriceBook }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Settings2 size={16} />
        Prices
      </Button>
      <Modal
        title={'Silver prices · ' + book.region}
        open={open}
        onOpenChange={setOpen}
        className="enh-price-modal"
        description="Changes save automatically for this region. Enter zero for owned materials or clear a field to restore its default."
      >
        <div className="enh-price-list">
          {book.keys.map((id) => (
            <PriceInput key={id} book={book} id={id} />
          ))}
        </div>
        <PriceStatus book={book} />
        <div className="enh-footer-actions">
          <Button variant="primary" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </Modal>
    </>
  )
}
