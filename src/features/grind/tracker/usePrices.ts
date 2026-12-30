import { useMemo, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { useDropCatalog } from '../DropPicker'
import { validPrice, validQuote, type Quote } from '../dropCatalog'
import { useDropPrices } from '../dropPrices'
import type { Region } from '../session'
import { dropByKey } from './locations'
import { quoteBook, type VariantPrices } from './economy'

const enhanced = [...dropByKey.values()].filter((item) => item.level && item.marketId)
const ids = [...new Set(enhanced.map((item) => item.marketId))]
type Variant = { id: number; minEnhance: number; maxEnhance: number; basePrice: number }
type Result = Quote & { region?: Region; data: Variant[] }

export function variantMap(result: Result, region: Region): VariantPrices {
  const prices: VariantPrices = new Map()
  if (!validQuote(result) || !Array.isArray(result.data) || (result.region && result.region !== region)) return prices
  for (const drop of enhanced) {
    const matches = result.data.filter(
      (row) =>
        row?.id === drop.marketId &&
        Number.isInteger(row.minEnhance) &&
        Number.isInteger(row.maxEnhance) &&
        row.minEnhance <= drop.level &&
        row.maxEnhance >= drop.level &&
        validPrice(row.basePrice),
    )
    const match =
      matches.find((row) => row.minEnhance === row.maxEnhance) ?? (matches.length === 1 ? matches[0] : undefined)
    if (match)
      prices.set(drop.marketId + ':' + drop.level, { price: match.basePrice, asOf: result.asOf, source: result.source })
  }
  return prices
}
export function useTrackerPrices(region: Region) {
  const { market, loading, error, reload: reloadCatalog } = useDropCatalog(region)
  const prices = useDropPrices(region)
  const [revision, refresh] = useState(0)
  const [levels, setLevels] = useState<{ region: Region; prices: VariantPrices; revision: number }>()
  function reload() {
    reloadCatalog()
    refresh((n) => n + 1)
  }
  useEffect(() => {
    let active = true
    const c = new AbortController()
    const timeout = setTimeout(() => c.abort(), 15000)
    async function load() {
      const map: VariantPrices = new Map()
      for (let i = 0; i < ids.length; i += 40) {
        const result = await api<Result>(
          '/api/market/variants?region=' + region + '&ids=' + ids.slice(i, i + 40).join(','),
          { signal: c.signal },
        )
        if (!active) return
        for (const [key, value] of variantMap(result, region)) map.set(key, value)
      }
      return map
    }
    load()
      .catch(() => undefined)
      .then((map) => {
        if (active) setLevels({ region, prices: map ?? new Map(), revision })
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      active = false
      c.abort()
      clearTimeout(timeout)
    }
  }, [region, revision])
  const book = useMemo(
    () => quoteBook(region, prices.rules, market, levels?.region === region ? levels.prices : undefined),
    [region, prices.rules, market, levels],
  )
  return {
    ...prices,
    book,
    market,
    error,
    loading: loading || levels?.region !== region || levels.revision !== revision,
    reload,
  }
}
export type PriceContext = ReturnType<typeof useTrackerPrices>
