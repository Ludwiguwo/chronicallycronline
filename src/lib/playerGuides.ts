import { useEffect, useState } from 'react'
import { z } from 'zod'
import type { Guide, GuidePreview } from '@/data/guides'
import { playerGuide, readingTime } from '@/data/guide-model.mjs'
import { api, errorMessage } from './api'
import { useProfile } from './state'

export type Manuscript = z.infer<typeof playerGuide>
type ArticleResponse = {
  id: string
  data: Manuscript
  region: string
  author: string
  playerHandle?: string
  createdAt: number
  mine: boolean
}
export function useGuideIndex() {
  const [items, setItems] = useState<GuidePreview[]>([])
  const [failed, setFailure] = useState(false)
  const [loading, setLoading] = useState(true)
  const [revision, update] = useState(0)
  useEffect(() => {
    let active = true
    setFailure(false)
    setLoading(true)
    api<{ items: GuidePreview[] }>('/api/guides')
      .then((result) => {
        if (active) setItems(result.items)
      })
      .catch(() => {
        if (active) setFailure(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [revision])
  return { items, failed, loading, reload: () => update((v) => v + 1) }
}
export function usePublishedGuide(id: string) {
  const profile = useProfile()
  const identity = id + '/' + (profile?.id || 'guest')
  const [result, setResult] = useState<{ identity: string; guide?: Guide; error?: string }>()
  const [revision, update] = useState(0)
  useEffect(() => {
    let active = true
    setResult(undefined)
    api<ArticleResponse>('/api/board/guides/' + encodeURIComponent(id))
      .then((row) => {
        if (!active) return
        const data = playerGuide.parse(row.data)
        const guide: Guide = {
          ...data,
          slug: row.id,
          author: row.author,
          playerHandle: row.playerHandle,
          region: row.region,
          updated: row.createdAt,
          mine: row.mine,
          minutes: readingTime(data.sections),
        }
        setResult({ identity, guide })
        document.title = guide.title + ' · ChronicallyCronline'
      })
      .catch((error) => {
        if (active) setResult({ identity, error: errorMessage(error) })
      })
    return () => {
      active = false
    }
  }, [id, identity, revision])
  return {
    guide: result?.identity === identity ? result.guide : undefined,
    error: result?.identity === identity ? result.error : undefined,
    reload: () => update((n) => n + 1),
  }
}
