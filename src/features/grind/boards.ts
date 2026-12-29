import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, ApiError, errorMessage, json } from '@/lib/api'
import { useProfile, useRegion } from '@/lib/state'
import { definitionSchema, postId, readPosts, type BoardKind } from './community'
import { reportSchema, type Region } from './session'

export function boardPath(kind: BoardKind) {
  return '/api/board/' + kind
}

/** Recheck on region, user and mutation changes. Never reuse ownership flags from another account. */
export function useBoardData<T>(
  enabled: boolean,
  path: string,
  parse: (raw: unknown, region: Region) => T,
  version = 0,
  keepWhileRefreshing = false,
) {
  const region = useRegion()
  const owner = useProfile()?.id
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((r) => r + 1), [])
  const [result, setResult] = useState<{ key: string; scope: string; data?: T; error?: string }>()
  const scope = [path, region, owner].join('/')
  const key = [scope, revision, version].join('/')
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    let active = true
    api<unknown>(path, { signal: controller.signal })
      .then((raw) => {
        if (active) setResult({ key, scope, data: parse(raw, region) })
      })
      .catch((error) => {
        if (active) setResult({ key, scope, error: errorMessage(error) })
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      active = false
      controller.abort()
      clearTimeout(timeout)
    }
  }, [enabled, key, path, region, parse, scope])
  const current = enabled && result?.key === key ? result : undefined
  const previous = enabled && keepWhileRefreshing && result?.scope === scope ? result.data : undefined
  return { data: current?.data ?? previous, error: current?.error, loading: enabled && !current, refresh }
}

export function usePosts(kind: BoardKind, enabled: boolean, version = 0) {
  const profile = useProfile()
  const parse = useCallback((raw: unknown, region: Region) => readPosts(raw, region, kind), [kind])
  const inventory = useBoardData(enabled && !!profile, '/api/posts', parse, version)
  const posts = useMemo(() => inventory.data ?? [], [inventory.data])
  return { ...inventory, posts }
}

export function publishPost(
  kind: 'grind',
  region: Region,
  value: unknown,
  userId: string,
  unranked?: boolean,
): Promise<string>
export function publishPost(kind: 'grind-spots', region: Region, value: unknown): Promise<string>
export async function publishPost(kind: BoardKind, region: Region, value: unknown, userId?: string, unranked = false) {
  // Strip any extra fields at the network boundary, even if a future caller passes a private object.
  const data = (kind === 'grind' ? reportSchema : definitionSchema).parse(value)
  const body =
    kind === 'grind'
      ? { region, data, userId, ...(unranked ? { unranked: true } : { submittedAt: Date.now() }) }
      : { region, data }
  const result = await json<{ id: string }>(boardPath(kind), body)
  return postId.parse(result.id)
}

export function likePost(kind: BoardKind, id: string) {
  return json(boardPath(kind) + '/' + postId.parse(id) + '/like', {})
}

export async function withdrawPost(kind: BoardKind, id: string) {
  try {
    await api(boardPath(kind) + '/' + postId.parse(id), { method: 'DELETE' })
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error
  }
}

/** Remove only confirmed report IDs. Stop on failure so a lost connection
 * leaves an explicit count and a short, retryable list in My reports. */
export async function withdrawReports(ids: string[], onProgress: (done: number) => void) {
  const removed: string[] = []
  for (const id of new Set(ids)) {
    try {
      await withdrawPost('grind', id)
      removed.push(id)
      onProgress(removed.length)
    } catch (error) {
      return { removed, error: errorMessage(error) }
    }
  }
  return { removed, error: undefined }
}
