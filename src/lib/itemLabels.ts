import { useEffect, useMemo, useState } from 'react'
import { api } from './api'
import { useNavigationLanguage } from './navigation'

import { language } from './itemLanguages'
type Names = Readonly<Record<number, string>>
type Response = { lang: string; names: Names; asOf: number }
const cache = new Map<string, Response>()
const pending = new Map<string, Promise<Response>>()

function getLabels(lang: string) {
  const request = pending.get(lang)
  if (request) return request
  const p = api<Response>('/api/market/names/' + lang)
    .then((data) => {
      if (data.lang !== lang || !data.names) throw new Error('Invalid item list')
      cache.set(lang, data)
      if (cache.size > 2) cache.delete(cache.keys().next().value!)
      return data
    })
    .finally(() => pending.delete(lang))
  pending.set(lang, p)
  return p
}

// These indexes are deliberately keyed by language only. Region-specific price,
// inventory, enhancement and item availability always come from the catalog.
export function useItemLabels(enabled = true) {
  const { locale } = useNavigationLanguage()
  const lang = enabled ? language[locale] : ''
  const [result, setResult] = useState<Response | undefined>(() => cache.get(lang))
  const [failed, setFailed] = useState('')
  useEffect(() => {
    let current = true
    if (!lang) {
      setResult(undefined)
      return
    }
    const cached = cache.get(lang)
    if (cached) {
      setResult(cached)
      return
    }
    setFailed('')
    getLabels(lang).then(
      (data) => {
        if (current) setResult(data)
      },
      () => {
        if (current) setFailed(lang)
      },
    )
    return () => {
      current = false
    }
  }, [lang])
  const data = lang && result?.lang === lang ? result : cache.get(lang)
  return {
    names: data?.names,
    asOf: data?.asOf,
    loading: !!lang && !data && failed !== lang,
    unavailable: !!lang && !data && failed === lang,
  }
}

export function useLabeledItems<T extends { id: number; name: string; localName?: string }>(rows: T[]) {
  const state = useItemLabels()
  const { names } = state
  const items = useMemo(
    () =>
      names
        ? rows.map((item) => {
            const localName = names[item.id]
            return localName && localName !== item.name ? { ...item, localName } : item
          })
        : rows,
    [rows, names],
  )
  return { ...state, items }
}
