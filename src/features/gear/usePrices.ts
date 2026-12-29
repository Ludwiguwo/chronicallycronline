import { useEffect, useState } from 'react'
import { useRegion, useSaved } from '@/lib/state'
import type { Prices as SharedPrices } from '@/features/enhance/prices'
import { api } from '@/lib/api'
import { emptyPrices, includeVariants, type MarketVariant, type QuoteBook } from './pricing'
import type { PriceMap } from './consumables'

type QuoteResult = { key: string; book: QuoteBook; asOf?: number; source: string; error: boolean }
type Data = { asOf: number; source: string }
const noOverrides: SharedPrices = {}
function batches(ids: string, size: number) {
  const all = ids.split(',').filter(Boolean)
  const parts: string[] = []
  while (all.length) parts.push(all.splice(0, size).join(','))
  return parts
}
export function usePrices({ basic, variants }: { basic: string; variants: string }) {
  const region = useRegion()
  const [manual] = useSaved<SharedPrices>('enhance.prices.' + region, noOverrides)
  const [nonce, retry] = useState(0)
  const key = [region, basic, variants, nonce].join('|')
  const [result, set] = useState<QuoteResult>()
  useEffect(() => {
    let live = true
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(16000)])
    const timer = setTimeout(async () => {
      const book: QuoteBook = { prices: {}, variants: {} }
      const params = '?region=' + region + '&ids='
      const promises = [
        ...batches(basic, 100).map(async (ids) => {
          const res = await api<Data & { prices: PriceMap }>('/api/market/prices' + params + ids, { signal })
          Object.assign(book.prices, res.prices)
          return res
        }),
        ...batches(variants, 40).map(async (ids) => {
          const res = await api<Data & { data: MarketVariant[] }>('/api/market/variants' + params + ids, { signal })
          includeVariants(book, res.data)
          return res
        }),
      ]
      const responses = await Promise.allSettled(promises)
      if (!live) return
      const successful = responses.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
      set({
        key,
        book,
        error: successful.length !== responses.length,
        source: [...new Set(successful.map((r) => r.source))].join(' / '),
        asOf: successful.length ? Math.min(...successful.map((r) => r.asOf)) : undefined,
      })
    }, 180)
    return () => {
      live = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [region, key, basic, variants])
  const ready = result?.key === key
  return {
    region,
    book: { ...(ready ? result.book : emptyPrices), manual, region },
    error: ready && result.error,
    loading: !ready && !!(basic || variants),
    source: ready ? result.source : '',
    asOf: ready ? result.asOf : undefined,
    refresh: () => retry((v) => v + 1),
  }
}
export type Prices = ReturnType<typeof usePrices>
