import { useEffect, useMemo, useState } from 'react'
import { useRegion, useSaved } from '@/lib/state'
import { api } from '@/lib/api'
import { sampleListings } from './examples'
import { materials, type Prices } from '../prices'
import type { StackControls } from './stackCost'
import { makeContext, defaults, type Assumptions, type Edits, type Edit } from './cost'
import type { GrowthSettings } from './alchemy'
import { resources, compileBook, expandKeys, type Listings, type PricingMode } from './resources'

type MarketData = {
  region?: string
  asOf: number
  source: string
  prices?: Prices
  data?: {
    id: number
    sid: number
    minEnhance: number
    maxEnhance: number
    basePrice: number
    currentStock: number
  }[]
}
type MarketState = { key: string; asOf?: number; source: string; prices: Listings; error: boolean }
const emptyPrices: Prices = {},
  emptyListings: Listings = {}
function useMarket(region: string, ids: string, variants: string) {
  const [version, refresh] = useState(0)
  const [result, set] = useState<MarketState>()
  const key = [region, ids, variants, version].join('|')
  useEffect(() => {
    if (!ids && !variants) return
    const controller = new AbortController()
    const paused = setTimeout(async () => {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(18000)])
      const get = async (path: string, list: string) => {
        const res = await api<MarketData>('/api/market/' + path + '?region=' + region + '&ids=' + list, { signal })
        if (res.region && res.region !== region) throw Error('Mismatched market')
        return res
      }
      function batches(ids: string, path: string, limit: number) {
        const all = ids.split(',').filter(Boolean),
          out: Promise<MarketData>[] = []
        while (all.length) out.push(get(path, all.splice(0, limit).join(',')))
        return out
      }
      const requests = [...batches(ids, 'prices', 100), ...batches(variants, 'variants', 40)]
      const responses = await Promise.allSettled(requests)
      if (controller.signal.aborted) return
      const ok = responses.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
      const prices: Listings = {}
      for (const res of ok) {
        for (const [id, n] of Object.entries(res.prices ?? {})) if (n > 0) prices[id + ':0'] = { price: n }
        for (const q of res.data ?? []) {
          if (!q.basePrice || q.minEnhance < 0 || q.maxEnhance > 40) continue
          for (let i = q.minEnhance; i <= q.maxEnhance; i++)
            prices[q.id + ':' + i] = {
              sid: q.sid,
              stock: q.currentStock,
              price: q.basePrice,
              min: q.minEnhance,
              max: q.maxEnhance,
            }
        }
      }
      set({
        key,
        prices,
        asOf: ok.length ? Math.min(...ok.map((o) => o.asOf)) : undefined,
        source: [...new Set(ok.map((o) => o.source))].join(' · '),
        error: ok.length !== requests.length,
      })
    }, 150)
    return () => {
      clearTimeout(paused)
      controller.abort()
    }
  }, [key, region, ids, variants])
  const ready = result?.key === key ? result : undefined
  return {
    listings: ready?.prices ?? emptyListings,
    loading: !!(ids || variants) && !ready,
    error: !!ready?.error,
    source: ready?.source,
    asOf: ready?.asOf,
    refresh: () => refresh((n) => n + 1),
  }
}
const emptyTaxes: Record<string, boolean> = {},
  emptyEdits: Edits = {},
  emptyGrowth: GrowthSettings = {},
  emptyControls: StackControls = {}
export function useLab(keys: string[], moreVariants: number[] = []) {
  const region = useRegion()
  const [mode, setMode] = useSaved<PricingMode>('enhance.lab.mode', 'region')
  const active = mode === 'region' ? region : mode
  const [manual, setManual] = useSaved<Prices>('enhance.lab.prices.' + active, emptyPrices)
  const [shared, setShared] = useSaved<Prices>('enhance.prices.' + region, emptyPrices)
  const [taxes, setTaxes] = useSaved('enhance.lab.tax.' + active, emptyTaxes)
  const [params, setParams] = useSaved('enhance.lab.assumptions', defaults)
  const [outfit, setOutfit] = useSaved('enhance.outfit', { cost: params.outfit, count: params.yield })
  const [controls, setControls] = useSaved('enhance.lab.sources', emptyControls)
  const [edits, setEdits] = useSaved('enhance.lab.edits', emptyEdits)
  const [growth, setGrowth] = useSaved('enhance.lab.growth', emptyGrowth)
  const options = useMemo(
    () => ({ ...params, outfit: outfit.cost, yield: outfit.count }),
    [params, outfit.cost, outfit.count],
  )
  function adjust(update: Partial<Assumptions>) {
    if (update.outfit != null || update.yield != null)
      setOutfit({ cost: update.outfit ?? outfit.cost, count: update.yield ?? outfit.count })
    setParams({ ...options, ...update })
  }
  const expanded = expandKeys(keys)
  const key = expanded.join(',')
  const items = expanded.map((k) => resources[k]).filter((m) => m.item)
  const ids = (list: number[]) =>
    mode === 'region' ? [...new Set(list.filter(Boolean))].sort((a, b) => a - b).join(',') : ''
  const basic = ids(items.filter((m) => !m.grade).map((m) => m.item!))
  const market = useMarket(region, basic, ids([...items.map((m) => m.item!), ...moreVariants]))
  const custom = useMemo(() => (mode === 'region' ? { ...manual, ...shared } : manual), [mode, shared, manual])
  const { book, sources } = useMemo(
    () => compileBook(expanded, mode, market.listings, custom, taxes),
    [key, mode, market.listings, custom, taxes],
  )
  const pricing = useMemo(() => makeContext(book, options, {}, controls), [book, options, controls])
  const ctx = useMemo(() => ({ ...pricing, edits }), [pricing, edits])
  function setPrice(k: string, n?: number) {
    const setter = mode === 'region' && Object.hasOwn(materials, k) ? setShared : setManual
    setter((prev) => {
      const next = { ...prev }
      if (n == null) delete next[k]
      else next[k] = n
      return next
    })
  }
  function changeTax(k: string, v: boolean) {
    setTaxes((prev) => {
      const next = { ...prev }
      if (v) next[k] = true
      else delete next[k]
      return next
    })
  }
  function edit(key: string, change?: Edit) {
    setEdits((prev) => {
      const next = { ...prev }
      if (!change) delete next[key]
      else {
        const row = Object.fromEntries(Object.entries({ ...prev[key], ...change }).filter(([, n]) => n !== undefined))
        if (Object.keys(row).length) next[key] = row
        else delete next[key]
      }
      return next
    })
  }
  const listings: Listings = mode === 'example' ? sampleListings : market.listings
  return {
    ...market,
    listings,
    mode,
    setMode,
    active,
    region,
    custom,
    taxes,
    setPrice,
    changeTax,
    controls,
    setControls,
    edits,
    setEdits,
    edit,
    growth,
    setGrowth,
    options,
    adjust,
    ctx,
    sources,
    keys: expanded,
  }
}
export type Lab = ReturnType<typeof useLab>
