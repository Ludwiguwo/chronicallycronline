import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { Popover } from 'radix-ui'
import { Command } from 'cmdk'
import { Plus, Search } from 'lucide-react'
import { ItemIcon } from '@/components/ui'
import { useItemLabels } from '@/lib/itemLabels'
import { localTerms } from '@/lib/text.mjs'
import { api } from '@/lib/api'
import { useItemDirectory } from '@/lib/marketDirectory'
import { silver } from '@/lib/format'
import {
  baseItems,
  catalogItem,
  indexCatalog,
  validQuote,
  type Catalog,
  type NamedDrop,
  type PriceCatalog,
} from './dropCatalog'
import { normalizedItem } from './dropModel'
import type { Region } from './session'

export function useDropCatalog(region: Region) {
  const [response, setCatalog] = useState<Catalog & { region: Region }>()
  const [failed, setError] = useState<Region>()
  const catalog = response?.region === region ? response : undefined
  const unavailable = failed === region && !catalog
  const directory = useItemDirectory(unavailable)
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    setCatalog(undefined)
    setError(undefined)
    api<Catalog>('/api/market/catalog?region=' + region, { signal: controller.signal })
      .then((result) => {
        if (!active) return
        if (!validQuote(result) || !Array.isArray(result.data)) throw Error()
        setCatalog({ ...result, region, data: result.data.filter(catalogItem) })
      })
      .catch(() => {
        if (active) setError(region)
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      active = false
      controller.abort()
      clearTimeout(timeout)
    }
  }, [region, refresh])
  const market = useMemo(() => indexCatalog(catalog, directory.items), [catalog, directory.items])
  const error = unavailable
    ? directory.data
      ? 'Item directory · No ' + region + ' prices. Enter prices manually.'
      : 'Catalog unavailable. Enter prices manually or use an item ID.'
    : ''
  return {
    market,
    error,
    reload: () => setRefresh((r) => r + 1),
    loading: directory.loading || (!unavailable && !catalog),
  }
}

const noExtras: NamedDrop[] = []
/** Search never sends custom names to a server. Manual entries and offline
 * guide items stay usable even if there is no market data for this region. */
export function DropPicker({
  market,
  loading,
  extras = noExtras,
  onPick,
  children,
  lookup,
}: {
  market: PriceCatalog
  loading: boolean
  extras?: NamedDrop[]
  onPick: (drop: NamedDrop) => void
  children: ReactElement
  lookup?: (id: number, name: string) => { price: number } | undefined
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { names } = useItemLabels(open)
  const text = query.trim()
  const key = normalizedItem(text)
  const matches = useMemo(() => {
    if (!open) return []
    const term = localTerms(key)
    const result = new Map<string, NamedDrop>()
    const localized = (id: number) => names?.[id] && localTerms(names[id]).includes(term)
    const add = (raw: NamedDrop) => {
      const item = market.match(raw)
      const row = item ? { id: item.id, item: item.name } : raw
      const k = normalizedItem(row.item)
      const identity = row.id ? '#' + row.id : k
      if (
        !result.has(identity) &&
        (!key || localTerms(k).includes(term) || localized(row.id) || (row.id > 0 && String(row.id) === key))
      )
        result.set(identity, row)
    }
    const exact = market.names.get(key) ?? market.byId.get(Number(key))
    if (exact) add({ item: exact.name, id: exact.id })
    for (const row of extras) {
      if (result.size >= (key ? 18 : 8)) break
      add(row)
    }
    for (const item of key ? market.items : baseItems) {
      if (result.size >= 40) break
      if (!key || localTerms(item.name).includes(term) || localized(item.id) || String(item.id) === key)
        add({ item: item.name, id: item.id })
    }
    return [...result.values()]
  }, [key, market, open, extras, names])
  function choose(row: NamedDrop) {
    onPick(row)
    setQuery('')
    setOpen(false)
  }
  return (
    <Popover.Root
      open={open}
      onOpenChange={(state) => {
        setOpen(state)
        setQuery('')
      }}
    >
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={5}
          collisionPadding={12}
          align="end"
          className="gr-options gr-loot-search"
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault()
          }}
        >
          <Command label="Search market items" loop shouldFilter={false}>
            <div className="gr-command-input">
              <Search size={16} />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Market item, ID or custom name…"
                maxLength={96}
              />
            </div>
            <Command.List>
              {loading && <div className="gr-static">Loading catalog…</div>}
              {matches.map((row) => {
                const custom = lookup?.(row.id, row.item)
                const base = market.match(row)?.basePrice
                return (
                  <Command.Item
                    key={row.id + '-' + row.item}
                    value={row.id + '-' + row.item}
                    onSelect={() => choose(row)}
                  >
                    <ItemIcon id={row.id} size={26} />
                    <span title={row.item}>{names?.[row.id] ?? row.item}</span>
                    <small className={custom ? 'gr-gold' : undefined}>
                      {row.id > 0 && base && market.duplicateNames.has(normalizedItem(row.item))
                        ? '#' + row.id + ' · '
                        : null}
                      {custom
                        ? 'Custom · ' + silver(custom.price, true)
                        : base
                          ? silver(base)
                          : row.id
                            ? '#' + row.id
                            : 'Manual'}
                    </small>
                  </Command.Item>
                )
              })}
              {text &&
                !matches.some(
                  (row) => normalizedItem(row.item) === key || normalizedItem(names?.[row.id] ?? '') === key,
                ) && (
                  <Command.Item value={'custom-' + text} onSelect={() => choose({ item: text, id: 0 })}>
                    <Plus size={15} />
                    <span>Add “{text}” manually</span>
                  </Command.Item>
                )}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
