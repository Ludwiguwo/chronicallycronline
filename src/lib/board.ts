import { useCallback, useEffect, useState } from 'react'
import type { ZodType } from 'zod'
import { toast } from 'sonner'
import { api, errorMessage, json } from './api'
import { useProfile, useRegion } from './state'

export type Entry<T> = {
  id: string
  userId: string
  author: string
  region: string
  createdAt: number
  likes: number
  liked: boolean
  mine: boolean
  data: T
}
export function useCommunity<T>(kind: string, schema: ZodType<T>, regional = false) {
  const profile = useProfile()
  const region = useRegion()
  const endpoint = '/api/board/' + kind
  const url = endpoint + '?limit=250' + (regional ? '&region=' + region : '')
  const identity = url + '#' + (profile?.id ?? 'guest')
  const [value, setValue] = useState<{ identity: string; entries: Entry<T>[] }>()
  const [failed, setFailure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refresh, update] = useState(0)
  const reload = useCallback(() => update((n) => n + 1), [])
  useEffect(() => {
    let active = true
    setFailure(false)
    api<{ entries: Entry<unknown>[] }>(url)
      .then((r) => {
        if (!active) return
        const entries = r.entries.flatMap((row) => {
          const item = schema.safeParse(row.data)
          return item.success ? [{ ...row, data: item.data }] : []
        })
        setValue({ identity, entries })
      })
      .catch(() => {
        if (active) setFailure(true)
      })
    return () => {
      active = false
    }
  }, [identity, url, refresh, schema])
  async function apply(doIt: () => Promise<unknown>) {
    if (busy) return false
    if (!profile) {
      toast.info('Log in to contribute.')
      return false
    }
    setBusy(true)
    try {
      await doIt()
      reload()
      return true
    } catch (e) {
      toast.error(errorMessage(e))
      return false
    } finally {
      setBusy(false)
    }
  }
  async function publish(data: T) {
    const result = schema.safeParse(data)
    if (!result.success) {
      toast.error('Review your entry before publishing.')
      return false
    }
    return apply(() => json(endpoint, { region, data: result.data }))
  }
  const remove = (id: string) => apply(() => json(endpoint + '/' + id, {}, 'DELETE'))
  const like = (id: string) => apply(() => json(endpoint + '/' + id + '/like', {}))
  const loaded = identity === value?.identity
  return {
    entries: loaded ? value.entries : [],
    loading: !loaded && !failed,
    failed,
    reload,
    busy,
    remove,
    like,
    publish,
    region,
    profile,
  }
}
